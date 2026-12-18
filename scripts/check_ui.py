"""Read-only checks for application wording in templates and JavaScript."""
import ast
from collections import Counter
import io
from html import unescape
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
import sys
import tokenize

ROOT = Path(__file__).resolve().parents[1]
TERMS = {word.lower(): word for word in
         'IPAM MFA VLAN LDAP SQLite IPv4 IPv6 DHCP DNS SMTP MAC WAN CPU RAM PDU USB IP JSON PoE URL API IT VM SSD HDD NVMe RAID VLANs IDs CSV HTTPS CIDR GB MB TB'.split()}


def expected(text):
    def capitalise(match):
        word = match[0]
        if re.fullmatch(r'v[0-9]+|mm|vCPUs?', word):
            return word
        return TERMS.get(word.lower(), word[0].upper() + word[1:])
    return re.sub(r"\bDraw\.io\b|[A-Za-z][A-Za-z0-9]*(?:['’][a-z]+)?",
                  lambda match: 'Draw.io' if match[0].lower() == 'draw.io' else capitalise(match),
                  text, flags=re.IGNORECASE)


DEVELOPMENT_WORDS = re.compile(r"\b(?:TODO|FIXME|HACK|prototype|temporary development|(?:batch|phase|stage|milestone)[ -]?\d+[a-z]?)\b", re.I)
DEVELOPMENT_NAME = re.compile(r"(?:^|[_-])(?:batch|phase|stage|milestone|temp|tmp)[_-]?\d+|^temp[A-Z]|^tmp[A-Z]|^newFeature$")
KEBAB_NAME = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")


def python_review(path, source):
    """Find naming and comment review items without changing saved data."""
    findings = []
    for node in ast.walk(ast.parse(source)):
        name = None
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            name = node.name
        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Store):
            name = node.id
        elif isinstance(node, ast.arg):
            name = node.arg
        # '_' discards a value; the HTTP server's do_METHOD hooks are
        # prescribed by Python's BaseHTTPRequestHandler interface.
        protocol_hook = (isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
                         and str(path) == "backend/server.py"
                         and name in {"do_GET", "do_POST", "do_HEAD", "do_OPTIONS"})
        if name and name != "_" and not protocol_hook:
            pattern = (r"[A-Z][A-Za-z0-9]*" if isinstance(node, ast.ClassDef)
                       else r"_*(?:[a-z][a-z0-9_]*|[A-Z][A-Z0-9_]*)_*")
            if DEVELOPMENT_NAME.search(name) or not re.fullmatch(pattern, name):
                findings.append(f"{path}:{node.lineno} identifier {name!r}; check naming and compatibility")
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            doc = ast.get_docstring(node, clean=False)
            if doc and DEVELOPMENT_WORDS.search(doc):
                findings.append(f"{path}:{getattr(node, 'lineno', 1)} docstring; check development wording")
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT and DEVELOPMENT_WORDS.search(token.string):
            findings.append(f"{path}:{token.start[0]} comment; check development wording")
    return findings


def function_index_findings(root, javascript_definitions):
    """Check the current complete index against actual first-party definitions."""
    index = (root / "docs/technical-details/Function-Index.md").read_text(encoding="utf-8")
    scope = index.partition("## Scope And How To Read This Reference")[2]
    pin = re.search(r"/tree/([a-f0-9]{40})\)", scope)
    modules = scope.partition("## Runtime Modules")[2].partition("## HTML Action Attributes")[0]
    if not pin or not modules:
        return ["Function Index: missing complete source snapshot"]
    revision = pin[1]
    headers = re.findall(r"^## ((?:backend|interface)/[^\n]+)$", modules, re.M)
    files = {path.relative_to(root).as_posix(): path for path in
             [*sorted((root / "backend").glob("*.py")), *sorted((root / "interface").glob("*.js"))]}
    failures = []
    if Counter(headers) != Counter(files.keys()):
        failures.append(f"Function Index: missing or extra runtime files: {sorted(set(files) ^ set(headers))}")
    rows = {}
    pattern = re.compile(r"^- \[(.*?) · (\d+):(\d+)\]\(https://github\.com/Caffoot/Caffoot-Lite/blob/([a-f0-9]{40})/([^#)]+)#L(\d+)\)", re.M)
    for label, line, column, sha, name, anchor in pattern.findall(modules):
        line, column = int(line), int(column)
        if sha != revision or int(anchor) != line:
            failures.append(f"Function Index: inconsistent source link {name}:{line}")
        rows.setdefault(name, []).append((line, column, label))
    if set(rows) - set(files):
        failures.append("Function Index: definitions reference unknown runtime files")
    for name, path in files.items():
        source = path.read_text(encoding="utf-8")
        lines = source.splitlines()
        entries = rows.get(name, [])
        positions = [(line, col) for line, col, _ in entries]
        if len(set(positions)) != len(positions):
            failures.append(f"Function Index: duplicate positions in {name}")
        if any(line < 1 or line > len(lines) or col < 1 or col > len(lines[line-1]) + 1
               for line, col in positions):
            failures.append(f"Function Index: invalid definition location in {name}")
        if path.suffix == ".py":
            expected = Counter((node.lineno, node.col_offset + 1, node.name) for node in ast.walk(ast.parse(source))
                               if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)))
            if Counter(entries) != expected:
                failures.append(f"Function Index: Python definition names or positions differ in {name}")
        else:
            definitions = javascript_definitions.get(name)
            if definitions is None or len(entries) != len(definitions):
                failures.append(f"Function Index: JavaScript definition count differs in {name}")
            else:
                actual_positions = Counter((line, column) for line, column, _ in definitions)
                if Counter(positions) != actual_positions:
                    failures.append(f"Function Index: JavaScript definition positions differ in {name}")
                if any(label and not any(line == location and label == entry for location, _, entry in entries)
                       for line, _, label in definitions):
                    failures.append(f"Function Index: named JavaScript declarations differ in {name}")
    return failures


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
        self.definitions = []
        self.standards_review = []
        self.naming_errors = []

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
        for attribute in ('id', 'data-action'):
            value = attrs.get(attribute) or ''
            if value and '{{' not in value and not KEBAB_NAME.fullmatch(value):
                self.naming_errors.append(f'{self.path}:{self.line_base + self.getpos()[0]} {attribute} {value!r}; use lowercase hyphen-separated hooks')
        for value in classes:
            # Utility classes have syntax of their own; inspect ordinary names.
            if re.fullmatch(r'[a-zA-Z][a-zA-Z0-9_-]*', value) and not KEBAB_NAME.fullmatch(value):
                self.naming_errors.append(f'{self.path}:{self.line_base + self.getpos()[0]} CSS class {value!r}; use lowercase hyphen-separated component names')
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

    def javascript(self, source, slots=None, *, standards=False):
        output = subprocess.check_output(['node','--expose-internals',str(ROOT/'scripts/ui-strings.cjs')],
                                         input=json.dumps(dict(source=source, slots=slots or {}, standards=standards)), text=True)
        self.template = None
        for item in json.loads(output):
            line, text = item['line'], item['text']
            if item['kind'] == 'review':
                self.review.append(f'{self.path}:{line} {text}')
            elif item['kind'] == 'label':
                self.check(line, unescape(text))
            elif item['kind'] == 'definition':
                self.definitions.append((line, item['column'], text))
            elif item['kind'] == 'identifier':
                if DEVELOPMENT_NAME.search(text) or not re.fullmatch(r"(?:[a-z_$][A-Za-z0-9$]*|[A-Z][A-Z0-9_]*|[A-Z][A-Za-z0-9]*)", text):
                    self.naming_errors.append(f'{self.path}:{line} identifier {text!r}; use descriptive language-specific names')
            elif item['kind'] == 'comment':
                if DEVELOPMENT_WORDS.search(text):
                    self.standards_review.append(f'{self.path}:{line} comment; check development wording')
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
    javascript_definitions = {}
    standards_review = []
    templates = [ROOT/'inventory.html', ROOT/'setup.html', *sorted((ROOT/'interface/screens').glob('*.html'))]
    for path in [*templates, *sorted((ROOT/'interface').glob('*.js'))]:
        audit = Wording(path.relative_to(ROOT))
        if path.suffix == '.js':
            audit.javascript(path.read_text(encoding='utf-8'), slots, standards=True)
            javascript_definitions[path.relative_to(ROOT).as_posix()] = audit.definitions
        else:
            audit.templates(path.read_text())
            slots.update({key: sorted(indices) for key, indices in audit.slots.items()})
        failures.extend(audit.errors)
        failures.extend(audit.naming_errors)
        standards_review.extend(audit.standards_review)
        total += audit.checked
        counts.update(map(classification, audit.review))
        if '--review' in sys.argv:
            for entry in audit.review:
                print(f'[{classification(entry)}] {entry}')
    for path in sorted((ROOT/'backend').glob('*.py')):
        for finding in python_review(path.relative_to(ROOT), path.read_text(encoding='utf-8')):
            if ' identifier ' in finding:
                failures.append(finding)
            else:
                standards_review.append(finding)
    for path in sorted((ROOT/'interface/styles').glob('*.css')):
        source = path.read_text(encoding='utf-8')
        for comment in re.finditer(r'/\*[\s\S]*?\*/', source):
            if DEVELOPMENT_WORDS.search(comment[0]):
                standards_review.append(f'{path.relative_to(ROOT)}:{source.count(chr(10), 0, comment.start()) + 1} comment; check development wording')
    failures.extend(function_index_findings(ROOT, javascript_definitions))
    if '--review' in sys.argv:
        for entry in sorted(set(standards_review)):
            print('[standards review, not a pass]', entry)
    print(f'{len(set(standards_review))} source naming/comment classifications require review.')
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
