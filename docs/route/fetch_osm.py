"""Fetch the OpenStreetMap data behind the city route (ODbL, © OpenStreetMap contributors).
Writes data/*.json used by draw_route_map.py. Run: python docs/route/fetch_osm.py"""
import json, time, urllib.error, urllib.parse, urllib.request, pathlib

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
        except (urllib.error.HTTPError, urllib.error.URLError) as e:
            if i == tries - 1:
                raise
            time.sleep(15 * (i + 1))


def overpass(q, name):
    for host in OVERPASS:
        try:
            raw = http(host, urllib.parse.urlencode({"data": q}).encode())
            json.loads(raw)
            (DATA / name).write_bytes(raw)
            return json.loads(raw)
        except Exception as e:
            print("overpass failed on", host, e)
    raise SystemExit("overpass unavailable")


# 1) roads around the route + the roundabout park + named landmark buildings
roads = overpass("""[out:json][timeout:120];
(
  way["highway"~"^(primary|secondary|tertiary)$"]["name"](22.9785,120.1990,22.9965,120.2185);
  way["leisure"="park"]["name"~"湯德章"](22.989,120.200,22.996,120.208);
  nwr["name"~"林百貨|國立臺灣文學館|臺灣文學館"](22.986,120.198,22.996,120.208);
);
out geom tags;""", "roads.json")
print("roads/landmarks:", len(roads["elements"]))
for e in roads["elements"]:
    t = e["tags"]
    if "highway" not in t:
        print("  landmark", e["type"], e["id"], t.get("name"), t.get("building"), t.get("leisure"))

# 2) the two gates (named in OSM) and the driving route between the roads outside them (OSRM, OSM-based)
start = (120.215676, 22.994256)  # 民族路一段, outside 台南一中 民族路校門口 (OSM node 7942597716)
end = (120.202424, 22.981338)  # 健康路一段, outside 臺南高商 健康路大門 (OSM node 13912326013)
url = f"https://router.project-osrm.org/route/v1/driving/{start[0]},{start[1]};{end[0]},{end[1]}?steps=true&geometries=geojson&overview=full&alternatives=2"
(DATA / "osrm_route.json").write_bytes(http(url))
print("route saved")
