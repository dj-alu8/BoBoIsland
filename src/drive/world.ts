// The drive map: one winding road from the cottage to the picnic woods.
// Built from a handful of control points, sampled into a dense centre line.
import { CONFIG } from '../config';

export const TILE = 16;
export const MAP_W = 150;
export const MAP_H = 100;

export const T = {
  GRASS: 0, TUFT: 1, FLOWERS: 2, ROAD: 3, PEBBLE: 4, PLAZA: 5, MARK: 6, WATER: 7, WATER2: 8, BRIDGE: 9, HEDGE: 10, DEEP: 11,
} as const;

/** Drivability per tile */
export const Ground = { Blocked: 0, Grass: 1, Road: 2, Plaza: 3 } as const;

// [tileX, tileY, halfWidthInTiles]
const CONTROL: [number, number, number][] = [
  [9, 88, 2.2],
  [28, 88, 2.2],
  [46, 86, 2.5],
  [60, 79, 3.3], // wide drifting curve starts
  [67, 66, 3.5],
  [61, 53, 3.5],
  [46, 47, 2.6],
  [31, 47, 2.2], // the clearing (plaza) opens to the north here
  [16, 44, 2.2],
  [12, 31, 2.2],
  [20, 20, 2.2], // flower field
  [40, 15, 2.2], // bridge over the stream
  [62, 18, 2.2],
  [80, 28, 2.4],
  [90, 44, 2.4], // long gentle loop through the meadow
  [100, 60, 2.4],
  [114, 70, 2.4],
  [126, 58, 2.4],
  [128, 40, 2.2],
  [127, 26, 2.2],
  [134, 13, 2.2], // picnic woods (arrive heading north, under the flower arch)
];

export const PLAZA = { x0: 24, y0: 34, x1: 40, y1: 45 }; // inclusive tile rect
export const BOX_TILES: [number, number][] = [[31, 38], [32, 38], [33, 38]];
export const MARK_TILES: [number, number][] = [[30, 38], [34, 38]];
export const STREAM = { x0: 35, x1: 36, yEnd: 27 };
export const POND = { x: 35.5, y: 30, r: 3.2 };

export interface Sample { x: number; y: number; hw: number }

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Dense centre line, ~4px apart, in world pixels. */
export function buildRoute(): Sample[] {
  const pts = CONTROL.map(([x, y, w]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, hw: w * TILE }));
  const ext = [pts[0], ...pts, pts[pts.length - 1]];
  const raw: Sample[] = [];
  for (let i = 1; i < ext.length - 2; i++) {
    for (let s = 0; s < 40; s++) {
      const t = s / 40;
      raw.push({
        x: catmull(ext[i - 1].x, ext[i].x, ext[i + 1].x, ext[i + 2].x, t),
        y: catmull(ext[i - 1].y, ext[i].y, ext[i + 1].y, ext[i + 2].y, t),
        hw: ext[i].hw + (ext[i + 1].hw - ext[i].hw) * t,
      });
    }
  }
  raw.push(pts[pts.length - 1]);
  // resample evenly
  const out: Sample[] = [raw[0]];
  let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    const d = Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
    acc += d;
    if (acc >= 4) { out.push(raw[i]); acc = 0; }
  }
  return out;
}

export function nearestSample(route: Sample[], x: number, y: number, hint = -1, window = 60) {
  let best = 0, bestD = Infinity;
  const from = hint < 0 ? 0 : Math.max(0, hint - window);
  const to = hint < 0 ? route.length : Math.min(route.length, hint + window);
  for (let i = from; i < to; i++) {
    const d = (route[i].x - x) ** 2 + (route[i].y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function inPlaza(tx: number, ty: number) {
  return tx >= PLAZA.x0 && tx <= PLAZA.x1 && ty >= PLAZA.y0 && ty <= PLAZA.y1;
}

function isWater(tx: number, ty: number) {
  if (tx >= STREAM.x0 && tx <= STREAM.x1 && ty <= STREAM.yEnd) return true;
  return Math.hypot(tx + 0.5 - POND.x, ty + 0.5 - POND.y) < POND.r;
}

/** Grass shoulder width beyond the road edge, in px. */
export const SHOULDER = 40;

export interface WorldData {
  route: Sample[];
  ground: Uint8Array; // Ground per tile
  tiles: number[][];
  decor: { x: number; y: number; key: string; frame: number }[];
  berries: { x: number; y: number }[];
}

export function buildWorld(): WorldData {
  const route = buildRoute();
  const ground = new Uint8Array(MAP_W * MAP_H);
  const tiles: number[][] = [];
  const dist = new Float32Array(MAP_W * MAP_H);
  const hw = new Float32Array(MAP_W * MAP_H);

  for (let ty = 0; ty < MAP_H; ty++) {
    for (let tx = 0; tx < MAP_W; tx++) {
      const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
      let bestD = Infinity, bestHw = 0;
      for (let i = 0; i < route.length; i += 2) {
        const s = route[i];
        const d = (s.x - cx) ** 2 + (s.y - cy) ** 2;
        if (d < bestD) { bestD = d; bestHw = s.hw; }
      }
      const i = ty * MAP_W + tx;
      dist[i] = Math.sqrt(bestD);
      hw[i] = bestHw;
      let g: number = Ground.Blocked;
      if (inPlaza(tx, ty)) g = Ground.Plaza;
      else if (dist[i] <= bestHw) g = Ground.Road;
      else if (dist[i] <= bestHw + SHOULDER) g = Ground.Grass;
      if (isWater(tx, ty) && g !== Ground.Road) g = Ground.Blocked;
      if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) g = Ground.Blocked;
      ground[i] = g;
    }
  }

  const rand = mulberry(42);
  for (let ty = 0; ty < MAP_H; ty++) {
    const row: number[] = [];
    for (let tx = 0; tx < MAP_W; tx++) {
      const i = ty * MAP_W + tx;
      const g = ground[i];
      let t: number = T.GRASS;
      if (g === Ground.Plaza) t = MARK_TILES.some(([mx, my]) => mx === tx && my === ty) ? T.MARK : T.PLAZA;
      else if (g === Ground.Road) t = isWater(tx, ty) ? T.BRIDGE : rand() < 0.12 ? T.PEBBLE : T.ROAD;
      else if (g === Ground.Grass) t = rand() < 0.18 ? T.FLOWERS : rand() < 0.5 ? T.TUFT : T.GRASS;
      else if (isWater(tx, ty)) t = (tx + ty) % 3 === 0 ? T.WATER2 : T.WATER;
      else {
        let edge = false;
        for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = tx + dx, ny = ty + dy;
          if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H && ground[ny * MAP_W + nx] !== Ground.Blocked) { edge = true; break; }
        }
        t = edge ? T.HEDGE : rand() < 0.25 ? T.DEEP : T.GRASS;
      }
      row.push(t);
    }
    tiles.push(row);
  }

  // decorations on blocked, non-hedge, non-water tiles
  const decor: WorldData['decor'] = [];
  const nearHouse = (tx: number, ty: number) => tx >= 2 && tx <= 13 && ty >= 78 && ty <= 86;
  const nearArch = (tx: number, ty: number) => tx >= 124 && ty >= 2 && ty <= 22;
  for (let ty = 1; ty < MAP_H - 1; ty++) {
    for (let tx = 1; tx < MAP_W - 1; tx++) {
      const t = tiles[ty][tx];
      if (t !== T.GRASS && t !== T.DEEP) continue;
      if (nearHouse(tx, ty)) continue;
      const i = ty * MAP_W + tx;
      const away = dist[i] - hw[i] - SHOULDER;
      const r = rand();
      if (away > 24 && r < (nearArch(tx, ty) ? 0.32 : 0.11)) {
        decor.push({ x: (tx + 0.5) * TILE + (rand() - 0.5) * 8, y: (ty + 1) * TILE, key: 'tree_top', frame: rand() < 0.3 ? 1 : 0 });
      } else if (r < 0.15) {
        decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.8) * TILE, key: 'bush_top', frame: 0 });
      } else if (r < 0.22) {
        decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.6) * TILE, key: 'flowers_top', frame: 0 });
      }
    }
  }

  // roadside strawberries: on the grass shoulder at the outside of bends, off the centre line
  const berries: WorldData['berries'] = [];
  const n = Math.max(0, Math.min(8, CONFIG.roadsideStrawberries));
  const picks = [0.2, 0.3, 0.52, 0.62, 0.72, 0.8, 0.88, 0.12].slice(0, n);
  for (const f of picks) {
    const i = Math.floor(route.length * f);
    const a = route[Math.max(0, i - 10)], b = route[i], c = route[Math.min(route.length - 1, i + 10)];
    const tx1 = b.x - a.x, ty1 = b.y - a.y, tx2 = c.x - b.x, ty2 = c.y - b.y;
    const turn = Math.sign(tx1 * ty2 - ty1 * tx2) || 1;
    const len = Math.hypot(tx2, ty2) || 1;
    // left normal of travel = (ty, -tx); outside of a right turn is the left side
    const nx = (ty2 / len) * turn, ny = (-tx2 / len) * turn;
    const off = b.hw + 20;
    let x = b.x + nx * off, y = b.y + ny * off;
    const tile = ground[Math.floor(y / TILE) * MAP_W + Math.floor(x / TILE)];
    if (tile !== Ground.Grass) { x = b.x - nx * off; y = b.y - ny * off; }
    berries.push({ x, y });
  }

  return { route, ground, tiles, decor, berries };
}

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
