import copy
import unittest
from guide_preview import GuidePreviewError
from legacy_images import verify_hash_record


class LegacyHashTests(unittest.TestCase):
    def test_actual_legacy_shapes(self):
        checksum = 'a' * 64
        for raw, record in (
            ('{"hashes":{"scene.png":"' + checksum + '"}}',
             {'format': 'json-pointer', 'pointer': ['hashes', 'scene.png']}),
            ('{"screenshots":[{"path":"stock/scene.png","sha256":"' + checksum + '"}]}',
             {'format': 'json-pointer', 'pointer': ['screenshots', 0, 'sha256']}),
            (checksum + '  scene.png\n', {'format': 'sha256-lines'}),
            ('| [Scene](scene.png) | `' + checksum + '` |\n',
             {'format': 'markdown-row', 'row': '| [Scene](scene.png) | `' + checksum + '` |'}),
        ):
            with self.subTest(record=record):
                verify_hash_record(raw.encode(), record, 'scene.png', checksum)
                with self.assertRaises(GuidePreviewError):
                    verify_hash_record(raw.encode(), record, 'other.png', checksum)
                with self.assertRaises(GuidePreviewError):
                    verify_hash_record(raw.encode(), record, 'scene.png', 'b' * 64)

    def test_no_hash_cooccurrence_or_ambiguous_row_bypass(self):
        checksum = 'a' * 64
        raw = ('{"file":"other.png","scene.png":"unrelated","sha256":"' + checksum + '"}').encode()
        with self.assertRaises(GuidePreviewError):
            verify_hash_record(raw, {'format': 'json-pointer', 'pointer': ['sha256']}, 'scene.png', checksum)
        row = '| [Scene](scene.png) | `' + checksum + '` |'
        with self.assertRaises(GuidePreviewError):
            verify_hash_record((row + '\n' + row).encode(), {'format': 'markdown-row', 'row': row}, 'scene.png', checksum)
        with self.assertRaises(GuidePreviewError):
            verify_hash_record(b'', {'format': 'guess-by-name'}, 'scene.png', checksum)


if __name__ == '__main__':
    unittest.main()
