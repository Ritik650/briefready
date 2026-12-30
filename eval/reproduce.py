"""Re-draw the audit sample, recount it, and write posts.json for run.ts.
Usage: python reproduce.py upwork-jobs.csv        (counts)
       python reproduce.py upwork-jobs.csv 9      (also prints post 9)
Data: kaggle.com/datasets/asaniczka/upwork-job-postings-dataset-2024-50k-records"""
import csv, html, json, random, re, sys
csv.field_size_limit(10**9)
SITE = r'\b(web ?site|web-site|landing page|web ?page|online store|e-?commerce (?:site|store)|shopify store)s?\b'
BUILD = r'\b(build|building|built|create|creat(?:ion|ing)|design(?:er|ing)?|re-?design|develop(?:er|ment|ing)?|make|making|need(?:ed)?|new|set ?up|revamp|rebuild|launch)\b'
OTHER = (r'\b(seo|content writ|copywrit|writer|blog|scrap|data entry|virtual assistant|market(?:er|ing)|ads?\b|traffic|backlink|link building|translat|proofread|test(?:er|ing)|audit|bug|fix|maintenance|maintain|support|host|migrat|speed|transfer|update|edit|video|photo|logo|sales|recruit|teacher|tutor|review|research|list|lead|email|qa\b|security|malware|plugin|integrat|api|chat ?bot|full[- ]?time|long[- ]?term|ongoing|part[- ]?time|manager|consult)')
WEB = {'Web Design', 'Ecommerce Website Development', 'Full Stack Development', 'Front-End Development', 'CMS Development', 'Back-End Development'}
has = lambda p, t: re.search(p, t, re.I)

def clean(d):
    d = html.unescape(d)
    cat = re.search(r'Category\s*:\s*(.*?)(?:Skills\s*:|Country\s*:|Location Requirement|click to apply|$)', d, re.S)
    d = re.sub(r'(?:Hourly Range\s*:.*?|Budget\s*:\s*\$?[\d,\.]+\s*)?Posted On\s*:.*$', '', d, flags=re.S)
    d = re.sub(r'<[^>]+>', '', re.sub(r'<br\s*/?>', '\n', d))
    return d.replace('\xa0', ' ').strip(), cat.group(1).strip() if cat else ''

seen, pool = set(), []
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8', errors='replace')):
    text, cat = clean(r['description']); title = html.unescape(r['title']).strip()
    key = (title.lower(), text[:200].lower())
    if key in seen: continue
    seen.add(key)
    if text and cat in WEB and has(SITE, title) and has(BUILD, title) and not has(OTHER, title):
        pool.append((html.unescape(r['link']).split('?')[0], title, text))
pool.sort(key=lambda p: p[0]); random.Random(2026).shuffle(pool)

audit = list(csv.DictReader(open('audit_127_posts.csv', encoding='utf-8-sig')))
used = [a for a in audit if a['used'] == 'yes']
T = [title + ' . ' + text for _, title, text in pool]
print('website requests:', len(pool), '| same sample:', all(a['link'] == p[0] for a, p in zip(audit, pool)), '| used:', len(used))
COLS = ['pages', 'functions', 'content', 'deadline', 'definition_of_done']
for c in COLS: print(f'  {c:20s}', sum(a[c] == 'yes' for a in used))
n = [int(a['settled_of_5']) for a in used]; long = [int(a['settled_of_5']) for a in used if int(a['words']) >= 100]
print('  all five:', n.count(5), '| none:', n.count(0), '| average:', sum(n) / len(n), '| open in posts of 100+ words:', round(5 - sum(long) / len(long), 1))

VAGUE = {  # searched in all website requests
 'user-friendly, easy to use': r'user[- ]?friendly|easy[- ]to[- ](?:use|navigate)',
 'visually appealing, attractive': r'visually (?:appealing|stunning|captivating|attractive|pleasing)|attractive|eye[- ]catching|good[- ]looking|look(?:s|ing)? (?:good|great|nice)|beautiful|stunning',
 'seamless, intuitive': r'\bseamless(?:ly)?\b|\bintuitive\b|\bsmooth\b', 'simple, basic': r'\bsimpl(?:e|y|istic)\b|\bbasic\b|\bstraight ?forward\b', 'modern': r'\bmodern\w*',
 'unique, creative': r'\bunique\b|\bcreative\b|\bstand(?:s)? out\b', 'engaging, dynamic': r'\bengaging\b|\bdynamic\b|\bcaptivating\b|\bcompelling\b',
 'ASAP, quick, urgent, soon': r'\basap\b|\burgent(?:ly)?\b|\bquick(?:ly)?\b(?! (?:question|call|chat|learner))|\bright away\b|\bimmediately\b|\bsoon\b|\bfast turn\w*|\bquick turn\w*|\btight deadline\w*|\bpromptly\b|\bswiftly\b',
 'high-quality': r'high[- ]quality|top[- ]quality|top[- ]notch', 'professional (look)': r'(?<!wordpress )(?<!skilled )(?<!experienced )\bprofessional(?:ly)?[- ](?:look\w*|website|web ?site|site|design\w*|landing|and|online|store|page|feel|image)',
 'similar to, like this': r'\bsimilar to\b|\blike th(?:is|ese|at)\b|\bin the style of\b|\bsomething like\b|\bsame style\b', 'clean, sleek': r'\bclean\b|\bsleek\b|\bminimal\w*'}
for k, p in VAGUE.items(): print(f'  {k:32s}{100 * sum(bool(has(p, t)) for t in T) / len(T):5.1f}%')
print('  any of these: %.1f%%' % (100 * sum(any(has(p, t) for p in VAGUE.values()) for t in T) / len(T)))

N = r'(?:\d+|one|two|three|four|five|six|seven|eight|ten|a|a few|couple of)'
TIME = rf'(?:{N}|\d+\s*(?:-|to|–)\s*\d+)\s*[- ]?(?:business |working )?(?:hour|hr|day|week|wk|month)|by (?:tomorrow|today|\w+day|end of|the end of|the \d|mid|early|late)|(?:jan|feb|mar|apr|may|june|july|dec)[a-z]*\.? \d|\d{{1,2}}(?:st|nd|rd|th)|today|tomorrow|this week|next week|next month|weekend|tonight|no deadlines'
d = [t for t in T if has(r'\bdeadlines?\b', t)]; print('mention a deadline:', len(d), '| never say when:', sum(not has(TIME, t) for t in d))

num = r'(?:\d+|one|two|three|four|five|six|seven|eight|ten|a|a few|couple of)'
CUES = {'deadline': rf'\b(?:within|under|less than|in|by|max(?:imum)?(?: of)?|total of|take|duration\s*:?|timeline\s*:?)\b[^.]{{0,40}}?\b{num}\s*(?:-|to|–)?\s*\d*\s*(?:hour|day|week|month)s?\b|\bby (?:tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end of|the end of|(?:jan|feb|mar|apr|dec|nov)\w*)|\b(?:jan|feb|mar|apr|dec)\w*\s+\d{{1,2}}(?:st|nd|rd|th)?\b|\b\d{{1,2}}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan|feb|mar|apr|dec)\w*|\b\d+\s*(?:-|to|–)\s*\d+\s*(?:day|week|month)s?\b|\b\d+\s*(?:day|week)s?\b',
        'pages': rf'\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single)[ -]?(?:-|to|–)?\s*\d*\s*(?:\w+\s){{0,2}}(?:page|screen)r?s?\b|landing page|home ?page|about (?:us )?page|pages? ?(?:include|:|are|such as)|one[- ]pager?'}
for c, p in CUES.items():
    said = [a for a in used if a[c] == 'yes']; print(f'keyword search alone finds {sum(bool(has(p, T[int(a["no"]) - 1])) for a in said)} of {len(said)} stated: {c}')

spans = {}
for r in csv.DictReader(open('phrase_positions.csv')): spans.setdefault(int(r['no']), {})[r['decision']] = [int(r['start']), int(r['end'])]
# The second sample: posts 1001 to 1059 of the same shuffled list, labelled in Round 2 before the app read them.
for r in csv.DictReader(open('second_positions.csv')): spans.setdefault(int(r['no']), {})[r['decision']] = [int(r['start']), int(r['end'])]
# The third sample: posts 1201 to 1267, labelled and committed before the final Round 2 version read them.
for r in csv.DictReader(open('third_positions.csv')): spans.setdefault(int(r['no']), {})[r['decision']] = [int(r['start']), int(r['end'])]
# The fourth sample: posts 1301 to 1369, labelled and committed after the client link and the later messages were built.
for r in csv.DictReader(open('fourth_positions.csv')): spans.setdefault(int(r['no']), {})[r['decision']] = [int(r['start']), int(r['end'])]
more = [a for f in ('second_audit.csv', 'third_audit.csv', 'fourth_audit.csv') for a in csv.DictReader(open(f)) if a['used'] == 'yes']
both = [int(a['no']) for a in used + more]
json.dump([{'no': n, 'text': T[n - 1], 'stated': spans.get(n, {})} for n in both], open('posts.json', 'w'))
if len(sys.argv) > 2: print('\n' + '\n'.join(pool[int(sys.argv[2]) - 1]))
