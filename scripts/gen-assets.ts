// Generates every pixel-art asset of 泡泡島兜風日 into public/assets/.
// Small items are character grids, larger pieces are painted procedurally.
// Run: node scripts/gen-assets.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, rng, sheet } from './painter.ts';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
mkdirSync(OUT, { recursive: true });

type Entry = { key: string; file: string; type: 'image' | 'sheet'; fw?: number; fh?: number };
const manifest: Entry[] = [];

function save(key: string, c: Canvas, frame?: [number, number]) {
  const file = `${key}.png`;
  writeFileSync(join(OUT, file), c.toPNG());
  manifest.push(frame ? { key, file, type: 'sheet', fw: frame[0], fh: frame[1] } : { key, file, type: 'image' });
}

// ---------------------------------------------------------------- palette
const P = {
  ink: '#5a4650',
  grass: '#a8d89a', grassAlt: '#9fd18f', grassDark: '#8cc47e', grassLight: '#bfe6ae',
  road: '#f1dcb0', roadSpeck: '#e6cd9c', pebble: '#d6bb8c', pebbleLight: '#fff3d6',
  plaza: '#efe3cf', plazaLine: '#dccbb0', plazaLight: '#f8f0e2',
  water: '#8fd3e8', waterLight: '#c4ecf7', waterDeep: '#78c3db',
  wood: '#d4a373', woodDark: '#b5855a', woodLight: '#e6bf8f',
  hedge: '#7fbf73', hedgeLight: '#9ad48a', hedgeDark: '#67a85e',
  pink: '#f6a5b8', pinkLight: '#fbc8d3', pinkDark: '#e0879d',
  cream: '#fff1dc', creamDark: '#f0dcc0',
  tabby: '#e9a65f', tabbyStripe: '#c27a3b', tabbyLight: '#f6d2a1',
  dou: '#fff6ea', douShade: '#ecdcc6', earPink: '#f7b3c0',
  white: '#fffaf2', whiteShade: '#ece2d6', mumu: '#efb26e', mumuRing: '#d99550', amber: '#e0a13c',
  eye: '#3b2f36', nose: '#e98a9a', blush: '#f4a0ae',
  berry: '#ef6b7b', berryDark: '#c94b5e', seed: '#ffe9a8', leaf: '#6dbb6a',
  cookie: '#e8b673', cookieDark: '#c98f4f', chip: '#8a5a3c',
  balloon: '#8fd0f5', splash: '#bfeaff', splashLight: '#effbff',
  roof: '#f4a6b6', roofDark: '#e58fa2', brick: '#d98e7a', glass: '#bfe3f2',
  rock: '#cbc2d8', rockDark: '#aea4c2', rockLight: '#e0d9ea',
  dirt: '#e8c99a', dirtDark: '#d8b47f',
};

// ---------------------------------------------------------------- tiles (top-down)
function tileBase(c: Canvas, base: string, specks: string[], seed: number, n = 10) {
  c.rect(0, 0, 16, 16, base);
  const r = rng(seed);
  for (let i = 0; i < n; i++) c.px(Math.floor(r() * 16), Math.floor(r() * 16), specks[i % specks.length]);
}
const tilePainters: ((c: Canvas) => void)[] = [
  // 0 grass
  (c) => tileBase(c, P.grass, [P.grassAlt, P.grassLight], 1),
  // 1 grass tufts (slow band)
  (c) => {
    tileBase(c, P.grass, [P.grassAlt], 2, 6);
    for (const [x, y] of [[3, 4], [10, 9], [5, 12], [12, 3]]) {
      c.px(x, y, P.grassDark); c.px(x + 1, y - 1, P.grassDark); c.px(x + 2, y, P.grassDark);
    }
  },
  // 2 grass flowers
  (c) => {
    tileBase(c, P.grass, [P.grassAlt, P.grassLight], 3);
    const fl = (x: number, y: number, petal: string) => {
      c.px(x - 1, y, petal); c.px(x + 1, y, petal); c.px(x, y - 1, petal); c.px(x, y + 1, petal); c.px(x, y, '#fff2a8');
    };
    fl(4, 4, '#f7b3c8'); fl(11, 10, '#ffffff'); fl(5, 12, '#c9b8f0');
  },
  // 3 road
  (c) => tileBase(c, P.road, [P.roadSpeck], 4, 8),
  // 4 road pebbles
  (c) => {
    tileBase(c, P.road, [P.roadSpeck], 5, 6);
    c.px(4, 5, P.pebble); c.px(5, 5, P.pebble); c.px(4, 4, P.pebbleLight);
    c.px(11, 11, P.pebble); c.px(12, 11, P.pebble); c.px(11, 10, P.pebbleLight);
  },
  // 5 plaza paving (the faint grid hint)
  (c) => {
    c.rect(0, 0, 16, 16, P.plaza);
    c.rect(0, 15, 16, 1, P.plazaLine); c.rect(15, 0, 1, 16, P.plazaLine);
    c.rect(1, 1, 3, 1, P.plazaLight);
  },
  // 6 plaza mark (where a balloon reaches all three crates)
  (c) => {
    c.rect(0, 0, 16, 16, P.plaza);
    c.rect(0, 15, 16, 1, P.plazaLine); c.rect(15, 0, 1, 16, P.plazaLine);
    c.ring(7.5, 7.5, 5.5, '#bfe2f0', 1);
    c.px(7, 6, '#bfe2f0'); c.px(8, 6, '#bfe2f0'); c.px(7, 7, '#bfe2f0'); c.px(8, 7, '#bfe2f0'); c.px(7, 5, '#bfe2f0');
  },
  // 7 water
  (c) => {
    c.rect(0, 0, 16, 16, P.water);
    c.rect(2, 4, 4, 1, P.waterLight); c.rect(9, 11, 5, 1, P.waterLight); c.rect(11, 3, 2, 1, P.waterDeep);
  },
  // 8 water alt
  (c) => {
    c.rect(0, 0, 16, 16, P.water);
    c.rect(8, 5, 4, 1, P.waterLight); c.rect(1, 12, 4, 1, P.waterLight); c.rect(4, 8, 2, 1, P.waterDeep);
  },
  // 9 bridge planks (road runs left-right across)
  (c) => {
    c.rect(0, 0, 16, 16, P.wood);
    for (let x = 3; x < 16; x += 4) c.rect(x, 0, 1, 16, P.woodDark);
    c.rect(0, 0, 16, 1, P.woodDark); c.rect(0, 15, 16, 1, P.woodDark);
    c.px(1, 3, P.woodLight); c.px(9, 10, P.woodLight);
  },
  // 10 hedge (soft fence)
  (c) => {
    c.rect(0, 0, 16, 16, P.grassAlt);
    c.circle(8, 9, 7.5, P.hedgeDark);
    c.circle(8, 8, 7, P.hedge);
    c.circle(6, 6, 3, P.hedgeLight);
    c.px(11, 10, P.hedgeDark); c.px(4, 11, P.hedgeDark);
  },
  // 11 grass deep
  (c) => tileBase(c, '#a2d495', [P.grass, P.grassAlt], 6, 8),
];
save('tiles', sheet(16, 16, tilePainters), [16, 16]);

// ---------------------------------------------------------------- top-down sprites
save('car', sheet(24, 30, [(c) => {
  for (const [x, y, h] of [[1, 5, 7], [19, 5, 7], [1, 19, 8], [19, 19, 8]]) {
    c.roundRect(x, y, 4, h, 1.5, '#5b4a55');
    c.px(x + 1, y + 2, '#8a7884');
  }
  c.roundRect(4, 2, 16, 26, 5, P.pink);
  c.roundRect(6, 3, 12, 4, 2, P.pinkLight);
  c.px(7, 3, '#fff2a8'); c.px(16, 3, '#fff2a8');
  c.roundRect(6, 9, 12, 11, 2, P.pinkDark);
  // 摸摸 (left seat): striped ginger head, white blaze at the front
  c.circle(9, 14, 3.4, P.tabby);
  c.poly([[5.8, 12.5], [6.4, 9.4], [8.6, 11.2]], P.tabby);
  c.poly([[9.4, 11.2], [11.6, 9.4], [12.2, 12.5]], P.tabby);
  c.px(7, 11, P.earPink); c.px(11, 11, P.earPink);
  c.px(9, 11, P.white); c.px(9, 12, P.white); c.px(8, 11, P.white);
  c.px(7, 14, P.tabbyStripe); c.px(11, 14, P.tabbyStripe); c.px(8, 16, P.tabbyStripe); c.px(10, 16, P.tabbyStripe);
  // 沐沐 (right seat): ginger cap, white face
  c.circle(15, 14, 3.1, P.mumu);
  c.poly([[12.2, 12.6], [12.6, 9.2], [14.6, 11.2]], P.mumu);
  c.poly([[15.4, 11.2], [17.4, 9.2], [17.8, 12.6]], P.mumu);
  c.px(13, 11, P.earPink); c.px(17, 11, P.earPink);
  c.ellipse(15, 12.4, 2.1, 1.5, P.white); c.px(15, 13, P.white);
  // basket
  c.roundRect(7, 21, 10, 6, 2, '#d9a066');
  c.rect(8, 22, 8, 1, '#f7c6d0');
  c.px(9, 24, '#b9814b'); c.px(12, 25, '#b9814b'); c.px(15, 24, '#b9814b');
}], P.ink), [24, 30]);

save('house_top', sheet(64, 58, [(c) => {
  c.ellipse(32, 54, 30, 4, '#7fb07455');
  c.rect(5, 4, 54, 38, P.roof);
  for (let y = 8; y < 42; y += 5) c.rect(5, y, 54, 1, P.roofDark);
  c.rect(5, 22, 54, 2, P.pinkLight);
  c.rect(44, 7, 7, 9, P.brick); c.rect(44, 7, 7, 2, '#e8a796');
  c.rect(7, 42, 50, 12, P.cream);
  c.rect(7, 42, 50, 1, P.creamDark);
  c.roundRect(28, 43, 8, 11, 2, '#c48a5a'); c.px(34, 49, '#fff2a8');
  for (const x of [12, 44]) {
    c.rect(x, 45, 8, 6, P.glass); c.rect(x + 3, 45, 1, 6, '#ffffff');
    c.rect(x - 1, 51, 10, 2, '#b9814b'); c.px(x + 1, 50, '#f7b3c8'); c.px(x + 5, 50, '#ffffff'); c.px(x + 7, 50, '#f7b3c8');
  }
}], P.ink));

function treeTop(c: Canvas, base: string, light: string, dark: string) {
  c.ellipse(16, 34, 12, 3.5, '#5f8f5a55');
  c.rect(14, 26, 4, 8, '#a8754f');
  for (const [x, y, r] of [[16, 16, 12], [9, 19, 7], [23, 19, 7], [16, 10, 8]]) c.circle(x, y + 1, r, dark);
  for (const [x, y, r] of [[16, 15, 11.5], [9, 18, 6.5], [23, 18, 6.5], [16, 9, 7.5]]) c.circle(x, y, r, base);
  c.circle(12, 10, 3.5, light); c.circle(20, 15, 2, light);
}
save('tree_top', sheet(32, 38, [
  (c) => treeTop(c, '#86c77a', '#a6dc96', '#6fb066'),
  (c) => treeTop(c, '#f7c1d1', '#fde0e8', '#eaa2b8'),
], P.ink), [32, 38]);

save('bush_top', sheet(16, 14, [(c) => {
  c.circle(5, 8, 4.5, P.hedgeDark); c.circle(11, 8, 4.5, P.hedgeDark);
  c.circle(5, 7, 4.2, P.hedge); c.circle(11, 7, 4.2, P.hedge); c.circle(8, 5, 4, P.hedge);
  c.circle(6, 4, 1.6, P.hedgeLight); c.px(11, 6, '#f7b3c8'); c.px(4, 9, '#ffffff');
}], P.ink));

save('flowers_top', sheet(12, 10, [(c) => {
  const fl = (x: number, y: number, petal: string) => {
    c.px(x - 1, y, petal); c.px(x + 1, y, petal); c.px(x, y - 1, petal); c.px(x, y + 1, petal); c.px(x, y, '#fff2a8');
  };
  fl(2, 3, '#f7b3c8'); fl(6, 6, '#ffffff'); fl(9, 2, '#c9b8f0'); fl(9, 7, '#f7b3c8');
}]));

save('box', sheet(16, 18, [
  (c) => {
    c.rect(1, 2, 14, 6, '#e8c08c');
    c.rect(1, 8, 14, 9, '#d7a46e');
    c.rect(1, 12, 14, 1, '#b07d4f');
    c.rect(1, 8, 14, 1, '#b07d4f');
    c.rect(2, 3, 12, 1, '#f3d3a6');
    c.grid(['.x.x.', 'xxxxx', '.xxx.', '..x..'], { x: '#f48ea6' }, 6, 9);
  },
  (c) => {
    c.rect(0, 0, 16, 4, '#e8c08c'); c.rect(0, 3, 16, 1, '#b07d4f');
    c.rect(1, 4, 14, 4, '#8a5a3c');
    c.rect(1, 8, 14, 9, '#d7a46e');
    c.rect(1, 12, 14, 1, '#b07d4f');
    c.rect(1, 8, 14, 1, '#b07d4f');
    c.px(4, 5, '#fff2a8'); c.px(11, 6, '#fff2a8');
  },
], P.ink), [16, 18]);

const BERRY = [
  '..lll..',
  '.lxlxl.',
  '.rrrrr.',
  'rrsrrsr',
  'rrrrrrr',
  'rsrrsrd',
  '.rrrrd.',
  '..rrd..',
  '...d...',
];
save('strawberry', sheet(9, 11, [(c) => c.grid(BERRY, { l: P.leaf, x: '#4f9a51', r: P.berry, s: P.seed, d: P.berryDark }, 1, 1)], P.ink));

save('cookie', sheet(9, 9, [(c) => c.grid([
  '.ccccc.',
  'ccchccc',
  'chccccc',
  'cccccdc',
  'ccdcccc',
  'cccchcc',
  '.ccccc.',
], { c: P.cookie, h: P.chip, d: P.cookieDark }, 1, 1)], P.ink));

save('balloon', sheet(12, 14, [
  (c) => { c.circle(6, 6, 4.5, P.balloon); c.px(4, 4, '#ffffff'); c.px(5, 3, '#ffffff'); c.rect(5, 11, 2, 1, '#6fb8e0'); c.px(6, 12, '#6fb8e0'); },
  (c) => { c.ellipse(6, 6.5, 5, 4, P.balloon); c.px(4, 5, '#ffffff'); c.px(5, 4, '#ffffff'); c.rect(5, 11, 2, 1, '#6fb8e0'); c.px(6, 12, '#6fb8e0'); },
], P.ink), [12, 14]);

save('splash', sheet(16, 16, [
  (c) => {
    c.circle(8, 8, 6.5, '#bfeaffdd'); c.circle(8, 8, 4, '#effbffee');
    for (const [x, y] of [[1, 2], [14, 3], [2, 13], [13, 14]]) c.circle(x + 0.5, y + 0.5, 1.2, '#bfeaffdd');
  },
  (c) => {
    c.circle(8, 8, 4.5, '#bfeaffbb');
    for (const [x, y] of [[2, 3], [13, 2], [3, 12], [12, 13], [8, 1], [8, 14]]) c.circle(x + 0.5, y + 0.5, 1, '#bfeaffcc');
  },
]), [16, 16]);

save('bubble', sheet(8, 8, [(c) => { c.ring(4, 4, 3.6, '#ffffffdd', 1); c.px(2, 2, '#ffffff'); c.circle(4, 4, 2.6, '#ffffff33'); }]));

save('arch_top', sheet(64, 30, [(c) => {
  c.circle(7, 22, 4, P.wood); c.circle(57, 22, 4, P.wood);
  c.circle(7, 21, 2, P.woodLight); c.circle(57, 21, 2, P.woodLight);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push([7 + 50 * t, 20 - Math.sin(t * Math.PI) * 14]); }
  c.stroke(pts, 2.4, P.hedge);
  const r = rng(9);
  for (let i = 1; i < 20; i += 2) {
    const [x, y] = pts[i];
    c.circle(x, y, 1.4, r() > 0.5 ? '#f7b3c8' : '#fff2a8');
  }
  c.roundRect(20, 9, 24, 10, 2, P.cream);
}], P.ink));

save('sign', sheet(14, 18, [(c) => {
  c.rect(6, 8, 2, 9, P.woodDark);
  c.roundRect(1, 1, 12, 8, 2, P.wood); c.rect(3, 4, 8, 1, P.woodDark);
}], P.ink));

save('basket', sheet(18, 16, [(c) => {
  c.stroke([[4, 7], [5, 3], [9, 1.5], [13, 3], [14, 7]], 0.9, '#b9814b');
  c.roundRect(2, 7, 14, 7, 2, '#d9a066');
  c.rect(2, 7, 14, 2, '#f7c6d0');
  c.px(5, 11, '#b9814b'); c.px(9, 12, '#b9814b'); c.px(13, 11, '#b9814b');
}], P.ink));

save('heart', sheet(9, 8, [(c) => c.grid(['.xx.xx.', 'xwxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'], { x: '#f48ea6', w: '#ffd6df' }, 1, 1)], P.ink));
save('sparkle', sheet(7, 7, [(c) => c.grid(['...x...', '...x...', '.xxwxx.', '...x...', '...x...'].map((r) => r), { x: '#fff2a8', w: '#ffffff' }, 0, 1)]));

// ---------------------------------------------------------------- UI
save('btn', sheet(44, 44, [
  (c) => { c.circle(22, 22, 20, '#5a465099'); c.circle(22, 22, 18.5, '#fff8eecc'); c.circle(17, 15, 4, '#ffffff55'); },
  (c) => { c.circle(22, 22, 20, '#5a4650bb'); c.circle(22, 22, 18.5, '#ffd9e2ee'); },
]), [44, 44]);
save('btn_small', sheet(24, 24, [
  (c) => { c.circle(12, 12, 11, '#5a465099'); c.circle(12, 12, 9.8, '#fff8eedd'); },
  (c) => { c.circle(12, 12, 11, '#5a4650bb'); c.circle(12, 12, 9.8, '#ffd9e2ee'); },
]), [24, 24]);
const ICON = { x: P.ink, b: '#6fb8e0', w: '#ffffff', p: P.pinkDark };
save('icon_left', sheet(14, 14, [(c) => c.grid([
  '.......x', '......xx', '.....xxx', '....xxxx', '...xxxxx', '..xxxxxx', '...xxxxx', '....xxxx', '.....xxx', '......xx', '.......x',
], ICON, 3, 1)]));
save('icon_right', sheet(14, 14, [(c) => c.grid([
  'x.......', 'xx......', 'xxx.....', 'xxxx....', 'xxxxx...', 'xxxxxx..', 'xxxxx...', 'xxxx....', 'xxx.....', 'xx......', 'x.......',
], ICON, 4, 1)]));
save('icon_drop', sheet(14, 16, [(c) => c.grid([
  '....xx....', '...xbbx...', '...xbbx...', '..xbbbbx..', '..xbwbbx..', '.xbwbbbbx.', '.xbwbbbbx.', '.xbbbbbbx.', '.xbbbbbbx.', '..xbbbbx..', '...xxxx...',
], ICON, 2, 2)]));
save('icon_pause', sheet(12, 12, [(c) => { c.rect(3, 2, 2, 8, P.ink); c.rect(7, 2, 2, 8, P.ink); }]));
save('icon_sound', sheet(14, 12, [
  (c) => c.grid(['...x......', '..xx...x..', 'xxxx..x.x.', 'xxxx...x.x', 'xxxx...x.x', 'xxxx..x.x.', '..xx...x..', '...x......'], ICON, 2, 2),
  (c) => c.grid(['...x......', '..xx......', 'xxxx..p.p.', 'xxxx...p..', 'xxxx...p..', 'xxxx..p.p.', '..xx......', '...x......'], ICON, 2, 2),
]), [14, 12]);

// ---------------------------------------------------------------- side view: cats
type Pose = 'idle' | 'walkA' | 'walkB' | 'sit' | 'eatA' | 'eatB' | 'meow' | 'jump' | 'grin';

function earPair(c: Canvas, hx: number, hy: number, r: number, color: string, inner: string, big = 1) {
  c.poly([[hx - r * 0.95, hy - r * 0.55], [hx - r * 0.7, hy - r * 1.55 * big], [hx - r * 0.05, hy - r * 0.95]], color);
  c.poly([[hx + r * 0.05, hy - r * 0.95], [hx + r * 0.7, hy - r * 1.55 * big], [hx + r * 0.95, hy - r * 0.55]], color);
  c.px(hx - r * 0.65, hy - r * 1.05, inner); c.px(hx + r * 0.55, hy - r * 1.05, inner);
}

function face(c: Canvas, hx: number, hy: number, r: number, mood: 'open' | 'happy' | 'meow' | 'grin', light: string) {
  c.ellipse(hx + r * 0.6, hy + r * 0.35, r * 0.42, r * 0.3, light);
  const ex = Math.round(hx + r * 0.25), ey = Math.round(hy - r * 0.1);
  if (mood === 'happy') { c.px(ex - 1, ey + 1, P.eye); c.px(ex, ey, P.eye); c.px(ex + 1, ey + 1, P.eye); }
  else if (mood === 'grin') { c.px(ex - 1, ey, P.eye); c.px(ex, ey + 1, P.eye); c.px(ex - 1, ey + 2, P.eye); }
  else { c.px(ex, ey, P.amber); c.px(ex, ey + 1, P.eye); } // amber eyes, like the real cats
  const nx = Math.round(hx + r * 0.95), ny = Math.round(hy + r * 0.2);
  c.px(nx, ny, P.nose);
  c.px(ex + 1, ey + 2, P.blush);
  if (mood === 'meow') { c.px(nx - 1, ny + 2, P.eye); c.px(nx - 1, ny + 3, P.nose); }
  else if (mood === 'grin') { c.px(nx - 1, ny + 2, P.eye); c.px(nx - 2, ny + 2, P.eye); c.px(nx - 2, ny + 3, '#ffffff'); }
  else c.px(nx - 1, ny + 2, P.eye);
}

/** 摸摸's head: ginger with forehead stripes and a white blaze down the nose. */
function momoHead(c: Canvas, hx: number, hy: number, r: number, mood: 'open' | 'happy' | 'meow') {
  earPair(c, hx, hy, r, P.tabby, P.earPink);
  c.circle(hx, hy, r, P.tabby);
  c.ellipse(hx + r * 0.55, hy - r * 0.2, r * 0.2, r * 0.62, P.white);
  c.px(hx - 1.5, hy - r + 1, P.tabbyStripe); c.px(hx - 1.5, hy - r + 2, P.tabbyStripe);
  c.px(hx + 0.5, hy - r + 1, P.tabbyStripe);
  c.px(hx - r + 1.5, hy, P.tabbyStripe); c.px(hx - r + 1.5, hy + 1, P.tabbyStripe);
  face(c, hx, hy, r, mood, P.white);
}

/** 沐沐's head: white face, a ginger "cap" over the ears and eyes, a ginger freckle by the nose. */
function mumuHead(c: Canvas, hx: number, hy: number, r: number, mood: 'open' | 'happy' | 'grin') {
  earPair(c, hx, hy, r, P.mumu, P.earPink, 1.2);
  c.circle(hx, hy, r, P.white);
  c.ellipse(hx - r * 0.22, hy - r * 0.4, r * 0.86, r * 0.62, P.mumu);
  c.ellipse(hx + r * 0.42, hy - r * 0.45, r * 0.22, r * 0.62, P.white);
  face(c, hx, hy, r, mood, P.white);
  c.px(Math.round(hx + r * 0.95) - 1, Math.round(hy + r * 0.2), P.mumu);
}

/** Ringed tail along a polyline. */
function ringTail(c: Canvas, pts: [number, number][], r: number, base: string, ring: string, every = 3) {
  c.stroke(pts, r, base);
  for (let k = 0; k < pts.length - 1; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
    const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / every));
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 0.5);
      c.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ring);
    }
  }
}

// 摸摸: the chubby ginger tabby — stripes on back, legs and tail; white chest, belly and paws.
function momo(pose: Pose) {
  return (c: Canvas) => {
    const sitting = pose === 'sit' || pose === 'eatA' || pose === 'eatB';
    if (!sitting) {
      ringTail(c, [[5, 15], [2.5, 11], [3, 7]], 1.5, P.tabby, P.tabbyStripe, 2);
      const lift = pose === 'walkA' ? [0, 1, 1, 0] : pose === 'walkB' ? [1, 0, 0, 1] : [0, 0, 0, 0];
      const xs = pose === 'walkA' ? [6, 9, 15, 19] : pose === 'walkB' ? [5, 10, 16, 18] : [5, 9, 16, 19];
      xs.forEach((x, i) => {
        c.roundRect(x, 18, 3, 4.5 - lift[i], 1, P.white);
        if (i >= 2) { c.rect(x, 18, 3, 2, P.tabby); c.px(x + 1, 19, P.tabbyStripe); }
      });
      c.ellipse(13, 15.5, 9.8, 6.3, P.tabby);
      c.ellipse(13.5, 19, 6.8, 2.5, P.white);
      c.ellipse(20.5, 16.5, 2.6, 3.4, P.white);
      for (const sx of [6.5, 9.5, 12.5, 15.5]) c.stroke([[sx, 9.8], [sx - 0.6, 14]], 0.65, P.tabbyStripe);
      const hy = pose === 'meow' ? 9 : 10;
      momoHead(c, 21.5, hy, 6.2, pose === 'meow' ? 'meow' : 'open');
    } else {
      const bob = pose === 'eatA' ? 2 : pose === 'eatB' ? 1 : 0;
      ringTail(c, [[9, 21.5], [4, 21.5], [2.5, 19]], 1.5, P.tabby, P.tabbyStripe, 2);
      c.ellipse(13, 15.5, 8.2, 7.4, P.tabby);
      c.ellipse(16, 17, 4.4, 5.2, P.white);
      for (const sx of [6.5, 9, 11.5]) c.stroke([[sx, 9.5], [sx - 1, 13.5]], 0.65, P.tabbyStripe);
      c.roundRect(15, 19, 6, 3.5, 1.5, P.white);
      c.px(17, 21, P.whiteShade); c.px(19, 21, P.whiteShade);
      momoHead(c, 17.5, 8 + bob, 6.2, pose === 'sit' ? 'open' : 'happy');
      if (pose === 'eatB') c.px(17.5 + 4, 8 + bob + 3, P.nose);
    }
  };
}

// 沐沐: the mischievous ginger-and-white — plain ginger back (no stripes), white underneath.
function mumu(pose: Pose) {
  return (c: Canvas) => {
    const sitting = pose === 'sit' || pose === 'eatA' || pose === 'eatB' || pose === 'grin';
    if (!sitting) {
      const jump = pose === 'jump';
      const by = jump ? 13 : 15;
      ringTail(c, jump ? [[5, by - 1], [2, by - 6], [3, by - 10], [5, by - 11]] : [[5, 14], [2, 9], [3, 4.5], [5.5, 3.5]], 1.2, P.mumu, P.mumuRing, 3);
      if (jump) {
        c.stroke([[7, by + 2], [3.5, by + 6]], 1.1, P.white); c.stroke([[10, by + 2], [7, by + 7]], 1.1, P.white);
        c.stroke([[16, by + 2], [20, by + 6]], 1.1, P.white); c.stroke([[18, by + 2], [22.5, by + 5]], 1.1, P.white);
      } else {
        const xs = pose === 'walkA' ? [6, 9, 15, 18] : pose === 'walkB' ? [5, 10, 14, 19] : [6, 9, 15, 18];
        const lift = pose === 'walkA' ? [0, 1, 1, 0] : pose === 'walkB' ? [1, 0, 0, 1] : [0, 0, 0, 0];
        xs.forEach((x, i) => c.roundRect(x, 17, 2.4, 5.5 - lift[i], 1, P.white));
      }
      c.ellipse(12.5, by + 0.5, 8.2, 4.9, P.mumu);
      c.ellipse(12.5, by + 2.6, 7.6, 2.8, P.white);
      c.ellipse(18.5, by + 0.8, 2.6, 4.2, P.white);
      mumuHead(c, 20, by - 5.5, 5.5, jump ? 'grin' : 'open');
    } else {
      const bob = pose === 'eatA' ? 2 : pose === 'eatB' ? 1 : 0;
      ringTail(c, [[7, 21.5], [3, 20], [2.5, 15], [4.5, 13.5]], 1.2, P.mumu, P.mumuRing, 3);
      c.ellipse(11.5, 15.8, 6.6, 7, P.mumu);
      c.ellipse(13.5, 17, 4.6, 5.6, P.white);
      c.roundRect(13, 19, 5, 3.5, 1.4, P.white);
      c.px(15, 21, P.whiteShade);
      const hx = 15, hy = 8 + bob;
      mumuHead(c, hx, hy, 5.5, pose === 'grin' ? 'grin' : pose === 'sit' ? 'open' : 'happy');
      if (pose === 'grin') { c.circle(hx + 6, hy + 3.5, 2.2, P.cookie); c.px(hx + 6, hy + 3, P.chip); }
    }
  };
}

save('cat_momo', sheet(30, 24, (['idle', 'walkA', 'walkB', 'sit', 'eatA', 'eatB', 'meow'] as Pose[]).map(momo), P.ink), [30, 24]);
save('cat_mumu', sheet(28, 24, (['idle', 'walkA', 'walkB', 'jump', 'sit', 'eatA', 'eatB', 'grin'] as Pose[]).map(mumu), P.ink), [28, 24]);

// ---------------------------------------------------------------- side view: scenery
const kartSide = (withCats: boolean) => (c: Canvas) => {
  // cats first (behind the body)
  if (withCats) {
    momoHead(c, 18, 11, 5.2, 'happy');
    mumuHead(c, 30, 11.5, 4.7, 'open');
  }
  c.roundRect(1, 12, 9, 7, 2, '#d9a066'); c.rect(1, 12, 9, 2, '#f7c6d0');
  c.line(39, 12, 37, 17, P.ink);
  c.poly([[3, 23], [6, 15.5], [41, 15.5], [47, 20], [47, 24], [3, 24]], P.pink);
  c.rect(7, 17, 32, 2, P.pinkLight);
  c.px(45, 20, '#fff2a8'); c.px(45, 21, '#fff2a8');
  for (const x of [12, 38]) { c.circle(x, 25.5, 4.8, '#5b4a55'); c.circle(x, 25.5, 1.8, '#a796a2'); }
};
save('kart_side', sheet(50, 32, [kartSide(true), kartSide(false)], P.ink), [50, 32]);

save('house_side', sheet(124, 104, [(c) => {
  c.rect(86, 14, 11, 24, P.brick); c.rect(85, 12, 13, 4, '#e8a796');
  c.rect(16, 48, 92, 50, P.cream);
  for (let y = 56; y < 98; y += 8) c.rect(16, y, 92, 1, P.creamDark);
  c.poly([[6, 52], [62, 8], [118, 52]], P.roof);
  for (let k = 1; k < 7; k++) {
    const y = 8 + k * 6.3;
    const half = ((y - 8) / 44) * 56;
    c.rect(Math.round(62 - half), Math.round(y), Math.round(half * 2), 1, P.roofDark);
  }
  c.circle(62, 34, 7, '#ffffff'); c.circle(62, 34, 5.5, P.glass); c.rect(61, 28, 1, 12, '#ffffff'); c.rect(56, 33, 12, 1, '#ffffff');
  c.roundRect(52, 66, 20, 32, 9, '#c48a5a'); c.rect(61, 68, 1, 30, '#b07448'); c.px(67, 82, '#fff2a8'); c.px(68, 82, '#fff2a8');
  for (const x of [26, 82]) {
    c.rect(x, 62, 16, 14, '#ffffff'); c.rect(x + 1, 63, 14, 12, P.glass); c.rect(x + 8, 63, 1, 12, '#ffffff'); c.rect(x + 1, 69, 14, 1, '#ffffff');
    c.rect(x - 1, 76, 18, 4, '#b9814b');
    for (let i = 0; i < 5; i++) c.circle(x + 1 + i * 3.6, 75, 1.6, i % 2 ? '#ffffff' : '#f7b3c8');
  }
  c.rect(14, 96, 96, 4, '#d8c6b0');
}], P.ink));

save('big_tree', sheet(100, 118, [(c) => {
  c.poly([[38, 117], [44, 70], [56, 70], [62, 117]], '#a8754f');
  c.poly([[32, 117], [40, 108], [46, 117]], '#a8754f'); c.poly([[54, 117], [60, 108], [68, 117]], '#a8754f');
  c.rect(47, 80, 2, 26, '#8f6142'); c.rect(53, 76, 1, 18, '#8f6142');
  const blobs: [number, number, number][] = [[50, 44, 30], [24, 54, 18], [76, 54, 18], [33, 27, 17], [67, 27, 17], [50, 18, 17]];
  for (const [x, y, r] of blobs) c.circle(x, y + 3, r, '#6fb066');
  for (const [x, y, r] of blobs) c.circle(x, y, r - 1, '#86c77a');
  c.circle(36, 20, 7, '#a6dc96'); c.circle(60, 30, 5, '#a6dc96'); c.circle(26, 48, 4, '#a6dc96');
  const r = rng(77);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, d = r() * 32;
    const x = 50 + Math.cos(a) * d * 1.3, y = 40 + Math.sin(a) * d * 0.9;
    if (c.alphaAt(Math.floor(x), Math.floor(y)) > 0) { c.px(x, y, '#f7b3c8'); c.px(x + 1, y, '#fde0e8'); }
  }
}], P.ink));

save('rock', sheet(116, 48, [(c) => {
  c.roundRect(2, 6, 112, 40, 12, P.rockDark);
  c.roundRect(3, 5, 110, 36, 12, P.rock);
  c.roundRect(6, 3, 104, 8, 4, P.grassDark);
  c.roundRect(6, 2, 104, 6, 3, P.grass);
  for (let x = 10; x < 106; x += 9) { c.px(x, 1, P.grassLight); c.px(x + 4, 8, P.grassDark); }
  c.circle(26, 24, 4, P.rockLight); c.circle(84, 30, 3, P.rockLight); c.circle(60, 20, 2, P.rockDark);
}], P.ink));

save('plank', sheet(44, 8, [(c) => {
  c.rect(1, 2, 42, 4, P.wood); c.rect(1, 2, 42, 1, P.woodLight); c.px(4, 4, P.woodDark); c.px(39, 4, P.woodDark);
}], P.ink));

save('mat', sheet(66, 10, [(c) => {
  for (let x = 0; x < 64; x++) {
    for (let y = 0; y < 5; y++) {
      const dark = (Math.floor(x / 4) + Math.floor(y / 2)) % 2 === 0;
      c.px(1 + x, 3 + y, dark ? '#f48b9b' : '#fff6f0');
    }
  }
  c.rect(1, 7, 64, 1, '#d96b7d');
}], P.ink));
save('mat_rolled', sheet(18, 10, [(c) => {
  c.roundRect(1, 2, 16, 7, 3, '#f48b9b'); c.ring(4.5, 5.5, 3, '#fff6f0'); c.rect(8, 3, 1, 5, '#fff6f0'); c.rect(12, 3, 1, 5, '#fff6f0');
}], P.ink));

save('ground', sheet(16, 16, [
  (c) => {
    c.rect(0, 0, 16, 16, P.dirt);
    c.rect(0, 0, 16, 5, P.grass); c.rect(0, 5, 16, 1, P.grassDark);
    c.px(2, 0, P.grassLight); c.px(9, 1, P.grassLight); c.px(5, 6, P.grassDark); c.px(12, 6, P.grassDark);
    c.px(4, 10, P.dirtDark); c.px(11, 13, P.dirtDark);
  },
  (c) => { c.rect(0, 0, 16, 16, P.dirt); c.px(3, 4, P.dirtDark); c.px(10, 9, P.dirtDark); c.px(6, 13, P.dirtDark); },
]), [16, 16]);

save('sky', sheet(480, 270, [(c) => {
  const bands = ['#bfe4ff', '#c8e8ff', '#d2ecff', '#dcefff', '#e6f2fc', '#f0f2f6', '#f8eef2', '#fde9f0'];
  for (let y = 0; y < 150; y++) {
    const b = Math.min(bands.length - 1, Math.floor((y / 150) * bands.length));
    c.rect(0, y, 480, 1, bands[b]);
    // dither between bands
    if (b < bands.length - 1 && y % 19 > 15) for (let x = (y % 2); x < 480; x += 2) c.px(x, y, bands[b + 1]);
  }
  c.circle(390, 52, 18, '#fff7e0'); c.circle(390, 52, 14, '#fffbef');
  c.rect(0, 150, 480, 40, P.water);
  for (let y = 150; y < 190; y += 5) for (let x = (y * 7) % 23; x < 480; x += 23) c.rect(x, y, 6, 1, P.waterLight);
  c.ellipse(80, 152, 44, 9, '#b7dcc0'); c.ellipse(300, 153, 30, 6, '#c2e2c8'); c.ellipse(440, 151, 28, 7, '#b7dcc0');
  c.rect(0, 150, 480, 1, '#ffffff');
  const r = rng(31);
  for (let i = 0; i < 16; i++) { const x = r() * 480, y = 20 + r() * 120, rr = 1.5 + r() * 3.5; c.ring(x, y, rr, '#ffffffaa'); c.px(x - rr * 0.4, y - rr * 0.4, '#ffffff'); }
  c.rect(0, 190, 480, 80, P.grass);
}]));

save('hills', sheet(960, 80, [(c) => {
  for (let x = 0; x < 960; x++) {
    const h1 = 34 + Math.sin(x / 70) * 10 + Math.sin(x / 23) * 3;
    for (let y = Math.floor(80 - h1); y < 80; y++) c.px(x, y, '#c4e7b6');
    const h2 = 18 + Math.sin(x / 45 + 2) * 7 + Math.sin(x / 13) * 2;
    for (let y = Math.floor(80 - h2); y < 80; y++) c.px(x, y, '#b2dea2');
  }
  const r = rng(5);
  for (let i = 0; i < 18; i++) {
    const x = r() * 940 + 10; const top = 80 - (34 + Math.sin(x / 70) * 10 + Math.sin(x / 23) * 3);
    c.rect(x, top - 2, 1, 4, '#9a8070'); c.circle(x + 0.5, top - 5, 3.5, r() > 0.6 ? '#f7c1d1' : '#9fd18f');
  }
}]));

save('cloud', sheet(52, 20, [(c) => {
  c.circle(14, 12, 7, '#ffffff'); c.circle(26, 9, 9, '#ffffff'); c.circle(38, 12, 7, '#ffffff'); c.rect(8, 12, 36, 7, '#ffffff');
  c.rect(10, 17, 32, 2, '#eef4fb');
}]));

// ---------------------------------------------------------------- app icon
function appIcon() {
  const c = new Canvas(64, 64);
  c.roundRect(0, 0, 64, 64, 14, '#fde0e8');
  c.circle(46, 16, 7, '#ffffffaa'); c.ring(46, 16, 7, '#ffffff');
  const f1 = new Canvas(48, 48);
  // 摸摸, front view
  earPair(f1, 17, 28, 9, P.tabby, P.earPink);
  f1.circle(17, 28, 9.5, P.tabby);
  f1.rect(16, 19, 3, 10, P.white);
  f1.ellipse(17.5, 32.5, 5.5, 3.6, P.white);
  for (const [x, y] of [[12, 21], [13, 23], [22, 21], [21, 23], [9, 28], [25, 28]]) f1.px(x, y, P.tabbyStripe);
  f1.px(13, 27, P.amber); f1.px(13, 28, P.eye); f1.px(21, 27, P.amber); f1.px(21, 28, P.eye); f1.px(17, 30, P.nose);
  // 沐沐, front view
  earPair(f1, 32, 30, 8, P.mumu, P.earPink, 1.2);
  f1.circle(32, 30, 8.3, P.white);
  f1.ellipse(28, 26, 3.8, 4.4, P.mumu); f1.ellipse(36.5, 26, 3.8, 4.4, P.mumu);
  f1.rect(31, 21, 3, 7, P.white);
  f1.px(29, 29, P.eye); f1.px(30, 30, P.eye); f1.px(29, 31, P.eye); f1.px(35, 29, P.amber); f1.px(35, 30, P.eye);
  f1.px(32, 33, P.nose); f1.px(31, 34, P.mumu);
  f1.outline(P.ink);
  c.blit(f1, 8, 6);
  return c;
}
const icon = appIcon();
writeFileSync(join(OUT, 'icon-192.png'), icon.scaled(3).toPNG());
writeFileSync(join(OUT, 'icon-512.png'), icon.scaled(8).toPNG());

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`generated ${manifest.length} assets + icons into ${OUT}`);
