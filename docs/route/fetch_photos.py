"""Fetch metadata + small thumbnails of the public photos used as visual references for the city route.
Sources: Wikimedia Commons (licences recorded in sources.json). Run: python docs/route/fetch_photos.py
Thumbnails are only references for drawing original pixel art; they are not shipped with the game."""
import json, re, time, urllib.error, urllib.parse, urllib.request, pathlib, sys

UA = {"User-Agent": "BoBoIsland-route-research/1.0 (personal game project)"}
OUT = pathlib.Path(__file__).parent / "refs"
OUT.mkdir(exist_ok=True)
TITLES = [
    "File:TNFSH Main Entrance.JPG",
    "File:TNFSH Main Entrance close-up.JPG",
    "File:臺南一中校門 - panoramio.jpg",
    "File:湯德章紀念公園.JPG",
    "File:NMTL and TTC Memorial Park 20090919.jpg",
    "File:Hayashi Department Store in Tainan, Taiwan (林百貨）.jpg",
    "File:國立台南高商校門口.JPG",
]


def get(url, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tries - 1:
                raise
            time.sleep(30 * (i + 1))  # polite back-off when rate-limited


def clean(m, k):
    return re.sub("<[^>]+>", "", m.get(k, {}).get("value", "")).strip()[:200]


q = urllib.parse.urlencode({
    "action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": "640",
    "format": "json", "titles": "|".join(TITLES),
})
data = json.loads(get("https://commons.wikimedia.org/w/api.php?" + q))
sources = []
for p in data["query"]["pages"].values():
    if "imageinfo" not in p:
        # not on Commons: try the Chinese Wikipedia's own file page
        q2 = urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": "640", "format": "json", "titles": p["title"]})
        d2 = json.loads(get("https://zh.wikipedia.org/w/api.php?" + q2))
        p = next(iter(d2["query"]["pages"].values()))
        if "imageinfo" not in p:
            print("MISSING", p["title"]); continue
    ii = p["imageinfo"][0]
    m = ii.get("extmetadata", {})
    item = {
        "title": p["title"], "page": ii["descriptionurl"], "thumb": ii.get("thumburl"),
        "author": clean(m, "Artist"), "license": clean(m, "LicenseShortName"), "date": clean(m, "DateTimeOriginal"),
        "description": clean(m, "ImageDescription"),
    }
    sources.append(item)
    name = re.sub(r"[^\w.-]+", "_", p["title"][5:])
    for attempt in range(3):
        try:
            (OUT / name).write_bytes(get(ii["thumburl"]))
            item["local"] = f"refs/{name}"
            break
        except Exception as e:  # rate limits: back off
            print("retry", name, e); time.sleep(8 * (attempt + 1))
    time.sleep(3)
    print(json.dumps(item, ensure_ascii=False))
(pathlib.Path(__file__).parent / "sources.json").write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf8")
