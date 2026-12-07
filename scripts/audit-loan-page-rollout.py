"""Compare the 13 rollout pages against the production baseline using only the standard library."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
from subprocess import check_output
import sys

PAGES = (
    'non-qm-loans.html', '1099-only-mortgage-texas.html', 'asset-depletion-mortgage-texas.html',
    'investor-loans.html', 'loans/jumbo.html', 'dscr-loan-austin-tx.html',
    'loans/conventional.html', 'loans/fha.html', 'loans/va.html', 'loans/refinance.html',
    'loans/investment.html', 'loans/construction.html', 'one-time-close-construction-loan-texas.html',
)
BLOCKS = {'p', 'li'}

def normalized(text):
    text = re.sub(r'\bwholesale\s+', '', text, flags=re.I)
    text = re.sub(r'(?:\s*·\s*)?Updated [A-Z][a-z]+ \d{1,2}, 20\d{2}', '', text)
    return ' '.join(text.split())

class Content(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.blocks = Counter()
        self.forms = {}
        self.links = Counter()
        self.stack = []
        self.form = None
        self.feed(source)
        for tag in self.stack.copy():
            self.handle_endtag(tag[0])

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag in BLOCKS:
            if tag == 'p' and self.stack and self.stack[-1][0] == 'p':
                self.handle_endtag('p')
            self.stack.append((tag, []))
        if tag == 'a' and 'href' in values:
            self.links[values['href']] += 1
        if tag == 'form':
            key = tuple(values.get(attr) for attr in ('name','id','method','action'))
            assert key not in self.forms, key
            self.form = self.forms[key] = Counter()
        if self.form is not None and tag in ('input','select','textarea','button') and 'name' in values:
            self.form[values['name']] += 1

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

    def handle_data(self, data):
        for _, parts in self.stack:
            parts.append(data)

    def handle_endtag(self, tag):
        if tag == 'form':
            self.form = None
        if tag in BLOCKS:
            for i in range(len(self.stack) - 1, -1, -1):
                name, parts = self.stack[i]
                if name == tag:
                    value = normalized(''.join(parts))
                    if value:
                        self.blocks[(tag, value)] += 1
                    del self.stack[i]
                    break

def main():
    base = sys.argv[1] if len(sys.argv) > 1 else '4313a06b'
    failed = False
    for name in PAGES:
        before = Content(check_output(['git', 'show', f'{base}:{name}'], text=True))
        current = Path(name).read_text()
        after = Content(current)
        lost = before.blocks - after.blocks
        absent_links = before.links - after.links
        if lost or absent_links or before.forms != after.forms or re.search(r'\bwholesale\b', current, re.I):
            failed = True
            print(f'{name}: FAIL', dict(lost), dict(absent_links), 'Form contracts match:', before.forms == after.forms)
        else:
            print(f'{name}: {sum(before.blocks.values())} paragraphs and bullets preserved, {len(before.forms)} form contracts preserved, original links retained')
    return 1 if failed else 0

if __name__ == '__main__':
    sys.exit(main())
