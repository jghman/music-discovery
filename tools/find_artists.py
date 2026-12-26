#!/usr/bin/env python3
"""Asks MusicBrainz for the country, the type and the genre tags of each artist. No key is needed.

    python3 tools/find_artists.py            all artists, about five minutes
    python3 tools/find_artists.py --test     only the first 100, to see that it works

It asks for 50 artists at a time and waits between requests, as MusicBrainz requires.
You can stop it with Ctrl+C and start it again: it continues where it stopped.
The result is data/artists.json. Core data: CC0. Tags: CC BY-NC-SA 3.0, MusicBrainz contributors.
"""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS, OUT = os.path.join(HERE, 'data', 'artist-ids.json'), os.path.join(HERE, 'data', 'artists.json')
ROOT = os.environ.get('MB_ROOT', 'https://musicbrainz.org/ws/2')
WAIT, SIZE = float(os.environ.get('MB_WAIT', 1.5)), 50
AGENT = 'music-discovery-demo/1.0 ( https://github.com/jghman/music-discovery )'


def ask(url):
    for k in range(6):
        time.sleep(WAIT * (1 if not k else 4 * k))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'application/json'}), timeout=40) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code not in (429, 500, 502, 503, 504):
                sys.exit(f'MusicBrainz refused the request (error {e.code}). Please send this line to Claude.')
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
            if 'CERTIFICATE' in str(e):
                sys.exit('Python cannot check the certificate. Open the folder of Python in Applications, run "Install Certificates.command", and try again.')
        print('  MusicBrainz is busy, I wait a moment.')
    sys.exit('MusicBrainz does not answer. Everything found so far is saved. Try again later.')


def short(a):
    tags = sorted(a.get('tags') or [], key=lambda t: -(t.get('count') or 0))
    return {'n': a.get('name', ''), 'c': a.get('country') or ((a.get('area') or {}).get('iso-3166-1-codes') or [''])[0], 'a': (a.get('area') or {}).get('name', ''),
            'k': a.get('type') or '', 'b': ((a.get('life-span') or {}).get('begin') or '')[:4], 't': [t['name'] for t in tags if (t.get('count') or 0) > 0][:8]}


def save(done):
    with open(OUT + '.tmp', 'w', encoding='utf8') as f:
        json.dump(done, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(OUT + '.tmp', OUT)


def main():
    ids = json.load(open(IDS))
    if '--test' in sys.argv:
        ids = ids[:100]
    done = json.load(open(OUT, encoding='utf8')) if os.path.exists(OUT) else {}
    left = [i for i in ids if i not in done]
    print(f'{len(ids)} artists, {len(ids) - len(left)} already done.')
    try:
        missing = []
        for k in range(0, len(left), SIZE):
            part = left[k:k + SIZE]
            q = urllib.parse.urlencode({'query': 'arid:(' + ' OR '.join(part) + ')', 'limit': 100, 'fmt': 'json'})
            found = {a['id']: short(a) for a in (ask(f'{ROOT}/artist?{q}') or {}).get('artists', [])}
            done.update({i: found[i] for i in part if i in found})
            missing += [i for i in part if i not in found]
            save(done)
            print(f'  {min(k + SIZE, len(left))} of {len(left)}')
        if missing:
            print(f'{len(missing)} artists have a new identifier. I ask for them one by one.')
        for k, i in enumerate(missing):  # an artist that was merged into another one answers under the new identifier
            a = ask(f'{ROOT}/artist/{i}?inc=tags&fmt=json')
            done[i] = short(a) if a else {'n': '', 'c': '', 'a': '', 'k': '', 'b': '', 't': []}
            if k % 20 == 19:
                save(done)
                print(f'  {k + 1} of {len(missing)}')
        save(done)
    except KeyboardInterrupt:
        save(done)
        print('\nStopped. Start the script again to continue.')
        return
    here = [done[i] for i in ids if i in done]
    print(f'Finished: {len(here)} artists, {sum(bool(a["c"]) for a in here)} with a country, {sum(bool(a["t"]) for a in here)} with genre tags.')


if __name__ == '__main__':
    main()
