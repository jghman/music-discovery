#!/usr/bin/env python3
"""Find a YouTube video for the songs of deck.json and write videos.json.

    python3 tools/find_videos.py              search for the next songs (at most 100 a day)
    python3 tools/find_videos.py --limit 5    search for five songs only, as a test
    python3 tools/find_videos.py --refresh    check the known videos again (needed every 30 days)

The key is read from youtube-key.txt, beside index.html, or from the variable YOUTUBE_KEY.
Only the Python standard library is needed. The key is never printed.
"""
import argparse, datetime, json, os, re, sys, unicodedata, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = os.environ.get("YT_API", "https://www.googleapis.com/youtube/v3")
CLIP = 30                      # seconds of each clip
TODAY = datetime.date.today().isoformat()
EXTRA = re.compile(r"\b(live|cover|karaoke|remix|instrumental|tutorial|lesson|reaction|8d|slowed|sped|nightcore|tribute|piano version|en vivo|concert)\b", re.I)


class Stop(Exception):
    pass


def plain(s):
    s = re.sub(r"[\(\[].*?[\)\]]", " ", s)
    s = unicodedata.normalize("NFKD", s)
    return re.sub(r"[\W_]+", "", "".join(c for c in s if not unicodedata.combining(c)).lower())


def read_key():
    f = ROOT / "youtube-key.txt"
    key = os.environ.get("YOUTUBE_KEY") or (f.read_text(encoding="utf-8").strip() if f.exists() else "")
    if not key:
        sys.exit("No key found. Write your key in the file youtube-key.txt, beside index.html.")
    return key


def call(key, method, **params):
    # The key travels in a header, so that it never appears in an address or in an error message.
    req = urllib.request.Request(f"{API}/{method}?{urllib.parse.urlencode(params)}", headers={"X-Goog-Api-Key": key})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e)["error"]
            reason, text = (err.get("errors") or [{}])[0].get("reason", err.get("status", "")), err.get("message", "")
        except Exception:
            reason, text = "", ""
        if "quota" in reason.lower() or "ratelimit" in reason.lower() or e.code == 429:
            raise Stop("The daily limit is reached. Run the script again tomorrow.")
        raise Stop(f"YouTube refused the request ({e.code} {reason}). {re.sub('<[^>]+>', '', text)[:200]}")
    except urllib.error.URLError as e:
        raise Stop(f"No connection: {e.reason}")


def seconds(iso):
    m = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso or "")
    d, h, mi, s = (int(x or 0) for x in m.groups()) if m else (0, 0, 0, 0)
    return d * 86400 + h * 3600 + mi * 60 + s


def details(key, ids):
    out = {}
    for k in range(0, len(ids), 50):
        for v in call(key, "videos", part="contentDetails,status,snippet", id=",".join(ids[k:k + 50]), maxResults=50).get("items", []):
            out[v["id"]] = v
    return out


def usable(v):
    return bool(v and v["status"].get("embeddable") and v["status"].get("privacyStatus") != "private"
                and v["contentDetails"].get("contentRating", {}).get("ytRating") != "ytAgeRestricted" and seconds(v["contentDetails"]["duration"]) >= CLIP + 10)


def score(song, v):
    """Higher is better. The title, the artist and the length must agree."""
    title, channel, sec = v["snippet"]["title"], v["snippet"]["channelTitle"], seconds(v["contentDetails"]["duration"])
    full, t, a = plain(re.sub(r"[\(\)\[\]]", " ", title)), plain(song["title"]), plain(song["artist"])
    s = (4 if t and t in full else -4) + (3 if a in full or a in plain(channel) else -3)
    s += 1.5 if channel.endswith(" - Topic") or "vevo" in channel.lower() or plain(channel) == a else 0
    gap = abs(sec - song["sec"])
    s += 3 if gap <= 5 else 1.5 if gap <= 15 else 0 if gap <= 45 else -3
    return s - (4 if EXTRA.search(title) and not EXTRA.search(song["title"]) else 0)


def start(sec):  # the middle of the song, where the voice and the main theme usually are
    return max(0, min(int(sec * 0.4), sec - CLIP - 5))


def entry(vid, sec, alt):
    return {"v": vid, "s": start(sec), "d": TODAY, "alt": alt}


def save(videos):
    lines = [f"{json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}" for k, v in videos.items()]
    tmp = ROOT / "videos.json.tmp"
    tmp.write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8")
    tmp.replace(ROOT / "videos.json")


def rejected():
    f, out = ROOT / "rejected.txt", set()
    if f.exists():
        for line in f.read_text(encoding="utf-8").splitlines():
            p = line.split()
            if len(p) >= 2:
                out.add((p[0], p[1]))
    return out


def main():
    ap = argparse.ArgumentParser(description="Find YouTube videos for the songs of deck.json.")
    ap.add_argument("--limit", type=int, default=100, help="searches in this run (default 100)")
    ap.add_argument("--refresh", action="store_true", help="check the known videos again")
    ap.add_argument("--retry", action="store_true", help="search again for songs without a video")
    args = ap.parse_args()
    key, deck = read_key(), json.loads((ROOT / "deck.json").read_text(encoding="utf-8"))
    f = ROOT / "videos.json"
    videos = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    songs, bad = {s["id"]: s for s in deck}, rejected()
    if args.retry:
        videos = {k: v for k, v in videos.items() if v["v"]}

    try:
        # 1. Known videos: replace the rejected ones with the next candidate, and refresh the others if asked.
        todo = {}
        for i, e in videos.items():
            if e["v"] and (args.refresh or (i, e["v"]) in bad):
                todo[i] = [v for v in [e["v"], *e.get("alt", [])] if (i, v) not in bad]
        if todo:
            info, gone = details(key, sorted({v for c in todo.values() for v in c})), 0
            for i, cand in todo.items():
                good = [v for v in cand if usable(info.get(v))]
                videos[i] = entry(good[0], seconds(info[good[0]]["contentDetails"]["duration"]), good[1:]) if good else {"v": None, "d": TODAY, "alt": []}
                gone += not good
            save(videos)
            print(f"Checked {len(todo)} songs again. {gone} have no usable video now.")
        if args.refresh:
            return

        # 2. New searches, in the order of deck.json, which begins with the most varied songs.
        done = 0
        for s in deck:
            if done >= args.limit:
                break
            if s["id"] in videos:
                continue
            found = call(key, "search", part="snippet", type="video", videoEmbeddable="true", maxResults=8, q=f'{s["artist"]} {re.sub(r"[()]", " ", s["title"])}')
            ids = [v["id"]["videoId"] for v in found.get("items", []) if (s["id"], v["id"].get("videoId")) not in bad]
            info = details(key, ids) if ids else {}
            rank = sorted((v for v in info.values() if usable(v)), key=lambda v: -score(s, v))
            good = [v for v in rank if score(s, v) >= 4]
            videos[s["id"]] = entry(good[0]["id"], seconds(good[0]["contentDetails"]["duration"]), [v["id"] for v in good[1:4]]) if good else {"v": None, "d": TODAY, "alt": []}
            done += 1
            save(videos)
            print(f'{done:3}  {"found  " if good else "nothing"}  {s["artist"]} - {s["title"]}')
    except Stop as e:
        print(e)
    ok = sum(1 for i, v in videos.items() if v["v"] and i in songs)
    print(f"{ok} songs have a video, {sum(1 for v in videos.values() if not v['v'])} have none, {len([s for s in deck if s['id'] not in videos])} are still to be searched.")


if __name__ == "__main__":
    main()
