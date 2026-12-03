"""Check that the packaged interface templates and their includes resolve."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]


class ModularInterfaceTests(unittest.TestCase):
    def test_templates_and_includes_are_unique_and_resolvable(self):
        templates={}
        for file in (ROOT/'interface/screens').glob('*.html'):
            for name,body in re.findall(r'<!-- interface-template:([^ ]+) -->([\s\S]*?)<!-- /interface-template -->',file.read_text()):
                self.assertNotIn(name,templates)
                templates[name]=body
        calls=set(re.findall(r'renderInterfaceTemplate\("([^"]+)"', (ROOT/'interface/application.js').read_text()))
        self.assertFalse(calls-set(templates))
        for name,body in templates.items():
            for child in re.findall(r'<!-- interface-include:([^ ]+) -->',body):
                self.assertIn(child,templates)
                self.assertNotEqual(child,name)
        self.assertTrue((ROOT/'interface/screens/device-inventory.html').is_file())
        self.assertIn('COPY interface/ ./interface/',(ROOT/'Dockerfile').read_text())
