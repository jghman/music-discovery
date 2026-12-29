"""Writes not-songs.json: tracks that are not music, for example interviews, skits and the tuning of instruments. They are never proposed.
A rule by title finds the candidates. KEEP contains real songs with such a title, checked by hand. A search by sound was not precise enough: it would remove real songs."""
import json, re, os
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
S = [json.loads(l.rstrip().rstrip(',')) for l in open(P + 'songs.json') if l.startswith('["')]
RULE = re.compile(r"\bskit\b|^interview\b|\binterview\s*(\(|$|with\b)|\binterview: |\(jingle\)|^ansage$|^crowd noise|^stage (banter|announcements?)|^tuning$|^sound ?check$|\bcommentary$|^speech$|^dialog(ue)?$", re.I)
KEEP = {('James Newton Howard', "Molly's Interview"), ('Christopher Lennertz', 'Late for Interview'), ('Keziah Jones', 'Speech'), ('七瀬光', 'DIALOGUE'), ('Wise Guys', 'Dialog'), ('Circle Takes the Square', 'Interview at the Ruins')}
SONGS = re.compile(r"\bsong\b|^bruces$|so worried|rude to an arab", re.I)  # the songs of Monty Python; the rest are spoken scenes
out = [s for s in S if RULE.search(s[1]) and (s[2], s[1]) not in KEEP or s[2] == '[dialogue]' or s[2].startswith('Monty Python') and not SONGS.search(s[1])]
json.dump([s[0] for s in out], open(P + 'not-songs.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': print(len(out)); print('\n'.join(f'{s[2]} – {s[1]}' for s in out))
