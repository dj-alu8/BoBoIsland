// Chapter 2 must follow the real route from 臺北市立大學博愛校區 to 捷運忠孝新生站 4 號出口 (docs/route/taipei/):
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

describe('chapter 2 follows the real 北市大 → 忠孝新生站 4 號出口 route', () => {
  it('starts outside the 北市大 gate heading west on 愛國西路, the campus on the right', () => {
    expect(Math.abs(wrap(heading(3) - Math.PI))).toBeLessThan(0.3);
    expect(sideOf(lm('utaipei_gate').tile)).toBe('right');
  });

  it('passes the turns and landmarks in the real order', () => {
    const order = ['chongqing_turn', 'president', 'ketagalan_turn', 'roundabout', 'zhongxiao_turn', 'ey', 'xinsheng_turn', 'exit4'];
    const idx = order.map((k) => at(lm(k).tile));
    for (let i = 1; i < idx.length; i++) expect(idx[i], `${order[i - 1]} before ${order[i]}`).toBeGreaterThanOrEqual(idx[i - 1]);
  });

  it('turns right into 重慶南路, right into 凱達格蘭大道, right into 忠孝東路, then left into 新生南路', () => {
    for (const k of ['chongqing_turn', 'ketagalan_turn', 'zhongxiao_turn']) expect(turnAt(lm(k).tile), k).toBeGreaterThan(0.7);
    expect(turnAt(lm('xinsheng_turn').tile)).toBeLessThan(-0.7);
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

  it('ends heading north on 新生南路 and parks at the right-hand kerb, 4 號出口 just beside on the north-east corner', () => {
    expect(Math.abs(wrap(heading(route.length - 4) + Math.PI / 2))).toBeLessThan(0.3);
    expect(sideOf(lm('exit4').tile)).toBe('right');
    const P = TAIPEI.park!;
    const end = route[route.length - 1];
    expect(P.x * TILE).toBeGreaterThan(end.x); // pulled over to the right of the lane
    expect(w.ground[Math.floor(P.y) * TAIPEI.mapW + Math.floor(P.x)]).toBe(Ground.Road);
    // she waits on the sidewalk a few steps from the kart; the exit's box (anchored at its middle, the ④ column on its
    // near end) stands just beyond her
    const exit4 = lm('exit4').art!;
    for (const a of exit4) {
      const [ax, ay] = a.at;
      expect(Math.hypot(ax - P.x, ay - P.y), a.key).toBeLessThan(a.key === 'girl' ? 4 : 7.5);
      expect(w.ground[Math.floor(ay - 0.5) * TAIPEI.mapW + Math.floor(ax)], a.key).not.toBe(Ground.Road);
    }
  });

  it('takes about half a minute straight through at the usual cruise speed', () => {
    let d = 0;
    for (let i = 1; i < route.length; i++) d += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
    const s = d / CONFIG.cruiseSpeed;
    expect(s).toBeGreaterThanOrEqual(28);
    expect(s).toBeLessThanOrEqual(40);
  });

  it('can be driven end to end', () => {
    for (const s of route) expect(w.ground[Math.floor(s.y / TILE) * TAIPEI.mapW + Math.floor(s.x / TILE)]).not.toBe(Ground.Blocked);
  });
});
