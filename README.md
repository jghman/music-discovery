# What unites your songs?

A web page to discover music that you do not know yet, among 50,163 songs. It offers three ways to search:

1. **Playlist:** paste songs that you like. The page finds what unites them and recommends similar songs.
2. **Swipe:** say yes or no to songs, which are random at first. The page works out what you want and makes a playlist.
3. **Characteristics:** choose the tempo, the year, the voice and other values.

The page needs no server and keeps no user data. All the computation happens in the browser.

## See the page on your computer

Open a terminal in this folder and run:

```
python3 -m http.server 8000
```

Then open <http://localhost:8000>. A double click on `index.html` is not sufficient, because the browser then blocks the data files.

## Add video clips to the swipe mode

Without `videos.json`, the swipe mode shows colored covers. With at least 40 videos, it offers 30-second clips. A clip starts when the visitor presses **Play**, because YouTube can show an advertisement before each video. The **Autoplay** switch starts each clip automatically. Only the songs shown while swiping need a video. The recommendations always come from the complete catalogue.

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

## Files

| File | Content |
| --- | --- |
| `index.html` | The page |
| `engine.js` | The method: distances, detection, recommendations and learning |
| `songs.json` | 50,163 songs: id, title, artist, year, voice, female voice, acoustic, electronic, aggressive, danceable, relaxed, tempo, key, mode, timbre |
| `random.json` | Results of 4,000 random playlists of each size, computed in advance |
| `deck.json` | 800 songs that can be shown while swiping, in order of use |
| `videos.json` | Created by the script: the video of each song |
| `review.html` | A page to check the videos |
| `tools/find_videos.py` | The script that finds the videos |
| `data/song-ids.json` | The complete MusicBrainz identifier and the length of each song |

## Data and limits

- The values come from the [AcousticBrainz](https://acousticbrainz.org) sample of 2022, which is in the public domain (CC0). They are automatic estimates and can be wrong.
- The videos are played by the official YouTube player, which must stay visible. Its terms and privacy policy apply.
- The catalogue is a sample. It has many film scores, and genre, country and lyrics are not included yet.
