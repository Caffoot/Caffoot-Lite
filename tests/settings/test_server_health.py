"""Check container boundaries and independent missing measurements."""
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from backend import server_health


class ServerHealthTests(unittest.TestCase):
    def test_system_memory_is_independent_of_container_accounting(self):
        for available in (0, 3, 8):
            with patch.object(server_health, 'read_text', return_value=(
                    f'MemTotal: 8 kB\nMemFree: 1 kB\nMemAvailable: {available} kB')) as read:
                self.assertEqual(server_health.read_system_memory(), {
                    'systemMemoryTotal': 8192, 'systemMemoryAvailable': available * 1024})
                read.assert_called_once_with(Path('/proc/meminfo'))
        with patch.object(server_health, 'read_text', side_effect=lambda path:
                          'MemTotal: 8 kB\nMemAvailable: 3 kB' if path.name == 'meminfo' else None):
            self.assertEqual(server_health.read_server_health('/data')['resources'],
                             {'systemMemoryTotal': 8192, 'systemMemoryAvailable': 3072})

    def test_unreliable_memory_is_omitted(self):
        valid = 'MemTotal: 8 kB\nMemAvailable: 3 kB'
        for raw in (None, '', 'MemTotal: 1 kB\nMemFree: 0 kB', 'MemAvailable: 1 kB',
                    valid + '\nMemTotal: 8 kB', valid + '\nMemAvailable: 3 kB',
                    valid.replace('8', '0'), valid.replace('3', '9'), valid.replace('3', '-1'),
                    valid.replace('3', '3.1'), valid.replace('kB', 'GB'), valid.replace(' kB', ''),
                    valid.replace('8', '8796093022208'), valid.replace('8', '9' * 5000)):
            with self.subTest(raw=raw), patch.object(server_health, 'read_text', return_value=raw):
                self.assertEqual(server_health.read_system_memory(), {})

    def test_private_group_limits_and_incomplete_counters(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(server_health, 'CGROUP', Path(folder)), \
                patch('pathlib.Path.read_text', autospec=True) as read, patch('os.sched_getaffinity', return_value={1, 3}):
            values = {'cgroup': '0::/', 'cgroup.procs': str(os.getpid()), 'cgroup.stat': 'nr_descendants 0',
                      'cpu.stat': 'usage_usec 12345\nuser_usec 10000', 'cpu.max': '50000 100000',
                      'memory.current': '1024', 'memory.max': '2048'}
            read.side_effect = lambda path, **options: values.get(path.name, '')
            self.assertEqual(server_health.read_resources(), {})
            (Path(folder) / 'cpu.max').touch()
            self.assertEqual(server_health.read_resources(), {
                'cpuMicros': 12345, 'cpuLimit': 0.5, 'allowedCpus': 2, 'memoryUsed': 1024, 'memoryLimit': 2048})
            values.update({'cpu.max': 'max 100000', 'memory.max': 'max', 'cpu.stat': 'usage_usec invalid'})
            self.assertEqual(server_health.read_resources(), {
                'cpuLimit': 'max', 'allowedCpus': 2, 'memoryUsed': 1024, 'memoryLimit': 'max'})
            with patch.dict(values, {'memory.current': '0', 'memory.max': '9' * 5000}):
                self.assertEqual(server_health.read_resources(), {'cpuLimit': 'max', 'allowedCpus': 2, 'memoryUsed': 0})
            with patch.dict(values, {'memory.current': '-1', 'memory.max': '512'}):
                self.assertEqual(server_health.read_resources(), {'cpuLimit': 'max', 'allowedCpus': 2, 'memoryLimit': 512})
            for file, unsafe in [('cgroup.procs', '0\n' + str(os.getpid())), ('cgroup', '0::/other'),
                                 ('cgroup.stat', 'nr_descendants 1')]:
                with patch.dict(values, {file: unsafe}):
                    self.assertEqual(server_health.read_resources(), {})

    def test_storage_excludes_reserved_space_and_preserves_partial_results(self):
        stats = SimpleNamespace(f_blocks=10, f_bfree=4, f_bavail=3, f_frsize=1024)
        with patch('os.statvfs', return_value=stats):
            self.assertEqual(server_health.read_storage('/data'), {'used': 6144, 'available': 3072, 'total': 10240})
        with patch('os.statvfs', side_effect=OSError), patch('pathlib.Path.read_text', side_effect=OSError), \
                patch('socket.if_nameindex', return_value=[(1, 'lo'), (4, 'example')]), \
                patch('socket.socket', side_effect=OSError), patch('platform.machine', return_value='aarch64'):
            reading = server_health.read_server_health('/data')
            self.assertEqual(reading['interfaces'], [{'name': 'example', 'state': None, 'ipv4': None}])
            self.assertEqual(reading['storage'], {})
            self.assertEqual(reading['resources'], {})
            self.assertEqual(reading['architecture'], 'ARM64')
