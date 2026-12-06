// Generates every pixel-art asset of 泡泡島兜風日 into public/assets/.
// Small items are character grids, larger pieces are painted procedurally.
// Run: node scripts/gen-assets.ts — also writes src/assetKeys.ts, the typed list the game loads from.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, rng, sheet } from './painter.ts';
import { CONFIG } from '../src/config.ts';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
mkdirSync(OUT, { recursive: true });

/** v = short hash of the PNG: the loader puts it in the URL, so no cache can hand out an old picture */
type Entry = { key: string; file: string; type: 'image' | 'sheet'; fw?: number; fh?: number; v: string };
const manifest: Entry[] = [];

function save(key: string, c: Canvas, frame?: [number, number]) {
  const file = `${key}.png`;
  const png = c.toPNG();
  writeFileSync(join(OUT, file), png);
  const v = createHash('sha1').update(png).digest('hex').slice(0, 8);
  manifest.push(frame ? { key, file, type: 'sheet', fw: frame[0], fh: frame[1], v } : { key, file, type: 'image', v });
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
type Pose = 'idle' | 'walkA' | 'walkB' | 'sit' | 'eatA' | 'eatB' | 'meow' | 'jump' | 'grin' | 'sitB' | 'climb' | 'paw' | 'sleep';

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
    if (pose === 'sleep') {
      // curled up flat, chin on the paws, eyes shut, tail wrapped round the front
      c.ellipse(13, 18, 10.5, 5, P.tabby);
      for (const sx of [6, 9, 12, 15]) c.stroke([[sx, 13.5], [sx - 0.6, 17]], 0.65, P.tabbyStripe);
      c.ellipse(14, 21, 7.5, 1.8, P.white);
      c.roundRect(19, 19.5, 6, 3, 1.4, P.white);
      ringTail(c, [[3, 20], [6, 22.5], [14, 22.8]], 1.5, P.tabby, P.tabbyStripe, 2);
      const hx = 22, hy = 15.5, r = 5.8;
      earPair(c, hx, hy, r, P.tabby, P.earPink);
      c.circle(hx, hy, r, P.tabby);
      c.ellipse(hx + r * 0.55, hy - r * 0.2, r * 0.2, r * 0.62, P.white);
      c.px(hx - 1.5, hy - r + 1, P.tabbyStripe); c.px(hx + 0.5, hy - r + 1, P.tabbyStripe);
      c.ellipse(hx + r * 0.6, hy + r * 0.35, r * 0.42, r * 0.3, P.white);
      c.px(hx + 1, hy, P.eye); c.px(hx + 2, hy, P.eye); // shut eye
      c.px(Math.round(hx + r * 0.95), Math.round(hy + r * 0.2), P.nose);
      c.px(hx + 2, hy + 2, P.blush);
      return;
    }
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

save('cat_momo', sheet(30, 24, (['idle', 'walkA', 'walkB', 'sit', 'eatA', 'eatB', 'meow', 'sitB', 'climb', 'sleep'] as Pose[]).map(momo), P.ink), [30, 24]);
save('cat_mumu', sheet(28, 24, (['idle', 'walkA', 'walkB', 'jump', 'sit', 'eatA', 'eatB', 'grin', 'sitB', 'paw'] as Pose[]).map(mumu), P.ink), [28, 24]);

// ---------------------------------------------------------------- side view: scenery
type KartLoad = 'both' | 'empty' | 'momoNap' | 'momoSit' | 'mumuPeek' | 'boyBoth' | 'boyNap';
const kartSide = (load: KartLoad) => (c: Canvas) => {
  // cats first (behind the body)
  if (load === 'both') momoHead(c, 18, 11, 5.2, 'happy');
  if (load === 'boyBoth' || load === 'boyNap') {
    // chapter 2: he drives, 摸摸 behind him (asleep by the time they arrive), 沐沐 up front
    momoHead(c, 12, load === 'boyNap' ? 13.5 : 11, 5, 'happy');
    c.roundRect(21, 6, 9, 11, 2, CONFIG.people.boy.shirt);
    c.circle(25.5, 3.5, 4, CONFIG.people.boy.skin); c.ellipse(25, 1.2, 4.2, 2.4, CONFIG.people.boy.hair); c.rect(21.5, 1, 2, 3, CONFIG.people.boy.hair);
    c.px(27.5, 3.5, P.eye);
    mumuHead(c, 36, 12, 4.5, 'open');
  }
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
save('kart_side', sheet(50, 32, (['both', 'empty', 'momoNap', 'momoSit', 'mumuPeek', 'boyBoth', 'boyNap'] as KartLoad[]).map(kartSide), P.ink), [50, 32]);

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
type PersonPose = 'stand' | 'walkA' | 'walkB' | 'swing' | 'phone' | 'wave' | 'sit' | 'sitPush' | 'sitLook' | 'photo' | 'sitHold' | 'point' | 'standFront';
const BOY = CONFIG.people.boy;
const GIRL = CONFIG.people.girl as typeof CONFIG.people.girl & { hairStyle: string };
type BoyPalette = { [K in keyof typeof BOY]: string };
type GirlPalette = { [K in keyof typeof GIRL]: string };
/** whose clothes person() draws: the grown-up pair, or the 國中 pair of 前導 */
let PAL: { boy: BoyPalette; girl: GirlPalette } = { boy: BOY, girl: GIRL };
/** 第四章's graduation: a hood over the gown and a mortarboard on the head (null = ordinary clothes) */
let GOWN: { hood: string; cap: string; tassel: string } | null = null;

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
  const col = PAL.girl.hair;
  if (PAL.girl.hairStyle === 'long') c.ellipse(hx - (front ? 0 : 2.5), hy + 7, 7.4, 12, col);
  else if (PAL.girl.hairStyle === 'ponytail') {
    c.circle(hx - (front ? 0 : 2), hy, 6.4, col);
    c.stroke(front ? [[hx + 5, hy - 3], [hx + 8, hy + 4], [hx + 7, hy + 11]] : [[hx - 5, hy - 3], [hx - 8, hy + 4], [hx - 7, hy + 11]], 1.8, col);
  } else c.ellipse(hx - (front ? 0 : 2.5), hy + 2.5, 7.2, 8, col);
}

function hairFront(c: Canvas, who: 'boy' | 'girl', hx: number, hy: number, front: boolean) {
  if (who === 'boy') {
    const col = PAL.boy.hair;
    c.ellipse(hx - (front ? 0 : 1.5), hy - 4, 6.8, 3.8, col);
    if (!front) c.rect(hx - 6.5, hy - 3, 3, 5, col);
    else { c.px(hx - 6, hy - 1, col); c.px(hx + 5, hy - 1, col); }
    c.px(hx - 3, hy - 7, col); c.px(hx, hy - 8, col); c.px(hx + 3, hy - 7, col);
    return;
  }
  const col = PAL.girl.hair;
  c.ellipse(hx + (front ? 0 : 0.5), hy - 4.3, 6.6, 3.2, col);
  if (front) { c.rect(hx - 7, hy - 2, 2, 8, col); c.rect(hx + 5, hy - 2, 2, 8, col); }
  else c.rect(hx + 5.5, hy - 2, 1.5, 6, col);
}

function head(c: Canvas, who: 'boy' | 'girl', hx: number, hy: number, look: Look) {
  const front = look === 'front' || look === 'smile';
  const skin = who === 'boy' ? PAL.boy.skin : PAL.girl.skin;
  hairBack(c, who, hx, hy, front);
  c.rect(hx - 1, hy + 4, 2, 3, skin);
  c.circle(hx, hy, 6, skin);
  hairFront(c, who, hx, hy, front);
  humanFace(c, hx, hy, look);
  if (GOWN) {
    // the mortarboard: a flat board over a little cap, the tassel hanging off one side
    c.rect(hx - 5, hy - 7, 10, 3, GOWN.cap);
    c.rect(hx - 8, hy - 9, 16, 2, GOWN.cap);
    c.px(hx, hy - 10, GOWN.tassel);
    c.line(hx + (front ? 5 : -6), hy - 8, hx + (front ? 6 : -7), hy - 4, GOWN.tassel);
  }
}

function person(who: 'boy' | 'girl', pose: PersonPose) {
  return (c: Canvas) => {
    const L = who === 'boy' ? PAL.boy : PAL.girl;
    const sitting = pose === 'sit' || pose === 'sitPush' || pose === 'sitLook' || pose === 'photo' || pose === 'sitHold';
    if (!sitting) {
      // legs
      const walk = pose === 'walkA' ? 1 : pose === 'walkB' ? -1 : 0;
      if (who === 'boy') {
        if (walk) {
          c.stroke([[11, 30], [11 - 3 * walk, 44]], 1.8, PAL.boy.bottom);
          c.stroke([[13, 30], [13 + 3 * walk, 44]], 1.8, PAL.boy.bottom);
          c.rect(10 - 3 * walk - 1, 44, 4, 2, PAL.boy.shoes); c.rect(12 + 3 * walk, 44, 4, 2, PAL.boy.shoes);
        } else {
          c.rect(8, 29, 4, 15, PAL.boy.bottom); c.rect(12, 29, 4, 15, PAL.boy.bottom);
          c.rect(7, 44, 5, 2, PAL.boy.shoes); c.rect(12, 44, 5, 2, PAL.boy.shoes);
        }
      } else {
        const lx = walk ? [10 - 2 * walk, 13 + 2 * walk] : [9, 13];
        for (const x of lx) { c.rect(x, 34, 2, 7, PAL.girl.skin); c.rect(x, 39, 2, 5, PAL.girl.socks); c.rect(x - 1, 44, 4, 2, PAL.girl.shoes); }
        c.poly([[8, 26], [16, 26], [18.5, 35], [5.5, 35]], PAL.girl.bottom);
        for (const x of [9, 12, 15]) c.px(x, 33, '#22304f');
      }
      // bag behind the body
      if (who === 'boy' && pose !== 'swing') c.roundRect(2, 23, 8, 8, 2, PAL.boy.bag);
      if (who === 'boy' && pose === 'swing') c.roundRect(13, 9, 9, 8, 2, PAL.boy.bag);
      if (who === 'girl') c.roundRect(3, 14, 6, 13, 2, PAL.girl.bag);
      // back arm
      const swingArm = walk ? 2 * walk : 0;
      c.stroke([[8, 17], [7 - swingArm, 27]], 1, L.shirt);
      c.px(7 - swingArm, 28, L.skin);
      // torso
      if (who === 'boy') c.roundRect(7, 15, 10, 15, 2, PAL.boy.shirt);
      else { c.roundRect(8, 15, 8, 13, 2, PAL.girl.shirt); c.px(12, 16, PAL.girl.ribbon); c.px(11, 17, PAL.girl.ribbon); c.px(13, 17, PAL.girl.ribbon); }
      // straps
      if (who === 'boy' && pose !== 'swing') c.line(16, 15, 9, 26, PAL.boy.bagStrap);
      if (who === 'boy' && pose === 'swing') c.line(16, 16, 17, 12, PAL.boy.bagStrap);
      if (who === 'girl') { c.line(14, 15, 14, 22, PAL.girl.bagStrap); c.line(10, 15, 9, 21, PAL.girl.bagStrap); }
      if (GOWN) { c.line(8, 15, 12, 20, GOWN.hood); c.line(16, 15, 12, 20, GOWN.hood); c.rect(8, 15, 9, 1, GOWN.hood); }
      // front arm per pose
      if (pose === 'wave') {
        c.stroke([[16, 16], [19, 10], [20, 6]], 1, L.shirt); c.circle(20.5, 4.5, 1.6, L.skin);
      } else if (pose === 'phone') {
        c.stroke([[16, 16], [17, 22], [19, 22]], 1, L.shirt); c.rect(18, 19, 3, 4, '#3b3340'); c.px(19, 20, '#bfe3f2');
      } else if (pose === 'swing') {
        c.stroke([[16, 16], [19, 13], [18, 10]], 1, L.shirt); c.px(18, 9, L.skin);
      } else if (pose === 'point') {
        c.stroke([[16, 16], [20, 17], [22.5, 17]], 1, L.shirt); c.px(23, 17, L.skin);
      } else {
        c.stroke([[16, 17], [17 + swingArm, 27]], 1, L.shirt); c.px(17 + swingArm, 28, L.skin);
      }
      const hy = pose === 'phone' ? 10 : 9;
      head(c, who, pose === 'phone' ? 12.5 : 12, hy, pose === 'phone' ? 'down' : pose === 'standFront' ? 'smile' : 'right');
    } else {
      // sitting, three-quarter to the front
      const look: Look = pose === 'photo' ? 'smile' : pose === 'sitLook' || pose === 'sitHold' ? 'downSmile' : 'front';
      c.ellipse(12, 42.5, 10, 4, L.bottom);
      c.rect(2, 43, 4, 3, who === 'boy' ? PAL.boy.shoes : PAL.girl.shoes); c.rect(18, 43, 4, 3, who === 'boy' ? PAL.boy.shoes : PAL.girl.shoes);
      if (who === 'girl') { c.px(5, 42, PAL.girl.socks); c.px(18, 42, PAL.girl.socks); }
      if (who === 'boy') c.roundRect(7, 27, 10, 14, 2, PAL.boy.shirt);
      else { c.roundRect(8, 27, 8, 12, 2, PAL.girl.shirt); c.px(12, 28, PAL.girl.ribbon); c.px(11, 29, PAL.girl.ribbon); c.px(13, 29, PAL.girl.ribbon); }
      // arms
      if (pose === 'sitHold') {
        // both hands together at the chest, holding the little photo
        c.stroke([[8, 29], [10, 35]], 1, L.shirt); c.stroke([[16, 29], [14, 35]], 1, L.shirt);
        c.rect(9, 31, 7, 5, '#fffdf8'); c.rect(10, 32, 5, 3, '#e9a65f'); c.px(10, 36, L.skin); c.px(14, 36, L.skin);
      } else {
        if (pose === 'sitPush') { c.stroke([[8, 29], [1.5, 36]], 1, L.shirt); c.px(1, 37, L.skin); }
        else { c.stroke([[8, 29], [6, 37]], 1, L.shirt); c.px(6, 38, L.skin); }
        c.stroke([[16, 29], [18, 37]], 1, L.shirt); c.px(18, 38, L.skin);
      }
      const hx = pose === 'sitLook' || pose === 'sitHold' ? 13 : 12, hy = pose === 'sitLook' || pose === 'sitHold' ? 21 : 20;
      head(c, who, hx, hy, look);
    }
  };
}

const PEOPLE_POSES: PersonPose[] = ['stand', 'walkA', 'walkB', 'swing', 'phone', 'wave', 'sit', 'sitPush', 'sitLook', 'photo', 'sitHold', 'point', 'standFront'];
save('boy', sheet(24, 48, PEOPLE_POSES.map((p) => person('boy', p)), P.ink), [24, 48]);
save('girl', sheet(24, 48, PEOPLE_POSES.map((p) => person('girl', p)), P.ink), [24, 48]);
// 前導: the two of them in their 國中 uniforms (colours from CONFIG.prologue.people)
PAL = { boy: CONFIG.prologue.people.boy, girl: CONFIG.prologue.people.girl };
save('boy_young', sheet(24, 48, PEOPLE_POSES.map((p) => person('boy', p)), P.ink), [24, 48]);
save('girl_young', sheet(24, 48, PEOPLE_POSES.map((p) => person('girl', p)), P.ink), [24, 48]);
// 第四章: he graduates in a gown and mortarboard; she has gone back to work in Taipei (CONFIG.chapter4.people)
const G = CONFIG.chapter4.people.gown;
PAL = { boy: { ...BOY, shirt: G.gown, bottom: G.gown, bag: G.gown, bagStrap: G.gown }, girl: GIRL };
GOWN = { hood: G.hood, cap: G.cap, tassel: G.tassel };
save('boy_grad', sheet(24, 48, PEOPLE_POSES.map((p) => person('boy', p)), P.ink), [24, 48]);
GOWN = null;
PAL = { boy: BOY, girl: CONFIG.chapter4.people.girlWork };
save('girl_work', sheet(24, 48, PEOPLE_POSES.map((p) => person('girl', p)), P.ink), [24, 48]);
PAL = { boy: BOY, girl: GIRL };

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

// ---------------------------------------------------------------- 前導：the room at home today
save('room', sheet(480, 270, [(c) => {
  // wall, with a soft stripe
  c.rect(0, 0, 480, 200, '#f6e6d8');
  for (let x = 0; x < 480; x += 24) c.rect(x, 0, 10, 172, '#f1dccb');
  c.rect(0, 172, 480, 28, '#e8cdb6'); c.rect(0, 172, 480, 2, '#d6b597'); c.rect(0, 198, 480, 2, '#c9a282');
  // window: evening outside, curtains drawn back
  c.rect(52, 30, 104, 92, '#b89f84');
  const sky = ['#9a85b8', '#bb8fb2', '#d898a8', '#eba39a', '#f4b38c', '#f8c48a'];
  for (let y = 0; y < 84; y++) c.rect(56, 34 + y, 96, 1, sky[Math.floor((y / 84) * sky.length)]);
  c.circle(126, 98, 9, '#fff0c4');
  c.rect(102, 34, 4, 84, '#b89f84'); c.rect(56, 74, 96, 3, '#b89f84');
  c.rect(46, 122, 116, 6, '#a88468');
  c.poly([[40, 24], [62, 24], [54, 130], [36, 130]], '#f4a6b6'); c.poly([[146, 24], [168, 24], [172, 130], [154, 130]], '#f4a6b6');
  c.rect(36, 20, 136, 5, '#a88468');
  // a framed photo of the two of them on the wall
  c.rect(208, 48, 46, 38, '#a88468'); c.rect(212, 52, 38, 30, '#fffdf8'); c.rect(214, 54, 34, 22, '#f8c48a');
  c.circle(225, 66, 3, '#2f2a33'); c.circle(237, 66, 3, '#2b2328'); c.rect(222, 69, 6, 7, '#d8c08e'); c.rect(234, 69, 6, 7, '#fbfbf6');
  // bookshelf
  c.rect(360, 60, 96, 140, '#c29d80'); c.rect(364, 64, 88, 132, '#a88468');
  const spines = ['#e9767e', '#6fa8dc', '#f3d27a', '#9ad48a', '#c9a0dc', '#f6a5b8', '#8fd3e8'];
  for (const sy of [66, 110, 154]) {
    let x = 366;
    let k = sy;
    while (x < 446) { const w = 6 + (k % 4); const h = 30 + (k % 9); c.rect(x, sy + 40 - h, w, h, spines[k % spines.length]); x += w + 1; k += 5; }
    c.rect(364, sy + 40, 88, 4, '#c29d80');
  }
  // floor boards
  c.rect(0, 200, 480, 70, '#e0b98f');
  for (let y = 206; y < 270; y += 10) c.rect(0, y, 480, 1, '#cfa47a');
  for (let y = 200, k = 0; y < 270; y += 10, k++) for (let x = (k * 37) % 90; x < 480; x += 90) c.rect(x, y, 1, 10, '#cfa47a');
  // rug
  c.ellipse(240, 238, 150, 22, '#f4c6cf'); c.ellipse(240, 238, 138, 17, '#f8d8de');
}]));

// ---------------------------------------------------------------- 2.5D city (fixed oblique view)
// Ground stays top-down; things rise straight up the screen by their height (1px height = 1px up).

/** The kart seen from 16 headings (0 = east, clockwise), with both cats facing where it goes. */
function kart25(theta: number, driver = false) {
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
      { y: -3.4, r: 3.7, momo: true, boy: false },
      { y: 3.4, r: 3.4, momo: false, boy: false },
      ...(driver ? [{ y: 0, r: 4.2, momo: false, boy: true }] : []),
    ].map((k) => ({ ...k, p: k.boy ? P(3.5, 0, 17) : P(driver ? -4.5 : -1, k.y, 14) })).sort((a, b) => a.p[1] - b.p[1]);
    const dx = ct, dy = st; // heading on screen
    for (const k of cats) {
      const [hx, hy] = k.p;
      if (k.boy) {
        // him at the wheel: khaki shoulders, short dark hair; his face when he faces the camera
        c.ellipse(hx, hy + 4.5, 4.6, 2.6, CONFIG.people.boy.shirt);
        c.circle(hx, hy, k.r, CONFIG.people.boy.skin);
        if (dy < -0.45) c.circle(hx, hy, k.r, CONFIG.people.boy.hair);
        else {
          c.ellipse(hx - dx * 0.8, hy - 2, k.r, 2.6, CONFIG.people.boy.hair);
          c.px(hx + dx * 1.4 - 1.5, hy + 0.5, P_.eye); c.px(hx + dx * 1.4 + 1.5, hy + 0.5, P_.eye);
        }
        continue;
      }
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

// ---------------------------------------------------------------- 第二章：下課了，北科見 (original pixel art)
// Landmarks redrawn from features in public photos (docs/route/taipei/sources.json); the HSR carriage is drawn
// from general impressions (no specific photo).

/** the kart seen at an angle, with him at the wheel and both cats behind (chapter 2: he rides along) */
save('car25b', sheet(36, 36, Array.from({ length: 16 }, (_, i) => kart25((i / 16) * Math.PI * 2, true)), P.ink), [36, 36]);

// ---- 高鐵車廂 (side scene, 480×270)
/** the view out of the window: sky, far hills, rice fields, power poles, small towns. Tiles horizontally. */
save('hsr_view', sheet(320, 120, [(c) => {
  for (let y = 0; y < 70; y++) c.rect(0, y, 320, 1, y < 35 ? '#bfe3f2' : '#d8eef5');
  const r = rng(77);
  for (let x = 0; x < 320; x += 2) { const h = 14 + Math.sin(x / 23) * 6 + Math.sin(x / 9) * 2; c.rect(x, 70 - h, 2, h, '#9ec4b8'); }
  for (let x = 0; x < 320; x += 2) { const h = 6 + Math.sin(x / 13 + 1) * 3; c.rect(x, 76 - h, 2, h, '#86b59a'); }
  c.rect(0, 74, 320, 46, '#a9d48f');
  for (let y = 78; y < 120; y += 6) c.rect(0, y, 320, 1, '#93c27b');
  for (let k = 0; k < 6; k++) { const x = Math.floor(r() * 300); c.rect(x, 64, 14, 10, '#f3e6d6'); c.poly([[x - 1, 64], [x + 7, 58], [x + 15, 64]], '#d98e7a'); c.rect(x + 3, 67, 3, 3, '#8fb6c9'); }
  for (let x = 20; x < 320; x += 80) { c.rect(x, 40, 2, 36, '#7d7486'); c.rect(x - 5, 42, 12, 1, '#7d7486'); }
  c.line(0, 44, 320, 44, '#8a809233');
}]));
/** the carriage wall with two big windows (holes) the view scrolls behind; luggage rack and the LED board */
save('hsr_wall', sheet(480, 170, [(c) => {
  c.rect(0, 0, 480, 170, '#e9e4dc');
  c.rect(0, 0, 480, 22, '#d8d2c9'); c.rect(0, 20, 480, 3, '#b9b2a8'); // luggage rack
  for (let x = 6; x < 480; x += 24) c.rect(x, 21, 12, 1, '#9d968d');
  for (const x0 of [26, 258]) {
    c.roundRect(x0 - 6, 40, 208, 112, 18, '#cfc8be');
    // clear the window hole
    for (let y = 46; y < 146; y++) for (let x = x0; x < x0 + 196; x++) {
      const rx = Math.min(x - x0, x0 + 195 - x), ry = Math.min(y - 46, 145 - y);
      if (rx >= 14 || ry >= 14 || (14 - rx) ** 2 + (14 - ry) ** 2 <= 196) c.data[(y * 480 + x) * 4 + 3] = 0;
    }
  }
  c.rect(0, 160, 480, 10, '#bdb5ab');
}]));
/** a pair of seats seen from the front (orange HSR-style upholstery) */
save('hsr_seat', sheet(120, 92, [(c) => {
  for (const x of [4, 62]) {
    c.roundRect(x, 0, 54, 64, 10, '#e98a3c'); c.roundRect(x + 4, 4, 46, 54, 8, '#f3a052');
    c.rect(x + 10, 6, 34, 10, '#fff1dc'); // head-rest cover
    c.roundRect(x, 58, 54, 22, 6, '#d97a30');
  }
  c.rect(56, 40, 8, 40, '#7d7486'); c.rect(0, 80, 120, 12, '#6d6577');
}]));
/** the little photo he is holding (a white-bordered card) */
save('photo_card', sheet(14, 12, [(c) => { c.rect(0, 0, 14, 12, '#fffdf8'); c.rect(1, 1, 12, 8, '#e9a65f'); c.rect(3, 3, 4, 5, '#f7c6d0'); c.rect(8, 3, 3, 5, '#5a4650'); }], P.ink));

// ---- 臺北市立大學博愛校區 愛國西路大門 (side scene): two tall white stele pillars with vertical calligraphy,
// low white walls, a grey steel canopy frame over the middle; palms and the white teaching building behind
save('utaipei_gate', sheet(220, 120, [(c) => {
  const stele = (x: number) => {
    c.poly([[x, 120], [x + 3, 6], [x + 9, 0], [x + 15, 6], [x + 18, 120]], '#f6f4ef');
    c.poly([[x + 13, 120], [x + 14, 8], [x + 15, 6], [x + 18, 120]], '#dcd8d0');
    for (let y = 16; y < 92; y += 9) { c.rect(x + 7, y, 3, 2, '#3b3540'); c.px(x + 8, y + 3, '#3b3540'); c.px(x + 6, y + 4, '#3b3540'); }
  };
  c.rect(0, 92, 64, 28, '#f1eee8'); c.rect(156, 92, 64, 28, '#f1eee8'); c.rect(0, 92, 64, 2, '#ffffff'); c.rect(156, 92, 64, 2, '#ffffff');
  c.rect(72, 50, 4, 70, '#8d8794'); c.rect(144, 50, 4, 70, '#8d8794'); c.rect(70, 48, 80, 4, '#a39dab');
  for (let x = 78; x < 144; x += 8) c.rect(x, 52, 1, 6, '#a39dab');
  stele(40); stele(162);
}], P.ink));
save('utaipei_bldg', sheet(260, 84, [(c) => {
  c.rect(0, 0, 260, 84, '#eef0ee'); c.rect(0, 0, 260, 4, '#cfd3d0');
  for (let row = 0; row < 4; row++) { c.rect(0, 18 + row * 18, 260, 2, '#d7dbd8'); for (let i = 0; i < 20; i++) c.rect(6 + i * 13, 8 + row * 18, 8, 8, '#9cc3d4'); }
}]));

// ---- 國立臺北科技大學 忠孝東路正校門 (side scene): a tall granite tower of stacked blocks with the school name
// running down it and the TAIPEI TECH mark on top, a low granite wall with lettering; the grey-white tower block behind
save('ntut_gate', sheet(200, 130, [(c) => {
  c.rect(0, 104, 120, 26, '#d9cfc2'); c.rect(0, 104, 120, 2, '#eee6db');
  for (let x = 8; x < 110; x += 6) c.rect(x, 112, 3, 2, '#8a7f74');
  c.rect(130, 0, 38, 130, '#d8cec1'); c.rect(160, 0, 8, 130, '#c2b6a8');
  for (let y = 14; y < 130; y += 16) c.rect(130, y, 38, 1, '#bfb3a5');
  c.rect(134, 4, 22, 8, '#ffffff'); c.rect(136, 6, 6, 4, '#2f8f5f'); c.rect(143, 7, 11, 2, '#2f6fb0');
  for (let y = 20; y < 118; y += 14) { c.rect(140, y, 6, 2, '#5a4650'); c.rect(142, y + 2, 2, 5, '#5a4650'); c.rect(139, y + 5, 8, 1, '#5a4650'); }
  c.rect(168, 96, 32, 34, '#cfc4b6');
}], P.ink));
save('ntut_bldg', sheet(130, 170, [(c) => {
  c.rect(0, 20, 130, 150, '#e3e3e1'); c.rect(0, 20, 130, 4, '#c9c9c7');
  c.rect(52, 0, 30, 170, '#d7c2a6'); c.rect(52, 0, 30, 3, '#bfa98d'); // beige stripe / stair tower
  for (let row = 0; row < 12; row++) for (const x0 of [6, 90]) for (let i = 0; i < 4; i++) c.rect(x0 + i * 9, 30 + row * 12, 6, 7, '#9fb9c9');
}]));

/** a hazy Taipei skyline for the side scenes of chapter 2 (covers the seaside band of the sky) */
save('skyline', sheet(480, 90, [(c) => {
  const r = rng(101);
  c.rect(0, 24, 480, 66, '#d6e1e6'); // far haze of buildings: hides the sea of the island sky
  for (let x = 0; x < 480; x += 9) c.rect(x, 18 + ((x * 7) % 11), 7, 10, '#d6e1e6');
  c.rect(0, 70, 480, 20, '#c9d6dc');
  for (let x = 0; x < 480;) {
    const w = 14 + Math.floor(r() * 26), h = 24 + Math.floor(r() * 42);
    c.rect(x, 90 - h, w - 2, h, r() < 0.5 ? '#bccbd3' : '#b1c1ca');
    for (let y = 90 - h + 4; y < 86; y += 6) for (let k = x + 3; k < x + w - 4; k += 5) c.px(k, y, '#d9e4e9');
    x += w;
  }
  // the tallest tower far away, stacked like bamboo
  const tx = 372;
  for (let i = 0; i < 8; i++) c.poly([[tx - 7 + i * 0.2, 86 - i * 9], [tx + 7 - i * 0.2, 86 - i * 9], [tx + 9 - i * 0.2, 80 - i * 9], [tx - 9 + i * 0.2, 80 - i * 9]], '#a6b7c1');
  c.rect(tx - 1, 0, 2, 14, '#a6b7c1');
}]));

// ---- 2.5D route landmarks (facing the camera)
/** 北市大 gate from above-front: the two steles, low walls and the steel canopy */
save('utaipei_gate25', sheet(120, 70, [(c) => {
  c.rect(0, 46, 34, 20, '#f1eee8'); c.rect(86, 46, 34, 20, '#f1eee8'); c.rect(0, 44, 34, 3, '#ffffff'); c.rect(86, 44, 34, 3, '#ffffff');
  c.rect(36, 26, 48, 4, '#a39dab'); c.rect(36, 30, 3, 36, '#8d8794'); c.rect(81, 30, 3, 36, '#8d8794');
  for (const x of [22, 88]) {
    c.poly([[x, 68], [x + 2, 6], [x + 5, 0], [x + 8, 6], [x + 10, 68]], '#f6f4ef');
    for (let y = 12; y < 54; y += 7) c.rect(x + 4, y, 2, 2, '#3b3540');
  }
}], P.ink));
/** 總統府: red brick with white bands, the tall central tower, green-roofed corner pavilions, palms in front */
save('president25', sheet(132, 132, [(c) => {
  c.rect(56, 0, 1, 8, '#6b6370'); c.rect(57, 0, 6, 4, '#d9413a');
  c.rect(52, 8, 28, 10, '#ffffff'); c.rect(54, 18, 24, 50, '#c6463c');
  for (let y = 24; y < 66; y += 10) c.rect(54, y, 24, 2, '#ffffff');
  c.circle(66, 30, 3, '#fff8ee'); c.rect(62, 40, 8, 10, '#ffffff');
  c.rect(0, 60, 132, 10, '#d8cfc4'); // roof top
  for (const x of [2, 108]) { c.rect(x, 50, 22, 12, '#5f9a78'); c.rect(x + 2, 46, 18, 5, '#77b38f'); }
  c.rect(0, 70, 132, 58, '#c6463c');
  for (let y = 76; y < 128; y += 12) c.rect(0, y, 132, 3, '#ffffff');
  for (let i = 0; i < 14; i++) for (let row = 0; row < 3; row++) c.rect(4 + i * 9, 80 + row * 14, 4, 8, '#f3e1d6');
  c.rect(56, 98, 20, 30, '#ffffff'); c.rect(60, 104, 12, 24, '#7d5a4a');
  for (const x of [10, 30, 100, 120]) { c.stroke([[x, 130], [x, 106]], 1, '#a8865e'); c.circle(x, 104, 5, '#5ea05a'); }
}], P.ink));
/** 景福門: grey stone base with its arch, white crenellated parapet, red-pillared pavilion under a green glazed roof */
save('jingfu25', sheet(92, 96, [(c) => {
  c.poly([[6, 34], [18, 18], [74, 18], [86, 34]], '#3f8f6a'); c.rect(14, 16, 64, 3, '#e0a13c'); c.poly([[2, 36], [10, 30], [82, 30], [90, 36]], '#2f7a58');
  c.rect(42, 10, 8, 6, '#e0a13c');
  c.rect(14, 36, 64, 4, '#d65a4a'); for (let x = 16; x < 76; x += 6) c.rect(x, 37, 3, 2, '#5f9ad0');
  c.rect(16, 40, 60, 16, '#f0d8a8'); for (const x of [16, 30, 44, 58, 72]) c.rect(x, 40, 3, 16, '#c8323a');
  for (let x = 4; x < 88; x += 8) c.rect(x, 54, 5, 5, '#ffffff'); c.rect(4, 58, 84, 3, '#ffffff');
  c.rect(4, 60, 84, 34, '#a8a29a'); for (let y = 64; y < 94; y += 5) c.rect(4, y, 84, 1, '#958f88');
  c.rect(36, 72, 20, 22, '#4a4352'); c.ellipse(46, 72, 10, 6, '#4a4352');
}], P.ink));
/** 行政院: a taupe-tiled block with a square central tower and a flag, set back behind trees */
save('ey25', sheet(140, 104, [(c) => {
  c.rect(69, 0, 1, 12, '#6b6370'); c.rect(70, 0, 7, 5, '#d9413a');
  c.rect(52, 12, 36, 8, '#b8aa9c'); c.rect(54, 20, 32, 30, '#a08f80');
  for (let i = 0; i < 4; i++) c.rect(58 + i * 7, 24, 4, 20, '#8fb6c9');
  c.rect(0, 46, 140, 10, '#c3b6a8');
  c.rect(0, 56, 140, 44, '#a08f80'); c.rect(0, 56, 140, 2, '#bba99a');
  for (let i = 0; i < 15; i++) for (let row = 0; row < 3; row++) c.rect(4 + i * 9, 62 + row * 12, 4, 8, '#9fb9c9');
  c.rect(60, 84, 20, 16, '#5a4650');
  for (const [x, r] of [[8, 9], [26, 7], [114, 8], [132, 9]] as [number, number][]) { c.rect(x - 1, 92, 3, 10, '#8a6a52'); c.circle(x, 88, r, '#4f8f4c'); c.circle(x - 2, 85, r - 3, '#5ea05a'); }
}], P.ink));
/** 北科 main gate from above-front: the granite tower with its vertical name and the TAIPEI TECH mark, low wall */
save('ntut_gate25', sheet(84, 96, [(c) => {
  c.rect(0, 74, 56, 18, '#d9cfc2'); c.rect(0, 72, 56, 3, '#eee6db'); for (let x = 4; x < 52; x += 5) c.rect(x, 80, 3, 2, '#8a7f74');
  c.rect(58, 0, 22, 94, '#d8cec1'); c.rect(76, 0, 4, 94, '#c2b6a8'); for (let y = 10; y < 94; y += 12) c.rect(58, y, 22, 1, '#bfb3a5');
  c.rect(60, 2, 14, 6, '#ffffff'); c.rect(61, 3, 4, 4, '#2f8f5f'); c.rect(66, 4, 7, 2, '#2f6fb0');
  for (let y = 14; y < 86; y += 10) { c.rect(64, y, 5, 2, '#5a4650'); c.rect(66, y + 2, 1, 4, '#5a4650'); }
}], P.ink));
/** A circled exit number as on the station signs: white disc, blue ring, a bold blue 4 (s = pixel size of a stroke). */
function exitFour(c: Canvas, cx: number, cy: number, r: number, s: number) {
  c.circle(cx, cy, r, '#1f5fa8'); c.circle(cx, cy, r - s, '#ffffff');
  const x0 = cx - 2.5 * s, y0 = cy - 3.5 * s; // the 4 in a 5×7 grid of s-sized cells
  c.rect(x0 + 3 * s, y0, s * 1.4, 7 * s, '#1f5fa8'); // the upright
  for (let i = 0; i < 4; i++) c.rect(x0 + (3 - i) * s, y0 + i * s, s * 1.2, s * 1.2, '#1f5fa8'); // the diagonal
  c.rect(x0, y0 + 4 * s, 5 * s, s * 1.2, '#1f5fa8'); // the bar
}

// ---- 捷運忠孝新生站 4 號出口 (side scene): the glass entrance box over the escalator going down, open on the right,
// a blue fascia with the exit number, and the tall blue sign column beside it with a big ④
save('mrt_exit', sheet(170, 124, [(c) => {
  // sign column
  c.rect(14, 22, 4, 102, '#6b7078');
  c.roundRect(4, 4, 26, 82, 3, '#1f5fa8'); c.rect(6, 6, 22, 2, '#3f7fc8');
  exitFour(c, 17, 19, 10, 2);
  c.rect(8, 34, 18, 1, '#3f7fc8'); // under the ④; the station name is written down the column in the scene
  // the entrance box
  c.rect(40, 40, 128, 6, '#5d6670'); c.rect(38, 36, 132, 5, '#79838e'); // roof slab
  c.rect(42, 46, 122, 76, '#bfe3f2'); // glass
  for (let x = 42; x < 166; x += 20) c.rect(x, 46, 3, 76, '#7d8892'); // mullions
  for (let x = 48; x < 160; x += 20) c.stroke([[x, 110], [x + 10, 52]], 1, '#e9f7fc'); // reflections
  // the escalator inside: handrail and steps going down to the left
  c.stroke([[156, 96], [60, 122]], 2, '#4a5560');
  for (let i = 0; i < 8; i++) c.rect(146 - i * 12, 102 + i * 3.2, 10, 2, '#8d98a2');
  c.rect(160, 46, 8, 76, '#e9f7fc'); // the open end, brighter
  // fascia: blue band with the exit number
  c.rect(40, 26, 130, 12, '#1f5fa8'); c.rect(40, 26, 130, 2, '#3f7fc8');
  exitFour(c, 152, 32, 7, 1.4);
  c.rect(0, 120, 170, 4, '#a7a29b');
}], P.ink));
/** 4 號出口 from above-front, for the drive: the glass box with its blue fascia and the sign column with ④ */
save('mrt_exit25', sheet(96, 76, [(c) => {
  c.rect(26, 22, 68, 12, '#79838e'); c.rect(26, 22, 68, 3, '#9aa4ae'); // roof seen from above
  c.rect(26, 34, 68, 8, '#1f5fa8'); c.rect(26, 34, 68, 1.5, '#3f7fc8'); // fascia
  exitFour(c, 86, 38, 3.6, 0.8);
  c.rect(28, 42, 64, 32, '#bfe3f2'); for (let x = 28; x < 92; x += 12) c.rect(x, 42, 2, 32, '#7d8892');
  for (let x = 32; x < 80; x += 12) c.stroke([[x, 70], [x + 6, 46]], 1, '#e9f7fc');
  c.rect(64, 52, 26, 22, '#4a5560'); c.rect(66, 54, 22, 20, '#8d98a2'); // the open mouth, steps going down
  for (let y = 58; y < 74; y += 4) c.rect(66, y, 22, 1.5, '#6b7680');
  // the sign column with a big ④
  c.rect(9, 30, 4, 46, '#6b7078');
  c.roundRect(0, 0, 22, 44, 3, '#1f5fa8'); c.rect(2, 2, 18, 2, '#3f7fc8');
  exitFour(c, 11, 12, 9, 1.6);
  for (let y = 25; y < 42; y += 5) c.rect(4, y, 14, 2, '#dfe9f5');
}], P.ink));
/** the grey-white tower block behind the 北科 gate, its beige stair stripe */
save('ntut_bldg25', sheet(112, 120, [(c) => {
  c.rect(0, 0, 112, 20, '#cfcfcd'); c.rect(0, 20, 112, 100, '#e3e3e1');
  c.rect(46, 0, 22, 120, '#d7c2a6');
  for (let row = 0; row < 8; row++) for (const x0 of [4, 72]) for (let i = 0; i < 4; i++) c.rect(x0 + i * 9, 26 + row * 12, 6, 7, '#9fb9c9');
}], P.ink));

// ---------------------------------------------------------------- 第三章～尾聲
/** 尾聲: a roomier kart — he drives, she sits beside him (nearer the camera), both cats in the back seat */
const kartDuo = (load: 'full' | 'cats' | 'empty') => (c: Canvas) => {
  const B = CONFIG.people.boy, Gl = CONFIG.people.girl;
  if (load !== 'empty') {
    momoHead(c, 11, 14, 5, 'happy');
    mumuHead(c, 22, 13, 4.6, 'open');
  }
  if (load === 'full') {
    // him, a little further back in the driver's seat, hands on the wheel
    c.roundRect(40, 9, 9, 12, 2, B.shirt);
    c.circle(45, 5, 4.2, B.skin); c.ellipse(44.5, 2.4, 4.4, 2.5, B.hair); c.rect(40.5, 2, 2, 3, B.hair);
    c.px(47, 5, P.eye);
    c.stroke([[47, 13], [52, 15]], 1, B.shirt);
    // her, beside him and nearer to us
    c.ellipse(33, 9, 4.8, 5.6, Gl.hair);
    c.roundRect(30, 12, 8, 11, 2, Gl.shirt);
    c.circle(34, 8, 4, Gl.skin); c.ellipse(34.4, 5.4, 4.3, 2.3, Gl.hair); c.rect(30, 5, 1.6, 6, Gl.hair);
    c.px(36, 8, P.eye); c.px(37, 10, P.blush);
  }
  c.roundRect(1, 15, 8, 7, 2, '#d9a066'); c.rect(1, 15, 8, 2, '#f7c6d0');
  c.line(52, 14, 50, 20, P.ink);
  c.poly([[3, 28], [6, 19], [55, 19], [61, 24], [61, 30], [3, 30]], P.pink);
  c.rect(7, 21, 46, 2, P.pinkLight);
  c.rect(27, 19, 1, 9, P.pinkDark);
  c.px(59, 24, '#fff2a8'); c.px(59, 25, '#fff2a8');
  for (const x of [13, 50]) { c.circle(x, 31.5, 5, '#5b4a55'); c.circle(x, 31.5, 1.9, '#a796a2'); }
};
save('kart_duo', sheet(64, 38, (['full', 'cats', 'empty'] as const).map(kartDuo), P.ink), [64, 38]);

/** a phone lying on a desk: dark, then lit with a new message */
save('phone', sheet(16, 26, [false, true].map((lit) => (c: Canvas) => {
  c.roundRect(1, 1, 14, 24, 3, '#3b3340');
  c.rect(3, 4, 10, 16, lit ? '#bfe9ff' : '#5d5566');
  if (lit) { c.rect(4, 6, 7, 3, '#ffffff'); c.rect(4, 11, 5, 2, '#6fa8dc'); c.circle(11, 16, 1.6, '#ef6b7b'); }
  c.rect(6, 22, 4, 1, '#8a7f8a');
}), P.ink), [16, 26]);

/** a study desk: lamp, laptop, a pile of papers, a mug */
save('desk', sheet(96, 44, [(c) => {
  c.rect(0, 20, 96, 5, P.woodDark); c.rect(0, 19, 96, 2, P.wood);
  c.rect(4, 25, 4, 19, P.woodDark); c.rect(88, 25, 4, 19, P.woodDark);
  // lamp
  c.rect(8, 17, 10, 2, '#5d5566'); c.line(12, 17, 16, 6, '#5d5566'); c.poly([[12, 6], [22, 2], [24, 8]], '#e9767e');
  // laptop
  c.poly([[38, 18], [62, 18], [64, 19], [36, 19]], '#a796a2');
  c.rect(40, 4, 20, 14, '#5d5566'); c.rect(42, 6, 16, 10, '#bfe3f2');
  for (let y = 8; y < 15; y += 2) c.rect(44, y, 8 + (y % 3) * 2, 1, '#8fb8cf');
  // papers and a mug
  c.rect(68, 14, 16, 5, '#fffaf0'); c.rect(69, 12, 14, 2, '#f3ead8'); c.rect(70, 10, 13, 2, '#fffaf0');
  c.roundRect(25, 11, 6, 8, 1, '#f6a5b8'); c.ring(32, 15, 2, '#f6a5b8', 1);
}], P.ink));

/** a fan of palms, as along a campus avenue */
save('palm', sheet(40, 86, [(c) => {
  for (let y = 20; y < 86; y++) c.rect(18 + Math.round(Math.sin(y / 18) * 1.5), y, 4, 1, y % 5 === 0 ? '#a8865f' : '#c4a27a');
  const frond = (pts: [number, number][]) => c.stroke(pts, 1.6, P.leaf);
  frond([[20, 20], [8, 16], [0, 22]]); frond([[20, 20], [32, 16], [40, 22]]);
  frond([[20, 20], [12, 10], [6, 6]]); frond([[20, 20], [28, 10], [34, 6]]);
  frond([[20, 20], [20, 8], [18, 2]]); frond([[20, 20], [10, 24], [6, 32]]); frond([[20, 20], [30, 24], [34, 32]]);
  c.circle(20, 20, 3, '#5aa158');
}], P.ink));

/** a generic old campus hall: cream walls, arched colonnade, red tile roof and a small centre tower */
save('campus_hall', sheet(180, 92, [(c) => {
  c.rect(4, 40, 172, 52, '#f3e2c4');
  c.poly([[0, 42], [12, 30], [168, 30], [180, 42]], '#b65a45');
  c.rect(0, 40, 180, 3, '#9c4a39');
  c.rect(70, 12, 40, 30, '#f3e2c4'); c.poly([[66, 14], [90, 0], [114, 14]], '#b65a45');
  c.circle(90, 24, 6, '#fffaf0'); c.ring(90, 24, 6, '#9c4a39', 1); c.line(90, 24, 90, 20, '#5a4650'); c.line(90, 24, 93, 24, '#5a4650');
  for (let x = 10; x < 170; x += 16) { c.roundRect(x, 58, 10, 34, 5, '#c9b08c'); c.rect(x + 2, 64, 6, 28, '#7c6a5a'); }
  for (let x = 12; x < 170; x += 16) c.rect(x, 46, 6, 7, '#9fc6d6');
  c.rect(4, 88, 172, 4, '#e3cfac');
}], P.ink));

/** a generic central-European old town under a soft sky: pastel gabled houses, red roofs, one tall spire */
save('old_town', sheet(226, 96, [(c) => {
  const cols = ['#f4d9a8', '#f2c6c2', '#d9e6c8', '#f6ead6', '#cfe0ea', '#f1d2b0'];
  const r = rng(77);
  // the spire behind
  c.rect(150, 18, 18, 78, '#e6d9c4'); c.poly([[146, 20], [159, -2], [172, 20]], '#5f6f66');
  c.circle(159, 34, 4, '#fffaf0'); c.ring(159, 34, 4, '#8a7a66', 1);
  for (let x = 0, i = 0; x < 226; i++) {
    const w = 22 + Math.floor(r() * 12), h = 34 + Math.floor(r() * 24);
    const top = 96 - h;
    c.rect(x, top, w - 1, h, cols[i % cols.length]);
    c.poly([[x - 1, top + 1], [x + (w - 1) / 2, top - 14], [x + w, top + 1]], i % 2 ? '#c4583f' : '#d46a4c');
    for (let y = top + 6; y < 88; y += 10) for (let k = x + 4; k < x + w - 6; k += 8) c.rect(k, y, 4, 6, '#8fb3c4');
    x += w;
  }
  c.rect(0, 90, 226, 6, '#cbbfae');
}], P.ink));

/** an office window at dusk: tower lights coming on */
save('office_view', sheet(120, 80, [(c) => {
  for (let y = 0; y < 80; y++) c.rect(0, y, 120, 1, y < 40 ? '#f8c9a8' : '#e9b4b8');
  const r = rng(5);
  for (let x = 0; x < 120;) {
    const w = 12 + Math.floor(r() * 16), h = 26 + Math.floor(r() * 40);
    c.rect(x, 80 - h, w - 2, h, r() < 0.5 ? '#8f8aa6' : '#7f7a98');
    for (let y = 80 - h + 4; y < 78; y += 5) for (let k = x + 2; k < x + w - 4; k += 4) if (r() < 0.45) c.px(k, y, '#ffe6a8');
    x += w;
  }
}]));

/** a little bouquet for the graduate */
save('bouquet', sheet(14, 18, [(c) => {
  c.poly([[4, 10], [10, 10], [8, 17], [6, 17]], '#fbc8d3');
  c.stroke([[7, 10], [7, 16]], 1, P.leaf);
  for (const [x, y, col] of [[4, 6, '#ef6b7b'], [9, 5, '#f2c94c'], [6.5, 3, '#f6a5b8'], [11, 8, '#fffaf2'], [3, 9, '#f6a5b8']] as [number, number, string][]) c.circle(x, y, 2.3, col);
}], P.ink));

/** the green road sign: two lines of place name (drawn by the scene from CONFIG.ending.sign) on two posts */
save('road_sign', sheet(84, 66, [(c) => {
  c.rect(14, 34, 4, 32, '#8a8f98'); c.rect(66, 34, 4, 32, '#8a8f98');
  c.roundRect(0, 0, 84, 40, 4, '#ffffff');
  c.roundRect(2, 2, 80, 36, 3, '#2f8f5b');
  c.rect(5, 20, 74, 1, '#ffffff');
}], P.ink));

/** a strip of low Zhubei-ish street front: shophouses with awnings, balconies and a few trees, tiles sideways */
save('street_strip', sheet(240, 70, [(c) => {
  const r = rng(303);
  const walls = ['#f2e6d8', '#e9dccb', '#f5ece2', '#e3e8ee', '#efe0d2'];
  for (let x = 0, i = 0; x < 240; i++) {
    const w = 34 + Math.floor(r() * 18), h = 44 + Math.floor(r() * 24);
    c.rect(x, 70 - h, w - 1, h, walls[i % walls.length]);
    for (let y = 70 - h + 5; y < 46; y += 11) for (let k = x + 4; k < x + w - 8; k += 10) { c.rect(k, y, 6, 6, '#a9c9d8'); c.rect(k - 1, y + 6, 8, 1, '#c9b8a8'); }
    c.rect(x, 50, w - 1, 3, i % 2 ? '#7fb8a4' : '#e9a27e');
    c.rect(x + 4, 54, w - 10, 16, '#d4c6b4');
    x += w;
  }
}]));

// ---------------------------------------------------------------- 後來・一起去過的地方 (original pixel art)
// Each stop is a 240×135 backdrop (shown twice size, feet on y = 99) plus a `<id>_light` layer: the lit parts only, in
// white, which the scene tints (晴空塔's 粋/雅, 廣安大橋's rainbow, 南山塔's colours, 101's segments).
const TRAVEL_W = 240, TRAVEL_H = 135, FEET = 99;
const hex2 = (n: number) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => hex2(v + (pb[i] - v) * t)).join('');
}
/** a vertical gradient through the stops, in bands of 3 px (pixel-art banding) */
function vgrad(c: Canvas, y0: number, y1: number, stops: string[]) {
  for (let y = y0; y < y1; y++) {
    const t = Math.floor((y - y0) / 3) * 3 / Math.max(1, y1 - y0 - 1) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    c.rect(0, y, TRAVEL_W, 1, mix(stops[i], stops[i + 1], t - i));
  }
}
function stars(c: Canvas, seed: number, n: number, maxY: number) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) c.px(Math.floor(r() * TRAVEL_W), Math.floor(r() * maxY), r() < 0.3 ? '#fff6d0' : '#c9c4ec');
}
function windows(c: Canvas, x: number, y: number, w: number, h: number, wall: string, seed: number, lit = 0.4) {
  const r = rng(seed);
  c.rect(x, y, w, h, wall);
  for (let j = y + 3; j < y + h - 2; j += 4) for (let i = x + 2; i < x + w - 2; i += 3) if (r() < lit) c.px(i, j, '#ffe6a8');
}
type TravelArt = { paint: (c: Canvas) => void; glow?: (c: Canvas, col: string | null) => void };
function travel(key: string, art: TravelArt) {
  save(key, sheet(TRAVEL_W, TRAVEL_H, [(c) => { art.paint(c); art.glow?.(c, null); }]));
  if (art.glow) save(`${key}_light`, sheet(TRAVEL_W, TRAVEL_H, [(c) => art.glow!(c, '#ffffff')]));
}

/** 大阪城, a spring night: the stone base, five tiers of white walls under green roofs, golden fish on top; cherry trees */
const sakura = (c: Canvas, x: number, seed: number, s = 1) => {
  c.stroke([[x, FEET], [x - 1, FEET - 14 * s], [x - 6 * s, FEET - 22 * s]], 1.4, '#6b4a3f');
  c.stroke([[x - 1, FEET - 14 * s], [x + 7 * s, FEET - 24 * s]], 1.2, '#6b4a3f');
  const r = rng(seed);
  for (let i = 0; i < 14; i++) c.circle(x + (r() - 0.5) * 30 * s, FEET - 26 * s + (r() - 0.5) * 16 * s, (4 + r() * 3) * s, i % 3 ? '#f7bfd0' : '#f3a6bf');
  for (let i = 0; i < 26; i++) c.px(x + (r() - 0.5) * 32 * s, FEET - 26 * s + (r() - 0.5) * 18 * s, '#fde4ec');
};
const lantern = (c: Canvas, x: number) => {
  c.rect(x - 1, FEET - 4, 3, 4, '#9a948e'); c.rect(x - 3, FEET - 11, 7, 2, '#9a948e'); c.rect(x - 2, FEET - 9, 5, 5, '#b8b1aa');
  c.rect(x - 1, FEET - 8, 3, 3, '#ffd98a'); c.poly([[x - 4, FEET - 11], [x, FEET - 15], [x + 4, FEET - 11]], '#8a847e');
};
travel('trip_osaka', {
  paint: (c) => {
    vgrad(c, 0, FEET, ['#1f2350', '#3a3570', '#6a4f8a', '#b77fa6']);
    stars(c, 11, 40, 50);
    c.circle(40, 22, 7, '#fff3cf'); c.circle(43, 20, 6, '#2a2a5c');
    // the stone wall
    c.poly([[112, FEET - 2], [118, 76], [202, 76], [208, FEET - 2]], '#8c8794');
    for (let y = 79; y < FEET - 2; y += 4) for (let x = 116 + ((y / 4) % 2) * 4; x < 204; x += 8) c.rect(x, y, 1, 3, '#76717f');
    for (let y = 80; y < FEET - 2; y += 4) c.rect(114, y, 92, 1, '#9f9aa7');
    // five tiers, wide to narrow
    const tiers = [[60, 66], [50, 56], [40, 46], [30, 37], [22, 28]];
    tiers.forEach(([w, top], i) => {
      const bottom = i === 0 ? 76 : tiers[i - 1][1] - 1;
      c.rect(160 - w / 2, top, w, bottom - top, '#f6f1e6');
      for (let x = 160 - w / 2 + 3; x < 160 + w / 2 - 3; x += 6) c.rect(x, top + 2, 3, 3, '#4a5a68');
      c.poly([[160 - w / 2 - 6, top + 1], [160 - w / 2 - 2, top - 3], [160 + w / 2 + 2, top - 3], [160 + w / 2 + 6, top + 1]], '#5f9e8a');
      c.rect(160 - w / 2 - 6, top + 1, w + 12, 1, '#d9b45a');
      if (i % 2 === 1) c.poly([[154, top - 3], [160, top - 8], [166, top - 3]], '#5f9e8a');
    });
    // the top roof and its golden fish
    c.poly([[146, 25], [160, 15], [174, 25]], '#5f9e8a'); c.rect(146, 25, 28, 1, '#d9b45a');
    for (const x of [148, 172]) { c.rect(x - 1, 13, 2, 4, '#f2c94c'); c.px(x + (x < 160 ? -1 : 1), 12, '#f2c94c'); }
    // the path, petals on it
    c.rect(0, FEET - 2, TRAVEL_W, TRAVEL_H - FEET + 2, '#d8c6b4');
    c.rect(0, FEET - 2, TRAVEL_W, 2, '#bfa996');
    const r = rng(12);
    for (let i = 0; i < 60; i++) c.px(Math.floor(r() * TRAVEL_W), FEET + Math.floor(r() * 36), r() < 0.5 ? '#f7bfd0' : '#fde4ec');
    sakura(c, 98, 13, 1.1); sakura(c, 222, 14, 1.2); lantern(c, 112); lantern(c, 204);
  },
});

/** 東京晴空塔 at night: the lattice tower with two observation decks, low office blocks, a vending machine, a red post box */
const SKYTREE_X = 168;
travel('trip_tokyo', {
  paint: (c) => {
    vgrad(c, 0, FEET, ['#141838', '#1f2652', '#2f3a72', '#4d5a96']);
    stars(c, 21, 50, 60);
    windows(c, 0, 66, 40, 33, '#3a3f62', 1); windows(c, 38, 74, 30, 25, '#454a70', 2);
    windows(c, 200, 70, 40, 29, '#3a3f62', 3); windows(c, 96, 80, 34, 19, '#454a70', 4, 0.5);
    // the tower: a broad foot narrowing upwards, in pale steel
    for (let y = 6; y < FEET; y++) {
      const w = y > 44 ? 6 + ((y - 44) / (FEET - 44)) * 18 : y > 26 ? 5 : y > 12 ? 3 : 1;
      c.rect(Math.round(SKYTREE_X - w / 2), y, Math.round(w), 1, '#cfd6e4');
    }
    for (let y = 48; y < FEET - 2; y += 6) { c.line(SKYTREE_X - 4 - (y - 44) / 6, y, SKYTREE_X + 4 + (y - 38) / 6, y + 6, '#9aa4bc'); c.line(SKYTREE_X + 4 + (y - 44) / 6, y, SKYTREE_X - 4 - (y - 38) / 6, y + 6, '#9aa4bc'); }
    c.ellipse(SKYTREE_X, 44, 9, 3, '#e6ecf6'); c.rect(SKYTREE_X - 9, 44, 18, 2, '#9aa4bc');
    c.ellipse(SKYTREE_X, 26, 6, 2, '#e6ecf6'); c.rect(SKYTREE_X - 6, 26, 12, 1, '#9aa4bc');
    // the pavement, a vending machine glowing, a red post box
    c.rect(0, FEET - 2, TRAVEL_W, TRAVEL_H - FEET + 2, '#6b6a80'); c.rect(0, FEET - 2, TRAVEL_W, 2, '#8a89a0');
    c.rect(206, FEET - 20, 13, 20, '#e8eef6'); c.rect(208, FEET - 18, 9, 9, '#bfe3f2');
    for (let x = 209; x < 216; x += 2) c.rect(x, FEET - 16, 1, 4, ['#ef6b7b', '#f2c94c', '#6fa8dc'][x % 3]);
    c.rect(208, FEET - 7, 9, 2, '#5d5566');
    c.rect(228, FEET - 12, 6, 12, '#d9473f'); c.rect(227, FEET - 13, 8, 2, '#b83a33'); c.rect(229, FEET - 9, 4, 1, '#5a2a2a');
  },
  // the lattice lights and the decks' rings
  glow: (c, col) => {
    const k = col ?? '#9fdcff';
    for (let y = 46; y < FEET - 4; y += 2) { const w = 6 + ((y - 44) / (FEET - 44)) * 18; c.px(SKYTREE_X - w / 2 + 1, y, k); c.px(SKYTREE_X + w / 2 - 1, y, k); }
    for (let y = 28; y < 42; y += 2) { c.px(SKYTREE_X - 2, y, k); c.px(SKYTREE_X + 2, y, k); }
    c.rect(SKYTREE_X - 8, 45, 16, 1, k); c.rect(SKYTREE_X - 5, 26, 10, 1, k);
    for (let y = 8; y < 24; y += 3) c.px(SKYTREE_X, y, k);
  },
});

/** 廣安里 at night: the two-tower bridge across the bay, the moon on the water, Marine City's towers, a sandcastle */
const BRIDGE_Y = 56;
const bridgeCable = (x0: number, x1: number, sag: number) => (x: number) => {
  const t = (x - x0) / (x1 - x0);
  return BRIDGE_Y - 28 + 4 * sag * (t - 0.5) * (t - 0.5) * 28 / 1;
};
travel('trip_busan', {
  paint: (c) => {
    vgrad(c, 0, 62, ['#141a3e', '#232c5c', '#36437a']);
    stars(c, 31, 40, 40);
    c.circle(42, 18, 6, '#fff3cf');
    // Marine City across the bay
    for (const [x, w, h] of [[2, 10, 34], [14, 8, 42], [24, 12, 30], [210, 10, 26], [222, 9, 38], [232, 8, 30]]) windows(c, x, 62 - h, w, h, '#2b3158', x, 0.35);
    // the sea and the moon's road
    vgrad(c, 62, 88, ['#2b3a70', '#3d5590', '#2b3a70']);
    for (let y = 64; y < 86; y += 3) c.rect(36 + (y % 2) * 2, y, 10 - (y - 64) / 4, 1, '#d8d4b8');
    // the bridge deck, the two towers, the cables and hangers
    c.rect(0, BRIDGE_Y, TRAVEL_W, 3, '#c9cde0'); c.rect(0, BRIDGE_Y + 3, TRAVEL_W, 1, '#7d84a8');
    for (const x of [84, 168]) { c.rect(x - 2, BRIDGE_Y - 30, 2, 30, '#d8dcec'); c.rect(x + 3, BRIDGE_Y - 30, 2, 30, '#d8dcec'); c.rect(x - 2, BRIDGE_Y - 22, 7, 2, '#d8dcec'); c.rect(x - 2, BRIDGE_Y - 30, 7, 2, '#d8dcec'); c.rect(x, BRIDGE_Y + 4, 2, 6, '#7d84a8'); }
    for (let x = 0; x < TRAVEL_W; x += 6) { const y = travelCable(x); c.line(x, y + 1, x, BRIDGE_Y - 1, '#8f96b8'); }
    // the beach
    c.rect(0, 86, TRAVEL_W, TRAVEL_H - 86, '#d9c7a6'); c.rect(0, 86, TRAVEL_W, 2, '#f2ead8');
    const r = rng(32);
    for (let i = 0; i < 40; i++) c.px(Math.floor(r() * TRAVEL_W), 90 + Math.floor(r() * 44), '#c7b38f');
    // a sandcastle
    c.rect(196, FEET - 8, 18, 8, '#e0c79a'); c.rect(199, FEET - 13, 5, 5, '#e0c79a'); c.rect(207, FEET - 13, 5, 5, '#e0c79a');
    c.rect(203, FEET - 5, 4, 5, '#b9a07a'); c.line(201, FEET - 13, 201, FEET - 18, '#5a4650'); c.rect(202, FEET - 18, 4, 2, '#ef6b7b');
  },
  // the cables and the deck's string of lights
  glow: (c, col) => {
    const k = col ?? '#f6a5b8';
    for (let x = 0; x < TRAVEL_W; x++) c.px(x, travelCable(x), k);
    for (let x = 1; x < TRAVEL_W; x += 3) c.px(x, BRIDGE_Y + 1, k);
  },
});
/** the main cable of the bridge: hanging between the towers at 84 and 168, and down to either shore */
function travelCable(x: number) {
  const top = BRIDGE_Y - 29;
  if (x < 84) return Math.round(top + ((84 - x) / 84) ** 1.6 * 26);
  if (x > 168) return Math.round(top + ((x - 168) / 72) ** 1.6 * 26);
  const t = (x - 126) / 42;
  return Math.round(top + (1 - t * t) * 20);
}
void bridgeCable;

/** 首爾 at dusk: 南山 with the N 首爾塔 on top, 樂天世界塔 far off, 盤浦大橋 over the 漢江, a fence of love locks */
const NAMSAN_X = 160;
travel('trip_seoul', {
  paint: (c) => {
    vgrad(c, 0, 76, ['#2a2858', '#4f3f7e', '#a86a8e', '#f0a58e']);
    stars(c, 41, 24, 30);
    // 樂天世界塔, a tall slim taper on the right
    c.poly([[220, 74], [224, 16], [226, 16], [230, 74]], '#6d6f96'); c.rect(224, 12, 2, 4, '#8b8db0');
    windows(c, 0, 56, 26, 20, '#3d3c66', 5); windows(c, 196, 60, 22, 16, '#3d3c66', 6); windows(c, 232, 52, 8, 24, '#3d3c66', 7);
    // 南山
    c.ellipse(NAMSAN_X, 78, 70, 26, '#3f5a52'); c.ellipse(NAMSAN_X - 18, 70, 30, 12, '#4a6a5e');
    // the tower: a pale shaft, the pod, the antenna
    c.rect(NAMSAN_X - 2, 30, 4, 24, '#e8e4ee'); c.rect(NAMSAN_X - 4, 50, 8, 4, '#d0cbe0');
    c.roundRect(NAMSAN_X - 6, 22, 12, 8, 2, '#e8e4ee'); c.rect(NAMSAN_X - 6, 26, 12, 1, '#9aa0c0');
    c.rect(NAMSAN_X - 1, 6, 2, 16, '#d0cbe0'); c.px(NAMSAN_X, 5, '#ef6b7b');
    // the river and 盤浦大橋
    vgrad(c, 76, 92, ['#3a4a86', '#56669e', '#3a4a86']);
    c.rect(0, 76, TRAVEL_W, 3, '#b8b6cc'); c.rect(0, 79, TRAVEL_W, 1, '#7d7a9c');
    for (let x = 10; x < TRAVEL_W; x += 26) c.rect(x, 80, 3, 12, '#8d8aa8');
    // the riverside path and the love locks
    c.rect(0, 92, TRAVEL_W, TRAVEL_H - 92, '#b9b0a4'); c.rect(0, 92, TRAVEL_W, 2, '#d9d0c4');
    c.rect(176, FEET - 12, 46, 1, '#5d5566'); c.rect(176, FEET - 6, 46, 1, '#5d5566');
    for (let x = 176; x <= 222; x += 9) c.rect(x, FEET - 14, 1, 14, '#5d5566');
    const r = rng(42);
    for (let i = 0; i < 26; i++) c.rect(177 + Math.floor(r() * 44), FEET - 13 + Math.floor(r() * 2) * 6, 2, 2, ['#ef6b7b', '#f2c94c', '#6fa8dc', '#f6a5b8', '#7fbf73'][i % 5]);
  },
  // the pod and shaft, lit
  glow: (c, col) => {
    const k = col ?? '#ffd98a';
    c.rect(NAMSAN_X - 5, 23, 10, 2, k); c.rect(NAMSAN_X - 5, 28, 10, 1, k);
    for (let y = 32; y < 50; y += 3) c.px(NAMSAN_X, y, k);
  },
});

/** 浦項・虎尾串 before sunrise: the bronze 相生之手 rising from the sea, the lighthouse, a rocky shore */
travel('trip_pohang', {
  paint: (c) => {
    vgrad(c, 0, 66, ['#3d3768', '#7a5a8e', '#d98a9a', '#f7c39a']);
    vgrad(c, 66, 92, ['#6b6a9a', '#8f7fa6', '#5d5a88']);
    for (let y = 70; y < 90; y += 4) c.rect(10 + ((y * 7) % 40), y, 12, 1, '#a89cc0');
    // the hand, traced cell by cell from our own photo of it and recoloured onto the backdrop's two ramps: the
    // verdigris-green bronze (a dark to h light) and the worn, pale grey of the fingertips (1 dark to 7 light).
    // Palm towards the shore, the forearm in shadow on its left, the thumb curling in on the right.
    const GREEN = ['#1d3531', '#284840', '#335b51', '#3f6f62', '#4d8474', '#5f9986', '#77b09c', '#94c6b3'];
    const STONE = ['#5f645e', '#787d75', '#92968c', '#acaea2', '#c4c5b8', '#d8d8cb', '#e9e8dc'];
    const HAND = [
﻿      '....................555......55................................',
      '...................55566....5566...............................',
      '.................44455676.445567...............................',
      '.................4444566654445667..............................',
      '................44433456654444567......555.....................',
      '................44333445654344566....445567....................',
      '..........667...4333dde554333ee56...34445677...................',
      '.........45677..333dddef.433deef6...33445667...................',
      '........3345677.3dddddef.3dddeef5..333444567...................',
      '........3335677.3dddddef.cddddeeg..333444566...................',
      '........3334567.cddddeff.cddeeeff..3334eef56...................',
      '.........333567.ccddefgg.ccdeffff..33ddeeef....................',
      '.........3cde66.ccdefggg.ccefgfee..3dddeeef....................',
      '.........cdefg6.ccdefggg.ccefggfe..3dddeefg..5677..............',
      '.........cdeghh5dcdeffgg.ccdfggfe..dddefgggf4566777............',
      '.........cdeghh5dcddefgg.ccdfggfe..ddefgghge4456777............',
      '.........cdefgh5dcdeffgg.cddfggff..deefgghge34566777...........',
      '..........cefgh5dcdefggf.ddefghgg..eefggghge34456677...........',
      '..........cdfgh6eddefggfeddefghhh..efgggghge33456677...........',
      '..........ddegh6fdcdefgfeddefghhh..efghhhhgd3cdeg666...........',
      '..........dddfghgdddefggfddefghhh..efgghhhgdccdefgh6...........',
      '..........cddegggfeefggggeefgghhh..fefgghhgdcccdefgh...........',
      '..........dddefggggggggggggghhhhhgffffgghhgdcccdefgg...........',
      '...........cddeefffghhhgghhhhhggggfeeffgghgecccdefggg..........',
      '...........dddddeefghhhhghhhgggggfedddefggfeccdeffggg..........',
      '...........ddddddefghhhhhhggggggggedccdeffedcddeffggg..........',
      '...........ddddcdefgghhhhhggggggggfedddeeeeddddefggg...........',
      '...........ddddcddefgghhhhhgggggggfffefeeeffeeeefggg...........',
      '............dddddddeffgghhhhggggffffffgggggggggggggg...........',
      '.............ddddddddeffggghhhgggfffffgggggggggggggg...........',
      '.............cccddccddeeffgghhhggffffffffgggggghhggg...........',
      '..............ccccccccdeeffgghhhgffeeeeffggggggggggg...........',
      '...............ccccccccdeeffgggggfeeeeeffggggggggggf...........',
      '...............ccccccccddeeffgggffeeeeefffggggggggff...........',
      '................cccbbbccdeeffgggfeeeeeeefffggggggfe............',
      '................cbbbbbbccdeefffffeeedeeeeffgggggfee............',
      '.................bbbbbbbccdeeffefeeddddeeeffgggfeed............',
      '.................bbbbbbbbccdeeeeefedccddeeeffffee..............',
      '..................bbbbbbbbccddddeeedcccdddeefeee...............',
      '...................bbbbbbbbccddddeeeccccddeeede................',
      '...................cbcbbbbbbccddddeedccccdded..................',
      '...................cccccbbbbbccdddeeeccccddd...................',
      '....................ccccbbbbbccdddeeeeddddd....................',
      '....................ccccbbbbbbcdddeeeeeeee.....................',
      '....................ccccccbbbbccddeefeffff.....................',
      '.....................cccccbbbbbcddeefffffg.....................',
      '....................ccccccbbbbbcddeeffffgg.....................',
      '....................ccccccbbbbbcddeeffffgg.....................',
      '....................cccccbbbbbbcdddeffffgg.....................',
      '...................ccccccbbbbbbcdddeeffffg.....................',
      '...................ccccccbbbbbbcddddefffff.....................',
      '...................bbccccbbbbbbcddcdefffff.....................',
      '...................bbccccbbbbbbcddcdefffff.....................',
      '...................bbccccbbbbbbcddcdeeffff.....................',
      '...................bbbccbbbbbbbcddccdefffe.....................',
      '...................bbbcccbbbbbccddcddeffed.....................',
      '...................cccccccbbbbccedddeefffe.....................',
      '..................ccccccccbbbbcdeeddefffff.....................',
      '..................ccccccbbbbbbcdeeddefffff.....................',
      '..................ccccccbbbbbbcdeeddefffff.....................',
      '..................cccccbbbbbbbcdeeddefgfff.....................',
      '..................ccbbbbbbbbbbcdeeddefgffe.....................',
      '..................bbbbbbbbbbbbcdeeeeefgffe.....................',
      '..................bbbbbbbbbbbbcdeeeeefgffe.....................',
      '..................bbbbbbbbbbbbccdeeeffffff.....................',
      '.................bbbbbbbbbbbbbccdeeeffffff.....................',
      '.................bbbbbbbbbbbbbccdeeeffffff.....................',
      '.................bbbbbbbbbbbbbccddeeefffff.....................',
      '.................bbbbbbbbbbbbbccddeeefffff.....................',
      '.................bbbbbbbbbbbbbccddeeefgfff.....................',
      '.................bbbbbbbbbbbbbccddeeefggff.....................',
      '.................bbbbbbbbbbbbbccddeeefggff.....................',
      '................cbbbbbbbbbbbbbccddeeffggff.....................',
      '................cbbbbbbbbbbbbbccdddeefffff.....................',
      '................cbbbbbbbbbbbbbccdddeefffff.....................',
      '................cbbbbbbbbbbbbbccdddeefffff.....................',
      '................bbbbbbbbbbbbbbccdddeefffff.....................',
      '.................bbbbbbbbbbbbbbcddeeeefff......................',
    ];
    HAND.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      c.px(150 + x, 12 + y, ch >= 'a' ? GREEN['abcdefgh'.indexOf(ch)] : STONE[Number(ch) - 1]);
    }));
    c.rect(167, 88, 26, 2, '#cfc6e0');
    // gulls standing on the fingertips, as they always are
    for (const x of [161, 171, 181, 191, 197]) {
      const y = 12 + HAND.findIndex((row) => row[x - 150] !== '.');
      c.rect(x - 1, y - 2, 3, 2, '#fffaf2'); c.px(x - 1, y - 1, '#8a8f99'); c.px(x + 2, y - 2, '#3d3a44'); c.px(x, y, '#e0a040');
    }
    // the lighthouse on its rock
    c.ellipse(222, 92, 20, 8, '#5d5566');
    c.poly([[216, 88], [218, 50], [226, 50], [228, 88]], '#fffaf2');
    for (const y of [60, 72]) c.rect(217, y, 11, 3, '#e06a6a');
    c.rect(216, 44, 12, 6, '#5d5566'); c.rect(218, 45, 8, 4, '#ffe6a8'); c.poly([[215, 44], [222, 38], [229, 44]], '#e06a6a');
    // the rocky plaza
    c.rect(0, 92, TRAVEL_W, TRAVEL_H - 92, '#a89a8c'); c.rect(0, 92, TRAVEL_W, 2, '#c8bcae');
    const r = rng(52);
    for (let i = 0; i < 30; i++) c.rect(Math.floor(r() * TRAVEL_W), 95 + Math.floor(r() * 38), 3, 1, '#968a7e');
    // 九龍浦's camellias, red against the rocks
    for (const [x, y] of [[100, 100], [112, 104], [124, 99], [140, 103]]) { c.circle(x, y, 2.5, '#3f6a4a'); c.circle(x, y - 1, 1.5, '#d9473f'); c.px(x, y - 1, '#f2c94c'); }
  },
});

/** 台北101 on New Year's Eve: the eight stacked segments, the pinnacle, the city lights below, a lookout */
const T101_X = 164;
const t101Seg = (i: number) => ({ top: 20 + i * 7, bottom: 27 + i * 7 });
travel('trip_taipei101', {
  paint: (c) => {
    vgrad(c, 0, FEET, ['#0f1230', '#1c2150', '#2d2f66', '#4a3f74']);
    stars(c, 61, 30, 50);
    windows(c, 0, 72, 34, 27, '#2a2c52', 8); windows(c, 40, 80, 26, 19, '#33355e', 9); windows(c, 196, 74, 44, 25, '#2a2c52', 10);
    windows(c, 104, 82, 30, 17, '#33355e', 11);
    // the podium, the base and eight flaring segments
    c.rect(T101_X - 20, 86, 40, FEET - 86, '#3f6d74');
    c.poly([[T101_X - 10, 86], [T101_X - 8, 76], [T101_X + 8, 76], [T101_X + 10, 86]], '#4f8088');
    for (let i = 0; i < 8; i++) {
      const { top, bottom } = t101Seg(i);
      c.poly([[T101_X - 7, bottom], [T101_X - 10, top], [T101_X + 10, top], [T101_X + 7, bottom]], '#4f8088');
      c.rect(T101_X - 1, top + 1, 2, 5, '#3f6d74');
    }
    c.rect(T101_X - 5, 14, 10, 6, '#4f8088'); c.rect(T101_X - 3, 10, 6, 4, '#5a8f96'); c.rect(T101_X - 1, 0, 2, 10, '#9ab8bc');
    // the lookout railing
    c.rect(0, FEET - 2, TRAVEL_W, TRAVEL_H - FEET + 2, '#4a4560'); c.rect(0, FEET - 2, TRAVEL_W, 2, '#6b6584');
    c.rect(0, FEET + 6, TRAVEL_W, 1, '#8a84a2');
  },
  // the segments' edges
  glow: (c, col) => {
    for (let i = 0; i < 8; i++) {
      const { top } = t101Seg(i);
      const k = col ?? '#9fe0d8';
      c.rect(T101_X - 10, top, 20, 1, k);
      c.line(T101_X - 10, top, T101_X - 7, top + 6, k); c.line(T101_X + 9, top, T101_X + 6, top + 6, k);
    }
  },
});

/** the map of 一起去過的地方: Taiwan, the Korean peninsula and the Japanese islands, on a sea left clear (the page shows through) */
save('travel_map', sheet(232, 114, [(c) => {
  const land = '#d8e6c4', shade = '#c3d6ad';
  // A true-to-scale map: the coasts are real latitude/longitude points, projected equirectangularly with longitude
  // squeezed by cos 32° so Korea and Japan keep their real shapes and sizes. 102.7°E–145°E by 22°N–39.6°N, placed so the
  // book's fold falls in the Yellow Sea.
  // The pins in config.ts come from the same projection: screen = 8 + 2 × map pixel.
  const KX = 5.5, KY = 6.48, LON0 = 102.7, LAT0 = 39.6;
  const geo = (pts: [number, number][]) => pts.map(([lat, lon]) =>
    [Math.max(-1, Math.min(233, (lon - LON0) * KX)), Math.max(-1, Math.min(115, (LAT0 - lat) * KY))] as [number, number]);
  // the mainland, from the Bohai round Shandong, down the coast past Shanghai and Fujian to Guangdong
  c.poly(geo([[41, 119.3], [39.2, 118.6], [39, 117.8], [38.3, 117.8], [37.7, 119], [37.15, 119.4], [37.4, 120.2], [37.75, 120.8],
    [37.5, 122], [37.4, 122.6], [36.9, 122.4], [36.8, 121.6], [36.1, 120.6], [35.5, 119.6], [34.8, 119.3], [34.2, 120.3],
    [33.3, 120.7], [32.3, 121.4], [31.7, 121.9], [31.2, 121.9], [30.85, 121.85], [30.4, 121.1], [30, 122], [29.3, 121.9],
    [28.6, 121.5], [28, 120.9], [27.2, 120.4], [26.4, 119.9], [25.5, 119.6], [25, 118.9], [24.5, 118.2], [23.6, 117.3],
    [23.2, 116.6], [22.8, 115.6], [22.5, 114.4], [22.2, 113.5], [21.6, 111.5], [20, 100], [41, 100]]), shade);
  // the Liaodong peninsula, top edge
  c.poly(geo([[41, 121.6], [39.6, 121.6], [39, 121.5], [38.75, 121.2], [38.9, 121.7], [39.2, 122.3], [39.6, 123.1], [41, 123.1]]), shade);
  // Taiwan
  c.poly(geo([[25.3, 121.55], [25, 121.9], [24.6, 121.85], [24, 121.65], [23.1, 121.4], [22.4, 120.9], [21.9, 120.85],
    [22.35, 120.6], [22.6, 120.3], [23, 120.15], [23.6, 120.15], [24.2, 120.5], [24.8, 120.9], [25.1, 121.2]]), land);
  // the Korean peninsula, running off the top of the page, and Jeju
  c.poly(geo([[41, 124.6], [41, 127.9], [39.6, 127.6], [39.15, 127.45], [38.6, 128.3], [37.8, 128.9], [37, 129.4], [36.4, 129.4],
    [36.08, 129.57], [35.9, 129.5], [35.5, 129.4], [35.1, 129.1], [35, 128.6], [34.8, 128], [34.7, 127.5], [34.75, 126.9],
    [34.3, 126.5], [34.8, 126.4], [35.4, 126.4], [35.98, 126.6], [36.4, 126.4], [36.8, 126.1], [37.1, 126.7], [37.45, 126.6],
    [37.7, 126.4], [37.7, 125.7], [37.9, 125], [38.3, 124.7], [38.7, 125.1], [39.2, 125.4], [39.6, 124.7]]), land);
  c.poly(geo([[33.55, 126.5], [33.45, 126.95], [33.25, 126.6], [33.3, 126.15]]), land);
  // Kyushu, Shikoku and Honshu (Hokkaido is above the page)
  c.poly(geo([[33.5, 129.9], [33.6, 130.4], [33.95, 130.9], [33.6, 131.5], [33.2, 131.7], [32.5, 131.7], [31.9, 131.45],
    [31.4, 131.3], [31, 130.7], [31.2, 130.2], [31.8, 130.2], [32.4, 130.2], [32.7, 129.8], [33.2, 129.6]]), land);
  c.poly(geo([[34.3, 133], [34.35, 134], [34.2, 134.6], [34, 134.6], [33.25, 134.2], [33.5, 133.5], [32.7, 133], [33, 132.5],
    [33.35, 132], [33.9, 132.7]]), land);
  c.poly(geo([[33.95, 130.9], [34.4, 131.2], [34.7, 131.8], [34.9, 132.1], [35.4, 132.7], [35.55, 133.3], [35.5, 134.2],
    [35.6, 135], [35.5, 135.4], [35.65, 136.05], [36.6, 136.6], [37.5, 137.3], [36.8, 137.2], [37.1, 138.2], [37.9, 139],
    [38.4, 139.4], [39, 139.8], [39.7, 140], [41, 140], [41, 142], [39.6, 142.05], [39, 141.75], [38.3, 141.5], [38.25, 141],
    [37.5, 141.05], [36.9, 140.95], [36.3, 140.6], [35.7, 140.85], [35.1, 140], [35.6, 139.9], [35.3, 139.6], [35.3, 139.1],
    [34.6, 138.85], [35, 138.5], [34.6, 138.2], [34.7, 137.4], [34.6, 136.9], [34.3, 136.9], [33.45, 135.8], [33.7, 135.3],
    [34.2, 135.1], [34.65, 135.4], [34.75, 134.7], [34.6, 133.9], [34.35, 133.2], [34.4, 132.5], [34, 131.9], [33.95, 131.2]]), land);
  // little waves on the sea
  const r = rng(71);
  for (let i = 0; i < 26; i++) { const x = 4 + Math.floor(r() * 222), y = 4 + Math.floor(r() * 106); let near = false; for (let dy = -4; dy <= 4; dy += 2) for (let dx = -5; dx <= 8; dx++) near ||= c.alphaAt(x + dx, y + dy) > 0; if (near) continue; c.rect(x, y, 3, 1, '#a9d4e6'); }
}], P.ink));

/** a gull, wings up and down */
save('gull', sheet(9, 5, [0, 1].map((f) => (c: Canvas) => {
  if (f) { c.line(0, 1, 4, 3, '#fffaf2'); c.line(4, 3, 8, 1, '#fffaf2'); } else { c.line(0, 3, 4, 2, '#fffaf2'); c.line(4, 2, 8, 3, '#fffaf2'); }
})), [9, 5]);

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

// The asset list as typed source, committed like the PNGs: Boot loads from it, and data that names a picture
// (layouts, landmarks) is checked against AssetKey by the compiler.
const row = ({ key, file, type, fw, fh, v }: Entry) =>
  `  { key: '${key}', file: '${file}', type: '${type}', ${fw ? `fw: ${fw}, fh: ${fh}, ` : ''}v: '${v}' },`;
const keysTs = [
  '// Generated by scripts/gen-assets.ts (npm run assets). Do not edit by hand.',
  'export type AssetKey =',
  ...manifest.map((e, i) => `  | '${e.key}'${i === manifest.length - 1 ? ';' : ''}`),
  '',
  '/** v = short hash of the PNG: the loader puts it in the URL, so no cache can hand out an old picture */',
  "export interface AssetEntry { key: AssetKey; file: string; type: 'image' | 'sheet'; fw?: number; fh?: number; v: string }",
  '',
  'export const ASSETS: readonly AssetEntry[] = [',
  ...manifest.map(row),
  '];',
  '',
].join('\r\n');
writeFileSync(join(OUT, '..', '..', 'src', 'assetKeys.ts'), keysTs);
console.log(`generated ${manifest.length} assets + icons into ${OUT}, list in src/assetKeys.ts`);
