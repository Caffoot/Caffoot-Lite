"""Exercise real HTTPS transport and the fixed internal Docker port."""
import http.client
import concurrent.futures
import os
import shutil
import sqlite3
import ssl
import tempfile
import threading
import time
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest.mock import Mock, patch

from backend.accounts import bootstrap_first_admin, confirm_admin_mfa
from backend.http_security import COOKIE_NAME
from backend.mfa import code_at
from backend.server import Handler, INTERFACE_FILES, main, validate_public_origin
from backend.sessions import login_session
from backend.tls import CaffootHttpsServer, ensure_certificate


@unittest.skipUnless(shutil.which("openssl"), "OpenSSL executable required")
class HttpsSmokeTests(unittest.TestCase):
    def test_https_health_and_http_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch("backend.server.DB_PATH", Path(directory) / "app.sqlite3"):
                from backend.server import initialise_database
                initialise_database()
                context = ensure_certificate(Path(directory) / "tls", "127.0.0.1")
                server = CaffootHttpsServer(("127.0.0.1", 0), Handler, context)
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    port = server.server_address[1]
                    client = http.client.HTTPSConnection(
                        "127.0.0.1", port, timeout=3,
                        context=ssl._create_unverified_context())
                    try:
                        client.request("GET", "/health")
                        response = client.getresponse()
                        self.assertEqual(response.status, 200)
                        self.assertEqual(response.getheader("X-Frame-Options"), "DENY")
                        self.assertEqual(response.getheader("Content-Security-Policy"),
                                         "frame-ancestors 'none'")
                        self.assertEqual(response.getheader("Referrer-Policy"), "no-referrer")
                        self.assertIn(b'"ok"', response.read())
                        client.request("GET", "/setup")
                        setup = client.getresponse()
                        self.assertEqual(setup.status, 200)
                        self.assertEqual(setup.getheader("X-Frame-Options"), "DENY")
                        self.assertEqual(setup.getheader("Content-Security-Policy"),
                                         "frame-ancestors 'none'")
                        self.assertIn(b"Caffoot Lite", setup.read())
                    finally:
                        client.close()
                    with self.assertRaises((ConnectionError, OSError, TimeoutError,
                                            http.client.HTTPException)):
                        plain = http.client.HTTPConnection("127.0.0.1", port, timeout=2)
                        try:
                            plain.request("GET", "/health")
                            plain.getresponse()
                        finally:
                            plain.close()
                finally:
                    server.shutdown()
                    server.server_close()
                    thread.join(timeout=3)

    def test_startup_serves_interface_burst_during_another_handshake(self):
        # Delay one handshake in the test fixture while the browser's 21
        # authenticated style requests connect with normal certificate validation.
        styles = (
            "dashboard", "my-account", "settings", "device-details", "devices",
            "device-inventory", "device-management", "ipam", "racks", "users",
            "audit-trail", "staff", "equipment", "stock", "suppliers",
            "dashboard-lifecycle", "settings-lifecycle", "device-details-lifecycle",
            "device-management-lifecycle", "service-desk", "settings-email-templates",
        )
        paths = ["/interface/styles/" + name + ".css" for name in styles]
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            db_path = root / "app.sqlite3"
            tls_dir = root / "tls"
            with patch.multiple("backend.server", DB_PATH=db_path,
                                TLS_DIR=tls_dir, TLS_NAMES="127.0.0.1",
                                HOST="127.0.0.1", PORT=0,
                                PUBLIC_ORIGIN="https://127.0.0.1"), patch.dict(
                                    os.environ, {"CAFFOOT_PORT": "8080",
                                                 "TZ": "Europe/London"}):
                # Capture the actual production startup server without entering
                # its blocking serve_forever call until the fixture is ready.
                servers = []
                with patch.object(ThreadingHTTPServer, "serve_forever",
                                  autospec=True, side_effect=servers.append):
                    main()
                self.assertEqual(len(servers), 1)
                with servers[0] as server:
                    with sqlite3.connect(db_path) as db:
                        db.execute("PRAGMA foreign_keys=ON")
                        admin, secret = bootstrap_first_admin(db, "burst-owner", "password")
                        now = time.time()
                        confirm_admin_mfa(db, admin, code_at(secret, now), timestamp=now)
                        token = login_session(db, "burst-owner", "password",
                                              mfa_code=code_at(secret, now), now=now)
                    context = ssl.create_default_context(cafile=str(tls_dir / "server.crt"))
                    address = server.server_address
                    first_handshake = threading.Event()
                    release = threading.Event()
                    wrap_socket = server.tls_context.wrap_socket
                    timeouts = []

                    def hold_first_handshake(connection, **options):
                        if not first_handshake.is_set():
                            timeouts.append(connection.gettimeout())
                            first_handshake.set()
                            if not release.wait(15):
                                raise TimeoutError("The test did not release its TLS worker")
                        return wrap_socket(connection, **options)

                    server.tls_context = Mock(wrap_socket=hold_first_handshake)
                    thread = threading.Thread(target=server.serve_forever, daemon=True)
                    thread.start()

                    def fetch_asset(path):
                        client = http.client.HTTPSConnection(*address, context=context, timeout=10)
                        try:
                            client.request("GET", path, headers={"Cookie": COOKIE_NAME + "=" + token})
                            response = client.getresponse()
                            return response.status, response.getheader("Cache-Control"), response.read()
                        finally:
                            client.close()

                    try:
                        with concurrent.futures.ThreadPoolExecutor(max_workers=len(paths) + 1) as pool:
                            first = pool.submit(fetch_asset, paths[0])
                            try:
                                self.assertTrue(first_handshake.wait(3), "TLS worker did not start")
                                results = list(pool.map(fetch_asset, paths))
                                self.assertFalse(first.done())
                                self.assertEqual(timeouts, [server.handshake_timeout])
                                self.assertGreater(server.handshake_timeout, 0)
                            finally:
                                release.set()
                            self.assertEqual(first.result(timeout=10), results[0])
                        for path, (status, cache, body) in zip(paths, results):
                            with self.subTest(asset=path):
                                self.assertEqual(status, 200)
                                self.assertEqual(cache, "private, no-store")
                                self.assertEqual(body, INTERFACE_FILES[path].read_bytes())
                    finally:
                        server.shutdown()
                        thread.join(timeout=5)

    def test_https_origin_examples(self):
        for address in ("https://10.128.20.3:8443", "https://caffoot.domainname.uk"):
            self.assertEqual(validate_public_origin(address), address)


if __name__ == "__main__":
    unittest.main()
