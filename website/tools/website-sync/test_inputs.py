import subprocess
import tempfile
import unittest
from pathlib import Path

from inputs import InputError, load_versioned_json, source_file, verify_checkout


class InputTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.git('init', '-q')
        self.git('config', 'user.name', 'Fixture')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.put('good.json', '{"schemaVersion":1,"version":"2.2"}')
        self.put('duplicate.json', '{"schemaVersion":1,"version":"2.2","nested":{"x":1,"x":2}}')
        self.put('boolean.json', '{"schemaVersion":true,"version":"2.2"}')
        self.put('constant.json', '{"schemaVersion":1,"version":"2.2","x":NaN}')
        self.put('broken.json', '{')
        self.put('future.json', '{"schemaVersion":2,"version":"2.2"}')
        (self.root / 'linked.json').symlink_to('good.json')
        self.git('add', '.')
        self.git('commit', '-qm', 'Fixture')
        self.revision = self.git('rev-parse', 'HEAD')

    def git(self, *args):
        return subprocess.check_output(['git', '-C', str(self.root), *args], text=True).strip()

    def put(self, path, content):
        (self.root / path).write_text(content, encoding='utf-8')

    def test_checkout(self):
        self.assertEqual(verify_checkout(self.root, self.revision), self.root.resolve())
        for revision in ('123', '0' * 40):
            with self.subTest(revision=revision), self.assertRaises(InputError):
                verify_checkout(self.root, revision)

    def test_dirty_checkout(self):
        self.put('untracked', 'x')
        with self.assertRaises(InputError):
            verify_checkout(self.root, self.revision)

    def test_source_path(self):
        self.assertEqual(source_file(self.root, 'good.json'), self.root.resolve() / 'good.json')
        self.put('untracked', 'x')
        for path in ('../good.json', './good.json', '/good.json', 'linked.json', 'untracked', 'missing.json', 'a\\b', 'a//b'):
            with self.subTest(path=path), self.assertRaises(InputError):
                source_file(self.root, path)

    def test_json(self):
        self.assertEqual(load_versioned_json(self.root, 'good.json', '2.2')['schemaVersion'], 1)
        for path in ('duplicate.json', 'boolean.json', 'constant.json', 'broken.json', 'future.json'):
            with self.subTest(path=path), self.assertRaises(InputError):
                load_versioned_json(self.root, path, '2.2')
        with self.assertRaises(InputError):
            load_versioned_json(self.root, 'good.json', '2.1')


if __name__ == '__main__':
    unittest.main()
