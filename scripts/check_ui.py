"""Read-only checks for application wording in templates and JavaScript."""
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TERMS = {word.lower(): word for word in
         'IPAM MFA VLAN LDAP SQLite IPv4 IPv6 DHCP DNS SMTP MAC WAN CPU RAM PDU USB IP'.split()}


def expected(text):
    def capitalise(match):
        word = match[0]
        if re.fullmatch(r'v[0-9]+|mm|vCPU', word):
            return word
        return TERMS.get(word.lower(), word[0].upper() + word[1:])
    return re.sub(r"[A-Za-z][A-Za-z0-9]*(?:['’][a-z]+)?", capitalise, text)


class Wording(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.errors = []
        self.review = []
        self.stack = []
        self.checked = 0
        self.line_base = 0

    def check(self, line, text):
        text = ' '.join(text.split())
        if not re.search('[a-zA-Z]', text):
            return
        location = f'{self.path}:{line}'
        if '{{' in text or '<' in text:
            self.review.append(location + ' dynamic label')
            return
        self.checked += 1
        if expected(text) != text:
            self.errors.append(f'{location}: {text!r} expected Title Case / terminology {expected(text)!r}')

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get('class') or '').split()
        active = (tag in 'h1 h2 h3 h4 h5 h6 th button label legend'.split()
                  or attrs.get('role') in ('tab', 'button', 'columnheader')
                  or bool(set(classes) & {'field-label','status-badge','nav-label','section-tab-control'}))
        if tag in ('span', 'strong', 'b') and self.stack and self.stack[-1][1]:
            active = not (attrs.get('aria-hidden') == 'true' or any('help' in c for c in classes))
        if 'brand-tagline-heading' in classes:
            active = False  # Marketing copy.
        if tag == 'input' and attrs.get('type') in ('submit','button'):
            self.check(self.line_base + self.getpos()[0], attrs.get('value',''))
        if tag not in 'input br hr img meta link source area col embed param track wbr'.split():
            self.stack.append((tag, active))

    def handle_endtag(self, tag):
        for i in reversed(range(len(self.stack))):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.stack and self.stack[-1][1]:
            # Consent statements and explanatory sentences are prose.
            if data.strip().endswith('.') and self.stack[-1][0] in ('label','span'):
                self.review.append(f'{self.path}:{self.line_base + self.getpos()[0]} sentence')
                return
            self.check(self.line_base + self.getpos()[0] + data[:len(data)-len(data.lstrip())].count('\n'), data)

    def javascript(self, source):
        output = subprocess.check_output(['node','--expose-internals',str(ROOT/'scripts/ui_strings.cjs')],
                                         input=source, text=True)
        for item in json.loads(output):
            line, text = item['line'], item['text']
            if item['kind'] == 'review':
                self.review.append(f'{self.path}:{line} {text}')
            elif item['kind'] == 'label':
                self.check(line, text)
            else:
                self.reset()
                self.stack.clear()
                self.line_base = line - 1
                self.feed(text)
                self.close()


if __name__ == '__main__':
    failures = []
    for path in sorted([ROOT/'inventory.html', ROOT/'setup.html', *(ROOT/'interface/screens').glob('*.html'),
                        *(ROOT/'interface').glob('*.js')]):
        audit = Wording(path.relative_to(ROOT))
        if path.suffix == '.js':
            audit.javascript(path.read_text())
        else:
            audit.feed(path.read_text())
            audit.close()
        failures.extend(audit.errors)
        print(f'{audit.path}: {audit.checked} checked, {len(audit.review)} unresolved')
        if '--review' in sys.argv:
            print(*audit.review, sep='\n')
    print(*failures, sep='\n')
    sys.exit(bool(failures))
