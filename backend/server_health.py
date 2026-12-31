"""Read the resources visible to this installation, only on an administrator's request."""
import os
import platform
import socket
import time
from pathlib import Path

from .sessions import APPLICATION_RELEASE

STARTED = time.monotonic()
CGROUP = Path('/sys/fs/cgroup')
MAX_SAFE_BYTES = (1 << 53) - 1  # Largest integer the browser can represent exactly.


def read_text(path):
    try:
        return path.read_text(encoding='ascii').strip()
    except (OSError, UnicodeError):
        return None


def read_system_memory():
    """Use the single pair of Linux memory counters visible to this installation."""
    counters = {}
    for line in (read_text(Path('/proc/meminfo')) or '').splitlines():
        name, _, value = line.partition(':')
        if name not in ('MemTotal', 'MemAvailable'):
            continue
        parts = value.split()
        # Linux reports KiB using the label kB. Never substitute MemFree.
        if (name in counters or len(parts) != 2 or parts[1] != 'kB' or
                not parts[0].isdecimal() or len(parts[0]) > 13):
            return {}
        counters[name] = int(parts[0]) * 1024
    total = counters.get('MemTotal', 0)
    available = counters.get('MemAvailable', -1)
    if not (0 < total <= MAX_SAFE_BYTES and 0 <= available <= total):
        return {}
    return {'systemMemoryTotal': total, 'systemMemoryAvailable': available}


def read_resources():
    # Docker normally gives the container its own Linux resource group (cgroup).
    # A zero process ID means the group also counts work outside our process namespace.
    if read_text(Path('/proc/self/cgroup')) != '0::/':
        return {}
    processes = (read_text(CGROUP / 'cgroup.procs') or '').split()
    if '0' in processes or str(os.getpid()) not in processes:
        return {}
    if 'nr_descendants 0' not in (read_text(CGROUP / 'cgroup.stat') or '').splitlines():
        return {}

    # The top-level host group has usage counters but no resource limit files.
    if not any((CGROUP / name).is_file() for name in ('cpu.max', 'memory.max')):
        return {}
    resources = {}
    for filename, key in (('memory.current', 'memoryUsed'), ('memory.max', 'memoryLimit')):
        value = read_text(CGROUP / filename)
        if value and value.isdecimal() and len(value) <= 16 and int(value) <= MAX_SAFE_BYTES:
            resources[key] = int(value)
        elif value == 'max' and key == 'memoryLimit':
            resources[key] = 'max'

    quota = (read_text(CGROUP / 'cpu.max') or '').split()
    if len(quota) == 2 and quota[1].isdecimal() and int(quota[1]) > 0:
        if quota[0] == 'max':
            resources['cpuLimit'] = 'max'
        elif quota[0].isdecimal() and int(quota[0]) > 0:
            resources['cpuLimit'] = int(quota[0]) / int(quota[1])

    # The browser compares consecutive readings. No sampling thread or wait is needed.
    for line in (read_text(CGROUP / 'cpu.stat') or '').splitlines():
        name, _, value = line.partition(' ')
        if name == 'usage_usec' and value.isdecimal():
            resources['cpuMicros'] = int(value)
            break
    try:
        resources['allowedCpus'] = len(os.sched_getaffinity(0))
    except (AttributeError, OSError):
        pass
    return resources


def read_storage(directory):
    try:
        stats = os.statvfs(directory)
    except (AttributeError, OSError):
        return {}
    # Some free blocks are reserved. Only count blocks available to this non-root user.
    return {'total': stats.f_blocks * stats.f_frsize,
            'used': (stats.f_blocks - stats.f_bfree) * stats.f_frsize,
            'available': max(0, stats.f_bavail) * stats.f_frsize}


def interface_ipv4(name):
    try:
        import fcntl
        # Ask Linux for this interface's primary IPv4 address without sending traffic.
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as local:
            address = fcntl.ioctl(local, 0x8915, os.fsencode(name).ljust(40, b'\0'))
            return socket.inet_ntoa(address[20:24])
    except (ImportError, OSError):
        return None


def read_interfaces():
    try:
        interfaces = socket.if_nameindex()
    except (AttributeError, OSError):
        return []
    return [{'name': name, 'state': read_text(Path('/sys/class/net') / name / 'operstate'),
             'ipv4': interface_ipv4(name)} for _, name in interfaces if name != 'lo']


def read_server_health(directory):
    try:
        system = platform.freedesktop_os_release().get('NAME')
    except (OSError, UnicodeError):
        system = None
    machine = platform.machine().lower()
    architecture = {'x86_64': 'AMD64', 'aarch64': 'ARM64'}.get(machine, machine)
    return {'version': APPLICATION_RELEASE, 'system': system, 'architecture': architecture,
            'kernel': platform.release() if platform.system() == 'Linux' else None,
            'resources': {**read_resources(), **read_system_memory()}, 'uptime': time.monotonic() - STARTED,
            'storage': read_storage(directory), 'interfaces': read_interfaces()}
