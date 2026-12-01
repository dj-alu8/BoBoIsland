import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import { CITY, FOREST, TAIPEI } from '../../src/drive/layouts';
import { Ground, TILE, buildWorld, nearestSample } from '../../src/drive/world';

/** Fingerprint of everything that makes up a drive map: tiles, drivable ground, decorations, strawberries, route. */
function fingerprint(w: { tiles: number[][]; ground: Uint8Array; decor: unknown[]; berries: unknown[]; route: { x: number; y: number }[] }) {
  const h = createHash('sha256');
  h.update(JSON.stringify(w.tiles));
  h.update(Buffer.from(w.ground));
  h.update(JSON.stringify(w.decor));
  h.update(JSON.stringify(w.berries));
  h.update(JSON.stringify(w.route.map((s) => [Math.round(s.x), Math.round(s.y)])));
  return h.digest('hex').slice(0, 16);
}

/** Seconds to cover `px` of road at cruise speed (the car keeps cruising; no stops). */
const secondsFor = (px: number) => px / CONFIG.cruiseSpeed;
const routeLength = (route: { x: number; y: number }[], upTo = route.length - 1) => {
  let d = 0;
  for (let i = 1; i <= upTo; i++) d += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
  return d;
};

describe('the forest drive is kept exactly as it was', () => {
  it('builds the same map, decorations, strawberries and route as before the city was added', () => {
    expect(fingerprint(buildWorld(FOREST))).toBe('07ddb2c01650e330');
  });

  it('is marked with outing places, not the school names', () => {
    const names = [FOREST.start.label, FOREST.end.label];
    for (const school of Object.values(CONFIG.story.schools)) expect(names).not.toContain(school);
  });
});

describe('the city maps are drawn from the layout data, unchanged', () => {
  it('builds the same 南一中 → 南商 and 北市大 → 4 號出口 maps', () => {
    expect(fingerprint(buildWorld(CITY))).toBe('8dd5a3e03c2e6e08');
    expect(fingerprint(buildWorld(TAIPEI))).toBe('6c2e8a320e3be5e8');
  });
});

describe('the short city drive for 放學後，南商見', () => {
  const w = buildWorld(CITY);
  const g = (x: number, y: number) => w.ground[Math.floor(y / TILE) * CITY.mapW + Math.floor(x / TILE)];

  it('runs from 南一中 to 南商', () => {
    expect(CITY.start.label).toBe(CONFIG.story.schools.boy);
    expect(CITY.end.label).toBe(CONFIG.story.schools.girl);
  });

  it('takes about 30–40 seconds straight through at the usual cruise speed', () => {
    const s = secondsFor(routeLength(w.route));
    expect(s).toBeGreaterThanOrEqual(28);
    expect(s).toBeLessThanOrEqual(36); // + a few seconds for pulling away and the bends
  });

  it('reaches the fruit stand 10–15 seconds after setting off', () => {
    const [px, py] = CITY.fruitStand!;
    const at = nearestSample(w.route, (px + 0.5) * TILE, (py + 0.5) * TILE).index;
    const s = secondsFor(routeLength(w.route, at));
    expect(s).toBeGreaterThanOrEqual(9);
    expect(s).toBeLessThanOrEqual(14);
  });

  it('has a wide bend that is good for drifting', () => {
    expect(Math.max(...CITY.control.map((c) => c[2]))).toBeGreaterThanOrEqual(3.2);
  });

  it('can be driven end to end: every point of the road is drivable', () => {
    for (const s of w.route) expect(g(s.x, s.y)).not.toBe(Ground.Blocked);
  });

  it('puts three crates in a row beside the fruit stand, with one-balloon spots at both ends', () => {
    const boxes = CITY.boxTiles;
    expect(boxes).toHaveLength(3);
    const row = boxes[0][1];
    expect(boxes.every(([, y]) => y === row)).toBe(true);
    const xs = boxes.map(([x]) => x).sort((a, b) => a - b);
    expect(xs[2] - xs[0]).toBe(2);
    // a balloon on a mark reaches 3 tiles along the row: all three crates
    for (const [mx, my] of CITY.markTiles) {
      expect(my).toBe(row);
      expect(Math.max(...xs.map((x) => Math.abs(x - mx)))).toBeLessThanOrEqual(3);
    }
    // the clearing with the crates is right next to the stand and opens onto the road
    const [fx, fy] = CITY.fruitStand!;
    expect(Math.abs(fx - xs[1]) + Math.abs(fy - row)).toBeLessThanOrEqual(8);
    const p = CITY.plaza;
    let touchesRoad = false;
    for (let x = p.x0; x <= p.x1; x++) for (const y of [p.y0 - 1, p.y1 + 1]) if (w.ground[y * CITY.mapW + x] === Ground.Road) touchesRoad = true;
    expect(touchesRoad).toBe(true);
  });

  it('the hand-painted sign at the last bend points the way to 南商 on screen', () => {
    const sign = CITY.roadSign!;
    const gate = w.route[w.route.length - 1];
    const signX = (sign.tile[0] + 0.5) * TILE;
    const arrowRight = sign.text.includes('→');
    expect(arrowRight ? gate.x > signX : gate.x < signX).toBe(true);
    // and it stands beside the road, near its last stretch
    const near = nearestSample(w.route, signX, (sign.tile[1] + 0.5) * TILE);
    expect(near.index).toBeGreaterThan(w.route.length * 0.75);
    expect(g(signX, (sign.tile[1] + 0.5) * TILE)).not.toBe(Ground.Road);
  });

  it('from the main road you can already see the three crates and the space to stop', () => {
    const crateY = (CITY.boxTiles[0][1] + 0.5) * TILE;
    for (const [bx] of CITY.boxTiles) {
      const s = w.route[nearestSample(w.route, (bx + 0.5) * TILE, crateY).index];
      // the camera shows 135px above the car; keep the crates well inside that
      expect(s.y - crateY).toBeLessThan(110);
    }
  });

  it("the stall's awning never covers the clearing, the crates or the balloon marks", () => {
    const [fx] = CITY.fruitStand!;
    const left = fx + 0.5 - CITY.fruitStandHalfW!, right = fx + 0.5 + CITY.fruitStandHalfW!;
    expect(right).toBeLessThanOrEqual(CITY.plaza.x0);
    for (const [x] of [...CITY.boxTiles, ...CITY.markTiles]) expect(x + 1 <= left || x >= right).toBe(true);
  });

  it('lets you drive past the crates without stopping (the clearing is optional)', () => {
    for (const s of w.route) {
      const tx = Math.floor(s.x / TILE), ty = Math.floor(s.y / TILE);
      expect(CITY.boxTiles.some(([bx, by]) => Math.abs(bx - tx) <= 1 && Math.abs(by - ty) <= 1)).toBe(false);
    }
  });
});
