// The city drive must follow the real route from 臺南一中 to 臺南高商, as researched in docs/route/:
// order of landmarks, which hand each is on, the direction of each key turn, and how we arrive.
// Real facts come from docs/route/data/landmarks.json and osrm_route.json (OSM / OSRM).
import { describe, expect, it } from 'vitest';
import { CITY } from '../../src/drive/layouts';
import { TILE, buildWorld, nearestSample } from '../../src/drive/world';

const w = buildWorld(CITY);
const route = w.route;
const centre = (t: [number, number]) => ({ x: (t[0] + 0.5) * TILE, y: (t[1] + 0.5) * TILE });
const heading = (i: number) => {
  const a = route[Math.max(0, i - 3)], b = route[Math.min(route.length - 1, i + 3)];
  return Math.atan2(b.y - a.y, b.x - a.x); // screen coords: x east, y south
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** 'left' / 'right' of the direction of travel, for a point beside the route (map drawn north-up). */
function sideOf(t: [number, number]) {
  const p = centre(t);
  const i = nearestSample(route, p.x, p.y).index;
  const h = heading(i);
  const dx = Math.cos(h), dy = Math.sin(h);
  const lx = dy, ly = -dx; // left normal for y-down screen coordinates
  return { side: (p.x - route[i].x) * lx + (p.y - route[i].y) * ly > 0 ? 'left' : 'right', at: i };
}
const lm = (key: string) => {
  const l = CITY.landmarks!.find((x) => x.key === key);
  if (!l) throw new Error(`landmark ${key} missing`);
  return l;
};

describe('the city drive follows the real 臺南一中 → 臺南高商 route', () => {
  it('starts outside 臺南一中 民族路正門, heading west along 民族路', () => {
    const h = heading(3);
    expect(Math.abs(wrap(h - Math.PI))).toBeLessThan(0.35);
    const gate = centre(lm('tnfsh_gate').tile);
    expect(gate.x).toBeGreaterThan(route[0].x); // the gate is behind us, at the east end of 民族路
  });

  it('passes the landmarks in the real order', () => {
    const order = ['zhongshan_turn', 'roundabout', 'nmtl', 'hayashi', 'jiankang_turn', 'tncvs_gate'];
    const at = order.map((k) => nearestSample(route, centre(lm(k).tile).x, centre(lm(k).tile).y).index);
    for (let i = 1; i < at.length; i++) expect(at[i], `${order[i - 1]} before ${order[i]}`).toBeGreaterThanOrEqual(at[i - 1]);
  });

  it('keeps each landmark on the same hand as in real life', () => {
    expect(sideOf(lm('roundabout').tile).side).toBe('left'); // 湯德章紀念公園, driving round it counter-clockwise
    expect(sideOf(lm('nmtl').tile).side).toBe('left'); // 國立臺灣文學館
    expect(sideOf(lm('hayashi').tile).side).toBe('right'); // 林百貨 on 忠義路
    expect(sideOf(lm('tncvs_gate').tile).side).toBe('right'); // 南商 健康路大門
  });

  it('turns left from 民族路 into 中山路, and left again at the end of 忠義路 into 健康路', () => {
    for (const k of ['zhongshan_turn', 'jiankang_turn']) {
      const p = centre(lm(k).tile);
      const i = nearestSample(route, p.x, p.y).index;
      const turn = wrap(heading(Math.min(route.length - 1, i + 14)) - heading(Math.max(0, i - 14)));
      expect(turn, k).toBeLessThan(-0.7); // left turn = heading rotates counter-clockwise on a north-up map
    }
  });

  it('goes round 湯德章紀念公園 counter-clockwise, the way Taiwan traffic does', () => {
    const r = CITY.roundabout!;
    const c = centre([r.x, r.y]);
    let swept = 0;
    let prev: number | null = null;
    for (const s of route) {
      const d = Math.hypot(s.x - c.x, s.y - c.y);
      if (d > (r.r + 1) * TILE) { prev = null; continue; }
      const a = Math.atan2(s.y - c.y, s.x - c.x);
      if (prev !== null) swept += wrap(a - prev);
      prev = a;
    }
    expect(swept).toBeLessThan(-Math.PI / 2); // at least a quarter turn, counter-clockwise on screen
  });

  it('arrives heading east on 健康路一段 with the 南商 gate on the right', () => {
    const h = heading(route.length - 4);
    expect(Math.abs(wrap(h - 0))).toBeLessThan(0.35);
    const gate = centre(lm('tncvs_gate').tile);
    expect(gate.y).toBeGreaterThan(route[route.length - 1].y); // south of the road
  });

  it('marks the fruit stall as a game addition, not a real landmark', () => {
    expect(CITY.landmarks!.find((l) => l.key === 'fruit_stand')?.fictional).toBe(true);
  });
});
