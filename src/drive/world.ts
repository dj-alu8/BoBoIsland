// A drive map built from a layout (see layouts.ts): control points sampled into a dense centre line,
// then every tile classified as road / shoulder / clearing / blocked and dressed for the layout's theme.
import type { DriveLayout } from './layouts';
import { FOREST } from './layouts';

export const TILE = 16;

export const T = {
  GRASS: 0, TUFT: 1, FLOWERS: 2, ROAD: 3, PEBBLE: 4, PLAZA: 5, MARK: 6, WATER: 7, WATER2: 8, BRIDGE: 9, HEDGE: 10, DEEP: 11,
  // city
  ASPHALT: 12, ASPHALT2: 13, SIDEWALK: 14, ROOF: 15, ROOF2: 16, ARCADE: 17, CAMPUS_WALL: 18, CAMPUS: 19, LOT: 20, PARK: 21, BRICK: 22, PARK_EDGE: 23,
} as const;

/** Drivability per tile */
export const Ground = { Blocked: 0, Grass: 1, Road: 2, Plaza: 3 } as const;

export interface Sample { x: number; y: number; hw: number }

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Dense centre line, ~4px apart, in world pixels. */
export function buildRoute(layout: DriveLayout = FOREST): Sample[] {
  const pts = layout.control.map(([x, y, w]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, hw: w * TILE }));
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

const inRect = (r: { x0: number; y0: number; x1: number; y1: number }, tx: number, ty: number) =>
  tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1;

export function inPlaza(layout: DriveLayout, tx: number, ty: number) {
  return inRect(layout.plaza, tx, ty);
}

/** distance in tiles from tile (tx, ty)'s centre to a segment given in tile coordinates */
function segDist(tx: number, ty: number, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0, dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((tx - x0) * dx + (ty - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(tx - (x0 + t * dx), ty - (y0 + t * dy));
}

function inFootprint(layout: DriveLayout, tx: number, ty: number) {
  return (layout.landmarks ?? []).some((l) => l.foot && inRect(l.foot, tx, ty));
}

/** inside the roundabout's island (grow > 0 widens it by that many tiles) */
export function onIsland(layout: DriveLayout, tx: number, ty: number, grow = 0) {
  const r = layout.roundabout;
  return !!r && Math.hypot(tx - r.x, ty - r.y) < r.island + grow;
}

function isWater(layout: DriveLayout, tx: number, ty: number) {
  const w = layout.water;
  if (!w) return false;
  if (tx >= w.stream.x0 && tx <= w.stream.x1 && ty <= w.stream.yEnd) return true;
  return Math.hypot(tx + 0.5 - w.pond.x, ty + 0.5 - w.pond.y) < w.pond.r;
}

/** Shoulder (grass / sidewalk) width beyond the road edge, in px. */
export const SHOULDER = 40;

export interface WorldData {
  layout: DriveLayout;
  route: Sample[];
  ground: Uint8Array; // Ground per tile
  tiles: number[][];
  decor: { x: number; y: number; key: string; frame: number }[];
  berries: { x: number; y: number }[];
}

export function buildWorld(layout: DriveLayout = FOREST): WorldData {
  const { mapW: MAP_W, mapH: MAP_H } = layout;
  const route = buildRoute(layout);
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
      if (inPlaza(layout, tx, ty)) g = Ground.Plaza;
      else if (dist[i] <= bestHw) g = Ground.Road;
      else if (dist[i] <= bestHw + SHOULDER) g = Ground.Grass;
      if (isWater(layout, tx, ty) && g !== Ground.Road) g = Ground.Blocked;
      if (layout.roundabout) {
        // the whole ring is road, also the half the route does not drive; the island in the middle is a park
        const ra = layout.roundabout;
        if (Math.abs(Math.hypot(tx - ra.x, ty - ra.y) - ra.r) <= ra.ring && g !== Ground.Plaza) g = Ground.Road;
        if (onIsland(layout, tx, ty)) g = Ground.Blocked;
      }
      for (const [x0, y0, x1, y1, w] of layout.sideStreets ?? []) {
        const d = segDist(tx, ty, x0, y0, x1, y1);
        if (d <= w && g !== Ground.Plaza) g = Ground.Road;
        else if (d <= w + SHOULDER / TILE && g === Ground.Blocked && !inFootprint(layout, tx, ty)) g = Ground.Grass;
      }
      if (tx < 1 || ty < 1 || tx >= MAP_W - 1 || ty >= MAP_H - 1) g = Ground.Blocked;
      ground[i] = g;
    }
  }

  const isEdge = (tx: number, ty: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = tx + dx, ny = ty + dy;
      if (nx >= 0 && ny >= 0 && nx < MAP_W && ny < MAP_H && ground[ny * MAP_W + nx] !== Ground.Blocked) return true;
    }
    return false;
  };
  const isMark = (tx: number, ty: number) => layout.markTiles.some(([mx, my]) => mx === tx && my === ty);

  const rand = mulberry(42);
  const decor: WorldData['decor'] = [];

  if (layout.theme === 'forest') {
    for (let ty = 0; ty < MAP_H; ty++) {
      const row: number[] = [];
      for (let tx = 0; tx < MAP_W; tx++) {
        const g = ground[ty * MAP_W + tx];
        let t: number = T.GRASS;
        if (g === Ground.Plaza) t = isMark(tx, ty) ? T.MARK : T.PLAZA;
        else if (g === Ground.Road) t = isWater(layout, tx, ty) ? T.BRIDGE : rand() < 0.12 ? T.PEBBLE : T.ROAD;
        else if (g === Ground.Grass) t = rand() < 0.18 ? T.FLOWERS : rand() < 0.5 ? T.TUFT : T.GRASS;
        else if (isWater(layout, tx, ty)) t = (tx + ty) % 3 === 0 ? T.WATER2 : T.WATER;
        else t = isEdge(tx, ty) ? T.HEDGE : rand() < 0.25 ? T.DEEP : T.GRASS;
        row.push(t);
      }
      tiles.push(row);
    }
    // trees, bushes and flowers on the blocked grass
    for (let ty = 1; ty < MAP_H - 1; ty++) {
      for (let tx = 1; tx < MAP_W - 1; tx++) {
        const t = tiles[ty][tx];
        if (t !== T.GRASS && t !== T.DEEP) continue;
        if (layout.decorSkip && inRect(layout.decorSkip, tx, ty)) continue;
        const i = ty * MAP_W + tx;
        const away = dist[i] - hw[i] - SHOULDER;
        const r = rand();
        const dense = layout.decorDense && inRect(layout.decorDense, tx, ty);
        if (away > 24 && r < (dense ? 0.32 : 0.11)) {
          decor.push({ x: (tx + 0.5) * TILE + (rand() - 0.5) * 8, y: (ty + 1) * TILE, key: 'tree_top', frame: rand() < 0.3 ? 1 : 0 });
        } else if (r < 0.15) {
          decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.8) * TILE, key: 'bush_top', frame: 0 });
        } else if (r < 0.22) {
          decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.6) * TILE, key: 'flowers_top', frame: 0 });
        }
      }
    }
  } else {
    const onCampus = (tx: number, ty: number) => (layout.campus ?? []).some((r) => inRect(r, tx, ty));
    // where a landmark's own sprite stands: no generic shophouse there
    const inFoot = (tx: number, ty: number) => (layout.landmarks ?? []).find((l) => l.foot && inRect(l.foot, tx, ty))?.key;
    for (let ty = 0; ty < MAP_H; ty++) {
      const row: number[] = [];
      for (let tx = 0; tx < MAP_W; tx++) {
        const g = ground[ty * MAP_W + tx];
        let t: number;
        if (g === Ground.Plaza) t = isMark(tx, ty) ? T.MARK : T.PLAZA;
        else if (g === Ground.Road) t = rand() < 0.08 ? T.ASPHALT2 : T.ASPHALT;
        else if (g === Ground.Grass) t = T.SIDEWALK;
        else if (onIsland(layout, tx, ty)) t = onIsland(layout, tx, ty, -0.9) ? T.PARK : T.PARK_EDGE;
        else if (inFoot(tx, ty)) {
          const k = inFoot(tx, ty);
          // the 南一中 brick forecourt; the paved fronts of the two Taipei campuses; plain lots under the rest
          t = k === 'tnfsh_gate' ? T.BRICK : k === 'utaipei_gate' || k === 'ntut_gate' ? T.PLAZA : T.LOT;
        }
        else if (onCampus(tx, ty)) t = isEdge(tx, ty) ? T.CAMPUS_WALL : T.CAMPUS;
        else t = isEdge(tx, ty) ? T.ARCADE : ((tx >> 2) + (ty >> 2)) % 2 ? T.ROOF2 : T.ROOF;
        row.push(t);
      }
      tiles.push(row);
    }
    // rooftop water tanks, scooters parked in the arcades, trees on the campus
    for (let ty = 1; ty < MAP_H - 1; ty++) {
      for (let tx = 1; tx < MAP_W - 1; tx++) {
        const t = tiles[ty][tx];
        const r = rand();
        if ((t === T.ROOF || t === T.ROOF2) && r < 0.06) decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.9) * TILE, key: 'tank_top', frame: 0 });
        else if (t === T.ARCADE && r < 0.1) decor.push({ x: (tx + 0.5) * TILE, y: (ty + 0.9) * TILE, key: 'scooter_top', frame: rand() < 0.5 ? 1 : 0 });
        else if (t === T.CAMPUS && r < 0.12) decor.push({ x: (tx + 0.5) * TILE, y: (ty + 1) * TILE, key: 'tree_top', frame: rand() < 0.2 ? 1 : 0 });
      }
    }
  }

  // roadside strawberries: on the shoulder at the outside of bends, off the centre line
  const berries: WorldData['berries'] = [];
  const n = Math.max(0, Math.min(layout.berryPicks.length, layout.roadsideStrawberries));
  for (const f of layout.berryPicks.slice(0, n)) {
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

  return { layout, route, ground, tiles, decor, berries };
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
