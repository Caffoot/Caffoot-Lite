"""Protect the public website boundary when development guides have no notices."""
from contextlib import redirect_stdout
from io import StringIO
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import render_guides


class PublicReleaseBoundaryTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.repo = Path(directory.name)
        self.write('INSTALLATION.md', '# Caffoot Lite v2.3.1 — Installation\n')
        self.write('docs/development-guide/Development-Status.md',
                   '## Current Boundary — v2.3.1\n'
                   'Steve approved repository preparation for v2.3.1. '
                   'v2.3.0 remains the published application and website baseline. '
                   'The v2.3.1 image and release are not yet available. '
                   'Verify both before promoting or using the installation examples.\n')
        self.write('docs/historical/development-handovers/v2.3.0.md', 'Release acceptance: complete\n')
        self.write('docs/how-tos/features-and-instructions/v2.3.0/README.md', '# Guides\n')

    def write(self, name, text):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text)

    def test_existing_published_baseline_remains_renderable(self):
        with patch.object(render_guides, 'CURRENT', '2.3.0'):
            render_guides.check_public_release_boundary(self.repo)

    def test_development_target_cannot_be_public_even_without_guide_notices(self):
        with patch.object(render_guides, 'CURRENT', '2.3.1'):
            with self.assertRaisesRegex(ValueError, 'published website baseline'):
                render_guides.render(self.repo, self.repo / 'output')

    def test_missing_completed_public_acceptance_blocks_rendering(self):
        self.write('docs/historical/development-handovers/v2.3.0.md', 'Acceptance pending\n')
        with patch.object(render_guides, 'CURRENT', '2.3.0'):
            with self.assertRaisesRegex(ValueError, 'completed archived acceptance'):
                render_guides.check_public_release_boundary(self.repo)


class SharedWebsiteSourceTests(unittest.TestCase):
    def test_shared_analytics_panel_and_feature_styles_have_one_owner(self):
        website = Path(__file__).resolve().parent
        sources = [website / name for name in ('index.html', 'guide.html', 'about/index.html',
                   'documentation/index.html', 'faq/index.html', 'install/index.html', 'privacy/index.html')]
        sources.extend(sorted((website / 'features').glob('*/index.html')))
        self.assertEqual(len(sources), 16)
        for path in sources:
            with self.subTest(path=path.name):
                text = path.read_text()
                self.assertEqual(text.count('<!-- shared-analytics-panel -->'), 1)
                self.assertNotIn('id="analytics-panel"', text)
                self.assertEqual(text.count('assets/privacy.js" defer></script>'), 1)
        panel = (website / 'site-analytics.html').read_text()
        self.assertEqual(panel.count('id="analytics-panel"'), 1)
        for control in ('analytics-heading', 'analytics-allow', 'analytics-decline', 'analytics-close'):
            self.assertEqual(panel.count('id="' + control + '"'), 1)
        common = (website / 'assets/site-common.css').read_text()
        self.assertNotIn(common, (website / 'assets/features.css').read_text())
        self.assertIn('site-common.css', (website / 'guide.html').read_text())


class DescriptionLengthReportTests(unittest.TestCase):
    def test_reports_decoded_canonical_length_for_editorial_review(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory)
            (output / 'sitemap.xml').write_text(
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
                '<url><loc>https://caffoot.co.uk/</loc></url></urlset>', encoding='utf-8')
            (output / 'index.html').write_text(
                '<meta name="description" content="Stock &amp; devices."/>', encoding='utf-8')
            (output / '404.html').write_text(
                '<meta name="description" content="Not listed in the sitemap."/>', encoding='utf-8')
            report = StringIO()
            with redirect_stdout(report):
                render_guides.report_description_lengths(output)
            self.assertEqual(report.getvalue().splitlines()[1:], ['  /: 16 (editorial review)'])


if __name__ == '__main__':
    unittest.main()
