"""Reads corrections and measurements, and applies the accepted ones to songs.json.

1. python3 tools/feedback.py read FILE...      FILE: the table of the Google Form as .csv, or any text that contains the corrections.
   It prints which characteristics receive the most corrections, and writes proposals.csv.
2. Open proposals.csv. Write yes in the column "accept" where you agree. Lines from any other source can be added, for example a new measurement.
3. python3 tools/feedback.py apply proposals.csv
   It adds the accepted lines to corrections.json, and changes songs.json. Then run: node tools/random_lists.js

field: voice (0 no voice, 1 female, 2 male, 3 several), danceable, acoustic, aggressive, relaxed, electronic (0 to 100: the percentage of songs that have less of it),
tempo (beats per minute), year. Genre, country and other problems are only listed: a person must decide what to do."""
import csv, json, os, re, statistics as st, sys
from collections import defaultdict
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
COL = {'year': 3, 'acoustic': 6, 'electronic': 7, 'aggressive': 8, 'danceable': 9, 'relaxed': 10, 'tempo': 11}
RANK = ('danceable', 'acoustic', 'aggressive', 'relaxed', 'electronic')
HEAD = ['id', 'song', 'field', 'now', 'value', 'people', 'spread', 'source', 'accept']
songs = lambda: json.load(open(P + 'songs.json'))

def found(text):
    """All the corrections inside a text, also inside a .csv file where quotation marks are doubled."""
    dec = json.JSONDecoder()
    for t in (text, text.replace('""', '"')):
        out = []
        for m in re.finditer(r'\{"v":1,', t):
            try: out.append(dec.raw_decode(t, m.start())[0])
            except ValueError: pass
        if out: return out
    return []

def value(row, field):
    if field == 'voice': return 0 if row[4] < 50 else 1 if row[5] > 50 else 2
    return row[COL[field]] if field in COL else ''

def read(files):
    S = {r[0]: r for r in songs()}; got = defaultdict(list); names = {}; notes = []
    for f in files:
        for r in found(open(f, encoding='utf8').read()):
            i = r.get('id'); c = r.get('changes')
            if i not in S or not isinstance(c, dict): continue
            names[i] = f'{S[i][2]} - {S[i][1]}'
            for k, v in c.items():
                if isinstance(v, list) and len(v) == 2: got[i, k].append(v)
            if r.get('comment'): notes.append((names[i], str(r['comment'])[:300]))
    out = []
    for (i, k), L in got.items():
        new = [b for _, b in L]; spread = ''
        if k in RANK or k == 'year':
            new = [x for x in new if isinstance(x, (int, float)) and not isinstance(x, bool)]
            if not new: continue
            v = round(st.median(new)); spread = max(new) - min(new)
        elif k == 'tempo':
            v = max(set(map(str, new)), key=list(map(str, new)).count); t = S[i][11]; v = round(t / 2) if v == 'slower' else t * 2 if v == 'faster' else v
        else: v = max(new, key=new.count); spread = len(set(map(str, new))) - 1
        out.append([i, names[i], k, value(S[i], k), v, len(new), spread, 'listeners', ''])
    out.sort(key=lambda r: (-r[5], r[1]))
    with open('proposals.csv', 'w', newline='', encoding='utf8') as f: csv.writer(f).writerows([HEAD] + out)
    n = defaultdict(int)
    for r in out: n[r[2]] += r[5]
    print(f'{len(out)} proposals for {len(names)} songs, in proposals.csv')
    for k, c in sorted(n.items(), key=lambda x: -x[1]): print(f'{c:5d}  {k}')
    for s, t in notes: print(f'  "{t}" ({s})')

def apply(file):
    S = songs(); at = {r[0]: r for r in S}; path = P + 'corrections.json'; C = json.load(open(path)) if os.path.exists(path) else {}
    order = {k: sorted(r[COL[k]] for r in S if r[COL[k]] >= 0) for k in RANK}; n = 0
    for r in csv.DictReader(open(file, encoding='utf8')):
        if r['accept'].strip().lower() != 'yes': continue
        i, k = r['id'], r['field']; row = at.get(i)
        if row is None or k != 'voice' and k not in COL: print('by hand:', r['song'], '|', k, '|', r['value']); continue
        v = round(float(r['value'])); top = {'voice': 3, 'year': 2100, 'tempo': 400}.get(k, 100); low = {'year': 1900, 'tempo': 30}.get(k, 0)
        if not low <= v <= top: print('not possible:', r['song'], '|', k, '|', v); continue
        if k == 'voice': row[4] = 0 if v == 0 else 100; row[5] = [row[5], 100, 0, 50][v]
        elif k in RANK: o = order[k]; row[COL[k]] = o[min(len(o) - 1, int(v / 100 * len(o)))]
        else: row[COL[k]] = v
        C.setdefault(i, {})[k] = [v, r['source'] or 'unknown']; n += 1
    dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    open(P + 'songs.json', 'w', encoding='utf8').write('[\n' + ',\n'.join(map(dump, S)) + '\n]\n')
    open(path, 'w', encoding='utf8').write(json.dumps(C, ensure_ascii=False, indent=0, sort_keys=True))
    print(n, 'values changed. Now run: node tools/random_lists.js')

if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] in ('read', 'apply'): read(sys.argv[2:]) if sys.argv[1] == 'read' else apply(sys.argv[2])
    else: print(__doc__)
