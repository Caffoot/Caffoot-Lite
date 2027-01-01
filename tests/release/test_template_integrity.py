"""Check that the packaged interface templates and their includes resolve."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[2]


class ModularInterfaceTests(unittest.TestCase):
    def test_templates_and_includes_are_unique_and_resolvable(self):
        templates={}
        for file in (ROOT/'interface/screens').glob('*.html'):
            for name,body in re.findall(r'<!-- interface-template:([^ ]+) -->([\s\S]*?)<!-- /interface-template -->',file.read_text()):
                self.assertNotIn(name,templates)
                templates[name]=body
        # Resolve the first argument of each existing template call, not just
        # double-quoted literals in the main application script.
        calls = set()
        literal = r"""(['"])([^'"]+)\1"""
        for file in (ROOT/'interface').rglob('*.js'):
            source = file.read_text()
            for call in re.finditer(r'\brenderInterfaceTemplate\s*\(', source):
                if re.search(r'function\s*$', source[:call.start()]):
                    continue  # The loader's function declaration is not a call.
                argument = source[call.end():]
                direct = re.match(r'\s*' + literal + r'\s*(?=,|\))', argument)
                if direct:
                    calls.add(direct.group(2))
                    continue
                conditional = re.match(
                    r"""\s*\w+\s*\?\s*(['"])([^'"]+)\1\s*:\s*(['"])([^'"]+)\3\s*(?=,|\))""",
                    argument)
                if conditional:
                    calls.update((conditional.group(2), conditional.group(4)))
                    continue
                # Users Overview selects an icon from each of its statistic rows.
                if file.name == 'application.js' and re.match(
                        r"""\s*(['"])users/icon-\1\s*\+\s*icon\s*(?=,|\))""", argument):
                    stats = re.search(r'const stats\s*=\s*\[(.*?)\];',
                                      source[source.rfind('renderUsersPageHTML = function()', 0, call.start()):call.start()],
                                      re.S)
                    self.assertIsNotNone(stats, 'Users Overview statistic rows not found')
                    icons = re.findall(r"""\[\s*['"][^'"]+['"]\s*,\s*\w+\s*,\s*['"]([^'"]+)['"]\s*,""",
                                       stats.group(1))
                    rows = re.findall(r'\[[^\[\]]+\]', stats.group(1))
                    self.assertTrue(icons, 'Users Overview icon choices not found')
                    self.assertEqual(len(icons), len(rows), 'Every Users Overview statistic needs an icon target')
                    calls.update('users/icon-' + icon for icon in icons)
                    continue
                self.fail(f'Unresolved template call in {file.relative_to(ROOT)}: '
                          f'{argument.splitlines()[0][:100]}')
        self.assertFalse(calls-set(templates))
        includes = set()
        for name,body in templates.items():
            for child in re.findall(r'<!-- interface-include:([^ ]+) -->',body):
                self.assertIn(child,templates)
                self.assertNotEqual(child,name)
                includes.add(child)
        # Unreferenced definitions merit review, not automatic deletion.
        print(f'Template references: {len(calls)} direct and resolved dynamic targets, '
              f'{len(includes)} included targets, {len(templates)} named templates; '
              f'{len(set(templates) - calls - includes)} not covered by these forms.')
        self.assertTrue((ROOT/'interface/screens/device-inventory.html').is_file())
        self.assertIn('COPY interface/ ./interface/',(ROOT/'Dockerfile').read_text())
