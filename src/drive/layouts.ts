// Drive map layouts. The Drive scene is shared; each layout supplies the road, the crate clearing,
// what stands at the start and the end, the little lines the cats say along the way, and where it ends up.
import type { AssetKey } from '../assetKeys';
import { CONFIG } from '../config';

export type LayoutId = 'city' | 'forest' | 'taipei';
type Tile = [number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number };

export interface Beat {
  key: string;
  /** window along the road: from the sample nearest `at` + `from` … to `until` (or `at` + `to`) */
  at: Tile;
  from: number;
  to?: number;
  until?: Tile;
  who: 'tabby' | 'mischief';
  line: string;
  /** shown instead of `line` while the tutorial is on */
  tutorial?: { kb: string; touch: string };
  followUp?: { who: 'tabby' | 'mischief'; line: string; delay: number; tutorialOnly: boolean };
  ms?: number;
}

export interface DriveLayout {
  id: LayoutId;
  theme: 'forest' | 'city';
  mapW: number;
  mapH: number;
  /** [tileX, tileY, halfWidthInTiles] */
  control: [number, number, number][];
  /** inclusive tile rect of the free-parking clearing */
  plaza: Rect;
  boxTiles: Tile[];
  /** where one balloon reaches all three crates */
  markTiles: Tile[];
  water?: { stream: { x0: number; x1: number; yEnd: number }; pond: { x: number; y: number; r: number } };
  roadsideStrawberries: number;
  /** fractions along the route for roadside strawberries */
  berryPicks: number[];
  decorSkip?: Rect;
  decorDense?: Rect;
  /** blocked areas drawn as school grounds instead of shop roofs (city only) */
  campus?: Rect[];
  /** the sprite and emblem are drawn only on a map without landmarks (where the landmarks stand instead) */
  start: { label: string; sprite?: AssetKey; tile: Tile; emblem?: AssetKey };
  end: { label: string; emblem?: AssetKey };
  fruitStand?: Tile;
  /** half width (tiles) of the stall sprite incl. its awning, centred on the fruitStand tile */
  fruitStandHalfW?: number;
  roadSign?: { tile: Tile; text: string };
  shopSigns?: { tile: Tile; text: string }[];
  startLine: string;
  /** what a cat says when the route's end is reached */
  arriveLine: { by: 'tabby' | 'mischief'; text: string };
  beats: Beat[];
  /** the test autopilot's one-balloon run through the clearing */
  balloonPlan: { trigger: Tile; waypoints: Tile[]; drop: Tile; waitAt: number; stopToDrop?: boolean };
  /** fixed oblique (2.5D) look inside this tile rect; the rest keeps the flat top-down look */
  oblique?: Rect;
  /** the kart's 16-view sprite sheet in the 2.5D look (default 'car25') */
  kartSprite?: AssetKey;
  /** a colour wash over the whole map, under the HUD (the date drive is at dusk) */
  wash?: { color: number; alpha: number };
  /** real places along the route (docs/route/), in driving order; `fictional` marks game additions */
  landmarks?: Landmark[];
  /** a roundabout: ring centre (tile) and ring radius in tiles; the island inside is a little park */
  roundabout?: { x: number; y: number; r: number; island: number; ring: number };
  /** streets that are drawn but not on the route (where the real road carries on past a turn): [x0,y0,x1,y1,halfWidth] */
  sideStreets?: [number, number, number, number, number][];
  /**
   * where the kart pulls in and stops at the end, in tile units (px = value × 16): the game takes the wheel for
   * the last stretch, eases over to the kerb and stops there heading east
   */
  park?: { x: number; y: number; heading?: number; from: Tile; view?: [number, number] };
  /** stop anywhere along the way and take a roadside photo (📷 / C) */
  photoStops?: boolean;
  /** blue street-name plates, as on Taiwanese street corners */
  streetNames?: { tile: Tile; text: string }[];
}

export interface Landmark {
  key: string;
  name: string;
  /** a tile beside the road, used for ordering / which hand it is on */
  tile: Tile;
  /** tiles kept free of generic shophouses, where the landmark's own sprite stands */
  foot?: Rect;
  fictional?: boolean;
  /** short name for captions (roadside photos) */
  short?: string;
  /** what the ground under the foot looks like (default: a plain lot) */
  ground?: 'brick' | 'paved' | 'lot';
  /** the landmark's own sprites, drawn in this order */
  art?: LandmarkSprite[];
}

/**
 * One sprite of a landmark, standing with its feet at `at` (tiles) and depth-sorted there. Everything attached to it
 * is placed in px from its feet.
 */
export interface LandmarkSprite {
  key: AssetKey;
  at: [number, number];
  frame?: number;
  /** fades when the kart is behind it (default true; false for things set back from the road) */
  occludes?: boolean;
  /** a soft light on the ground, just in front of the sprite */
  glow?: { dx?: number; dy: number; w: number; h: number; color: number; alpha: number };
  /** a school emblem beside the label */
  emblem?: { key: AssetKey; dx: number; dy: number; scale: number };
  /** a name written on the sprite, just in front of it */
  label?: { text: string; dx?: number; dy: number; color?: string; stroke?: string };
  /** a coloured name plate, drawn above the whole map */
  plate?: { text: string; dx?: number; dy: number; bg?: string };
}

const S = CONFIG.story;
const S2 = CONFIG.chapter2;

/** 湯德章紀念公園 roundabout and the parking spot by the 南商 gate (the 南商 sprites stand on the spot's column) */
const CITY_RING = { x: 24, y: 30, r: 6.5, island: 3.9, ring: 2.6 };
const CITY_PARK = { x: 34.1, y: 63.85, heading: 0, from: [31, 62] as Tile };
/** 景福門 roundabout */
const TAIPEI_RING = { x: 37, y: 35, r: 6.4, island: 3.2, ring: 3.2 };

/** The original long forest loop: cottage, wide bend, clearing, flower field, bridge, meadow loop. Kept as it was. */
export const FOREST: DriveLayout = {
  id: 'forest',
  theme: 'forest',
  mapW: 150,
  mapH: 100,
  control: [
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
    [134, 13, 2.2], // under the flower arch
  ],
  plaza: { x0: 24, y0: 34, x1: 40, y1: 45 },
  boxTiles: [[31, 38], [32, 38], [33, 38]],
  markTiles: [[30, 38], [34, 38]],
  water: { stream: { x0: 35, x1: 36, yEnd: 27 }, pond: { x: 35.5, y: 30, r: 3.2 } },
  roadsideStrawberries: CONFIG.roadsideStrawberries,
  berryPicks: [0.2, 0.3, 0.52, 0.62, 0.72, 0.8, 0.88, 0.12],
  decorSkip: { x0: 2, y0: 78, x1: 13, y1: 86 },
  decorDense: { x0: 124, y0: 2, x1: 1e9, y1: 22 },
  start: { label: CONFIG.forest.startLabel, sprite: 'house_top', tile: [8, 84] },
  end: { label: CONFIG.forest.endLabel },
  startLine: CONFIG.forest.startLine,
  arriveLine: { by: 'mischief', text: '兜風完畢～' },
  beats: [
    {
      key: 'curve', at: [60, 79], from: -45, to: 0, who: 'tabby', line: '大彎道來囉～', ms: 4200,
      tutorial: { kb: '前面是大彎道～轉彎時按住 Shift 可以甩尾喔', touch: '前面是大彎道～轉彎時按住「甩」可以甩尾喔' },
    },
    {
      key: 'plaza', at: [46, 47], from: 4, until: [31, 47], who: 'mischief', line: '是那塊空地！', ms: 4200,
      tutorial: { kb: '右手邊有塊空地！開進去按空白鍵放水球看看？', touch: '右手邊有塊空地！開進去按水滴放水球看看？' },
      followUp: { who: 'tabby', line: '水花是十字形的…箱子剛好排成一排呢', delay: 4600, tutorialOnly: true },
    },
    { key: 'flowers', at: [20, 20], from: -10, to: 30, who: 'mischief', line: '花好香～', ms: 2200 },
    { key: 'bridge', at: [40, 15], from: -20, to: 20, who: 'tabby', line: '橋下有小魚耶', ms: 2200 },
  ],
  balloonPlan: { trigger: [37, 47], waypoints: [[34, 44], [34, 35], [38, 36], [38, 47]], drop: [34, 38], waitAt: 3 },
};

/**
 * The city drive of 放學後，南商見, following the real route from 臺南一中 to 臺南高商 (docs/route/README.md):
 * 民族路 west from the 南一中 gate → left into 中山路 → counter-clockwise round 湯德章紀念公園 (文學館 on the left)
 * → left into 忠義路 (林百貨 on the right) → down 忠義路 to its end → left into 健康路 → 南商 gate on the right.
 * Straights are shortened so the whole drive takes about 33 s; the fruit stall and its crates are a game addition.
 * North is up, as on the real map.
 */
export const CITY: DriveLayout = {
  id: 'city',
  theme: 'city',
  mapW: 90,
  mapH: 74,
  control: [
    [72, 16, 2.2], // ① outside 南一中 民族路正門, heading west
    [62, 16, 2.2], // 民族路一段 (shortened)
    [50, 17, 2.4], // Ⓐ fruit stall corner (game addition): the clearing opens to the north (right-hand side)
    [40, 17, 2.4], // 民族路二段
    [34.5, 19.5, 2.6], // ② left into 中山路, heading south-west
    [31.5, 23, 2.6],
    [28.6, 25.4, 3.2], // ③ into the 湯德章紀念公園 roundabout from the north-east
    [24, 23.5, 3.4], // round the north side…
    [19.4, 25.4, 3.4],
    [17.5, 30, 3.2], // …to the west side (wide, good for drifting)
    [15, 33.2, 2.4], // ④ out to the west, 文學館 on the left
    [12.6, 36.5, 2.2], // ⑤ left into 忠義路二段, 林百貨 on the right
    [12, 44, 2.2],
    [12, 49, 2.2], // ⑥ 忠義路一段 (shortened)
    [12.5, 56, 2.4],
    [15.5, 60.5, 2.6], // end of 忠義路: left into 健康路一段
    [21, 62, 2.2],
    [27, 62, 2.2],
    [32, 62, 2.2], // ⑦ stop outside the 南商 健康路大門, on the right
  ],
  // the clearing north of 民族路, beside the fruit stall; opens straight onto the road
  plaza: { x0: 45, y0: 8, x1: 54, y1: 14 },
  boxTiles: [[48, 11], [49, 11], [50, 11]],
  markTiles: [[47, 11], [51, 11]],
  roadsideStrawberries: CONFIG.cityRoadsideStrawberries,
  berryPicks: [0.45, 0.62, 0.8],
  campus: [{ x0: 76, y0: 1, x1: 88, y1: 32 }, { x0: 18, y0: 65, x1: 50, y1: 72 }],
  start: { label: S.schools.boy, tile: [76, 19], emblem: 'emblem_tnfsh' },
  end: { label: S.schools.girl, emblem: 'emblem_tncvs' },
  fruitStand: [42, 12],
  fruitStandHalfW: 2,
  roadSign: { tile: [16, 65], text: S.roadSign },
  shopSigns: [{ tile: [66, 12], text: '書局' }, { tile: [58, 12], text: '冰果室' }, { tile: [33, 15], text: '雞蛋糕' }],
  startLine: `出發囉～把野餐籃送去${S.schools.girl}！`,
  arriveLine: { by: 'tabby', text: `${S.schools.girl}到了～` },
  landmarks: [
    {
      // ① 民族路正門 faces west, down 民族路: three pillars across the road's end, the gatehouse to the north,
      // the stone on the brick forecourt, banyans and the old hall behind
      key: 'tnfsh_gate', name: '臺南一中 民族路正門', tile: [77, 16], foot: { x0: 76, y0: 6, x1: 88, y1: 26 }, ground: 'brick',
      art: [
        { key: 'tnfsh_hall', at: [84.5, 13], occludes: false },
        { key: 'banyan25', at: [81.5, 9.5], occludes: false },
        { key: 'banyan25', at: [87.5, 9], occludes: false },
        { key: 'tnfsh_guard', at: [80.5, 13.4] },
        { key: 'tnfsh_pillar', at: [78.5, 13.6] },
        {
          key: 'tnfsh_pillar', at: [78.5, 16.8], frame: 1,
          glow: { dy: -8.4, w: 90, h: 30, color: 0xffc98a, alpha: 0.22 },
          emblem: { key: 'emblem_tnfsh', dx: -24, dy: -60, scale: 0.8 },
          label: { text: S.schools.boy, dx: 6, dy: -60, stroke: '#fff4dc' },
        },
        { key: 'tnfsh_pillar', at: [78.5, 20] },
        { key: 'tnfsh_rock', at: [81, 22.4] },
        { key: 'banyan25', at: [84, 25.5], occludes: false },
      ],
    },
    { key: 'fruit_stand', name: '水果攤與三個箱子（遊戲改編）', tile: [42, 12], fictional: true },
    { key: 'zhongshan_turn', name: '民族路 → 中山路（左轉）', tile: [36, 18] },
    {
      // ③ 湯德章紀念公園: the statue on its white pedestal in the middle, palms and flowers round it
      key: 'roundabout', name: '湯德章紀念公園圓環', tile: [24, 30],
      art: [
        ...[0, 1, 2, 3, 4, 5].map((k): LandmarkSprite => {
          const a = (k / 6) * Math.PI * 2 + 0.4;
          return { key: 'palm25', at: [CITY_RING.x + 0.5 + Math.cos(a) * 2.5, CITY_RING.y + 0.5 + Math.sin(a) * 2.5 + 0.4], occludes: false };
        }),
        { key: 'statue25', at: [CITY_RING.x + 0.5, CITY_RING.y + 0.5 + 0.6], occludes: false, plate: { text: '湯德章紀念公園圓環', dy: -56, bg: '#4f8f4c' } },
      ],
    },
    {
      key: 'nmtl', name: '國立臺灣文學館', tile: [19, 38], foot: { x0: 16, y0: 34, x1: 25, y1: 42 },
      art: [{ key: 'nmtl25', at: [21.5, 44.5], plate: { text: '臺灣文學館', dy: -34 } }],
    },
    {
      key: 'hayashi', name: '林百貨', tile: [6, 41], foot: { x0: 2, y0: 33, x1: 8, y1: 44 },
      art: [{ key: 'hayashi25', at: [5.2, 45], plate: { text: '林百貨', dx: -2, dy: -17, bg: '#3b3540' } }],
    },
    { key: 'jiankang_turn', name: '忠義路底 → 健康路一段（左轉）', tile: [13, 59] },
    {
      // ⑦ 健康路大門, on the right as we arrive heading east; the school building with its green glass behind
      key: 'tncvs_gate', name: '臺南高商 健康路大門', tile: [33, 65], foot: { x0: 27, y0: 64, x1: 39, y1: 72 },
      art: [
        { key: 'tncvs_bldg25', at: [CITY_PARK.x, 73.6], occludes: false, label: { text: '台南高商', dy: -72, color: '#fff8ee', stroke: '#3f8f78' } },
        {
          key: 'tncvs_gate25', at: [CITY_PARK.x, 68.6],
          emblem: { key: 'emblem_tncvs', dx: -30, dy: -52, scale: 0.55 },
          label: { text: S.schools.girl, dy: -52, color: '#5a4650' },
          glow: { dy: -20, w: 120, h: 34, color: 0xffc98a, alpha: 0.2 },
        },
      ],
    },
  ],
  roundabout: CITY_RING,
  // 民族路 carries on west past 中山路; 健康路 runs both ways from the end of 忠義路 (OSM)
  sideStreets: [[35, 16.4, 2, 16, 2.2], [15, 62.5, 2, 62.5, 2.2], [32, 62.5, 88, 62.5, 2.2]],
  // beside the 南商 gate, on the asphalt by the south kerb of 健康路 (road edge at y 64.7)
  park: CITY_PARK,
  streetNames: [
    { tile: [64, 19], text: '民族路' }, { tile: [36, 23], text: '中山路' }, { tile: [9, 47], text: '忠義路' }, { tile: [22, 65], text: '健康路' },
  ],
  beats: [
    { key: 'arcade', at: [62, 16], from: -20, to: 10, who: 'mischief', line: '民族路的騎樓好多好吃的～', ms: 2400 },
    {
      key: 'plaza', at: [56, 16], from: -8, until: [45, 17], who: 'mischief', line: '是水果攤！', ms: 4200,
      tutorial: { kb: '右手邊是水果攤的空地！開進去按空白鍵放水球看看？', touch: '右手邊是水果攤的空地！開進去按水滴放水球看看？' },
      followUp: { who: 'tabby', line: '水花是十字形的…箱子剛好排成一排呢', delay: 4400, tutorialOnly: true },
    },
    {
      key: 'curve', at: [28, 25], from: -40, to: 0, who: 'tabby', line: '湯德章圓環～繞半圈喔', ms: 3600,
      tutorial: { kb: '圓環是大彎道～轉彎時按住 Shift 可以甩尾喔', touch: '圓環是大彎道～轉彎時按住「甩」可以甩尾喔' },
    },
    { key: 'nmtl', at: [16, 34], from: -6, to: 16, who: 'mischief', line: '左邊是文學館～', ms: 2200 },
    { key: 'hayashi', at: [12, 40], from: -4, to: 20, who: 'tabby', line: '右邊是林百貨！', ms: 2200 },
    { key: 'wall', at: [21, 62], from: -6, to: 20, who: 'mischief', line: `是${S.schools.girl}的圍牆！快到了～`, ms: 2400 },
  ],
  // turn in from the road, drive up the marked column, stop on the mark, drop one balloon, wait, rejoin
  balloonPlan: { trigger: [55, 16], waypoints: [[52, 15], [51, 13], [51, 9], [46, 9], [44, 16]], drop: [51, 11], waitAt: 4, stopToDrop: true },
  // the whole city is drawn in the fixed oblique (2.5D) look
  oblique: { x0: 0, y0: 0, x1: 89, y1: 73 },
  // the date drive is at dusk: a warm wash over the whole map
  wash: { color: 0xff9a50, alpha: 0.11 },
};

/**
 * The two ends of chapter 2 on the Taipei map (tile units). Change these, and the route's first / last control
 * points, if your 北市大 campus is a different one or you meet somewhere else (see docs/route/taipei/README.md).
 */
export const TAIPEI_ENDS = {
  /** 臺北市立大學博愛校區 愛國西路大門 (OSM node 14041125001): on the north side of 愛國西路 */
  start: { gate: [25, 50] as Tile, campus: { x0: 17, y0: 42, x1: 33, y1: 50 } },
  /**
   * 捷運忠孝新生站 4 號出口 (Taipei Metro station map; OSM node 3273605578): the north-east corner of 忠孝東路三段 ×
   * 新生南路一段, on the 忠孝東路 sidewalk just east of the crossing. `at` is where the entrance box stands,
   * `girl` where she waits beside its sign column.
   */
  exit4: { at: [70.3, 9.4] as [number, number], girl: [66.1, 9.5] as [number, number] },
  /** 國立臺北科技大學 忠孝東路正校門 (OSM node 2376685711): further east on 忠孝東路, seen past the exit */
  ntut: { gate: [80, 8] as Tile, campus: { x0: 74, y0: 1, x1: 90, y1: 8 } },
};

/**
 * Chapter 2《下課了，北科見》, following the real route (docs/route/taipei/README.md):
 * 愛國西路 west from the 北市大 gate → right into 重慶南路 (總統府 ahead on the left) → right into 凱達格蘭大道 →
 * counter-clockwise three-quarters round 景福門 → north up 中山南路 → right into 忠孝東路 (行政院 on the left) →
 * east along 忠孝東路 to 新生南路, left at the crossing, and the game pulls in at the kerb right by 4 號出口 on the
 * north-east corner, where she is waiting. Straights are shortened so the drive takes about half a minute. North is up.
 */
export const TAIPEI: DriveLayout = {
  id: 'taipei',
  theme: 'city',
  mapW: 92,
  mapH: 59,
  control: [
    [25, 53, 2.4], // ① outside the 北市大 gate, heading west on 愛國西路 (campus on the right)
    [19, 53, 2.4],
    [15.2, 51.2, 2.6], // ② right into 重慶南路
    [14, 46, 2.4],
    [14, 42, 2.4], // 總統府 ahead on the left
    [15, 37, 2.6], // ③ right into 凱達格蘭大道
    [19, 35, 3.0],
    [26, 35, 3.0],
    // ④ 景福門 roundabout (centre 37,35): in from the west, round the south, east and north sides (wide, for drifting)
    [31.2, 37.9, 3.3],
    [35, 41.2, 3.4],
    [41, 40.4, 3.4],
    [43.5, 35.4, 3.4],
    [41.4, 30, 3.3],
    [37.8, 27.4, 2.8], // out to the north
    [36.4, 20, 2.4], // ⑤ 中山南路 (shortened)
    [36.6, 15.2, 2.6],
    [39, 12.4, 2.6], // ⑥ right into 忠孝東路, 行政院 on the left
    [46, 12, 2.6],
    [54, 12, 2.6], // 忠孝東路 (shortened): the last few seconds run up to the 新生南路 crossing
    [58.5, 12, 2.6],
    [61.2, 11.1, 2.6], // ⑦ left at 新生南路 …
    [62, 8.5, 2.4],
    [62, 4, 2.4], // … and 4 號出口 is right there on the corner
  ],
  // no clearing on this route: the stops are wherever you like (stop, then 📷)
  plaza: { x0: -9, y0: -9, x1: -9, y1: -9 },
  boxTiles: [],
  markTiles: [],
  roadsideStrawberries: 0,
  berryPicks: [],
  campus: [TAIPEI_ENDS.start.campus, TAIPEI_ENDS.ntut.campus],
  start: { label: S2.schools.boy, sprite: 'utaipei_gate25', tile: TAIPEI_ENDS.start.gate },
  end: { label: S2.meetPlace.place },
  shopSigns: [{ tile: [50, 9], text: '咖啡' }, { tile: [56, 9], text: '書店' }],
  startLine: S2.startLine,
  arriveLine: { by: 'tabby', text: S2.arriveLine },
  landmarks: [
    {
      // ① 北市大 博愛校區 愛國西路大門: the two steles and the steel canopy, palms and the white building behind
      key: 'utaipei_gate', name: '臺北市立大學博愛校區 愛國西路大門', short: S2.schools.boy, tile: TAIPEI_ENDS.start.gate,
      foot: TAIPEI_ENDS.start.campus, ground: 'paved',
      art: [
        { key: 'utaipei_bldg', at: [25.5, 45.5], occludes: false },
        ...([[19.5, 47.4], [22, 46.6], [29.5, 46.8], [32, 47.6]] as [number, number][]).map((at): LandmarkSprite => ({ key: 'palm25', at, occludes: false })),
        {
          key: 'utaipei_gate25', at: [25.5, 50.6],
          glow: { dy: -8, w: 110, h: 26, color: 0xfff2c4, alpha: 0.18 },
          plate: { text: S2.schools.boy, dy: -74, bg: '#3b3540' },
        },
      ],
    },
    { key: 'chongqing_turn', name: '愛國西路 → 重慶南路（右轉）', tile: [16, 52] },
    {
      key: 'president', name: '總統府', short: '總統府', tile: [8, 36], foot: { x0: 2, y0: 26, x1: 10, y1: 41 },
      art: [{ key: 'president25', at: [6.4, 41.6], plate: { text: '總統府', dy: -30, bg: '#c6463c' } }],
    },
    { key: 'ketagalan_turn', name: '重慶南路 → 凱達格蘭大道（右轉）', tile: [16, 36] },
    {
      // ④ 景福門 in the middle of its roundabout, clipped shrubs round it
      key: 'roundabout', name: '景福門圓環', short: '景福門', tile: [37, 35],
      art: [
        ...([[-2.4, 1.6], [2.4, 1.6], [-2.2, -1.2], [2.2, -1.2]] as [number, number][]).map(([dx, dy]): LandmarkSprite => (
          { key: 'bush_top', at: [TAIPEI_RING.x + 0.5 + dx, TAIPEI_RING.y + 0.5 + dy], occludes: false }
        )),
        { key: 'jingfu25', at: [TAIPEI_RING.x + 0.5, TAIPEI_RING.y + 3.3], occludes: false, plate: { text: '景福門', dy: -104, bg: '#3f8f6a' } },
      ],
    },
    { key: 'zhongxiao_turn', name: '中山南路 → 忠孝東路（右轉）', tile: [38, 13] },
    {
      key: 'ey', name: '行政院', short: '行政院', tile: [44, 8], foot: { x0: 39, y0: 1, x1: 49, y1: 8 },
      art: [{ key: 'ey25', at: [44, 7.9], plate: { text: '行政院', dy: -22 } }],
    },
    { key: 'xinsheng_turn', name: '忠孝東路 → 新生南路（左轉）', tile: [60, 13] },
    {
      // ⑦ 4 號出口 on the north-east corner: the glass entrance box and its sign column with ④, and her, waiting
      key: 'exit4', name: `捷運${S2.meetPlace.place}`, short: S2.meetPlace.place, tile: [65, 9],
      foot: { x0: 65, y0: 1, x1: 74, y1: 9 }, ground: 'paved',
      art: [
        {
          key: 'mrt_exit25', at: TAIPEI_ENDS.exit4.at,
          glow: { dx: -6, dy: -6, w: 120, h: 30, color: 0xfff2c4, alpha: 0.2 },
          plate: { text: `${S2.meetPlace.exit} ${S2.meetPlace.station}`, dx: -37, dy: -88, bg: '#1f5fa8' },
        },
        { key: 'girl', frame: 4, at: TAIPEI_ENDS.exit4.girl, occludes: false },
      ],
    },
    {
      // 北科 正校門 further on along 忠孝東路, the tower block behind: scenery now, the meeting is at the exit
      key: 'ntut_gate', name: '國立臺北科技大學 忠孝東路正校門', short: S2.schools.girl, tile: TAIPEI_ENDS.ntut.gate,
      foot: TAIPEI_ENDS.ntut.campus, ground: 'paved',
      art: [
        { key: 'ntut_bldg25', at: [85.5, 6.6], occludes: false },
        { key: 'ntut_gate25', at: [79.75, 8.4], plate: { text: S2.schools.girl, dx: 27, dy: -104, bg: '#2f6fb0' } },
      ],
    },
  ],
  roundabout: TAIPEI_RING,
  // where the real roads carry on past our turns (OSM)
  sideStreets: [
    [25, 53, 44, 53, 2.4], [14, 53, 2, 53, 2.4], // 愛國西路 east / west
    [14, 37, 14, 24, 2.2], // 重慶南路 north
    [37, 41.5, 37, 57, 2.4], // 中山南路 south of 景福門
    [43.6, 35, 91, 35, 2.6], // 信義路 east of 景福門
    [36.5, 12, 36.5, 1, 2.4], // 中山北路 north
    [36.5, 12, 24, 12, 2.6], // 忠孝西路 west
    [58, 12, 91, 12, 2.6], // 忠孝東路 on east, past the crossing
    [62, 14, 62, 33, 2.4], // 新生南路 south of the crossing, down to 信義路
    [83.5, 12, 83.5, 8.6, 1.4], // the driveway in at the 北科 main gate
  ],
  streetNames: [
    { tile: [20, 56], text: '愛國西路' }, { tile: [17, 44], text: '重慶南路' }, { tile: [22, 39], text: '凱達格蘭大道' },
    { tile: [40, 22], text: '中山南路' }, { tile: [50, 16], text: '忠孝東路' }, { tile: [58.5, 16], text: '新生南路' },
  ],
  // left off 忠孝東路 into 新生南路 and in to the right-hand kerb, nose north, the exit and her just to the right
  park: { x: 63.6, y: 7.4, heading: -Math.PI / 2, from: [56, 12], view: [30, 0] },
  beats: [
    { key: 'president', at: [14, 44], from: -6, to: 18, who: 'mischief', line: '左前方是總統府～', ms: 2400 },
    {
      key: 'curve', at: [26, 35], from: -16, to: 0, who: 'tabby', line: '景福門圓環～要繞大半圈喔', ms: 3200,
      tutorial: { kb: '圓環是大彎道～轉彎時按住 Shift 可以甩尾喔', touch: '圓環是大彎道～轉彎時按住「甩」可以甩尾喔' },
    },
    { key: 'stop', at: [36.5, 22], from: 0, to: 20, who: 'tabby', line: '想拍照就停車按 📷～', ms: 2600 },
    { key: 'ey', at: [44, 12], from: -4, to: 18, who: 'mischief', line: '左邊是行政院！', ms: 2200 },
    { key: 'near', at: [52, 12], from: -4, to: 10, who: 'mischief', line: S2.nearLine, ms: 2400 },
  ],
  balloonPlan: { trigger: [0, 0], waypoints: [], drop: [0, 0], waitAt: 0 },
  oblique: { x0: 0, y0: 0, x1: 91, y1: 58 },
  // the other kart (chapter 2 has its own colours)
  kartSprite: 'car25b',
  photoStops: true,
};

export const LAYOUTS: Record<LayoutId, DriveLayout> = { city: CITY, forest: FOREST, taipei: TAIPEI };
