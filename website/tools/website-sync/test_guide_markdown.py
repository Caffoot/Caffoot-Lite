import unittest
from unittest.mock import patch
from pathlib import Path
from tempfile import TemporaryDirectory

from guide_preview import load_guide_images, GuidePreviewError, digest

from guide_markdown import EXPLICIT, PREFIX, MarkdownError, convert

A, B = PREFIX + 'A.md', PREFIX + 'B.md'
ROUTES = {A: '/documentation/v2.2/a/', B: '/documentation/v2.2/b/'}


class GuideMarkdownTests(unittest.TestCase):
    def render(self, a, b='# Target', images=None, external=None):
        return convert({A: a, B: b}, ROUTES, images or {}, external or {})

    def test_semantics(self):
        html, _ = self.render('# A\n\n**Warning**: keep data.\n\n1. First\n2. Second\n\n| X | Y |\n|---|---|\n| a | b |\n\n```yaml\nx: <script>\n```')
        for part in ('<strong>Warning</strong>', '<ol>', '<table>', 'language-yaml', '&lt;script&gt;'):
            self.assertIn(part, html[A])

    def test_heading_ids_and_crosslinks(self):
        html, ids = self.render('# A & B — test\n\n## Same\n\n## Same\n\n[link](B.md#target)\n\n[here](#same-1)')
        self.assertEqual(ids[A], {'a--b--test', 'same', 'same-1'})
        self.assertIn('href="/documentation/v2.2/b/#target"', html[A])
        self.assertIn('href="#same-1"', html[A])

    def test_four_explicit_anchors(self):
        for path, anchors in EXPLICIT.items():
            source = '\n\n'.join(f'<a id="{anchor}"></a>' for anchor in sorted(anchors))
            source += '\n\n# Heading\n\n' + '\n'.join(f'[link](#{anchor})' for anchor in sorted(anchors))
            route = '/documentation/' + path.split('/')[3] + '/a/'
            html, ids = convert({path: source}, {path: route}, {}, {})
            for anchor in anchors:
                self.assertIn(f'<a id="{anchor}">', html[path])
                self.assertIn(anchor, ids[path])

    def test_new_compatibility_anchors_reject_missing_duplicates_and_raw_markup(self):
        path = PREFIX + 'Installation.md'
        anchors = sorted(EXPLICIT[path])
        valid = '\n\n'.join(f'<a id="{anchor}"></a>' for anchor in anchors)
        html, ids = convert({path: valid + '\n\n# Current Guide'},
                            {path: ROUTES[A]}, {}, {})
        self.assertEqual(ids[path], set(anchors) | {'current-guide'})
        for invalid in (
            valid.replace(f'<a id="{anchors[0]}"></a>', '', 1),
            valid + f'\n\n<a id="{anchors[0]}"></a>',
            valid + f'\n\n# {anchors[0]}',
            valid + '\n\n<a id="unapproved"></a>',
            valid + '\n\n<script>alert(1)</script>',
            valid.replace(f'<a id="{anchors[0]}"></a>',
                          f'<a id="{anchors[0]}" class="extra"></a>', 1),
        ):
            with self.subTest(invalid=invalid), self.assertRaises(MarkdownError):
                convert({path: invalid}, {path: ROUTES[A]}, {}, {})

    def test_code_is_not_transformed(self):
        html, _ = self.render('`<a id="x"></a>`\n\n```html\n<a id="x"></a>\n```')
        self.assertNotIn('<a id=', html[A])
        self.assertIn('&lt;a id=', html[A])

    def test_reject_raw_markup_and_urls(self):
        for source in ('<script>alert(1)</script>', '<a id="unknown"></a>', '<img src=x onerror=y>',
                       '[x](javascript:alert%281%29)', '[x](data:text/html,bad)', '[x](//evil.example)',
                       '![x](https://evil.example/a.png)', '[x](https://evil.example)'):
            with self.subTest(source=source), self.assertRaises(MarkdownError):
                self.render(source)

    def test_reject_unresolved_or_unsafe_paths(self):
        for source in ('[x](B.md#missing)', '[x](Missing.md)', '[x](../../../../../etc/passwd)',
                       '![x](screenshots/missing.png)', '[x](B.md?secret=1)', '[x](/B.md)'):
            with self.subTest(source=source), self.assertRaises(MarkdownError):
                self.render(source)

    def test_image_and_external_allowlists(self):
        image = PREFIX + 'screenshots/example.png'
        outside = 'docs/development-guide/Account-Recovery.md'
        html, _ = self.render('![Example](screenshots/example.png)\n\n[Recovery](../../../development-guide/Account-Recovery.md#last-resort)',
                              images={image: '/assets/docs/v2.2/example.png'},
                              external={(outside, 'last-resort'): 'https://github.com/example/repo/blob/abc/Account-Recovery.md#last-resort'})
        self.assertIn('src="/assets/docs/v2.2/example.png" alt="Example"', html[A])
        self.assertIn('href="https://github.com/example/repo/blob/abc/Account-Recovery.md#last-resort"', html[A])

    def test_reject_explicit_collision_and_missing(self):
        path, anchors = next(iter(EXPLICIT.items()))
        anchor = next(iter(anchors))
        for source in (f'<a id="{anchor}"></a>\n\n<a id="{anchor}"></a>',
                       f'<a id="{anchor}"></a>\n\n# {anchor}', '# Missing',
                       f'```html\n<a id="{anchor}"></a>\n```'):
            with self.subTest(source=source), self.assertRaises(MarkdownError):
                convert({path: source}, {path: ROUTES[A]}, {}, {})

    def test_deterministic(self):
        self.assertEqual(self.render('# Same\n\n## Same'), self.render('# Same\n\n## Same'))


class GuideImageTests(unittest.TestCase):
    def test_only_linked_pngs_and_existing_public_names(self):
        old = PREFIX + 'screenshots/example.png'
        replacement = PREFIX + 'screenshots/stage-6-7-approved/example.png'
        new = PREFIX.replace('/v2.2/', '/v2.2.1/') + 'screenshots/example.png'
        raw = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR'
        with TemporaryDirectory() as directory:
            png = Path(directory) / 'example.png'
            png.write_bytes(raw)
            with patch('guide_preview.source_file', return_value=png) as read:
                mapping, assets, records = load_guide_images(Path(directory), {
                    A: '![Example](screenshots/example.png)\n\n[Again](screenshots/example.png)\n\n'
                       '![Replacement](screenshots/stage-6-7-approved/example.png)',
                    A.replace('/v2.2/', '/v2.2.1/'): '![New](screenshots/example.png)',
                })
                self.assertEqual(read.call_count, 3)
        self.assertEqual(mapping, {
            old: '/assets/v2.2/guides/' + digest(old.encode())[:12] + '-example.png',
            replacement: '/assets/v2.2/guides/' + digest(raw)[:12] + '-example.png',
            new: '/assets/v2.2.1/guides/' + digest(raw)[:12] + '-example.png',
        })
        self.assertEqual(set(assets), {path[1:] for path in mapping.values()})
        self.assertEqual(set(records), set(mapping))

    def test_reject_invalid_image_or_outside_directory(self):
        with TemporaryDirectory() as directory:
            png = Path(directory) / 'example.png'
            png.write_bytes(b'not a PNG')
            with patch('guide_preview.source_file', return_value=png):
                for source in ('![Invalid](screenshots/example.png)',
                               '![Outside](example.png)',
                               '![Query](screenshots/example.png?x=1)'):
                    with self.subTest(source=source), self.assertRaises(GuidePreviewError):
                        load_guide_images(Path(directory), {A: source})


if __name__ == '__main__':
    unittest.main()
