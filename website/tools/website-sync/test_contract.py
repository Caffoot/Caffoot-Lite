import unittest

from contract import ContractError, https_url, validate_shape


class ShapeTests(unittest.TestCase):
    def test_required_and_optional(self):
        schema = {'id': 'text', 'count': 'integer', 'caption?': 'text'}
        validate_shape({'id': 'x', 'count': 1}, schema, 'fixture')
        validate_shape({'id': 'x', 'count': 1, 'caption': 'Caption'}, schema, 'fixture')
        for value in ({'id': 'x'}, {'id': 'x', 'count': True},
                      {'id': 'x', 'count': 1, 'extra': 'x'}):
            with self.subTest(value=value), self.assertRaises(ContractError):
                validate_shape(value, schema, 'fixture')

    def test_nested_and_text(self):
        validate_shape([{'body': 'A **bold** example.'}], [{'body': 'text'}], 'fixture')
        for value in ([{'body': '<script>alert(1)</script>'}], [{'body': ''}],
                      [{'body': 1}], {'body': 'x'}, [{'body': 'x', 'extra': 1}]):
            with self.subTest(value=value), self.assertRaises(ContractError):
                validate_shape(value, [{'body': 'text'}], 'fixture')

    def test_url(self):
        https_url('https://github.com/Caffoot/Caffoot-Lite', 'fixture')
        for url in ('javascript:alert(1)', 'http://example.org', '//example.org',
                    'https://user:secret@example.org', 'https://example.org:bad',
                    'https://example.org\\path', 'https://example.org/a b'):
            with self.subTest(url=url), self.assertRaises(ContractError):
                https_url(url, 'fixture')

    def test_link_map(self):
        validate_shape({'historical21Guides': 'https://example.org/docs'}, 'link-map', 'fixture')
        for value in ({}, {'bad key': 'https://example.org'}, {'x': 'file:///data'}):
            with self.subTest(value=value), self.assertRaises(ContractError):
                validate_shape(value, 'link-map', 'fixture')


if __name__ == '__main__':
    unittest.main()
