"""Which side of the car each landmark is on, and in what order, along the chosen OSRM route (route 0 of
data/osrm_curb_gate.json: arrive at the curb of the 北科 main gate). Run: python docs/route/taipei/analyse_route.py"""
import json, math, pathlib

DATA = pathlib.Path(__file__).parent / "data"
route = json.loads((DATA / "osrm_curb_gate.json").read_text(encoding="utf8"))["routes"][0]
coords = route["geometry"]["coordinates"]
LAT0 = math.radians(25.04)


def xy(lon, lat):  # metres, x east, y north
    return ((lon - 121.52) * 111320 * math.cos(LAT0), (lat - 25.04) * 110570)


pts = [xy(*c) for c in coords]
cum = [0.0]
for i in range(1, len(pts)):
    cum.append(cum[-1] + math.dist(pts[i - 1], pts[i]))

MARKS = {
    "臺北市立大學博愛校區 門柱 (OSM node 14041125001)": (121.5134975, 25.0355309),
    "中華民國總統府 (OSM relation 206817)": (121.51198, 25.04),
    "景福門（東門圓環中心，OSM ways 198725737 等的幾何中心）": (121.517673, 25.039021),
    "臺大醫院 (OSM relation 4637783)": (121.51915, 25.0419),
    "行政院 (OSM relation 7814100)": (121.52096, 25.04632),
    "華山1914 (OSM node 2347623249)": (121.52711, 25.04538),
    "國立臺北科技大學正校門 (OSM node 2376685711)": (121.5353514, 25.0421707),
}
rows = []
for name, (lon, lat) in MARKS.items():
    p = xy(lon, lat)
    i = min(range(len(pts) - 1), key=lambda k: math.dist(p, pts[k]) + math.dist(p, pts[k + 1]))
    a, b = pts[i], pts[i + 1]
    cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    hdg = (math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) + 360) % 360
    rows.append({"at_m": round(cum[i]), "name": name, "side": "左手" if cross > 0 else "右手", "heading": round(hdg),
                 "distance_m": round(min(math.dist(p, a), math.dist(p, b)))})
rows.sort(key=lambda r: r["at_m"])
print(f"route {route['distance']:.0f} m, OSRM {route['duration']:.0f} s")
for r in rows:
    print(f"{r['at_m']:5d} m  {r['name']}: {r['side']}（行進方位 {r['heading']}°，距路線 {r['distance_m']} m）")
(DATA / "landmarks.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf8")
