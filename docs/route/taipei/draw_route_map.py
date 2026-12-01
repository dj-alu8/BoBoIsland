"""Chapter 2 route comparison: the real 臺北市立大學博愛校區 → 捷運忠孝新生站 4 號出口 drive (OpenStreetMap / OSRM) beside
the game's Taipei map. Reads data/roads.json, data/osrm_curb_gate.json, data/game_taipei.json
(npx vite-node docs/route/taipei/dump-game.ts). Writes route-map.html; render: node docs/route/taipei/shoot-map.mjs
Run: python docs/route/taipei/draw_route_map.py"""
import json, math, pathlib, html

HERE = pathlib.Path(__file__).parent
DATA = HERE / "data"
roads = json.loads((DATA / "roads.json").read_text(encoding="utf8"))["elements"]
osrm = json.loads((DATA / "osrm_curb_gate.json").read_text(encoding="utf8"))["routes"][0]
game = json.loads((DATA / "game_taipei.json").read_text(encoding="utf8"))
LAT0 = math.radians(25.04)


def m(lon, lat):
    return ((lon - 121.52) * 111320 * math.cos(LAT0), (lat - 25.04) * 110570)


REAL = {
    "1": ((121.5134975, 25.0355309), "臺北市立大學博愛校區 愛國西路大門（出發往西，校門在右手）"),
    "2": ((121.512491, 25.035312), "愛國西路 → 右轉重慶南路一段"),
    "3": ((121.51198, 25.04), "總統府（重慶南路北行時在左前方）"),
    "4": ((121.512914, 25.039934), "重慶南路 → 右轉凱達格蘭大道"),
    "5": ((121.517673, 25.039021), "景福門圓環：逆時針繞約四分之三圈，城門在左"),
    "6": ((121.519715, 25.04558), "中山南路 → 右轉忠孝東路一段"),
    "7": ((121.52096, 25.04632), "行政院（左手）"),
    "8": ((121.5332046, 25.0424584), "捷運忠孝新生站 4 號出口（東北角）：左轉新生南路，靠右路邊停車"),
}
GAME_KEYS = {"1": "utaipei_gate", "2": "chongqing_turn", "3": "president", "4": "ketagalan_turn", "5": "roundabout", "6": "zhongxiao_turn", "7": "ey", "8": "exit4"}
CIRC = {"1": "①", "2": "②", "3": "③", "4": "④", "5": "⑤", "6": "⑥", "7": "⑦", "8": "⑧"}
W, H, PAD = 560, 520, 36


def arrowheads(pts, every, color):
    out, acc = [], 0
    for i in range(1, len(pts)):
        a, b = pts[i - 1], pts[i]
        acc += math.dist(a, b)
        if acc >= every and i < len(pts) - 2:
            acc = 0
            g = math.atan2(b[1] - a[1], b[0] - a[0])
            l, r = g + 2.6, g - 2.6
            out.append(f'<polygon points="{b[0]:.1f},{b[1]:.1f} {b[0]+9*math.cos(l):.1f},{b[1]+9*math.sin(l):.1f} {b[0]+9*math.cos(r):.1f},{b[1]+9*math.sin(r):.1f}" fill="{color}"/>')
    return "".join(out)


def badge(x, y, k, fill="#e0567a"):
    return (f'<circle cx="{x:.1f}" cy="{y:.1f}" r="11" fill="{fill}" stroke="#fff" stroke-width="2"/>'
            f'<text x="{x:.1f}" y="{y+4.5:.1f}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">{k}</text>')


def north(x, y):
    return (f'<g transform="translate({x},{y})"><polygon points="0,-18 7,6 0,1 -7,6" fill="#3b2f36"/>'
            f'<text x="0" y="22" text-anchor="middle" font-size="13" font-weight="700" fill="#3b2f36">N</text></g>')


# ---- real
# OSRM's route runs to the 北科 gate; the date ends earlier: cut it at the 忠孝東路 × 新生南路 crossing, then a left
# turn north up 新生南路 to 4 號出口 on the north-east corner
CROSSING = (121.53300, 25.04225)
coords = osrm["geometry"]["coordinates"]
cut = min(range(len(coords)), key=lambda i: (coords[i][0] - CROSSING[0]) ** 2 + (coords[i][1] - CROSSING[1]) ** 2)
route_m = [m(*c) for c in coords[:cut + 1]] + [m(*CROSSING), m(121.53312, 25.04246)]
xs = [p[0] for p in route_m]; ys = [p[1] for p in route_m]
x0, x1, y0, y1 = min(xs) - 150, max(xs) + 150, min(ys) - 150, max(ys) + 150
s = min((W - 2 * PAD) / (x1 - x0), (H - 2 * PAD - 30) / (y1 - y0))
ox = PAD + ((W - 2 * PAD) - (x1 - x0) * s) / 2
oy = PAD + 30 + ((H - 2 * PAD - 30) - (y1 - y0) * s) / 2
X = lambda p: (ox + (p[0] - x0) * s, oy + (y1 - p[1]) * s)
real = []
for e in roads:
    if "highway" not in e["tags"] or "geometry" not in e:
        continue
    pts = [X(m(p["lon"], p["lat"])) for p in e["geometry"]]
    real.append('<polyline points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in pts) + '" fill="none" stroke="#cfc6bd" stroke-width="4" stroke-linecap="round"/>')
rp = [X(p) for p in route_m]
real.append('<polyline points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in rp) + '" fill="none" stroke="#4f86b8" stroke-width="5" stroke-linejoin="round"/>')
real.append(arrowheads(rp, 70, "#2f5f8f"))
for n, lo, la in [("愛國西路", 121.5155, 25.0349), ("重慶南路", 121.5113, 25.0375), ("凱達格蘭大道", 121.5150, 25.0410), ("中山南路", 121.5207, 25.0428), ("忠孝東路", 121.5285, 25.0447)]:
    a, b = X(m(lo, la))
    real.append(f'<text x="{a:.1f}" y="{b:.1f}" font-size="12" fill="#2f6fb0" font-weight="700" text-anchor="middle">{n}</text>')
for k, (ll, _) in REAL.items():
    a, b = X(m(*ll))
    real.append(badge(a, b, CIRC[k]))
real.append(f'<g transform="translate({W-PAD-500*s},{H-20})"><rect width="{500*s:.1f}" height="4" fill="#3b2f36"/><text x="0" y="-5" font-size="11">500 m</text></g>')
real.append(north(W - 28, 58))

# ---- game
mw, mh = game["mapW"], game["mapH"]
gs = min((W - 2 * PAD) / mw, (H - 2 * PAD - 30) / mh)
gox = PAD + ((W - 2 * PAD) - mw * gs) / 2
goy = PAD + 30 + ((H - 2 * PAD - 30) - mh * gs) / 2
G = lambda x, y: (gox + x * gs, goy + y * gs)
COL = {0: "#ece4ef", 1: "#e9c9b4", 2: "#bdb6c4", 3: "#f3e2b8"}
gm = []
for ty in range(mh):
    for tx in range(mw):
        g = game["ground"][ty * mw + tx]; t = game["tiles"][ty][tx]
        c = COL[g]
        if t in (21, 23): c = "#bfe6ae"
        elif t in (18, 19): c = "#d5e8c8"
        elif t == 5 and g == 0: c = "#f3e9d6"
        elif t == 20 and g == 0: c = "#cfc6bd"
        a, b = G(tx, ty)
        gm.append(f'<rect x="{a:.2f}" y="{b:.2f}" width="{gs+0.3:.2f}" height="{gs+0.3:.2f}" fill="{c}"/>')
gp = [G(x + 0.5, y + 0.5) for x, y in game["route"]]
pk = game["park"]
gp.append(G(pk["x"], pk["y"]))
gm.append('<polyline points="' + " ".join(f"{a:.1f},{b:.1f}" for a, b in gp) + '" fill="none" stroke="#4f86b8" stroke-width="4" stroke-linejoin="round"/>')
gm.append(arrowheads(gp, 60, "#2f5f8f"))
ra = game["roundabout"]
cx, cy = G(ra["x"] + 0.5, ra["y"] + 0.5)
gm.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{(ra["r"]+ra["ring"]+0.8)*gs:.1f}" fill="none" stroke="#f4a64a" stroke-width="2.5" stroke-dasharray="5 4"/>')
gm.append(f'<text x="{cx+(ra["r"]+ra["ring"]+1)*gs:.1f}" y="{cy+4:.1f}" font-size="11" fill="#b86a10">甩尾寬彎</text>')
a, b = G(pk["x"], pk["y"])
gm.append(f'<rect x="{a-8:.1f}" y="{b-8:.1f}" width="16" height="16" fill="none" stroke="#e0567a" stroke-width="2" stroke-dasharray="3 2"/>')
gm.append(f'<text x="{a:.1f}" y="{b-12:.1f}" font-size="11" text-anchor="middle" fill="#c0395f">自動停車</text>')
for n in game["streetNames"]:
    a, b = G(n["tile"][0] + 0.5, n["tile"][1] + 0.5)
    gm.append(f'<text x="{a:.1f}" y="{b+4:.1f}" font-size="12" fill="#2f6fb0" font-weight="700" text-anchor="middle">{n["text"]}</text>')
for (tx, ty, txt) in [(10, 56, "重慶南路 514 m"), (58, 18, "忠孝東路 1.63 km → 縮短"), (44, 24, "中山南路 731 m → 縮短")]:
    a, b = G(tx, ty)
    gm.append(f'<text x="{a:.1f}" y="{b:.1f}" font-size="11" fill="#5a4650" text-anchor="middle">✂ {txt}</text>')
for k, key in GAME_KEYS.items():
    lm = next(l for l in game["landmarks"] if l["key"] == key)
    a, b = G(lm["tile"][0] + 0.5, lm["tile"][1] + 0.5)
    gm.append(badge(a, b, CIRC[k]))
gm.append(north(W - 28, 58))

legend = "".join(f"<tr><td class=n>{CIRC[k]}</td><td>{html.escape(v[1])}</td></tr>" for k, v in REAL.items())
page = f"""<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>第二章路線對照</title>
<style>
body{{margin:0;background:#fff8ee;font-family:"Microsoft JhengHei","Noto Sans TC",sans-serif;color:#3b2f36}}
.wrap{{width:{2*W+40}px;padding:16px 20px}} h1{{font-size:20px;margin:0 0 4px}} p.sub{{margin:0 0 10px;font-size:13px;color:#6b5a63}}
.panels{{display:flex}} .panel{{width:{W}px}} .panel h2{{font-size:15px;margin:6px 0 0 {PAD}px}}
svg{{background:#fff;border:1px solid #e6d8c8}} table{{border-collapse:collapse;font-size:13px;margin-top:10px}} td{{padding:3px 8px}}
td.n{{background:#e0567a;color:#fff;font-weight:700;text-align:center;border-radius:10px}} .foot{{font-size:11px;color:#6b5a63;margin-top:8px}}
</style></head><body><div class=wrap>
<h1>第二章路線對照：臺北市立大學博愛校區 → 捷運忠孝新生站 4 號出口（實際道路 vs 遊戲關卡）</h1>
<p class=sub>相同編號＝相同地點／轉彎。兩張圖都北方朝上；藍線＝行車方向。實際約 3.4 km（約 5 分鐘）；遊戲以巡航速度直達約 36 秒。</p>
<div class=panels>
<div class=panel><h2>實際道路（OpenStreetMap / OSRM）</h2><svg width="{W}" height="{H}">{"".join(real)}</svg></div>
<div class=panel><h2>遊戲台北關卡（1 格 = 16 px）</h2><svg width="{W}" height="{H}">{"".join(gm)}</svg></div>
</div><table>{legend}</table>
<div class=foot>地圖資料 © OpenStreetMap contributors（ODbL）；路線由 OSRM 依 OSM 計算，到忠孝東路 × 新生南路口截斷，再左轉新生南路到 4 號出口（OSM node 3273605578；出口位置依台北捷運官方站圖）。遊戲保留轉彎順序與方向、圓環繞行方向、地標與出口側別；直線縮短。</div>
</div></body></html>"""
(HERE / "route-map.html").write_text(page, encoding="utf8")
print("route-map.html written")
