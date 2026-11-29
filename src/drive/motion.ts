// How the kart moves: one physics step, the scripted 停車 at the end of a chapter route, and the test autopilot.
// Pure — no Phaser, no scene — so the feel of the kart and the final parking pose are unit-testable. The Drive
// scene feeds in the controls and what the ground is like, and turns the returned events into sound and effects.
import { CONFIG } from '../config';
import type { DriveLayout } from './layouts';
import { Ground, TILE, nearestSample, type Sample } from './world';

/** Everything about the kart that carries over from one frame to the next. */
export interface Kart {
  x: number;
  y: number;
  /** where the nose points */
  heading: number;
  /** where the kart is actually going (lags behind the heading in a drift) */
  moveAngle: number;
  speed: number;
  /** nearest route sample, for the steering assist and the route beats */
  routeIdx: number;
  driftTime: number;
  drifting: boolean;
  /** seconds of boost left after a long drift */
  boostT: number;
}

/** What the player (or the autopilot) is holding this frame. */
export interface Steering {
  /** −1 left, 0 straight, 1 right */
  steer: number;
  drift: boolean;
  stop: boolean;
}

/** The world as the kart feels it. */
export interface Surroundings {
  ground(x: number, y: number): number;
  /** walls, the map edge, and closed crates */
  blocked(x: number, y: number): boolean;
  route: Sample[];
}

/** 'boost': a drift long enough to earn a boost has just ended. 'bump': the kart bounced off something. */
export type MotionEvent = 'boost' | 'bump';

/** −π..π, the same as Phaser.Math.Angle.Wrap */
export function wrapAngle(a: number) {
  const r = Math.PI * 2;
  return -Math.PI + ((((a + Math.PI) % r) + r) % r);
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function kartAt(x: number, y: number, heading: number, routeIdx = 0): Kart {
  return { x, y, heading, moveAngle: heading, speed: 0, routeIdx, driftTime: 0, drifting: false, boostT: 0 };
}

/** One frame of driving. */
export function step(k: Kart, input: Steering, dt: number, world: Surroundings): { kart: Kart; events: MotionEvent[] } {
  const events: MotionEvent[] = [];
  const steer = input.steer;
  const ground = world.ground(k.x, k.y);
  let { heading, moveAngle, speed, driftTime, boostT } = k;

  const drifting = input.drift && steer !== 0 && speed > 22;
  if (drifting) driftTime += dt;
  else if (driftTime > 0) {
    if (driftTime > 0.5) {
      boostT = 1.1;
      events.push('boost');
    }
    driftTime = 0;
  }

  const rate = drifting ? 3.0 : speed < 5 ? 1.4 : 1.9;
  heading += steer * rate * dt;

  // gentle steering assist along the road when no direction is held
  const routeIdx = nearestSample(world.route, k.x, k.y, k.routeIdx).index;
  if (steer === 0 && !drifting && ground === Ground.Road && CONFIG.steerAssist > 0 && speed > 10) {
    const ahead = world.route[Math.min(world.route.length - 1, routeIdx + 14)];
    const want = Math.atan2(ahead.y - k.y, ahead.x - k.x);
    heading += clamp(wrapAngle(want - heading), -CONFIG.steerAssist * dt, CONFIG.steerAssist * dt);
  }
  heading = wrapAngle(heading);

  const follow = drifting ? 2.2 : 12;
  moveAngle = wrapAngle(moveAngle + clamp(wrapAngle(heading - moveAngle), -follow * dt, follow * dt));

  // speed
  boostT = Math.max(0, boostT - dt);
  let target = CONFIG.cruiseSpeed * (ground === Ground.Grass ? 0.6 : 1);
  if (boostT > 0) target *= 1.5;
  if (input.stop) target = 0;
  const accel = input.stop ? 110 : speed > target ? 60 : 45;
  speed += clamp(target - speed, -accel * dt, accel * dt);

  // move with soft bounce
  const vx = Math.cos(moveAngle) * speed * dt;
  const vy = Math.sin(moveAngle) * speed * dt;
  const probe = (x: number, y: number) => world.blocked(x + Math.cos(moveAngle) * 6, y + Math.sin(moveAngle) * 6);
  let nx = k.x + vx, ny = k.y + vy;
  if (probe(nx, ny)) {
    const blockX = probe(k.x + vx, k.y);
    const blockY = probe(k.x, k.y + vy);
    let dx = Math.cos(moveAngle), dy = Math.sin(moveAngle);
    if (blockX || !blockY) dx = -dx;
    if (blockY || !blockX) dy = -dy;
    moveAngle = Math.atan2(dy, dx);
    heading = wrapAngle(heading + wrapAngle(moveAngle - heading) * 0.5);
    speed *= 0.5;
    nx = k.x + Math.cos(moveAngle) * 2;
    ny = k.y + Math.sin(moveAngle) * 2;
    if (world.blocked(nx, ny)) { nx = k.x; ny = k.y; }
    events.push('bump');
  }
  return { kart: { x: nx, y: ny, heading, moveAngle, speed, routeIdx, driftTime, drifting, boostT }, events };
}

// ------------------------------------------------------------------ 停車

/** a point on a cubic Bézier curve */
function bezier(p: [number, number][], t: number): [number, number] {
  const a = 1 - t;
  return [
    a * a * a * p[0][0] + 3 * a * a * t * p[1][0] + 3 * a * t * t * p[2][0] + t * t * t * p[3][0],
    a * a * a * p[0][1] + 3 * a * a * t * p[1][1] + 3 * a * t * t * p[2][1] + t * t * t * p[3][1],
  ];
}

/** The pull-in, planned once when the game takes the wheel. */
export interface ParkPath {
  /** seconds from taking the wheel to standing still */
  T: number;
  /** length of the curve, px */
  D: number;
  pts: [number, number][];
  /** arc length at 40 even steps of the curve parameter */
  lut: number[];
  /** final heading */
  h3: number;
}

export interface Pose { x: number; y: number; heading: number; speed: number }

/**
 * Keep rolling, ease over to the parking spot (in tiles, as the layout gives it) along a smooth curve, and brake so
 * the whole pull-in takes 1–1.5 s.
 */
export function planParking(from: Kart, spot: NonNullable<DriveLayout['park']>): ParkPath {
  const x0 = from.x, y0 = from.y, h0 = from.moveAngle;
  const x3 = spot.x * TILE, y3 = spot.y * TILE, h3 = spot.heading ?? 0;
  const k = Math.max(12, Math.hypot(x3 - x0, y3 - y0) * 0.42);
  const pts: [number, number][] = [[x0, y0], [x0 + Math.cos(h0) * k, y0 + Math.sin(h0) * k], [x3 - Math.cos(h3) * k, y3 - Math.sin(h3) * k], [x3, y3]];
  // arc length table, so the speed along the curve follows the braking profile exactly
  const lut = [0];
  let prev = bezier(pts, 0);
  for (let i = 1; i <= 40; i++) { const q = bezier(pts, i / 40); lut.push(lut[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; }
  const D = Math.max(24, lut[40]);
  const v0 = Math.max(24, from.speed);
  // s(u) = D (1.5u − 0.5u³): starts at v0, ends at rest with no jolt
  const T = clamp((1.5 * D) / v0, 1.0, 1.5);
  return { T, D, pts, lut, h3 };
}

/** Where the kart is `t` seconds into the pull-in; at `t ≥ T` it stands at the spot in the final heading. */
export function parkPose(p: ParkPath, t: number): Pose {
  const u = Math.min(1, t / p.T);
  const s = p.D * (1.5 * u - 0.5 * u * u * u);
  // distance along the curve → curve parameter
  let j = 1;
  while (j < 40 && p.lut[j] < s) j++;
  const q = Math.min(1, (j - 1 + (s - p.lut[j - 1]) / Math.max(1e-6, p.lut[j] - p.lut[j - 1])) / 40);
  const [x, y] = bezier(p.pts, q);
  const [ax, ay] = bezier(p.pts, Math.max(0, q - 0.02)), [bx, by] = bezier(p.pts, Math.min(1, q + 0.02));
  return { x, y, heading: u < 1 ? Math.atan2(by - ay, bx - ax) : p.h3, speed: ((1.5 * p.D) / p.T) * (1 - u * u) };
}

// ------------------------------------------------------------------ test autopilot

export interface Pilot {
  state: 'route' | 'wps' | 'braking' | 'parked' | 'wait' | 'done';
  wp: number;
  dropped: boolean;
  /** seconds (game time) spent waiting in the current state */
  wait: number;
}
export interface PilotKeys { left: boolean; right: boolean; stop: boolean; balloon: boolean }

export const newPilot = (): Pilot => ({ state: 'route', wp: 0, dropped: false, wait: 0 });

/** After the crates open, stand a moment so the splash plays out; give up waiting after a while either way. */
const SETTLE = 2.5, PARKED_GIVE_UP = 25, WAIT_GIVE_UP = 20;

/**
 * 'balloon' follows the road until the layout's trigger point, then drives the clearing's waypoints, drops one
 * balloon when the kart's rear is over the mark, waits for the crates, and rejoins. Any other plan follows the road.
 */
export function pilot(
  ap: Pilot, plan: 'balloon' | 'other', k: Kart, route: Sample[], balloons: DriveLayout['balloonPlan'], boxesOpened: number, dt: number,
): { pilot: Pilot; keys: PilotKeys } {
  const next = { ...ap };
  const keys: PilotKeys = { left: false, right: false, stop: false, balloon: false };
  const toward = (x: number, y: number) => {
    const diff = wrapAngle(Math.atan2(y - k.y, x - k.x) - k.heading);
    keys.left = diff < -0.06;
    keys.right = diff > 0.06;
  };
  const at = ([tx, ty]: [number, number]) => [(tx + 0.5) * TILE, (ty + 0.5) * TILE] as const;
  const dist = (p: readonly [number, number]) => Math.hypot(p[0] - k.x, p[1] - k.y);
  const followRoute = () => {
    const a = route[Math.min(route.length - 1, k.routeIdx + 16)];
    toward(a.x, a.y);
  };
  const out = () => ({ pilot: next, keys });
  if (plan !== 'balloon' || next.state === 'done') { followRoute(); return out(); }

  if (next.state === 'route') {
    followRoute();
    if (dist(at(balloons.trigger)) < 26) next.state = 'wps';
    return out();
  }
  if (next.state === 'braking') {
    // pull up so the kart's rear ends on the mark, then drop the balloon while standing still
    keys.stop = true;
    if (k.speed < 0.5) {
      keys.balloon = true;
      Object.assign(next, { state: 'parked', dropped: true, wait: 0 });
    }
    return out();
  }
  if (next.state === 'parked' || next.state === 'wait') {
    keys.stop = true;
    next.wait += dt;
    const go = next.state === 'parked'
      ? (boxesOpened >= 3 && next.wait > SETTLE) || next.wait > PARKED_GIVE_UP
      : boxesOpened >= 3 || next.wait > WAIT_GIVE_UP;
    if (go) next.state = 'wps';
    return out();
  }
  const target = at(balloons.waypoints[next.wp]);
  toward(...target);
  const rx = k.x - Math.cos(k.heading) * 14, ry = k.y - Math.sin(k.heading) * 14;
  if (!next.dropped && balloons.stopToDrop) {
    // start braking when the rear point would come to rest on the centre of the mark
    const [dx, dy] = at(balloons.drop);
    const ahead = (dx - rx) * Math.cos(k.heading) + (dy - ry) * Math.sin(k.heading);
    const brake = (k.speed * k.speed) / (2 * 110);
    if (Math.floor(rx / TILE) === balloons.drop[0] && ahead <= brake + 1) { next.state = 'braking'; return out(); }
  } else if (!next.dropped && Math.floor(rx / TILE) === balloons.drop[0] && Math.floor(ry / TILE) === balloons.drop[1]) {
    keys.balloon = true;
    next.dropped = true;
  }
  if (dist(target) < 12) {
    next.wp++;
    if (next.wp >= balloons.waypoints.length) next.state = 'done';
    else if (next.wp === balloons.waitAt) { next.state = 'wait'; next.wait = 0; }
  }
  return out();
}
