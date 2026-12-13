"""Read-only checks for application wording in templates and JavaScript."""
from collections import Counter
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
TERMS = {word.lower(): word for word in
         'IPAM MFA VLAN LDAP SQLite IPv4 IPv6 DHCP DNS SMTP MAC WAN CPU RAM PDU USB IP JSON PoE URL API IT VM SSD HDD NVMe RAID VLANs IDs CSV HTTPS CIDR GB MB TB'.split()}


def expected(text):
    def capitalise(match):
        word = match[0]
        if re.fullmatch(r'v[0-9]+|mm|vCPUs?', word):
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
        self.slots = {}
        self.template = None

    def check(self, line, text):
        text = ' '.join(text.split())
        if not re.search('[a-zA-Z]', text):
            return
        location = f'{self.path}:{line}'
        if '{{' in text:
            if self.template:
                for index in re.findall(r'{{slot:(\d+)}}', text):
                    self.slots.setdefault(self.template, set()).add(int(index))
            self.review.append(f'{location} rendered slot {self.template or "inline"} {text!r}')
            text = ' '.join(re.sub(r'\{\{[^}]+}}', ' ', text).split())
            if not re.search('[a-zA-Z]', text):
                return
        if '<' in text:
            self.review.append(location + ' markup expression')
            return
        self.checked += 1
        if expected(text) != text:
            self.errors.append(f'{location}: {text!r} expected Title Case / terminology {expected(text)!r}')

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = (attrs.get('class') or '').split()
        active = (tag in 'h1 h2 h3 h4 h5 h6 th button label legend summary option'.split()
                  or attrs.get('role') in ('tab', 'button', 'columnheader')
                  or bool(set(classes) & {'field-label','status-badge','nav-label','section-tab-control','form-section-heading','form-label'}))
        if tag == 'b' and any('security-band' in entry[2] for entry in self.stack):
            active = True
        if tag in ('span', 'strong', 'b') and self.stack and self.stack[-1][1]:
            active = not (attrs.get('aria-hidden') == 'true' or any(c.endswith('-help') for c in classes))
        if active and ('rack-small' in classes or
                       (self.stack and 'form-label' in self.stack[-1][2] and 'font-normal' in classes)):
            self.review.append(f'{self.path}:{self.line_base + self.getpos()[0]} supporting text {classes}')
            active = False
        if 'brand-tagline-heading' in classes:
            active = False  # Marketing copy.
        if tag == 'input' and attrs.get('type') in ('submit','button'):
            self.check(self.line_base + self.getpos()[0], attrs.get('value',''))
        if tag not in 'input br hr img meta link source area col embed param track wbr'.split():
            self.stack.append((tag, active, classes))

    def handle_endtag(self, tag):
        for i in reversed(range(len(self.stack))):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if self.stack and self.stack[-1][1]:
            # Consent statements and explanatory sentences are prose.
            if data.strip().endswith('.') and self.stack[-1][0] in ('label','span'):
                self.review.append(f'{self.path}:{self.line_base + self.getpos()[0]} statement {data.strip()!r}')
                return
            self.check(self.line_base + self.getpos()[0] + data[:len(data)-len(data.lstrip())].count('\n'), data)

    def templates(self, source):
        # Templates can end in the middle of a quoted attribute. Parsing
        # adjacent fragments together loses the next template's opening tags.
        offset = 0
        for fragment in source.split('<!-- /interface-template -->'):
            self.reset()
            self.stack.clear()
            name = re.search(r'<!-- interface-template:([^ ]+) -->', fragment)
            self.template = name[1] if name else None
            self.line_base = offset
            self.feed(fragment)
            self.close()
            offset += fragment.count('\n')

    def javascript(self, source, slots=None):
        output = subprocess.check_output(['node','--expose-internals',str(ROOT/'scripts/ui_strings.cjs')],
                                         input=json.dumps(dict(source=source, slots=slots or {})), text=True)
        self.template = None
        for item in json.loads(output):
            line, text = item['line'], item['text']
            if item['kind'] == 'review':
                self.review.append(f'{self.path}:{line} {text}')
            elif item['kind'] == 'label':
                self.check(line, unescape(text))
            else:
                self.reset()
                self.stack.clear()
                self.line_base = line - 1
                self.feed(text)
                self.close()


def classification(item):
    detail = item.split(' ', 1)[1]
    if detail.startswith('DOM text destination'):
        if re.search(r'feedback|hint|error|help|warning|validation|message|intro', detail, re.I):
            return 'feedback or prose destination'
        return 'DOM destination to review'
    return detail.split(' ', 1)[0]


def scan():
    failures = []
    counts = Counter()
    slots = {}
    total = 0
    templates = [ROOT/'inventory.html', ROOT/'setup.html', *sorted((ROOT/'interface/screens').glob('*.html'))]
    for path in [*templates, *sorted((ROOT/'interface').glob('*.js'))]:
        audit = Wording(path.relative_to(ROOT))
        if path.suffix == '.js':
            audit.javascript(path.read_text(), slots)
        else:
            audit.templates(path.read_text())
            slots.update({key: sorted(indices) for key, indices in audit.slots.items()})
        failures.extend(audit.errors)
        total += audit.checked
        counts.update(map(classification, audit.review))
        if '--review' in sys.argv:
            for entry in audit.review:
                print(f'[{classification(entry)}] {entry}')
    if not total or not slots:
        failures.append('Missing application wording coverage')
    print(f'{total} source checks. Review inventory (not passes): {dict(counts)}')
    return failures


def rendered(samples):
    failures = []
    for location, text in samples:
        text = ' '.join(text.split())
        if not text or text != expected(text):
            failures.append(f'{location}: {text!r} expected visible Title Case / terminology {expected(text)!r}')
    return failures


if __name__ == '__main__':
    failures = rendered(json.load(sys.stdin)) if '--rendered' in sys.argv else scan()
    print(*failures, sep='\n')
    sys.exit(bool(failures))
