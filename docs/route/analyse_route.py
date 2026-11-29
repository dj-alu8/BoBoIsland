"""Which side of the car each landmark is on, and in what order it comes, along the real route.
Uses data/osrm_route.json + data/roads.json. Run: python docs/route/analyse_route.py"""
import json, math, pathlib

DATA = pathlib.Path(__file__).parent / "data"
route = json.loads((DATA / "osrm_route.json").read_text(encoding="utf8"))["routes"][0]
coords = route["geometry"]["coordinates"]  # [lon, lat]
lat0 = math.radians(22.988)


def xy(lon, lat):  # local metres, x east, y north
    return ((lon - 120.21) * 111320 * math.cos(lat0), (lat - 22.988) * 110540)


pts = [xy(*c) for c in coords]
cum = [0.0]
for i in range(1, len(pts)):
    cum.append(cum[-1] + math.dist(pts[i - 1], pts[i]))


def side(lon, lat):
    p = xy(lon, lat)
    best = min(range(len(pts) - 1), key=lambda i: math.dist(p, pts[i]) + math.dist(p, pts[i + 1]))
    a, b = pts[best], pts[best + 1]
    cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    heading = (math.degrees(math.atan2(b[0] - a[0], b[1] - a[1])) + 360) % 360
    return ("左手" if cross > 0 else "右手"), round(cum[best]), round(heading), round(min(math.dist(p, a), math.dist(p, b)))


roads = json.loads((DATA / "roads.json").read_text(encoding="utf8"))["elements"]
marks = {
    "臺南一中 民族路校門口 (OSM node 7942597716)": (120.2156761, 22.9942555),
    "臺南高商 健康路大門 (OSM node 13912326013)": (120.2024219, 22.9812572),
    "臺南高商 新興東路側門 (OSM node 13912326014)": (120.2017648, 22.979892),
}
for e in roads:
    n = e["tags"].get("name")
    if n in ("湯德章紀念公園", "國立臺灣文學館", "林百貨") and e["type"] == "way":
        g = e["geometry"]
        marks[n] = (sum(p["lon"] for p in g) / len(g), sum(p["lat"] for p in g) / len(g))

print(f"route length {cum[-1]:.0f} m")
rows = []
for name, (lon, lat) in marks.items():
    s, at, hdg, d = side(lon, lat)
    rows.append((at, name, s, hdg, d))
for at, name, s, hdg, d in sorted(rows):
    print(f"{at:5d} m  {name}: {s}邊（行進方位 {hdg}°，距路線 {d} m）")
json.dump([{"at_m": at, "name": n, "side": s, "heading": h, "distance_m": d} for at, n, s, h, d in sorted(rows)],
          open(DATA / "landmarks.json", "w", encoding="utf8"), ensure_ascii=False, indent=1)
