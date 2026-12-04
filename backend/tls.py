"""Persistent self-signed TLS identity for standalone Caffoot Lite installations."""
import ipaddress
import os
import ssl
import subprocess
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import BoundedSemaphore

CERT_NAME = "server.crt"
KEY_NAME = "server.key"


def subject_alternative_names(names):
    entries = []
    for name in names.split(","):
        name = name.strip()
        if not name or any(ch.isspace() for ch in name) or len(name) > 253:
            raise ValueError("invalid TLS hostname or IP address")
        try:
            ipaddress.ip_address(name)
        except ValueError:
            if not all(part and len(part) <= 63 and
                       part.strip("-").replace("-", "").isalnum()
                       for part in name.split(".")):
                raise ValueError("invalid TLS hostname or IP address")
            entries.append("DNS:" + name)
        else:
            entries.append("IP:" + name)
    if not entries:
        raise ValueError("TLS identity requires at least one hostname or IP")
    return ",".join(entries)


def ensure_certificate(directory, names):
    """Generate once; never silently replace an existing certificate or key."""
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    cert, key = directory / CERT_NAME, directory / KEY_NAME
    if cert.exists() != key.exists():
        raise RuntimeError("TLS certificate/key pair incomplete; refusing replacement")
    if not cert.exists():
        san = subject_alternative_names(names)
        subprocess.run([
            "openssl", "req", "-x509", "-newkey", "rsa:3072",
            "-sha256", "-nodes", "-days", "825",
            "-keyout", str(key), "-out", str(cert),
            "-subj", "/CN=Caffoot Lite Next",
            "-addext", "subjectAltName=" + san,
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        os.chmod(key, 0o600)
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(str(cert), str(key))
    return context


class CaffootHttpsServer(ThreadingHTTPServer):
    """Complete TLS off the accept loop and bound pending handshakes."""

    request_queue_size = 64
    handshake_timeout = 5

    def __init__(self, address, handler, context):
        self.tls_context = context
        self.pending_handshakes = BoundedSemaphore(self.request_queue_size)
        super().__init__(address, handler)

    def process_request(self, request, client_address):
        if not self.pending_handshakes.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.pending_handshakes.release()
            raise

    def process_request_thread(self, request, client_address):
        connection = request
        try:
            previous_timeout = request.gettimeout()
            request.settimeout(self.handshake_timeout)
            connection = self.tls_context.wrap_socket(request, server_side=True)
            connection.settimeout(previous_timeout)
        except OSError:
            self.shutdown_request(connection)
            return
        finally:
            self.pending_handshakes.release()
        super().process_request_thread(connection, client_address)
