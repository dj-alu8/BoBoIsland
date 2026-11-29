"""Side-by-side route comparison: the real 臺南一中 → 臺南高商 drive (OpenStreetMap / OSRM) and the game's city map.
Reads data/roads.json, data/osrm_route.json, data/game_city.json (npx vite-node docs/route/dump-game.ts).
Writes route-map.html; shoot it to route-map.png with: node docs/route/shoot-map.mjs
Run: python docs/route/draw_route_map.py"""
import json, math, pathlib, html

HERE = pathlib.Path(__file__).parent
DATA = HERE / "data"
roads = json.loads((DATA / "roads.json").read_text(encoding="utf8"))["elements"]
osrm = json.loads((DATA / "osrm_route.json").read_text(encoding="utf8"))["routes"][0]
game = json.loads((DATA / "game_city.json").read_text(encoding="utf8"))

LAT0 = math.radians(22.988)


def m(lon, lat):  # local metres, x east, y north
    return ((lon - 120.21) * 111320 * math.cos(LAT0), (lat - 22.988) * 110540)


# ---- the numbered points (same numbers on both maps)
def centroid(name):
    for e in roads:
        if e["type"] == "way" and e["tags"].get("name") == name and "highway" not in e["tags"]:
            g = e["geometry"]
            return (sum(p["lon"] for p in g) / len(g), sum(p["lat"] for p in g) / len(g))
    raise SystemExit("no " + name)


REAL = {
    "1": ((120.2156761, 22.9942555), "臺南一中 民族路正門（出發，校門在車後）"),
    "2": ((120.20857, 22.994736), "民族路二段 → 左轉中山路"),
    "3": (centroid("湯德章紀念公園"), "湯德章紀念公園圓環：逆時針繞，公園在左"),
    "4": (centroid("國立臺灣文學館"), "國立臺灣文學館（左手）"),
    "5": (centroid("林百貨"), "左轉忠義路二段，林百貨在右手"),
    "6": ((120.201729, 22.981428), "忠義路一段路底 → 左轉健康路一段"),
    "7": ((120.2024219, 22.9812572), "臺南高商 健康路大門（右手，抵達）"),
}
GAME_KEYS = {"1": "tnfsh_gate", "2": "zhongshan_turn", "3": "roundabout", "4": "nmtl", "5": "hayashi", "6": "jiankang_turn", "7": "tncvs_gate", "A": "fruit_stand"}
CIRC = {"1": "①", "2": "②", "3": "③", "4": "④", "5": "⑤", "6": "⑥", "7": "⑦", "A": "Ⓐ"}

W, H = 520, 560  # one panel
PAD = 40


def fit(points):
    xs = [p[0] for p in points]; ys = [p[1] for p in points]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    s = min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD - 40) / (y1 - y0))
    ox = PAD + ((W - 2 * PAD) - (x1 - x0) * s) / 2
    oy = PAD + 30 + ((H - 2 * PAD - 40) - (y1 - y0) * s) / 2
    return x0, y0, y1, s, ox, oy


def arrowheads(pts, every, color):
    out = []
    acc = 0
    for i in range(1, len(pts)):
        a, b = pts[i - 1], pts[i]
        d = math.dist(a, b); acc += d
        if acc >= every and i < len(pts) - 2:
            acc = 0
            ang = math.atan2(b[1] - a[1], b[0] - a[0])
            tip = b
            l, r = ang + 2.6, ang - 2.6
            out.append(f'<polygon points="{tip[0]:.1f},{tip[1]:.1f} {tip[0]+9*math.cos(l):.1f},{tip[1]+9*math.sin(l):.1f} {tip[0]+9*math.cos(r):.1f},{tip[1]+9*math.sin(r):.1f}" fill="{color}"/>')
    return "".join(out)


def badge(x, y, k, fill="#e0567a"):
    return (f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11" fill="{fill}" stroke="#fff" stroke-width="2"/>'
            f'<text x="{x:.1f}" y="{y+4.5:.1f}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">{k}</text>')


def north(x, y):
    return (f'<g transform="translate({x},{y})"><polygon points="0,-18 7,6 0,1 -7,6" fill="#3b2f36"/>'
            f'<text x="0" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#3b2f36">N</text></g>')


# ---------------- real panel
route_m = [m(*c) for c in osrm["geometry"]["coordinates"]]
x0, y0, y1, s, ox, oy = fit(route_m + [m(*REAL["7"][0]), m(*REAL["1"][0])])
X = lambda p: (ox + (p[0] - x0) * s, oy + (y1 - p[1]) * s)
real = []
labelled = set()
for e in roads:
    t = e["tags"]
    if "highway" not in t or "geometry" not in e:
        continue
    pts = [X(m(p["lon"], p["lat"])) for p in e["geometry"]]
    if any(-20 < p[0] < W + 20 and -20 < p[1] < H + 20 for p in pts):
        real.append('<polyline points="' + " ".join(f"{p[0]:.1f},{p[1]:.1f}" for p in pts) + '" fill="none" stroke="#cfc6bd" stroke-width="4" stroke-linecap="round"/>')
for e in roads:
    t = e["tags"]
    if "highway" in t or "geometry" not in e:
        continue
    pts = [X(m(p["lon"], p["lat"])) for p in e["geometry"]]
    real.append('<polygon points="' + " ".join(f"{p[0]:.1f},{p[1]:.1f}" for p in pts) + '" fill="#bfe6ae" stroke="#7fbf73"/>')
rp = [X(p) for p in route_m]
real.append('<polyline points="' + " ".join(f"{p[0]:.1f},{p[1]:.1f}" for p in rp) + '" fill="none" stroke="#4f86b8" stroke-width="5" stroke-linejoin="round"/>')
real.append(arrowheads(rp, 70, "#2f5f8f"))
names = [("民族路", 120.2125, 22.9947), ("中山路", 120.2071, 22.9939), ("忠義路", 120.2016, 22.9862), ("健康路", 120.2045, 22.9808)]
for n, lo, la in names:
    p = X(m(lo, la))
    real.append(f'<text x="{p[0]:.1f}" y="{p[1]-8:.1f}" font-size="12" fill="#2f6fb0" font-weight="700" text-anchor="middle">{n}</text>')
for k, (ll, _) in REAL.items():
    p = X(m(*ll))
    real.append(badge(p[0], p[1], CIRC[k]))
# scale bar 200 m
real.append(f'<g transform="translate({W-PAD-200*s},{H-22})"><rect width="{200*s:.1f}" height="4" fill="#3b2f36"/><text x="0" y="-5" font-size="11">200 m</text></g>')
real.append(north(W - 30, 60))
real_svg = "".join(real)

# ---------------- game panel
mw, mh = game["mapW"], game["mapH"]
gs = min((W - 2 * PAD) / mw, (H - 2 * PAD - 40) / mh)
gox = PAD + ((W - 2 * PAD) - mw * gs) / 2
goy = PAD + 30 + ((H - 2 * PAD - 40) - mh * gs) / 2
G = lambda x, y: (gox + x * gs, goy + y * gs)
COL = {0: "#ece4ef", 1: "#e9c9b4", 2: "#bdb6c4", 3: "#f3e2b8"}
gm = []
for ty in range(mh):
    for tx in range(mw):
        g = game["ground"][ty * mw + tx]
        t = game["tiles"][ty][tx]
        c = COL[g]
        if t in (21, 23): c = "#bfe6ae"
        elif t == 19 or t == 18: c = "#d5e8c8"
        elif t == 22: c = "#d99a86"
        elif t == 20 and g == 0: c = "#cfc6bd"
        p = G(tx, ty)
        gm.append(f'<rect x="{p[0]:.2f}" y="{p[1]:.2f}" width="{gs+0.3:.2f}" height="{gs+0.3:.2f}" fill="{c}"/>')
gp = [G(x + 0.5, y + 0.5) for x, y in game["route"]]
gm.append('<polyline points="' + " ".join(f"{p[0]:.1f},{p[1]:.1f}" for p in gp) + '" fill="none" stroke="#4f86b8" stroke-width="4" stroke-linejoin="round"/>')
gm.append(arrowheads(gp, 60, "#2f5f8f"))
# balloon stop (the clearing + crates) and drift spot
pl = game["plaza"]
a, b = G(pl["x0"], pl["y0"]), G(pl["x1"] + 1, pl["y1"] + 1)
gm.append(f'<rect x="{a[0]:.1f}" y="{a[1]:.1f}" width="{b[0]-a[0]:.1f}" height="{b[1]-a[1]:.1f}" fill="none" stroke="#e0567a" stroke-width="2" stroke-dasharray="4 3"/>')
gm.append(f'<text x="{(a[0]+b[0])/2:.1f}" y="{a[1]-6:.1f}" font-size="11" text-anchor="middle" fill="#c0395f">水球停車點（遊戲改編）</text>')
for bx, by in game["boxTiles"]:
    p = G(bx, by)
    gm.append(f'<rect x="{p[0]:.1f}" y="{p[1]:.1f}" width="{gs:.1f}" height="{gs:.1f}" fill="#d7a46e" stroke="#8a5a3c"/>')
ra = game["roundabout"]
c = G(ra["x"] + 0.5, ra["y"] + 0.5)
gm.append(f'<circle cx="{c[0]:.1f}" cy="{c[1]:.1f}" r="{(ra["r"]+ra["ring"]+0.8)*gs:.1f}" fill="none" stroke="#f4a64a" stroke-width="2.5" stroke-dasharray="5 4"/>')
gm.append(f'<text x="{c[0]+(ra["r"]+ra["ring"]+1)*gs:.1f}" y="{c[1]+4:.1f}" font-size="11" fill="#b86a10">甩尾寬彎</text>')
for n in game["streetNames"]:
    p = G(n["tile"][0] + 0.5, n["tile"][1] + 0.5)
    gm.append(f'<text x="{p[0]:.1f}" y="{p[1]+4:.1f}" font-size="12" fill="#2f6fb0" font-weight="700" text-anchor="middle">{n["text"]}</text>')
# shortened straights
for (tx, ty, txt) in [(58, 24, "民族路 737 m → 縮短"), (27, 51, "忠義路 1.18 km → 縮短")]:
    p = G(tx, ty)
    gm.append(f'<text x="{p[0]:.1f}" y="{p[1]:.1f}" font-size="11" fill="#5a4650" text-anchor="middle">✂ {txt}</text>')
for k, key in GAME_KEYS.items():
    lm = next(l for l in game["landmarks"] if l["key"] == key)
    p = G(lm["tile"][0] + 0.5, lm["tile"][1] + 0.5)
    gm.append(badge(p[0], p[1], CIRC[k], "#4f9a51" if k == "A" else "#e0567a"))
gm.append(north(W - 30, 60))
game_svg = "".join(gm)

legend_rows = "".join(
    f"<tr><td class=n>{CIRC[k]}</td><td>{html.escape(REAL[k][1])}</td></tr>" for k in REAL
) + "<tr><td class=n style='background:#4f9a51'>Ⓐ</td><td>水果攤＋三個箱子：<b>遊戲改編</b>（現實中沒有），放在民族路右手邊，讓玩家停車放水球</td></tr>"

page = f"""<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>路線對照圖</title>
<style>
body{{margin:0;background:#fff8ee;font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif;color:#3b2f36}}
.wrap{{width:{2*W+40}px;padding:16px 20px}}
h1{{font-size:20px;margin:0 0 4px}} p.sub{{margin:0 0 10px;font-size:13px;color:#6b5a63}}
.panels{{display:flex;gap:0}} .panel{{width:{W}px}} .panel h2{{font-size:15px;margin:6px 0 0 {PAD}px}}
svg{{background:#fff;border:1px solid #e6d8c8}}
table{{border-collapse:collapse;font-size:13px;margin-top:10px}} td{{padding:3px 8px;vertical-align:top}}
td.n{{background:#e0567a;color:#fff;font-weight:700;text-align:center;border-radius:10px}}
.foot{{font-size:11px;color:#6b5a63;margin-top:8px}}
</style></head><body><div class=wrap>
<h1>路線對照：臺南一中 → 臺南高商（實際道路 vs 遊戲關卡）</h1>
<p class=sub>相同編號＝相同地點／轉彎。兩張圖都是北方朝上；藍線＝行車方向。實際約 2.72 km；遊戲以巡航速度直達約 34 秒。</p>
<div class=panels>
<div class=panel><h2>實際道路（OpenStreetMap / OSRM）</h2><svg width="{W}" height="{H}">{real_svg}</svg></div>
<div class=panel><h2>遊戲城市關卡（1 格 = 16 px）</h2><svg width="{W}" height="{H}">{game_svg}</svg></div>
</div>
<table>{legend_rows}</table>
<div class=foot>地圖資料 © OpenStreetMap contributors（ODbL）；路線由 OSRM 依 OSM 計算。遊戲圖保留地標順序、轉彎方向與校門側別，直線路段依比例縮短。</div>
</div></body></html>"""
(HERE / "route-map.html").write_text(page, encoding="utf8")
print("route-map.html written")
