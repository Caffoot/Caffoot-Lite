"""Exercise the actual source parsers without loading application data."""
import unittest
from scripts.check_ui import Wording


class WordingTests(unittest.TestCase):
    def test_approved_and_non_ui(self):
        audit = Wording('example')
        audit.feed('<h1>Back To All Users</h1><label>IPv6 And SQLite</label>'
                   '<p>Enter a name.</p><button>{{slot:0}}</button>')
        audit.javascript("""// card('bad title')
            const record = {name:'user value', history:'old wording'};
            const html = `<button>Save</button><p>Enter a name.</p>`;
            submitButton.textContent = ok ? 'Save' : 'Back To Details';""")
        self.assertEqual(audit.errors, [])
        self.assertEqual(audit.checked, 5)
        self.assertEqual(len(audit.review), 1)

    def test_bad_labels_and_conditional_actions(self):
        audit = Wording('example')
        audit.feed('<label>Back to Users</label>\n<th>Sqlite</th><button>add</button>')
        audit.javascript("""card('Total racks', 2);
            submitButton.textContent = ok ? 'Save' : 'Back to Details';
            const html = `<label>Ipam</label>`;""")
        self.assertEqual(len(audit.errors), 6)
        self.assertIn('example:2', audit.errors[1])
        self.assertIn('SQLite', audit.errors[1])
        self.assertIn('IPAM', audit.errors[-1])
