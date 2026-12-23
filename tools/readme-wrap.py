# Wraps the README's paragraphs that hold a line of more than 100 characters again. Tables, pictures and code are left
# alone; the words are kept, only the line breaks move, from the long line to the end of its paragraph.
#
#   python3 tools/readme-wrap.py            (DRY=1 only lists the paragraphs; README=<path> for another file)
import os, re, textwrap
p = os.environ.get('README', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'README.md'))
lines = open(p).read().split('\n')
start = re.compile(r'^(\s*)(- |\d+\. )')
indent = lambda l: len(l) - len(l.lstrip(' '))
def skip(l):
    return l.startswith('|') or l.startswith('<img') or 'docs/screenshots' in l or l.startswith('#') or l.startswith('```')
fenced, inside = set(), False
for i, l in enumerate(lines):
    if l.lstrip().startswith('```'):
        inside = not inside
        fenced.add(i)
    elif inside:
        fenced.add(i)
done, n, i = set(), 0, 0
out = list(lines)
spans = []
for i, l in enumerate(lines):
    if len(l) <= 100 or skip(l) or i in fenced or i in done:
        continue
    m = start.match(l)
    cont = indent(l) + len(m.group(2)) if m else indent(l)
    # From the long line to the end of its paragraph: the lines before it stay as they are.
    a = i
    b = i
    while b + 1 < len(lines) and lines[b + 1].strip() and not start.match(lines[b + 1]) and indent(lines[b + 1]) == cont and b + 1 not in fenced and not skip(lines[b + 1]):
        b += 1
    first = lines[a]
    mf = start.match(first)
    lead = first[:indent(first) + (len(mf.group(2)) if mf else 0)]
    words = ' '.join([first[len(lead):].strip()] + [x.strip() for x in lines[a + 1:b + 1]])
    wrapped = textwrap.wrap(words, width=100, initial_indent=lead, subsequent_indent=' ' * cont, break_long_words=False, break_on_hyphens=False)
    assert ' '.join(' '.join(wrapped).split()) == ' '.join((lead + words).split()), (a, b)
    spans.append((a, b, wrapped))
    for k in range(a, b + 1):
        done.add(k)
    n += 1
    print('paragraph at lines %d to %d: %d lines become %d' % (a + 1, b + 1, b - a + 1, len(wrapped)))
for a, b, wrapped in sorted(spans, reverse=True):
    out[a:b + 1] = wrapped
if os.environ.get('DRY') != '1':
    open(p, 'w').write('\n'.join(out))
left = [(i + 1, len(l)) for i, l in enumerate(out) if len(l) > 100 and not skip(l)]
print('paragraphs', n, 'dry' if os.environ.get('DRY') == '1' else 'written', '; lines over 100 left:', left)
