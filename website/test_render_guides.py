"""Protect the public website boundary when development guides have no notices."""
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


if __name__ == '__main__':
    unittest.main()
