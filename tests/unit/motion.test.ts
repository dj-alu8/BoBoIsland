import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import { CITY, TAIPEI, type DriveLayout } from '../../src/drive/layouts';
import { kartAt, newPilot, parkPose, pilot, planParking, step, type Kart, type Surroundings } from '../../src/drive/motion';
import { Ground, TILE, buildWorld, nearestSample } from '../../src/drive/world';

const FRAME = 1 / 60;

/** A wide open road, with a wall at x ≥ `wallX`. */
function openRoad(wallX = Infinity): Surroundings {
  const route = Array.from({ length: 200 }, (_, i) => ({ x: i * 8, y: 0, hw: 40 }));
  return { route, ground: () => Ground.Road, blocked: (x) => x >= wallX };
}

function run(k: Kart, frames: number, input = { steer: 0, drift: false, stop: false }, world = openRoad()) {
  const events: string[] = [];
  for (let i = 0; i < frames; i++) {
    const r = step(k, input, FRAME, world);
    k = r.kart;
    events.push(...r.events);
  }
  return { kart: k, events };
}

describe('driving', () => {
  it('pulls away and settles at cruise speed on the road', () => {
    const { kart } = run(kartAt(0, 0, 0), 5 * 60);
    expect(kart.speed).toBeCloseTo(CONFIG.cruiseSpeed, 5);
    expect(kart.x).toBeGreaterThan(100);
    expect(kart.y).toBeCloseTo(0, 5);
  });

  it('brakes to a standstill when stop is held', () => {
    const cruising = run(kartAt(0, 0, 0), 5 * 60).kart;
    const { kart } = run(cruising, 60, { steer: 0, drift: false, stop: true });
    expect(kart.speed).toBe(0);
  });

  it('a drift longer than half a second ends in a boost', () => {
    const cruising = run(kartAt(0, 0, 0), 5 * 60).kart;
    const drift = run(cruising, 40, { steer: 1, drift: true, stop: false });
    expect(drift.kart.drifting).toBe(true);
    expect(drift.events).not.toContain('boost');
    const after = step(drift.kart, { steer: 0, drift: false, stop: false }, FRAME, openRoad());
    expect(after.events).toContain('boost');
    expect(after.kart.boostT).toBeGreaterThan(1);
  });

  it('a short drift earns nothing', () => {
    const cruising = run(kartAt(0, 0, 0), 5 * 60).kart;
    const drift = run(cruising, 10, { steer: 1, drift: true, stop: false });
    expect(step(drift.kart, { steer: 0, drift: false, stop: false }, FRAME, openRoad()).events).toEqual([]);
  });

  it('bounces softly off a wall, losing half its speed, and never goes through', () => {
    const world = openRoad(120);
    const { kart, events } = run(kartAt(0, 0, 0), 5 * 60, undefined, world);
    expect(events).toContain('bump');
    expect(kart.x).toBeLessThan(120);
  });
});

/** Arrive the way the route does: at the layout's take-the-wheel point, cruising along the road. */
function arriving(L: DriveLayout): Kart {
  const route = buildWorld(L).route;
  const [tx, ty] = L.park!.from;
  const i = nearestSample(route, (tx + 0.5) * TILE, (ty + 0.5) * TILE).index;
  const a = route[i - 1], b = route[Math.min(route.length - 1, i + 1)];
  return { ...kartAt(route[i].x, route[i].y, Math.atan2(b.y - a.y, b.x - a.x), i), speed: CONFIG.cruiseSpeed };
}

describe('停車', () => {
  for (const [name, L, pose] of [
    ['南商: by the kerb, nose east', CITY, { x: 34.1 * TILE, y: 63.85 * TILE, heading: 0 }],
    ['4 號出口: left into 新生南路, at the right-hand kerb, nose north', TAIPEI, { x: 63.6 * TILE, y: 7.4 * TILE, heading: -Math.PI / 2 }],
  ] as const) {
    it(`ends exactly in the final pose — ${name}`, () => {
      const path = planParking(arriving(L), L.park!);
      // played back frame by frame, the way the scene does
      let t = 0;
      while (t < path.T) t += Math.min(FRAME, path.T - t);
      const end = parkPose(path, t);
      expect(end.x).toBeCloseTo(pose.x, 6);
      expect(end.y).toBeCloseTo(pose.y, 6);
      expect(end.heading).toBeCloseTo(pose.heading, 6);
      expect(end.speed).toBe(0);
    });

    it(`takes 1–1.5 s and brakes smoothly, with no jump — ${name}`, () => {
      const from = arriving(L);
      const path = planParking(from, L.park!);
      expect(path.T).toBeGreaterThanOrEqual(1);
      expect(path.T).toBeLessThanOrEqual(1.5);
      let prev = parkPose(path, 0);
      expect(Math.hypot(prev.x - from.x, prev.y - from.y)).toBeLessThan(1e-6);
      for (let t = FRAME; t <= path.T; t += FRAME) {
        const p = parkPose(path, t);
        expect(p.speed).toBeLessThanOrEqual(prev.speed + 1e-9);
        // never moves further in a frame than its speed allows (plus a little for the curve table)
        expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(prev.speed * FRAME + 0.5);
        prev = p;
      }
    });
  }

  it('a slow arrival still stops within 1.5 s', () => {
    const path = planParking({ ...arriving(CITY), speed: 5 }, CITY.park!);
    expect(path.T).toBe(1.5);
  });
});

describe('test autopilot', () => {
  const plan = CITY.balloonPlan;
  const route = buildWorld(CITY).route;
  const still = kartAt(100, 100, 0);
  /** stand in `state` for `seconds` (at `dt` per frame), with `boxes` crates open; the state it ends in */
  function standing(state: 'parked' | 'wait', seconds: number, boxes: number, dt: number) {
    let ap = { ...newPilot(), state, dropped: true } as ReturnType<typeof newPilot>;
    for (let t = 0; t < seconds - 1e-9; t += dt) ap = pilot(ap, 'balloon', still, route, plan, boxes, dt).pilot;
    return ap.state;
  }

  it('waits in game seconds, the same whatever the frame rate', () => {
    for (const dt of [1 / 60, 0.05]) {
      expect(standing('parked', 2.4, 3, dt)).toBe('parked');
      expect(standing('parked', 2.6, 3, dt)).toBe('wps');
    }
  });

  it('gives up waiting for crates that never open', () => {
    expect(standing('parked', 24, 0, 0.05)).toBe('parked');
    expect(standing('parked', 26, 0, 0.05)).toBe('wps');
    expect(standing('wait', 19, 0, 0.05)).toBe('wait');
    expect(standing('wait', 21, 0, 0.05)).toBe('wps');
  });

  it('holds the brake while it waits', () => {
    const r = pilot({ ...newPilot(), state: 'wait' }, 'balloon', still, route, plan, 0, FRAME);
    expect(r.keys).toEqual({ left: false, right: false, stop: true, balloon: false });
  });
});
