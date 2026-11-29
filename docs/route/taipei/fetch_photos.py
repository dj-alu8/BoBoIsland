"""Public reference photos for chapter 2 (Wikimedia Commons). Thumbnails go to refs/ (git-ignored, reference only;
the game draws original pixel art from the features). Run:
  python docs/route/taipei/fetch_photos.py search "<query>"     # list candidates
  python docs/route/taipei/fetch_photos.py get "File:..." ...    # download + record in sources.json"""
import json, re, sys, time, urllib.error, urllib.parse, urllib.request, pathlib

UA = {"User-Agent": "BoBoIsland-route-research/1.0 (personal game project)"}
HERE = pathlib.Path(__file__).parent
OUT = HERE / "refs"
OUT.mkdir(exist_ok=True)
API = "https://commons.wikimedia.org/w/api.php?"


def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tries - 1:
                raise
            time.sleep(20 * (i + 1))


def clean(m, k):
    return re.sub("<[^>]+>", "", m.get(k, {}).get("value", "")).strip()[:200]


if sys.argv[1] == "search":
    q = urllib.parse.urlencode({"action": "query", "generator": "search", "gsrsearch": sys.argv[2], "gsrnamespace": 6,
                                "gsrlimit": 12, "prop": "imageinfo", "iiprop": "extmetadata|size", "format": "json"})
    d = json.loads(get(API + q))
    for p in sorted(d.get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 0)):
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
        print(p["title"], "|", clean(m, "LicenseShortName"), "|", clean(m, "DateTimeOriginal")[:10], "|", clean(m, "ImageDescription")[:80])
else:
    src_file = HERE / "sources.json"
    sources = json.loads(src_file.read_text(encoding="utf8")) if src_file.exists() else []
    for title in sys.argv[2:]:
        q = urllib.parse.urlencode({"action": "query", "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": "480", "format": "json", "titles": title})
        p = next(iter(json.loads(get(API + q))["query"]["pages"].values()))
        ii = p["imageinfo"][0]; m = ii.get("extmetadata", {})
        name = re.sub(r"[^\w.-]+", "_", p["title"][5:])
        (OUT / name).write_bytes(get(ii["thumburl"]))
        item = {"title": p["title"], "page": ii["descriptionurl"], "author": clean(m, "Artist"), "license": clean(m, "LicenseShortName"),
                "date": clean(m, "DateTimeOriginal"), "description": clean(m, "ImageDescription"), "local": f"refs/{name}"}
        sources = [s for s in sources if s["title"] != item["title"]] + [item]
        print(json.dumps(item, ensure_ascii=False))
        time.sleep(3)
    src_file.write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf8")
