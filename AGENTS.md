# Guide for AI assistants

Read this file before you change anything. `README.md` describes the project for people, and lists all the files.

## The goal

The page discovers the niche that a listener looks for, even when the listener cannot describe it. It must find **new** songs. Swipe and Map are the main features. Playlist and Characteristics are secondary. This is a prototype for a demo.

## Rules that must not be broken

1. **`main` is the public page.** GitHub publishes it at <https://jghman.github.io/music-discovery/> about one minute after each push. Work in a branch and open a pull request, except if the owner of the repository (jghman) says otherwise.
2. **No secrets.** The repository is public. Never add `youtube-key.txt`, a key, a password or a token, and never print them. No personal data either. The Spotify **Client ID** in `spotify.js` is public and may be there. The **Client Secret** is not needed and must never be there.
3. **No server and no build step.** Everything runs in the browser, with plain JavaScript and without libraries. No artificial intelligence model is called.
4. **Do not write generated files by hand:** `songs.json`, `labels.json`, `random.json`, `map.json`, `lengths.json`, `deck.json`, `not-songs.json` (`tools/find_not_songs.py`). All lists of songs have the same order as `songs.json`. After a change of `songs.json`, `labels.json` or a distance in `engine.js`, run `node tools/random_lists.js`. The original files for `songs.json` and `labels.json` are not here: ask the owner.

## Decisions of the owner

Do not reverse these without asking.

- **No averages of tastes.** Somebody who likes both ends of a scale must not receive the middle.
- **The map gives no advantage.** The directions of an open map do not count as evidence of what matters to the listener.
- **Key and sound are not reasons in the swipe.** Nobody looks for a key without knowing it, and "sound" says nothing to the listener. They stay in the map and in the playlist mode.
- **One song at a time**, and the listener decides when to go on.
- **Undo is small**, below the card, and not between "no" and "yes".
- **No advertisements before a song.** Therefore the clips come from Deezer, and YouTube is only a fallback.
- **Do not exclude the artists that the listener already knows**, and do not keep profiles of users.
- Texts on the page: simple English, short sentences, no slang, and only true statements. An estimate is called an estimate.

## Structure

| File | Role |
| --- | --- |
| `engine.js` | `makeEngine(rows, ready, labels)`: codes, distances, playlist analysis (`detect`, `recommend`) |
| `taste.js` | `makeTaste(E)`: `learn(yes, no)`, `next(...)`, `harvest(...)`, `tastes(model)` (the tastes for the final page), `expect(...)`, `parts(list)`. The swipe algorithm |
| `map.js` | Geometry and drawing of the map |
| `deezer.js` | Search of clips. `listen(c)` corrects the start and the loudness of a clip in the memory of the browser, and marks a clip without sound (`silent`). Clips are never stored |
| `spotify.js` | Saves a playlist in the Spotify account of the user, with the sign-in for browser apps (PKCE) |
| `feedback.js` | Sends corrections of listeners to a Google Form, or opens a prepared text on GitHub. `tools/feedback.py` reads and applies them |
| `index.html` | Page, styles and all the interface code. State: `st` playlist, `sw` swipe, `mp` map, `sm` map in the swipe, `wi` characteristics |

The 14 characteristics have fixed numbers: 0 year, 1 voice, 2 type of voice, 3 acoustic, 4 electronic, 5 aggressive, 6 danceable, 7 relaxed, 8 tempo, 9 key, 10 major or minor, 11 sound, 12 genre, 13 country. In a row of `songs.json` the columns are different: 3 year, 4 to 10 voice to relaxed, 11 tempo, 12 key, 13 major or minor, 14 sound.

All the scripts share one global scope. Before you add a global name to `index.html`, check that it does not exist in the other files.

## Before you publish

1. See the page: `python3 -m http.server 8000`, then <http://localhost:8000>.
2. Run the tests: `pip install playwright && playwright install chromium`, then `python3 tests/run.py`, or for example `python3 tests/run.py swipe map`. They take about 7 minutes and imitate Deezer and YouTube. `discovery` contains random answers: if it fails once, run it again.
3. If you change `taste.js`, a good idea is not enough: measure it. Copy the present file, and compare on the same listeners:

```
git show main:taste.js > /tmp/before.js
node experiments/listeners.js before /tmp/before.js random 100
node experiments/listeners.js new taste.js random 100
python3 experiments/compare.py random before new
node experiments/two_regions.js taste.js
```

A difference below twice its uncertainty is not a result. Choose with some listeners and confirm with others (`FROM=1000`). Look also at the variety and at listeners with two regions, because a better fit can hide that the app stays in one corner.

## Known weak points

- A niche inside a genre is hard to find without a choice of the kind of music, for example epic film music.
- A second, very different taste is found in 40 swipes for about 6 of 10 simulated listeners (`experiments/two_regions.js`).
- Rare tastes and tastes with three characteristics need many answers.
- The voice was corrected with `tools/voice/voice.py`. In a test with hidden artists, 98% of the songs by singers are recognised as sung, and the type of voice is right for 88% of the women and 98% of the men. An instrumental song by a singer is usually marked as sung, unless its title says it. Electronic music and jazz are less reliable.
- The newest songs are from 2014.
- The year can be the year of a new edition. The lyrics are not in the data.
