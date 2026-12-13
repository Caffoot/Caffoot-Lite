"""Exercise the actual source parsers without loading application data."""
import unittest
from scripts.check_ui import Wording, rendered


class WordingTests(unittest.TestCase):
    def test_options_and_created_controls_without_changing_values(self):
        audit = Wording('dynamic')
        audit.feed('<select><option value="unchanged value">Select a subnet...</option>'
                   '<option value="user-defined">{{slot:0}}</option></select>')
        audit.javascript("""const download = document.createElement('button');
            download.textContent = 'Download original data';
            panel.querySelector('h3').textContent = 'Contact details';
            const option = (value, label, current) => label;
            option('technical value', 'Use an Existing Block', current);
            { const custom = document.createElement('button'); custom.textContent = 'Add subnet'; }
            custom.textContent = record.name;""")
        self.assertEqual(len(audit.errors), 5)
        self.assertTrue(any('Download Original Data' in error for error in audit.errors))
        self.assertTrue(any('Contact Details' in error for error in audit.errors))
        self.assertTrue(any('Use An Existing Block' in error for error in audit.errors))
        self.assertFalse(any('Technical Value' in error for error in audit.errors))
        self.assertTrue(any('DOM text destination custom' in entry for entry in audit.review))

    def test_option_constructors_and_replacement_captions(self):
        audit = Wording('options')
        audit.javascript("""new Option('Select a host', 'unchanged value');
            select.options[0].textContent='Keep current host';
            const choice=document.createElement('option'); choice.textContent='No available host';""")
        self.assertEqual(len(audit.errors), 3)
        self.assertTrue(any('Keep Current Host' in error for error in audit.errors))
        self.assertFalse(any('Unchanged Value' in error for error in audit.errors))

    def test_account_security_status_and_explanatory_text(self):
        audit = Wording('account')
        audit.feed('<div class="security-band"><div><b>MFA not yet enrolled</b>'
                   '<p>Enrol your authenticator to enable editing.</p></div></div>')
        self.assertEqual(audit.checked, 1)
        self.assertEqual(len(audit.errors), 1)
        self.assertIn('MFA Not Yet Enrolled', audit.errors[0])
        corrected = Wording('account')
        corrected.feed('<div class="security-band"><div><b>MFA Not Yet Enrolled</b>'
                       '<p>Enrol your authenticator to enable editing.</p></div></div>')
        self.assertEqual(corrected.errors, [])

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

    def test_catalogue_heading_not_description(self):
        audit = Wording('catalogue')
        audit.javascript("""openCatalogueModal(edit ? 'Manage Built-in Model' : 'Add Model',
            'Description is supporting prose.', fields, actions);""")
        self.assertEqual(audit.checked, 2)
        self.assertEqual(len(audit.errors), 1)
        self.assertIn('Manage Built-In Model', audit.errors[0])

    def test_fragment_boundaries_and_slot_sources(self):
        audit = Wording('fragments')
        audit.templates('<label>Account<input class="<!-- /interface-template -->\n'
                        '<!-- interface-template:panel/action --><button>Back to {{slot:0}}</button>')
        self.assertEqual(audit.slots, {'panel/action': {0}})
        self.assertIn('fragments:2', audit.errors[0])
        audit.javascript("""renderInterfaceTemplate('panel/action',
            [enabled ? 'All Users' : 'staff members', 'user data']);""", {'panel/action': [0]})
        self.assertEqual(len(audit.errors), 2)
        self.assertIn('Staff Members', audit.errors[-1])

    def test_helper_arguments_and_review(self):
        audit = Wording('builders')
        audit.javascript("""const field=(key,label)=>label;
            field('technical-id','IPv6 And PoE');
            field('ip','record address');
            const item={'label':'bad label',fields:[]};
            stockField('Checked &amp; Ready', 'checked');
            button(record.name);
            field('subject', 'New ' + 'ticket');""")
        self.assertEqual(len(audit.errors), 3)
        self.assertIn('computed label', audit.review[0])
        self.assertEqual(rendered([('editor', 'Add IPv6 And DHCP')]), [])
        self.assertEqual(len(rendered([('editor', ''), ('editor', 'Back to Devices')])), 2)

    def test_conditional_markup_and_attributes(self):
        audit = Wording('inline')
        audit.javascript("""const action = `<button data-mode="${ok ? 'edit' : 'save'}">
             ${ok ? 'Edit Ticket' : 'save ticket'}</button>`;""")
        self.assertEqual(len(audit.errors), 1)
        self.assertIn('Save Ticket', audit.errors[0])
