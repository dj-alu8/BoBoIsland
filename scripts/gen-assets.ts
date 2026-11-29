// Generates every pixel-art asset of 泡泡島兜風日 into public/assets/.
// Small items are character grids, larger pieces are painted procedurally.
// Run: node scripts/gen-assets.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, rng, sheet } from './painter.ts';
import { CONFIG } from '../src/config.ts';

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
  // ---- city (序章 drive)
  // 12 asphalt
  (c) => tileBase(c, '#8d8597', ['#968ea0', '#857d8f'], 12, 10),
  // 13 asphalt with a manhole / patch
  (c) => { tileBase(c, '#8d8597', ['#968ea0'], 13, 6); c.circle(8, 8, 3.5, '#6f6879'); c.ring(8, 8, 3.5, '#a39cad'); },
  // 14 red-brick sidewalk
  (c) => {
    c.rect(0, 0, 16, 16, '#dba48c');
    for (let y = 0; y < 16; y += 4) { c.rect(0, y, 16, 1, '#c98e78'); for (let x = (y / 4) % 2 ? 0 : 4; x < 16; x += 8) c.rect(x, y, 1, 4, '#c98e78'); }
  },
  // 15 roof (warm)
  (c) => { c.rect(0, 0, 16, 16, '#e3b9a0'); c.rect(0, 0, 16, 1, '#d2a48a'); c.rect(0, 8, 16, 1, '#d2a48a'); c.px(4, 4, '#efcdb8'); },
  // 16 roof (cool)
  (c) => { c.rect(0, 0, 16, 16, '#c9c1cf'); c.rect(0, 0, 1, 16, '#b7aec0'); c.rect(8, 0, 1, 16, '#b7aec0'); c.px(12, 5, '#dcd6e1'); },
  // 17 arcade (騎樓) edge: striped awnings over shopfronts, pillars
  (c) => {
    c.rect(0, 0, 16, 16, '#f3dcc2');
    for (let x = 0; x < 16; x += 4) c.rect(x, 0, 4, 6, (x / 4) % 2 ? '#fff4e8' : '#e9767e');
    c.rect(0, 6, 16, 1, '#c25c66');
    c.rect(2, 8, 12, 6, '#ffe2a6'); c.rect(2, 8, 12, 1, '#e9c27a');
    c.rect(0, 7, 2, 9, '#b9a8a0'); c.rect(14, 7, 2, 9, '#b9a8a0');
  },
  // 18 campus wall (brick + railing)
  (c) => {
    c.rect(0, 0, 16, 16, '#cdb59a');
    for (let y = 3; y < 16; y += 4) c.rect(0, y, 16, 1, '#b99f84');
    c.rect(0, 0, 16, 2, '#a88468'); for (let x = 1; x < 16; x += 4) c.px(x, 2, '#6b6577');
  },
  // 19 campus ground (field with a track line)
  (c) => { tileBase(c, '#a7cf95', ['#9bc58a', '#b4d9a2'], 19, 8); c.rect(0, 12, 16, 1, '#f3efe6'); },
  // 20 ground under 2.5D buildings (only shows at the edges)
  (c) => tileBase(c, '#7d7486', ['#857c8f'], 20, 6),
  // 21 park lawn (湯德章紀念公園 island) with pink flowers
  (c) => { tileBase(c, '#9fd18f', ['#8cc47e', '#bfe6ae'], 21, 10); c.px(4, 5, '#f7a8c4'); c.px(5, 5, '#fbc8d3'); c.px(11, 11, '#f7a8c4'); },
  // 22 red-brick forecourt (南一中 gate)
  (c) => {
    c.rect(0, 0, 16, 16, '#c9725e');
    for (let y = 0; y < 16; y += 4) { c.rect(0, y, 16, 1, '#a95a4a'); for (let x = (y / 4) % 2 ? 2 : 6; x < 16; x += 8) c.rect(x, y, 1, 4, '#a95a4a'); }
    c.px(3, 2, '#d98a74'); c.px(12, 10, '#d98a74');
  },
  // 23 park edge: low hedge
  (c) => { c.rect(0, 0, 16, 16, '#8cc47e'); c.circle(8, 8, 6.5, P.hedge); c.circle(6, 6, 2.5, P.hedgeLight); c.px(11, 10, P.hedgeDark); },
];
save('tiles', sheet(16, 16, tilePainters), [16, 16]);

save('tank_top', sheet(12, 12, [(c) => { c.circle(6, 6, 4.5, '#9fb6c9'); c.circle(6, 6, 2.5, '#c3d4e1'); c.px(5, 4, '#ffffff'); }], P.ink));
save('scooter_top', sheet(10, 18, [
  (c) => { c.roundRect(2, 1, 6, 16, 3, '#e98aa0'); c.rect(1, 3, 8, 2, '#5a4650'); c.roundRect(3, 9, 4, 6, 2, '#5a4650'); },
  (c) => { c.roundRect(2, 1, 6, 16, 3, '#8fd0f5'); c.rect(1, 3, 8, 2, '#5a4650'); c.roundRect(3, 9, 4, 6, 2, '#5a4650'); },
], P.ink), [10, 18]);
save('fruit_stand_top', sheet(72, 40, [(c) => {
  // striped canopy at the back, crates of fruit in front
  for (let x = 2; x < 70; x += 8) c.rect(x, 2, 8, 14, (x / 8) % 2 ? '#fff4e8' : '#6dbb6a');
  c.rect(2, 16, 68, 2, '#4f9a51');
  const fruit: [string, string][] = [['#ef6b7b', '#c94b5e'], ['#f4a64a', '#d9862a'], ['#f2d55a', '#d6b53a'], ['#9fd36a', '#79b04a'], ['#ef6b7b', '#c94b5e']];
  fruit.forEach(([a, b], i) => {
    const x = 4 + i * 13;
    c.rect(x, 20, 12, 16, '#d7a46e'); c.rect(x, 20, 12, 1, '#b07d4f');
    for (let k = 0; k < 6; k++) c.circle(x + 3 + (k % 3) * 3, 25 + Math.floor(k / 3) * 5, 1.6, k % 2 ? a : b);
  });
}], P.ink));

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
type Pose = 'idle' | 'walkA' | 'walkB' | 'sit' | 'eatA' | 'eatB' | 'meow' | 'jump' | 'grin' | 'sitB' | 'climb' | 'paw';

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
    const sitting = pose === 'sit' || pose === 'eatA' || pose === 'eatB' || pose === 'sitB';
    if (!sitting) {
      ringTail(c, [[5, 15], [2.5, 11], [3, 7]], 1.5, P.tabby, P.tabbyStripe, 2);
      // 'climb': hind legs tucked, front paws reaching down off the kart
      const lift = pose === 'walkA' ? [0, 1, 1, 0] : pose === 'walkB' ? [1, 0, 0, 1] : pose === 'climb' ? [2, 2, 0, 0] : [0, 0, 0, 0];
      const xs = pose === 'walkA' ? [6, 9, 15, 19] : pose === 'walkB' ? [5, 10, 16, 18] : [5, 9, 16, 19];
      xs.forEach((x, i) => {
        c.roundRect(x, 18, 3, 4.5 - lift[i], 1, P.white);
        if (i >= 2) { c.rect(x, 18, 3, 2, P.tabby); c.px(x + 1, 19, P.tabbyStripe); }
      });
      c.ellipse(13, 15.5, 9.8, 6.3, P.tabby);
      c.ellipse(13.5, 19, 6.8, 2.5, P.white);
      c.ellipse(20.5, 16.5, 2.6, 3.4, P.white);
      for (const sx of [6.5, 9.5, 12.5, 15.5]) c.stroke([[sx, 9.8], [sx - 0.6, 14]], 0.65, P.tabbyStripe);
      const hy = pose === 'meow' ? 9 : pose === 'climb' ? 12 : 10;
      momoHead(c, 21.5, hy, 6.2, pose === 'meow' ? 'meow' : 'open');
    } else {
      const bob = pose === 'eatA' ? 2 : pose === 'eatB' ? 1 : 0;
      ringTail(c, pose === 'sitB' ? [[9, 21.5], [4.5, 20.5], [3.5, 17]] : [[9, 21.5], [4, 21.5], [2.5, 19]], 1.5, P.tabby, P.tabbyStripe, 2);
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
    const sitting = pose === 'sit' || pose === 'eatA' || pose === 'eatB' || pose === 'grin' || pose === 'sitB' || pose === 'paw';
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
      ringTail(c, pose === 'sitB' ? [[7, 21.5], [3.5, 21.5], [2, 18], [2.5, 15.5]] : [[7, 21.5], [3, 20], [2.5, 15], [4.5, 13.5]], 1.2, P.mumu, P.mumuRing, 3);
      c.ellipse(11.5, 15.8, 6.6, 7, P.mumu);
      c.ellipse(13.5, 17, 4.6, 5.6, P.white);
      c.roundRect(13, 19, 5, 3.5, 1.4, P.white);
      c.px(15, 21, P.whiteShade);
      const hx = 15, hy = 8 + bob;
      mumuHead(c, hx, hy, 5.5, pose === 'grin' || pose === 'paw' ? 'grin' : pose === 'sit' || pose === 'sitB' ? 'open' : 'happy');
      if (pose === 'paw') { c.stroke([[17, 18.5], [23.5, 17.5]], 1.1, P.white); c.px(25, 16, P.ink); c.px(25, 18, P.ink); c.px(24.5, 17, P.white); }
      if (pose === 'grin') { c.circle(hx + 6, hy + 3.5, 2.2, P.cookie); c.px(hx + 6, hy + 3, P.chip); }
    }
  };
}

save('cat_momo', sheet(30, 24, (['idle', 'walkA', 'walkB', 'sit', 'eatA', 'eatB', 'meow', 'sitB', 'climb'] as Pose[]).map(momo), P.ink), [30, 24]);
save('cat_mumu', sheet(28, 24, (['idle', 'walkA', 'walkB', 'jump', 'sit', 'eatA', 'eatB', 'grin', 'sitB', 'paw'] as Pose[]).map(mumu), P.ink), [28, 24]);

// ---------------------------------------------------------------- side view: scenery
type KartLoad = 'both' | 'empty' | 'momoNap' | 'momoSit' | 'mumuPeek';
const kartSide = (load: KartLoad) => (c: Canvas) => {
  // cats first (behind the body)
  if (load === 'both') momoHead(c, 18, 11, 5.2, 'happy');
  if (load === 'momoNap') momoHead(c, 18, 13.5, 5.2, 'happy');
  if (load === 'momoSit' || load === 'mumuPeek') momoHead(c, 18, 11, 5.2, 'open');
  if (load === 'both') mumuHead(c, 30, 11.5, 4.7, 'open');
  if (load === 'mumuPeek') mumuHead(c, 30, 13.5, 4.7, 'grin');
  c.roundRect(1, 12, 9, 7, 2, '#d9a066'); c.rect(1, 12, 9, 2, '#f7c6d0');
  c.line(39, 12, 37, 17, P.ink);
  c.poly([[3, 23], [6, 15.5], [41, 15.5], [47, 20], [47, 24], [3, 24]], P.pink);
  c.rect(7, 17, 32, 2, P.pinkLight);
  c.px(45, 20, '#fff2a8'); c.px(45, 21, '#fff2a8');
  for (const x of [12, 38]) { c.circle(x, 25.5, 4.8, '#5b4a55'); c.circle(x, 25.5, 1.8, '#a796a2'); }
};
save('kart_side', sheet(50, 32, (['both', 'empty', 'momoNap', 'momoSit', 'mumuPeek'] as KartLoad[]).map(kartSide), P.ink), [50, 32]);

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

save('rock', sheet(184, 48, [(c) => {
  c.roundRect(2, 6, 180, 40, 14, P.rockDark);
  c.roundRect(3, 5, 178, 36, 14, P.rock);
  c.roundRect(6, 3, 172, 8, 4, P.grassDark);
  c.roundRect(6, 2, 172, 6, 3, P.grass);
  for (let x = 10; x < 174; x += 9) { c.px(x, 1, P.grassLight); c.px(x + 4, 8, P.grassDark); }
  c.circle(30, 24, 4, P.rockLight); c.circle(120, 30, 3, P.rockLight); c.circle(80, 20, 2, P.rockDark); c.circle(150, 22, 3, P.rockLight);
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

// ---------------------------------------------------------------- 序章：people (colours from src/config.ts)
type Look = 'right' | 'front' | 'down' | 'smile' | 'downSmile';
type PersonPose = 'stand' | 'walkA' | 'walkB' | 'swing' | 'phone' | 'wave' | 'sit' | 'sitPush' | 'sitLook' | 'photo';
const BOY = CONFIG.people.boy;
const GIRL = CONFIG.people.girl as typeof CONFIG.people.girl & { hairStyle: string };

function humanFace(c: Canvas, hx: number, hy: number, look: Look) {
  const e = P.eye;
  if (look === 'right') {
    c.px(hx + 1, hy, e); c.px(hx + 1, hy + 1, e); c.px(hx + 4, hy, e); c.px(hx + 4, hy + 1, e);
    c.px(hx + 3, hy + 3, '#b0646f'); c.px(hx + 5, hy + 2, P.blush);
  } else if (look === 'down' || look === 'downSmile') {
    c.px(hx + 1, hy + 1, e); c.px(hx + 2, hy + 1, e); c.px(hx + 4, hy + 1, e); c.px(hx + 5, hy + 1, e);
    c.px(hx + 3, hy + 4, '#b0646f'); if (look === 'downSmile') c.px(hx + 4, hy + 4, '#b0646f');
    c.px(hx + 5, hy + 3, P.blush);
  } else {
    c.px(hx - 2, hy, e); c.px(hx - 2, hy + 1, e); c.px(hx + 2, hy, e); c.px(hx + 2, hy + 1, e);
    if (look === 'smile') { c.px(hx - 1, hy + 3, '#b0646f'); c.px(hx + 1, hy + 3, '#b0646f'); c.px(hx, hy + 4, '#b0646f'); }
    else c.px(hx, hy + 3, '#b0646f');
    c.px(hx - 4, hy + 2, P.blush); c.px(hx + 4, hy + 2, P.blush);
  }
}

/** Hair drawn behind the head (girl's hair falls behind the shoulders). */
function hairBack(c: Canvas, who: 'boy' | 'girl', hx: number, hy: number, front: boolean) {
  if (who === 'boy') return;
  const col = GIRL.hair;
  if (GIRL.hairStyle === 'long') c.ellipse(hx - (front ? 0 : 2.5), hy + 7, 7.4, 12, col);
  else if (GIRL.hairStyle === 'ponytail') {
    c.circle(hx - (front ? 0 : 2), hy, 6.4, col);
    c.stroke(front ? [[hx + 5, hy - 3], [hx + 8, hy + 4], [hx + 7, hy + 11]] : [[hx - 5, hy - 3], [hx - 8, hy + 4], [hx - 7, hy + 11]], 1.8, col);
  } else c.ellipse(hx - (front ? 0 : 2.5), hy + 2.5, 7.2, 8, col);
}

function hairFront(c: Canvas, who: 'boy' | 'girl', hx: number, hy: number, front: boolean) {
  if (who === 'boy') {
    const col = BOY.hair;
    c.ellipse(hx - (front ? 0 : 1.5), hy - 4, 6.8, 3.8, col);
    if (!front) c.rect(hx - 6.5, hy - 3, 3, 5, col);
    else { c.px(hx - 6, hy - 1, col); c.px(hx + 5, hy - 1, col); }
    c.px(hx - 3, hy - 7, col); c.px(hx, hy - 8, col); c.px(hx + 3, hy - 7, col);
    return;
  }
  const col = GIRL.hair;
  c.ellipse(hx + (front ? 0 : 0.5), hy - 4.3, 6.6, 3.2, col);
  if (front) { c.rect(hx - 7, hy - 2, 2, 8, col); c.rect(hx + 5, hy - 2, 2, 8, col); }
  else c.rect(hx + 5.5, hy - 2, 1.5, 6, col);
}

function head(c: Canvas, who: 'boy' | 'girl', hx: number, hy: number, look: Look) {
  const front = look === 'front' || look === 'smile';
  const skin = who === 'boy' ? BOY.skin : GIRL.skin;
  hairBack(c, who, hx, hy, front);
  c.rect(hx - 1, hy + 4, 2, 3, skin);
  c.circle(hx, hy, 6, skin);
  hairFront(c, who, hx, hy, front);
  humanFace(c, hx, hy, look);
}

function person(who: 'boy' | 'girl', pose: PersonPose) {
  return (c: Canvas) => {
    const L = who === 'boy' ? BOY : GIRL;
    const sitting = pose === 'sit' || pose === 'sitPush' || pose === 'sitLook' || pose === 'photo';
    if (!sitting) {
      // legs
      const walk = pose === 'walkA' ? 1 : pose === 'walkB' ? -1 : 0;
      if (who === 'boy') {
        if (walk) {
          c.stroke([[11, 30], [11 - 3 * walk, 44]], 1.8, BOY.bottom);
          c.stroke([[13, 30], [13 + 3 * walk, 44]], 1.8, BOY.bottom);
          c.rect(10 - 3 * walk - 1, 44, 4, 2, BOY.shoes); c.rect(12 + 3 * walk, 44, 4, 2, BOY.shoes);
        } else {
          c.rect(8, 29, 4, 15, BOY.bottom); c.rect(12, 29, 4, 15, BOY.bottom);
          c.rect(7, 44, 5, 2, BOY.shoes); c.rect(12, 44, 5, 2, BOY.shoes);
        }
      } else {
        const lx = walk ? [10 - 2 * walk, 13 + 2 * walk] : [9, 13];
        for (const x of lx) { c.rect(x, 34, 2, 7, GIRL.skin); c.rect(x, 39, 2, 5, GIRL.socks); c.rect(x - 1, 44, 4, 2, GIRL.shoes); }
        c.poly([[8, 26], [16, 26], [18.5, 35], [5.5, 35]], GIRL.bottom);
        for (const x of [9, 12, 15]) c.px(x, 33, '#22304f');
      }
      // bag behind the body
      if (who === 'boy' && pose !== 'swing') c.roundRect(2, 23, 8, 8, 2, BOY.bag);
      if (who === 'boy' && pose === 'swing') c.roundRect(13, 9, 9, 8, 2, BOY.bag);
      if (who === 'girl') c.roundRect(3, 14, 6, 13, 2, GIRL.bag);
      // back arm
      const swingArm = walk ? 2 * walk : 0;
      c.stroke([[8, 17], [7 - swingArm, 27]], 1, L.shirt);
      c.px(7 - swingArm, 28, L.skin);
      // torso
      if (who === 'boy') c.roundRect(7, 15, 10, 15, 2, BOY.shirt);
      else { c.roundRect(8, 15, 8, 13, 2, GIRL.shirt); c.px(12, 16, GIRL.ribbon); c.px(11, 17, GIRL.ribbon); c.px(13, 17, GIRL.ribbon); }
      // straps
      if (who === 'boy' && pose !== 'swing') c.line(16, 15, 9, 26, BOY.bagStrap);
      if (who === 'boy' && pose === 'swing') c.line(16, 16, 17, 12, BOY.bagStrap);
      if (who === 'girl') { c.line(14, 15, 14, 22, GIRL.bagStrap); c.line(10, 15, 9, 21, GIRL.bagStrap); }
      // front arm per pose
      if (pose === 'wave') {
        c.stroke([[16, 16], [19, 10], [20, 6]], 1, L.shirt); c.circle(20.5, 4.5, 1.6, L.skin);
      } else if (pose === 'phone') {
        c.stroke([[16, 16], [17, 22], [19, 22]], 1, L.shirt); c.rect(18, 19, 3, 4, '#3b3340'); c.px(19, 20, '#bfe3f2');
      } else if (pose === 'swing') {
        c.stroke([[16, 16], [19, 13], [18, 10]], 1, L.shirt); c.px(18, 9, L.skin);
      } else {
        c.stroke([[16, 17], [17 + swingArm, 27]], 1, L.shirt); c.px(17 + swingArm, 28, L.skin);
      }
      const hy = pose === 'phone' ? 10 : 9;
      head(c, who, pose === 'phone' ? 12.5 : 12, hy, pose === 'phone' ? 'down' : 'right');
    } else {
      // sitting, three-quarter to the front
      const look: Look = pose === 'photo' ? 'smile' : pose === 'sitLook' ? 'downSmile' : 'front';
      c.ellipse(12, 42.5, 10, 4, L.bottom);
      c.rect(2, 43, 4, 3, who === 'boy' ? BOY.shoes : GIRL.shoes); c.rect(18, 43, 4, 3, who === 'boy' ? BOY.shoes : GIRL.shoes);
      if (who === 'girl') { c.px(5, 42, GIRL.socks); c.px(18, 42, GIRL.socks); }
      if (who === 'boy') c.roundRect(7, 27, 10, 14, 2, BOY.shirt);
      else { c.roundRect(8, 27, 8, 12, 2, GIRL.shirt); c.px(12, 28, GIRL.ribbon); c.px(11, 29, GIRL.ribbon); c.px(13, 29, GIRL.ribbon); }
      // arms
      if (pose === 'sitPush') { c.stroke([[8, 29], [1.5, 36]], 1, L.shirt); c.px(1, 37, L.skin); }
      else { c.stroke([[8, 29], [6, 37]], 1, L.shirt); c.px(6, 38, L.skin); }
      c.stroke([[16, 29], [18, 37]], 1, L.shirt); c.px(18, 38, L.skin);
      const hx = pose === 'sitLook' ? 13 : 12, hy = pose === 'sitLook' ? 21 : 20;
      head(c, who, hx, hy, look);
    }
  };
}

const PEOPLE_POSES: PersonPose[] = ['stand', 'walkA', 'walkB', 'swing', 'phone', 'wave', 'sit', 'sitPush', 'sitLook', 'photo'];
save('boy', sheet(24, 48, PEOPLE_POSES.map((p) => person('boy', p)), P.ink), [24, 48]);
save('girl', sheet(24, 48, PEOPLE_POSES.map((p) => person('girl', p)), P.ink), [24, 48]);

save('bag_boy', sheet(16, 12, [(c) => {
  c.roundRect(1, 3, 14, 8, 2, BOY.bag); c.rect(1, 3, 14, 3, BOY.bagStrap); c.px(8, 6, '#e2b562');
  c.line(3, 3, 7, 0, BOY.bagStrap); c.line(13, 3, 9, 0, BOY.bagStrap);
}], P.ink));
save('bag_girl', sheet(12, 15, [(c) => {
  c.roundRect(1, 2, 10, 12, 3, GIRL.bag); c.roundRect(3, 8, 6, 5, 1, GIRL.bagStrap); c.rect(5, 0, 2, 2, GIRL.bagStrap);
}], P.ink));

// ---------------------------------------------------------------- 序章：schools
save('gate', sheet(164, 96, [(c) => {
  // pillars with warm lamps
  for (const x of [6, 138]) {
    c.rect(x, 26, 20, 70, '#d9c7b0');
    for (let y = 34; y < 96; y += 8) c.rect(x, y, 20, 1, '#c4ae94');
    c.rect(x + 9, 26, 1, 70, '#c4ae94');
    c.rect(x - 2, 22, 24, 6, '#b89f84');
    c.circle(x + 10, 17, 4.5, '#fff0c4'); c.circle(x + 10, 17, 2.5, '#fffaf0');
  }
  // beam carrying the name plate
  c.rect(24, 30, 116, 9, '#a88468'); c.rect(24, 30, 116, 2, '#c29d80');
  // sliding gate, half open
  c.rect(26, 62, 58, 2, '#6b6577'); c.rect(26, 88, 58, 2, '#6b6577');
  for (let x = 28; x < 84; x += 6) c.rect(x, 62, 1, 28, '#6b6577');
}], P.ink));

save('school_bldg', sheet(240, 64, [(c) => {
  c.rect(0, 10, 240, 54, '#efe1cc');
  c.rect(0, 6, 240, 6, '#d6b89a');
  for (let row = 0; row < 3; row++) {
    for (let x = 8; x < 236; x += 20) {
      const lit = (x * 7 + row * 13) % 5 < 2;
      c.rect(x, 18 + row * 15, 12, 9, lit ? '#ffe2a6' : '#a9c4d6');
    }
  }
}]));

save('wall', sheet(32, 34, [(c) => {
  c.rect(0, 10, 32, 24, '#cdb59a');
  for (let y = 14; y < 34; y += 6) c.rect(0, y, 32, 1, '#b99f84');
  c.rect(0, 8, 32, 3, '#a88468');
  for (let x = 2; x < 32; x += 6) c.rect(x, 0, 1, 8, '#6b6577');
  c.rect(0, 1, 32, 1, '#6b6577');
}]));

save('plate', sheet(80, 24, [(c) => {
  c.roundRect(0, 0, 80, 24, 4, '#5a4650');
  c.roundRect(2, 2, 76, 20, 3, '#fff4dc');
  c.rect(4, 3, 72, 1, '#e2b562'); c.rect(4, 20, 72, 1, '#e2b562');
}]));

// school emblems, simplified pixel versions (South First High: inverted triangle; Tainan Commercial: round badge)
save('emblem_tnfsh', sheet(22, 20, [(c) => {
  c.poly([[0.5, 1.5], [21.5, 1.5], [11, 19.5]], '#2b2f7a');
  c.poly([[5, 6], [17, 6], [16, 9], [6, 9]], '#e8392f');
  c.px(4, 5, '#e8392f'); c.px(17, 5, '#e8392f');
  c.rect(7, 7, 8, 1, '#ffffff');
  c.rect(8, 10, 6, 1, '#ffffff'); c.rect(8, 13, 6, 1, '#ffffff'); c.rect(8, 10, 1, 4, '#ffffff'); c.rect(13, 10, 1, 4, '#ffffff');
  c.rect(10, 9, 2, 7, '#f3a23a'); c.rect(10.5, 9, 1, 7, '#ffffff');
  for (const [x, y] of [[1.5, 1.5], [20.5, 1.5], [11, 18.5]]) c.circle(x, y, 1.8, '#2f7d3a');
}]));
save('emblem_tncvs', sheet(22, 22, [(c) => {
  c.circle(11, 11, 10.5, '#263a7a');
  for (let a = 0; a < 16; a++) c.px(11 + Math.cos(a / 16 * Math.PI * 2) * 9, 11 + Math.sin(a / 16 * Math.PI * 2) * 9, '#c9d3ee');
  c.circle(11, 11, 7.4, '#ffffff');
  c.poly([[5, 10], [11, 12], [17, 10], [17, 15], [11, 17], [5, 15]], '#3b8fd0');
  c.rect(8, 7, 6, 5, '#d8312c'); c.rect(9, 8, 4, 3, '#ffffff'); c.rect(10, 9, 2, 1, '#d8312c');
  c.px(11, 5, '#4aa33b'); c.px(10, 6, '#4aa33b'); c.px(12, 6, '#4aa33b');
  c.px(11, 14, '#f2c230');
}]));

// top-down school front for the start of the drive
save('school_top', sheet(96, 62, [(c) => {
  c.ellipse(48, 58, 46, 4, '#7fb07455');
  c.rect(4, 2, 88, 34, '#e9d9c0');
  for (let y = 6; y < 36; y += 6) c.rect(4, y, 88, 1, '#d6c3a6');
  c.rect(4, 2, 88, 3, '#d6b89a');
  c.rect(0, 44, 38, 8, '#cdb59a'); c.rect(58, 44, 38, 8, '#cdb59a');
  c.rect(0, 44, 38, 2, '#a88468'); c.rect(58, 44, 38, 2, '#a88468');
  c.rect(34, 40, 6, 14, '#d9c7b0'); c.rect(56, 40, 6, 14, '#d9c7b0');
  c.circle(37, 40, 2, '#fff0c4'); c.circle(59, 40, 2, '#fff0c4');
  c.rect(40, 36, 16, 18, '#d8cbb6');
}], P.ink));

save('sign_big', sheet(64, 34, [(c) => {
  c.rect(30, 20, 4, 14, P.woodDark);
  c.roundRect(1, 1, 62, 21, 4, P.wood);
  c.roundRect(3, 3, 58, 17, 3, '#e8c495');
  c.px(5, 5, P.woodDark); c.px(58, 5, P.woodDark);
}], P.ink));

save('box_lid', sheet(16, 6, [(c) => { c.rect(0, 1, 16, 4, '#e8c08c'); c.rect(0, 4, 16, 1, '#b07d4f'); c.rect(1, 2, 14, 1, '#f3d3a6'); }], P.ink));

// ---------------------------------------------------------------- 序章：street props (side view)
save('lamp', sheet(14, 66, [(c) => {
  c.rect(6, 12, 2, 54, '#5d5566'); c.rect(4, 62, 6, 4, '#5d5566');
  c.roundRect(1, 4, 12, 8, 3, '#4a4352'); c.rect(3, 11, 8, 2, '#ffe6a8');
}], P.ink));
save('bike', sheet(34, 22, [(c) => {
  c.ring(7, 15, 6, '#4a4352', 1.5); c.ring(27, 15, 6, '#4a4352', 1.5);
  c.line(7, 15, 14, 7, '#e0879d'); c.line(14, 7, 24, 7, '#e0879d'); c.line(24, 7, 27, 15, '#e0879d'); c.line(14, 7, 17, 15, '#e0879d'); c.line(17, 15, 7, 15, '#e0879d');
  c.rect(12, 4, 5, 2, '#5a4650'); c.line(24, 7, 25, 3, '#5a4650'); c.rect(24, 2, 4, 1, '#5a4650');
  c.rect(27, 4, 6, 4, '#d9a066');
}]));
save('shop', sheet(124, 74, [(c) => {
  c.rect(0, 16, 124, 58, '#f3dcc2');
  for (let x = 0; x < 124; x += 8) c.rect(x, 12, 8, 10, (x / 8) % 2 ? '#fff4e8' : '#e9767e');
  c.rect(0, 22, 124, 1, '#c25c66');
  c.rect(8, 30, 62, 30, '#ffe2a6'); c.rect(8, 30, 62, 2, '#e9c27a'); c.rect(38, 30, 1, 30, '#e9c27a');
  c.rect(82, 32, 24, 42, '#c48a5a'); c.px(101, 54, '#fff2a8');
  c.roundRect(24, 0, 76, 11, 2, '#5a4650'); c.rect(26, 2, 72, 7, '#7a6070');
}], P.ink));

// ---------------------------------------------------------------- 序章：dusk sky and hills
save('sky_dusk', sheet(480, 270, [(c) => {
  const bands = ['#7d79b4', '#9a85b8', '#bb8fb2', '#d898a8', '#eba39a', '#f4b38c', '#f8c48a', '#fbd59a'];
  for (let y = 0; y < 150; y++) {
    const b = Math.min(bands.length - 1, Math.floor((y / 150) * bands.length));
    c.rect(0, y, 480, 1, bands[b]);
    if (b < bands.length - 1 && y % 19 > 15) for (let x = (y % 2); x < 480; x += 2) c.px(x, y, bands[b + 1]);
  }
  c.circle(392, 140, 22, '#ffe7b0'); c.circle(392, 140, 17, '#fff3d0');
  c.rect(0, 150, 480, 40, '#e9a88a');
  for (let y = 151; y < 190; y += 4) for (let x = (y * 7) % 23; x < 480; x += 23) c.rect(x, y, 6, 1, '#f8d0a4');
  for (let y = 152; y < 190; y += 3) c.rect(380 - (y - 150) * 0.4, y, 24 + (y - 150) * 0.8, 1, '#ffe2b0');
  c.ellipse(80, 152, 44, 9, '#b39aa0'); c.ellipse(300, 153, 30, 6, '#bda4a4');
  c.rect(0, 150, 480, 1, '#fff0d8');
  const r = rng(32);
  for (let i = 0; i < 12; i++) { const x = r() * 480, y = 20 + r() * 110, rr = 1.5 + r() * 3; c.ring(x, y, rr, '#fff3e0aa'); }
  c.rect(0, 190, 480, 80, '#a9c48a');
}]));
save('hills_dusk', sheet(960, 80, [(c) => {
  for (let x = 0; x < 960; x++) {
    const h1 = 34 + Math.sin(x / 70) * 10 + Math.sin(x / 23) * 3;
    for (let y = Math.floor(80 - h1); y < 80; y++) c.px(x, y, '#bfc79a');
    const h2 = 18 + Math.sin(x / 45 + 2) * 7 + Math.sin(x / 13) * 2;
    for (let y = Math.floor(80 - h2); y < 80; y++) c.px(x, y, '#aebd88');
  }
}]));

// ---------------------------------------------------------------- 2.5D city (fixed oblique view)
// Ground stays top-down; things rise straight up the screen by their height (1px height = 1px up).

/** The kart seen from 16 headings (0 = east, clockwise), with both cats facing where it goes. */
function kart25(theta: number) {
  return (c: Canvas) => {
    const cx = 18, cy = 24;
    const ct = Math.cos(theta), st = Math.sin(theta);
    const P = (x: number, y: number, z: number): [number, number] => [cx + x * ct - y * st, cy + x * st + y * ct - z];
    const worldNormalY = (nx: number, ny: number) => nx * st + ny * ct;
    // shadow
    c.ellipse(cx, cy + 1, 12, 7, '#3b2f3633');
    // wheels (behind the body, poking out at the corners)
    for (const [x, y] of [[7, -7.6], [7, 7.6], [-7, -7.6], [-7, 7.6]] as [number, number][]) {
      const [sx, sy] = P(x, y, 2);
      c.ellipse(sx, sy, 2.6, 2.4, '#4a4352');
      c.px(sx, sy - 1, '#8a7884');
    }
    // body: an octagon extruded from z 3 to z 8
    const foot: [number, number][] = [[11, -4], [11, 4], [8, 7], [-8, 7], [-11, 4], [-11, -4], [-8, -7], [8, -7]];
    const z0 = 3, z1 = 8;
    for (let i = 0; i < foot.length; i++) {
      const a = foot[i], b = foot[(i + 1) % foot.length];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const len = Math.hypot(ex, ey);
      const nx = ey / len, ny = -ex / len; // outward normal (clockwise order)
      const wy = worldNormalY(nx, ny);
      if (wy <= 0.02) continue; // faces away from the camera
      const shade = nx > 0.5 ? '#d97a90' : '#e0879d';
      c.poly([P(a[0], a[1], z0), P(b[0], b[1], z0), P(b[0], b[1], z1), P(a[0], a[1], z1)], shade);
    }
    c.poly(foot.map(([x, y]) => P(x, y, z1)), P_.pink);
    // hood stripe and cabin
    c.poly([P(9, -2, z1), P(9, 2, z1), P(4, 2, z1), P(4, -2, z1)], P_.pinkLight);
    c.poly([P(3, -6, z1), P(3, 6, z1), P(-6, 6, z1), P(-6, -6, z1)], '#d47089');
    // headlights on the nose when it faces the camera
    if (worldNormalY(1, 0) > -0.3) for (const y of [-3, 3]) { const [sx, sy] = P(11, y, 6); c.px(sx, sy, '#fff2a8'); }
    // picnic basket on the back
    const bk: [number, number][] = [[-6.5, -4], [-6.5, 4], [-11, 4], [-11, -4]];
    c.poly(bk.map(([x, y]) => P(x, y, 12)), '#d9a066');
    for (let i = 0; i < 4; i++) {
      const a = bk[i], b = bk[(i + 1) % 4];
      const ex = b[0] - a[0], ey = b[1] - a[1], len = Math.hypot(ex, ey);
      if (worldNormalY(ey / len, -ex / len) > 0.02) c.poly([P(a[0], a[1], z1), P(b[0], b[1], z1), P(b[0], b[1], 12), P(a[0], a[1], 12)], '#b9814b');
    }
    c.poly([P(-7.5, -3, 12.5), P(-7.5, 3, 12.5), P(-10, 3, 12.5), P(-10, -3, 12.5)], '#f7c6d0');
    // the two cats, far one first; faces turned the way the kart is heading
    const cats = [
      { y: -3.4, r: 3.7, momo: true },
      { y: 3.4, r: 3.4, momo: false },
    ].map((k) => ({ ...k, p: P(-1, k.y, 14) })).sort((a, b) => a.p[1] - b.p[1]);
    const dx = ct, dy = st; // heading on screen
    for (const k of cats) {
      const [hx, hy] = k.p;
      const base = k.momo ? P_.tabby : P_.mumu;
      // ears always point up the screen
      c.poly([[hx - k.r + 0.2, hy - 1], [hx - k.r + 1.2, hy - k.r - 2.2], [hx - 0.6, hy - k.r + 0.4]], base);
      c.poly([[hx + 0.6, hy - k.r + 0.4], [hx + k.r - 1.2, hy - k.r - 2.2], [hx + k.r - 0.2, hy - 1]], base);
      c.circle(hx, hy, k.r, base);
      c.px(hx - k.r + 1.4, hy - k.r - 0.6, P_.earPink); c.px(hx + k.r - 1.6, hy - k.r - 0.6, P_.earPink);
      if (k.momo) { c.px(hx - 1, hy - k.r + 1, P_.tabbyStripe); c.px(hx + 1, hy - k.r + 1, P_.tabbyStripe); }
      if (dy < -0.45) {
        // facing away: back of the head
        if (k.momo) { c.px(hx, hy, P_.tabbyStripe); c.px(hx, hy + 1, P_.tabbyStripe); }
        continue;
      }
      if (Math.abs(dx) > 0.82) {
        // profile
        const s = Math.sign(dx);
        c.ellipse(hx + s * 1.8, hy + 1, 2, 1.6, P_.white);
        if (!k.momo) c.ellipse(hx + s * 0.8, hy + 0.5, 2.6, 2.2, P_.white);
        c.px(hx + s * 1.3, hy - 0.5, P_.eye); c.px(hx + s * 1.3, hy + 0.5, P_.eye);
        c.px(hx + s * (k.r - 0.2), hy + 1, P_.nose);
      } else {
        const ox = dx * 1.2;
        if (!k.momo) c.ellipse(hx + ox, hy + 1, k.r - 0.6, k.r - 1.2, P_.white);
        else { c.ellipse(hx + ox, hy + 2, 2, 1.4, P_.white); c.rect(hx + ox - 0.5, hy - 1.5, 1, 2.5, P_.white); }
        c.px(hx + ox - 1.6, hy, P_.eye); c.px(hx + ox - 1.6, hy + 1, P_.eye);
        c.px(hx + ox + 1.6, hy, P_.eye); c.px(hx + ox + 1.6, hy + 1, P_.eye);
        c.px(hx + ox, hy + 2, P_.nose);
        c.px(hx + ox - 2.6, hy + 2, P_.blush); c.px(hx + ox + 2.6, hy + 2, P_.blush);
      }
    }
  };
}
const P_ = P;
save('car25', sheet(36, 36, Array.from({ length: 16 }, (_, i) => kart25((i / 16) * Math.PI * 2)), P.ink), [36, 36]);

/** Building pieces for the oblique city: roof tops (16×16) and south-facing fronts (16×26, the arcade storefronts). */
save('b_roof', sheet(16, 16, [
  (c) => { c.rect(0, 0, 16, 16, '#e9cdb7'); c.rect(0, 0, 16, 1, '#d6b39b'); c.px(5, 6, '#f3dccb'); c.px(11, 11, '#d6b39b'); },
  (c) => { c.rect(0, 0, 16, 16, '#d4cad8'); c.rect(0, 0, 16, 1, '#bdb2c3'); c.px(4, 9, '#e2dae6'); c.px(12, 4, '#bdb2c3'); },
  // roof edge over the street on the far side: parapet + a glimpse of the arcade awning
  (c) => { c.rect(0, 0, 16, 16, '#e9cdb7'); for (let x = 0; x < 16; x += 4) c.rect(x, 0, 4, 3, (x / 4) % 2 ? '#fff4e8' : '#e9767e'); c.rect(0, 3, 16, 1, '#c25c66'); },
  (c) => { c.rect(0, 0, 16, 16, '#d4cad8'); for (let x = 0; x < 16; x += 4) c.rect(x, 0, 4, 3, (x / 4) % 2 ? '#fff4e8' : '#6fa8dc'); c.rect(0, 3, 16, 1, '#4f86b8'); },
]), [16, 16]);
const front = (awning: string, awningDark: string, shop: string) => (c: Canvas) => {
  c.rect(0, 0, 16, 26, '#f3dcc2');
  c.rect(0, 0, 16, 1, '#d6b39b');
  c.rect(4, 2, 8, 4, '#bfe3f2'); c.rect(4, 2, 8, 1, '#ffffff'); c.rect(7, 2, 1, 4, '#ffffff'); // upstairs window
  for (let x = 0; x < 16; x += 4) c.rect(x, 7, 4, 4, (x / 4) % 2 ? '#fff4e8' : awning);
  c.rect(0, 11, 16, 1, awningDark);
  c.rect(0, 12, 16, 14, '#6d5e6e'); // shade under the arcade
  c.rect(3, 14, 11, 10, shop); c.rect(3, 14, 11, 1, '#ffffff88'); // warm shopfront deep inside
  c.rect(0, 12, 2, 14, '#e3cbb2'); c.rect(1, 12, 1, 14, '#cdb39b'); // arcade pillar
};
save('b_front', sheet(16, 26, [
  front('#e9767e', '#c25c66', '#ffe2a6'),
  front('#6fa8dc', '#4f86b8', '#ffd9b8'),
  front('#6dbb6a', '#4f9a51', '#fff0c4'),
  (c) => { c.rect(0, 0, 16, 26, '#e7d6c6'); c.rect(0, 0, 16, 1, '#d6b39b'); c.rect(3, 4, 10, 6, '#bfe3f2'); c.rect(5, 15, 6, 11, '#c48a5a'); },
], P.ink), [16, 26]);

/** The fruit stall, facing the road: back shelves, striped awning, fruit crates on the counter, poles to the sidewalk. */
save('stand25', sheet(64, 72, [(c) => {
  // back wall with shelves of fruit
  c.rect(4, 0, 56, 22, '#f3dcc2'); c.rect(4, 0, 56, 2, '#d6b39b');
  for (let row = 0; row < 2; row++) {
    c.rect(6, 6 + row * 7, 52, 1, '#b07d4f');
    for (let k = 0; k < 13; k++) c.circle(9 + k * 4, 4.5 + row * 7, 1.5, ['#ef6b7b', '#f4a64a', '#f2d55a', '#9fd36a'][(k + row) % 4]);
  }
  // awning sloping toward the road
  for (let x = 0; x < 64; x += 8) c.poly([[x, 18], [x + 8, 18], [x + 8, 32], [x, 32]], (x / 8) % 2 ? '#fff4e8' : '#6dbb6a');
  for (let x = 0; x < 64; x += 8) c.circle(x + 4, 32.5, 4, (x / 8) % 2 ? '#fff4e8' : '#6dbb6a'); // scalloped edge
  c.rect(0, 18, 64, 1, '#4f9a51');
  // counter with crates of fruit, tops showing
  c.rect(6, 38, 52, 14, '#c48a5a'); c.rect(6, 38, 52, 2, '#d9a36e');
  const fruit = ['#ef6b7b', '#f4a64a', '#f2d55a', '#9fd36a'];
  for (let i = 0; i < 4; i++) {
    const x = 8 + i * 12.5;
    c.rect(x, 33, 11, 6, '#d7a46e'); c.rect(x, 33, 11, 1, '#b07d4f');
    for (let k = 0; k < 6; k++) c.circle(x + 2 + (k % 3) * 3.5, 34.5 + Math.floor(k / 3) * 2.6, 1.4, fruit[i]);
  }
  c.rect(24, 42, 16, 7, '#fff8ee'); // price board
  // poles down to the sidewalk
  c.rect(1, 28, 2, 44, '#8a7884'); c.rect(61, 28, 2, 44, '#8a7884');
  c.ellipse(32, 70, 30, 2.5, '#3b2f3622');
}], P.ink));

/** Strawberry crate seen at an angle: top, front and right side. Frame 1: opened. */
save('box25', sheet(20, 22, [
  (c) => {
    c.poly([[1, 9], [5, 4], [19, 4], [15, 9]], '#e8c08c');
    c.poly([[15, 9], [19, 4], [19, 16], [15, 21]], '#b98a58');
    c.rect(1, 9, 14, 12, '#d7a46e'); c.rect(1, 14, 14, 1, '#b07d4f'); c.rect(1, 9, 14, 1, '#b07d4f');
    c.grid(['.x.x.', 'xxxxx', '.xxx.', '..x..'], { x: '#f48ea6' }, 6, 10);
  },
  (c) => {
    c.poly([[1, 9], [5, 4], [19, 4], [15, 9]], '#8a5a3c');
    c.poly([[15, 9], [19, 4], [19, 16], [15, 21]], '#b98a58');
    c.rect(1, 9, 14, 12, '#d7a46e'); c.rect(1, 14, 14, 1, '#b07d4f'); c.rect(1, 9, 14, 1, '#b07d4f');
    c.px(7, 6, '#fff2a8'); c.px(12, 7, '#fff2a8');
  },
], P.ink), [20, 22]);

// ---------------------------------------------------------------- real-route landmarks (2.5D, original pixel art)
// Drawn from features seen in public photos (docs/route/sources.json); not traced, details simplified.

/** 臺南一中 民族路正門: white pillars with black panels; frame 1 = the middle pillar with its vertical gold name plaque. */
save('tnfsh_pillar', sheet(16, 40, [0, 1].map((k) => (c: Canvas) => {
  const top = k === 0 ? 12 : 0;
  c.rect(1, top, 14, 7, '#ffffff'); c.rect(1, top + 6, 14, 1, '#d9d3cc');
  c.rect(1, top + 7, 14, 39 - top - 7, '#f4f0ea'); c.rect(12, top + 7, 3, 39 - top - 7, '#d9d3cc');
  if (k === 0) { c.rect(4, top + 10, 7, 12, '#3b3540'); c.rect(4, top + 10, 7, 1, '#6b6370'); }
  else { c.rect(3, 9, 9, 24, '#2e2a33'); c.rect(4, 10, 7, 22, '#d9a93a'); for (let y = 12; y < 31; y += 5) c.rect(6, y, 3, 3, '#8a6420'); }
  c.rect(1, 36, 14, 3, '#cfc6bd');
}), P.ink), [16, 40]);
/** the gatehouse: red brick with a white arched top */
save('tnfsh_guard', sheet(40, 42, [(c) => {
  c.rect(2, 4, 36, 8, '#e9e3dc'); // roof
  c.rect(2, 12, 36, 8, '#ffffff'); c.ellipse(20, 20, 14, 7, '#f4f0ea'); c.rect(2, 19, 36, 1, '#d9d3cc');
  c.rect(4, 20, 32, 21, '#c9725e');
  for (let y = 23; y < 41; y += 3) c.rect(4, y, 32, 1, '#a95a4a');
  c.rect(9, 24, 10, 7, '#bfe3f2'); c.rect(9, 24, 10, 1, '#ffffff');
  c.rect(24, 26, 8, 15, '#8a5a3c');
}], P.ink));
/** the school's stone with red characters, on the forecourt */
save('tnfsh_rock', sheet(34, 22, [(c) => {
  c.ellipse(17, 13, 16, 8, '#a8a2a0'); c.ellipse(15, 11, 13, 6, '#c3bdb9'); c.ellipse(11, 9, 5, 2, '#d8d3cf');
  for (const x of [9, 15, 21]) { c.rect(x, 10, 3, 3, '#c8323a'); c.px(x + 1, 13, '#c8323a'); }
}], P.ink));
/** the old grey hall seen through the gate: gable with the triangle emblem */
save('tnfsh_hall', sheet(96, 64, [(c) => {
  c.rect(0, 10, 96, 10, '#b5b0b4'); // roof top
  c.poly([[34, 10], [48, 0], [62, 10]], '#c9c4c8'); c.poly([[42, 9], [48, 4], [54, 9]], '#5c8a5a'); // gable + emblem
  c.rect(0, 20, 96, 44, '#d7d2d0'); c.rect(0, 20, 96, 2, '#a9a3a6');
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) c.rect(5 + i * 10, 26 + row * 12, 6, 7, '#8fb6c9');
  c.rect(40, 50, 16, 14, '#6d5e6e');
}], P.ink));
/** big banyan with hanging roots */
save('banyan25', sheet(56, 60, [(c) => {
  c.rect(24, 34, 9, 24, '#8a6a52'); for (const x of [18, 22, 36, 39]) c.rect(x, 30, 1, 22, '#9a7a62');
  c.circle(28, 22, 22, '#4f8f4c'); c.circle(18, 18, 12, '#5ea05a'); c.circle(38, 16, 12, '#5ea05a'); c.circle(26, 10, 9, '#73b56c');
}], P.ink));
/** 湯德章紀念公園: the statue on its white pedestal */
save('statue25', sheet(22, 46, [(c) => {
  c.rect(3, 26, 16, 18, '#f4f0ea'); c.rect(3, 26, 16, 3, '#ffffff'); c.rect(15, 29, 4, 15, '#d9d3cc');
  c.rect(1, 42, 20, 3, '#d9d3cc');
  c.circle(11, 5, 3, '#8a6a4a'); c.rect(8, 8, 6, 12, '#7a5a3e'); c.rect(8, 19, 2, 7, '#6a4a32'); c.rect(12, 19, 2, 7, '#6a4a32');
  c.px(10, 4, '#b08a62');
}], P.ink));
save('palm25', sheet(26, 46, [(c) => {
  c.stroke([[13, 44], [12, 30], [13, 14]], 1.4, '#a8865e');
  for (const [dx, dy] of [[-11, 4], [11, 4], [-8, -3], [8, -3], [0, -6]] as [number, number][]) c.stroke([[13, 13], [13 + dx * 0.6, 13 + dy - 2], [13 + dx, 13 + dy]], 1.6, '#5ea05a');
  c.circle(13, 13, 2.5, '#4f8f4c');
}], P.ink));
/** 國立臺灣文學館: grey-green neoclassical block, slate mansard dome in the middle and two small side domes */
save('nmtl25', sheet(116, 92, [(c) => {
  c.rect(4, 30, 108, 16, '#c9cfc4'); // roof top
  c.rect(8, 20, 16, 12, '#5d6f72'); c.ellipse(16, 20, 8, 4, '#6f8386'); c.rect(15, 12, 2, 6, '#5d6f72');
  c.rect(92, 20, 16, 12, '#5d6f72'); c.ellipse(100, 20, 8, 4, '#6f8386'); c.rect(99, 12, 2, 6, '#5d6f72');
  c.poly([[40, 30], [46, 10], [70, 10], [76, 30]], '#5d6f72'); c.rect(46, 6, 24, 5, '#6f8386'); c.rect(57, 0, 2, 6, '#5d6f72');
  for (let x = 48; x < 70; x += 6) c.rect(x, 16, 3, 6, '#bfe3f2');
  c.rect(4, 46, 108, 44, '#b9c7b5'); c.rect(4, 46, 108, 3, '#e7ece2'); c.rect(4, 86, 108, 4, '#9fae9b');
  for (let i = 0; i < 12; i++) c.rect(9 + i * 9, 54, 5, 12, '#8fb6c9');
  for (let i = 0; i < 12; i++) c.rect(9 + i * 9, 70, 5, 12, '#8fb6c9');
  for (let x = 44; x <= 70; x += 6) c.rect(x, 50, 3, 36, '#f2f3ee'); // portico columns
  c.rect(42, 48, 32, 3, '#f2f3ee');
}], P.ink));
/** 林百貨: five storeys of warm brown tile, round windows at the top, balconies, corner tower and a rooftop flag */
save('hayashi25', sheet(84, 116, [(c) => {
  c.rect(70, 0, 1, 14, '#6b6370'); c.rect(71, 1, 9, 6, '#e05a5a'); // flag
  c.rect(60, 12, 18, 14, '#a8705a'); c.rect(60, 12, 18, 3, '#c48a72'); c.circle(69, 20, 3, '#ffe2a6'); // corner tower
  c.rect(2, 22, 80, 10, '#c9b6a8'); // roof top
  c.rect(2, 32, 80, 82, '#b9805f'); c.rect(2, 32, 80, 3, '#d9a383'); c.rect(76, 32, 6, 82, '#9a6a4f');
  for (let i = 0; i < 6; i++) { c.circle(9 + i * 12, 41, 3.2, '#8fb6c9'); c.ring(9 + i * 12, 41, 3.2, '#e7d3c3'); } // porthole windows
  for (let f = 0; f < 4; f++) {
    const y = 50 + f * 14;
    for (let i = 0; i < 6; i++) c.rect(5 + i * 12, y, 8, 9, '#a9cfe0');
    c.rect(2, y + 9, 80, 2, '#e7d3c3'); // balcony ledge
  }
  c.rect(14, 104, 56, 10, '#5a4650'); c.rect(18, 106, 48, 8, '#ffe2a6');
  c.rect(16, 96, 52, 6, '#3b3540'); // sign band (the name is drawn in game)
}], P.ink));
/** 臺南高商 健康路大門: white archway with three openings, gold name band on the middle arch, gold vertical plaques */
save('tncvs_gate25', sheet(124, 60, [(c) => {
  c.rect(0, 14, 124, 8, '#ffffff'); c.rect(0, 21, 124, 1, '#d9d3cc'); // top of the arch beam
  c.rect(0, 22, 124, 36, '#f4f0ea');
  c.rect(40, 0, 44, 16, '#ffffff'); c.rect(40, 15, 44, 1, '#d9d3cc'); c.rect(44, 3, 36, 10, '#d9a93a'); // raised middle with gold band
  for (const [cx, rw] of [[18, 12], [62, 20], [106, 12]] as [number, number][]) {
    c.rect(cx - rw, 34, rw * 2, 24, '#6d5e6e'); c.ellipse(cx, 34, rw, 8, '#6d5e6e');
  }
  for (const x of [34, 86]) { c.rect(x, 30, 4, 22, '#2e2a33'); c.rect(x + 1, 31, 2, 20, '#d9a93a'); }
  c.rect(0, 56, 124, 3, '#cfc6bd');
}], P.ink));
/** the school building behind: red brick with a big green glass curtain wall */
save('tncvs_bldg25', sheet(176, 80, [(c) => {
  c.rect(0, 0, 176, 14, '#d9c9bf');
  c.rect(0, 14, 176, 66, '#b8644f'); c.rect(0, 14, 176, 2, '#d98e7a');
  for (let y = 18; y < 80; y += 4) c.rect(0, y, 176, 1, '#a25543');
  c.rect(56, 18, 64, 58, '#3f8f78'); for (let x = 56; x < 120; x += 8) c.rect(x, 18, 1, 58, '#7fc8b0'); for (let y = 18; y < 76; y += 10) c.rect(56, y, 64, 1, '#7fc8b0');
  for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) { c.rect(6 + i * 12, 22 + r * 14, 7, 8, '#bfe3f2'); c.rect(126 + i * 12, 22 + r * 14, 7, 8, '#bfe3f2'); }
}], P.ink));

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
