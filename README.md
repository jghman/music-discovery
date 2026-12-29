# What unites your songs?

A web page to discover music that you do not know yet, among 50,163 songs. It offers four ways to search:

1. **Swipe:** say yes or no to songs, which are random at first. The page discovers which characteristics matter to you, shows them, and makes a playlist. If you already have an idea, you can choose one kind of music first, for example film music.
2. **Map:** choose one, two or three characteristics. Each one is a direction of the map, and every song is a point that can be played. A sidebar filters by any characteristic. A playlist can be shown on the map, and the swipe mode can show its way on it. Then the directions of the map lead the search: the app tries all the regions, and stays where the answers are yes.

Two smaller entries complete them:

3. **Playlist:** paste songs that you like. The page finds what unites them and recommends similar songs. When the songs form two groups that are far apart, the page first looks for what they share, and recommends songs of any kind that have it. If they share nothing, each group has its own recommendations.
4. **Characteristics:** choose the genre, the country, the tempo, the year, the voice and other values.

The swipe mode can start from the other three. It then shows only songs near the playlist, songs with the chosen characteristics, or songs near a point of the map.

**Export to Spotify** copies a playlist as "artist - title" lines and opens [Tune My Music](https://www.tunemymusic.com), a separate service that makes the playlist in Spotify.

The page needs no server and keeps no user data. All the computation happens in the browser.

## See the page on your computer

Open a terminal in this folder and run:

```
python3 -m http.server 8000
```

Then open <http://localhost:8000>. A double click on `index.html` is not sufficient, because the browser then blocks the data files.

## How the swipe learns

A taste is a set of rules, and one rule is enough for a yes. A rule has a liked song as its centre, one to three characteristics, and a width for each. The page compares thousands of rules with all the answers, and draws sets of rules according to their probability (Gibbs sampling). The next song fits one of these sets (Thompson sampling), or it is the song whose answer says most about the taste. The code is in `taste.js`.

The ideas come from Bayesian concept learning (Tenenbaum, 1999), Bayesian rule sets (Wang, Rudin and others, JMLR 2017), interactive data exploration (AIDE, Dimitriadou and others, SIGMOD 2014) and active search (Garnett and others, ICML 2012).

## Sound in the swipe mode

The page looks up a 30-second clip of each song in the public search of [Deezer](https://developers.deezer.com), when the song appears. This needs no key and no script, and nothing is stored. In a test, Deezer had 172 of 300 random songs (57%). A song without sound is not shown while swiping, but it can still be recommended.

Deezer allows only non-commercial use, and it can change or stop the service. If it does not answer, the page uses the videos below, and then colored covers.

## Corrections by listeners

"Something does not fit?" on a song opens a form. The listener moves only the values that are wrong. The corrections arrive in the Google Form of the owner, whose address is in `feedback.js`. This needs no server, and no account for the listener. To use another form:

1. Create a [Google Form](https://forms.google.com) with one question of the type "Paragraph". Do not collect email addresses, and do not require a sign-in.
2. Copy the address of the form that people see. In `feedback.js`, write it in `form`, with `/formResponse` at the end instead of `/viewform`. Write the name of the question (`entry.` and a number) in `field`.
3. Download the answers as `.csv`, and run `python3 tools/feedback.py read answers.csv`. The start of that file explains the next steps.

Without an address in `form`, the page opens a prepared public text on GitHub instead. No correction changes the catalogue without a "yes" of the owner. `corrections.json` keeps the accepted values and their source.

## Optional: YouTube videos for songs that Deezer does not have

The file `videos.json` is used when it has at least 40 videos. A video starts when the visitor presses **Play**, because YouTube can show an advertisement before each video.

1. In the [Google Cloud console](https://console.cloud.google.com/), create a project, enable **YouTube Data API v3**, and create an **API key**. Restrict the key to that API.
2. Create a file `youtube-key.txt` beside `index.html`, with the key and nothing else. Git ignores this file. Never put the key anywhere else.
3. Test with five songs: `python3 tools/find_videos.py --limit 5`
4. Run `python3 tools/find_videos.py` once a day. Google allows 100 searches per day by default. The songs of `deck.json` begin with the most varied ones, so the first 100 are already useful, and 300 are enough for the demo.
5. Open <http://localhost:8000/review.html> and check the videos. Copy the wrong ones into `rejected.txt` and run the script again. Replacements do not use a new search.

YouTube data may be stored for 30 days at most. The page ignores older entries, so run `python3 tools/find_videos.py --refresh` at least once a month. GitHub can do this every week, see below.

## Publish with GitHub Pages

1. Create a repository on GitHub and upload this folder. Check that `youtube-key.txt` is **not** in the list of files.
2. In the repository, open **Settings > Pages**, choose **Deploy from a branch**, and select the branch `main` and the folder `/ (root)`.
3. For the weekly refresh (optional), put the file `refresh-videos.yml` in the folder `.github/workflows/`. Then open **Settings > Secrets and variables > Actions** and add a secret with the name `YOUTUBE_KEY`.

A free account needs a public repository for GitHub Pages, so everybody can see its files.

## On the phone, and Spotify

Open the page on the phone and add it to the home screen. It then opens like an app, and the last search stays on the phone.

"Export to Spotify" saves a private playlist directly, when `SPOTIFY_ID` in `spotify.js` contains the Client ID of an application from the [Spotify dashboard](https://developer.spotify.com/dashboard). The application needs the redirect address `https://jghman.github.io/music-discovery/` and the Web API. With "Personal" access, only the owner, who must have Spotify Premium, and up to five people that the owner adds under User Management can use it. Everybody else can copy the list.

## Work on this project

`main` is the public page, so do not work in it directly:

1. Make a copy: `git clone https://github.com/jghman/music-discovery.git`
2. Make a branch: `git switch -c my-change`
3. Open the folder with your AI assistant. `AGENTS.md` tells it the goal, the decisions, the structure and the tests. Claude Code reads it by itself. With another assistant, ask it to read `AGENTS.md` first.
4. See the page on your computer (above), and run `python3 tests/run.py`.
5. Send the branch: `git push -u origin my-change`, and open a pull request on GitHub. The page changes when somebody merges it.

## Files

| File | Content |
| --- | --- |
| `index.html` | The page |
| `engine.js` | The method: distances, detection, and recommendations |
| `songs.json` | 50,163 songs: id, title, artist, year, voice, female voice, acoustic, electronic, aggressive, danceable, relaxed, tempo, key, mode, timbre |
| `deezer.js` | Finds the clip of a song on Deezer, and listens to it first: a clip that begins with silence starts later, a very quiet clip becomes louder, and a clip without sound is not shown while swiping |
| `lengths.json` | The length of each song in seconds, in the order of `songs.json` |
| `taste.js` | Discovers from the answers which characteristics matter, and chooses the next song |
| `map.js`, `map.json` | The map: its geometry, its drawing, and the places of the genres and countries |
| `labels.json` | Genres and country of the artist of each song, and the distances between genres and between countries |
| `random.json` | Results of 4,000 random playlists of each size, computed in advance |
| `not-songs.json` | Tracks that are not songs, for example interviews, skits and the tuning of instruments. They are never proposed |
| `deck.json` | 800 songs for which the script looks for a video, in order of use |
| `videos.json` | Created by the script: the video of each song |
| `review.html` | A page to check the videos |
| `tools/find_artists.py` | The script that asks MusicBrainz for the genres and countries of the artists in `data/artist-ids.json` |
| `tools/find_videos.py` | The script that finds the videos |
| `spotify.js` | Saves a playlist in Spotify |
| `feedback.js` | Sends the corrections of listeners |
| `manifest.webmanifest`, `icons/` | The app on the home screen |
| `tools/feedback.py` | Reads corrections and new measurements, and applies the accepted ones to `songs.json` |
| `tools/voice/voice.py`, `data/voice-measured.json` | Corrects the voice and the type of voice, and the original measured values |
| `tools/find_not_songs.py` | Writes `not-songs.json` |
| `tools/random_lists.js` | Computes `random.json` again |
| `tests/` | Tests of the page in a browser, with imitations of Deezer and YouTube |
| `experiments/` | Simulated listeners, to measure a change of the algorithm |
| `sitemap.xml` | Tells search engines the address of the page |
| `AGENTS.md`, `CLAUDE.md` | The guide for AI assistants |
| `data/song-ids.json` | The complete MusicBrainz identifier and the length of each song |

## Data and limits

- The values come from the [AcousticBrainz](https://acousticbrainz.org) sample of 2022, which is in the public domain (CC0). They are automatic estimates and can be wrong.
- The voice and the type of voice were often wrong. Now they also use all the songs of the artist, and a list of about 560 artists that a language model wrote. `tools/voice/voice.py` explains the method and tests it.
- Genres and countries come from [MusicBrainz](https://musicbrainz.org). The countries are CC0. The tags are by MusicBrainz contributors, under CC BY-NC-SA 3.0, and so is `labels.json`. The labels of the original music files complete them.
- The clips and the covers of the albums come from Deezer, under its own terms and privacy policy.
- The videos are played by the official YouTube player, which must stay visible. Its terms and privacy policy apply.
- The catalogue is a sample. It has many film scores, and the lyrics are not included yet.
