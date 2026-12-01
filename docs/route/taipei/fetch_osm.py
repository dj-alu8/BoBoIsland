"""第二章《下課了，北科見》路線資料：臺北市立大學博愛校區 → 國立臺北科技大學 (OSM, ODbL; OSRM routing).
Writes data/*.json. Run: python docs/route/taipei/fetch_osm.py [step]"""
import json, sys, time, urllib.error, urllib.parse, urllib.request, pathlib

UA = {"User-Agent": "BoBoIsland-route-research/1.0 (personal game project)"}
DATA = pathlib.Path(__file__).parent / "data"
DATA.mkdir(exist_ok=True)
OVERPASS = ["https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass-api.de/api/interpreter"]


def http(url, body=None, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data=body, headers=UA)
            with urllib.request.urlopen(req, timeout=150) as r:
                return r.read()
        except (urllib.error.HTTPError, urllib.error.URLError):
            if i == tries - 1:
                raise
            time.sleep(15 * (i + 1))


def overpass(q, name):
    for host in OVERPASS:
        try:
            raw = http(host, urllib.parse.urlencode({"data": q}).encode())
            d = json.loads(raw)
            (DATA / name).write_bytes(raw)
            return d
        except Exception as e:
            print("overpass failed on", host, e)
    raise SystemExit("overpass unavailable")


step = sys.argv[1] if len(sys.argv) > 1 else "schools"
if step == "schools":
    # both campuses (outline) and every gate / entrance node inside or on them
    d = overpass("""[out:json][timeout:120];
(
  nwr["name"~"臺北市立大學|台北市立大學"](25.02,121.49,25.05,121.53);
  nwr["name"~"臺北科技大學|台北科技大學|臺北科大"](25.03,121.52,25.05,121.55);
)->.u;
.u out geom tags;
way.u["amenity"="university"]->.c;
(node(area.c)["entrance"]; node(area.c)["barrier"="gate"]; node(w.c)["entrance"]; node(w.c)["barrier"="gate"];)->.g;
.g out tags;
""".replace("area.c", "around.c:30"), "schools.json")
    for e in d["elements"]:
        t = e.get("tags", {})
        c = e.get("center") or ({"lat": e["lat"], "lon": e["lon"]} if "lat" in e else None)
        print(e["type"], e["id"], t.get("name"), t.get("amenity"), t.get("entrance"), t.get("barrier"), t.get("addr:street"), c)
elif step == "roads":
    d = overpass("""[out:json][timeout:120];
(
  way["highway"~"^(trunk|primary|secondary|tertiary)$"]["name"](25.025,121.505,25.050,121.545);
  nwr["name"~"^(總統府|國立臺灣博物館|中正紀念堂|國家戲劇院|國家音樂廳|華山1914文化創意產業園區|二二八和平紀念公園|臺大醫院|監察院|行政院|臺北賓館|國立台灣博物館)$"](25.025,121.505,25.050,121.545);
);
out geom tags;""", "roads.json")
    print(len(d["elements"]), "elements")
    for e in d["elements"]:
        if "highway" not in e["tags"]:
            print("  landmark", e["type"], e["id"], e["tags"].get("name"))
elif step == "exit4":
    # 捷運忠孝新生站 entrances and the 忠孝東路 / 新生南北路 roads around the crossing
    d = overpass("""[out:json][timeout:120];
(
  node["railway"="subway_entrance"](25.0405,121.5300,25.0440,121.5360);
  node["entrance"](25.0405,121.5300,25.0440,121.5360)["name"~"忠孝新生"];
  way["highway"~"^(trunk|primary|secondary)$"]["name"~"忠孝東路|新生南路|新生北路"](25.0405,121.5300,25.0440,121.5360);
  nwr["name"~"忠孝新生"](25.0405,121.5300,25.0440,121.5360);
);
out geom tags;""", "exit4.json")
    for e in d["elements"]:
        t = e.get("tags", {})
        if e["type"] == "node":
            print("node", e["id"], e["lat"], e["lon"], {k: v for k, v in t.items() if k in ("ref", "name", "railway", "entrance", "wheelchair", "level")})
        else:
            g = e.get("geometry", [])
            print(e["type"], e["id"], t.get("name"), t.get("highway"), t.get("oneway"), g[:1], g[-1:])
elif step == "route":
    a, b = sys.argv[2], sys.argv[3]  # lon,lat
    url = f"https://router.project-osrm.org/route/v1/driving/{a};{b}?steps=true&geometries=geojson&overview=full&alternatives=3"
    (DATA / "osrm_route.json").write_bytes(http(url))
    r = json.loads((DATA / "osrm_route.json").read_text(encoding="utf8"))
    for k, rt in enumerate(r["routes"]):
        print(f"route {k}: {rt['distance']:.0f} m, {rt['duration']:.0f} s")
        for s in rt["legs"][0]["steps"]:
            m = s["maneuver"]
            print(f"   {s['name'] or '-':10s} {s['distance']:6.0f} m  {m['type']} {m.get('modifier','')} {m['bearing_before']}→{m['bearing_after']} {m['location']}")
