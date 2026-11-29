// Chapter 2 must follow the real route from 臺北市立大學博愛校區 to 國立臺北科技大學 (docs/route/taipei/):
// the order of turns and landmarks, which hand each is on, the way round 景福門, and how we arrive.
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import { TAIPEI } from '../../src/drive/layouts';
import { Ground, TILE, buildWorld, nearestSample } from '../../src/drive/world';

const w = buildWorld(TAIPEI);
const route = w.route;
const centre = (t: [number, number]) => ({ x: (t[0] + 0.5) * TILE, y: (t[1] + 0.5) * TILE });
const heading = (i: number) => {
  const a = route[Math.max(0, i - 3)], b = route[Math.min(route.length - 1, i + 3)];
  return Math.atan2(b.y - a.y, b.x - a.x);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const at = (t: [number, number]) => nearestSample(route, centre(t).x, centre(t).y).index;
function sideOf(t: [number, number]) {
  const p = centre(t);
  const i = at(t);
  const h = heading(i);
  const lx = Math.sin(h), ly = -Math.cos(h); // left normal, y-down
  return (p.x - route[i].x) * lx + (p.y - route[i].y) * ly > 0 ? 'left' : 'right';
}
const lm = (key: string) => {
  const l = TAIPEI.landmarks!.find((x) => x.key === key);
  if (!l) throw new Error(`landmark ${key} missing`);
  return l;
};
const turnAt = (t: [number, number]) => {
  const i = at(t);
  return wrap(heading(Math.min(route.length - 1, i + 14)) - heading(Math.max(0, i - 14)));
};

describe('chapter 2 follows the real 北市大 → 北科 route', () => {
  it('starts outside the 北市大 gate heading west on 愛國西路, the campus on the right', () => {
    expect(Math.abs(wrap(heading(3) - Math.PI))).toBeLessThan(0.3);
    expect(sideOf(lm('utaipei_gate').tile)).toBe('right');
  });

  it('passes the turns and landmarks in the real order', () => {
    const order = ['chongqing_turn', 'president', 'ketagalan_turn', 'roundabout', 'zhongxiao_turn', 'ey', 'ntut_gate'];
    const idx = order.map((k) => at(lm(k).tile));
    for (let i = 1; i < idx.length; i++) expect(idx[i], `${order[i - 1]} before ${order[i]}`).toBeGreaterThanOrEqual(idx[i - 1]);
  });

  it('turns right into 重慶南路, right into 凱達格蘭大道 and right into 忠孝東路', () => {
    for (const k of ['chongqing_turn', 'ketagalan_turn', 'zhongxiao_turn']) expect(turnAt(lm(k).tile), k).toBeGreaterThan(0.7);
  });

  it('keeps 總統府 and 行政院 on the left, as in real life', () => {
    expect(sideOf(lm('president').tile)).toBe('left');
    expect(sideOf(lm('ey').tile)).toBe('left');
  });

  it('goes at least half-way round 景福門 counter-clockwise, the gate in the middle on the left', () => {
    const r = TAIPEI.roundabout!;
    const c = centre([r.x, r.y]);
    let swept = 0;
    let prev: number | null = null;
    for (const s of route) {
      if (Math.hypot(s.x - c.x, s.y - c.y) > (r.r + 1) * TILE) { prev = null; continue; }
      const a = Math.atan2(s.y - c.y, s.x - c.x);
      if (prev !== null) swept += wrap(a - prev);
      prev = a;
    }
    expect(swept).toBeLessThan(-Math.PI); // counter-clockwise on a north-up screen
    expect(sideOf([r.x, r.y])).toBe('left');
  });

  it('arrives heading east on 忠孝東路 with the 北科 main gate on the left (north), then turns in to park', () => {
    expect(Math.abs(wrap(heading(route.length - 4)))).toBeLessThan(0.3);
    expect(sideOf(lm('ntut_gate').tile)).toBe('left');
    const P = TAIPEI.park!;
    expect(P.y * TILE).toBeLessThan(route[route.length - 1].y); // the parking spot is north of the road
    expect(w.ground[Math.floor(P.y) * TAIPEI.mapW + Math.floor(P.x)]).not.toBe(Ground.Blocked);
  });

  it('takes about 35–50 seconds straight through at the usual cruise speed', () => {
    let d = 0;
    for (let i = 1; i < route.length; i++) d += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
    const s = d / CONFIG.cruiseSpeed;
    expect(s).toBeGreaterThanOrEqual(35);
    expect(s).toBeLessThanOrEqual(48);
  });

  it('can be driven end to end', () => {
    for (const s of route) expect(w.ground[Math.floor(s.y / TILE) * TAIPEI.mapW + Math.floor(s.x / TILE)]).not.toBe(Ground.Blocked);
  });
});
