// Drive map layouts. The Drive scene is shared; each layout supplies the road, the crate clearing,
// what stands at the start and the end, the little lines the cats say along the way, and where it ends up.
import { CONFIG } from '../config';

export type LayoutId = 'city' | 'forest';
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
  start: { label: string; sprite: string; tile: Tile; emblem?: string };
  end: { label: string; emblem?: string };
  fruitStand?: Tile;
  /** half width (tiles) of the stall sprite incl. its awning, centred on the fruitStand tile */
  fruitStandHalfW?: number;
  roadSign?: { tile: Tile; text: string };
  shopSigns?: { tile: Tile; text: string }[];
  startLine: string;
  beats: Beat[];
  /** the test autopilot's one-balloon run through the clearing */
  balloonPlan: { trigger: Tile; waypoints: Tile[]; drop: Tile; waitAt: number; stopToDrop?: boolean };
  /** fixed oblique (2.5D) look inside this tile rect; the rest keeps the flat top-down look */
  oblique?: Rect;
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
  park?: { x: number; y: number };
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
}

const S = CONFIG.story;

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
  start: { label: S.schools.boy, sprite: 'tnfsh_gate25', tile: [76, 19], emblem: 'emblem_tnfsh' },
  end: { label: S.schools.girl, emblem: 'emblem_tncvs' },
  fruitStand: [42, 12],
  fruitStandHalfW: 2,
  roadSign: { tile: [16, 65], text: S.roadSign },
  shopSigns: [{ tile: [66, 12], text: '書局' }, { tile: [58, 12], text: '冰果室' }, { tile: [33, 15], text: '雞蛋糕' }],
  startLine: `出發囉～把野餐籃送去${S.schools.girl}！`,
  landmarks: [
    { key: 'tnfsh_gate', name: '臺南一中 民族路正門', tile: [77, 16], foot: { x0: 76, y0: 6, x1: 88, y1: 26 } },
    { key: 'fruit_stand', name: '水果攤與三個箱子（遊戲改編）', tile: [42, 12], fictional: true },
    { key: 'zhongshan_turn', name: '民族路 → 中山路（左轉）', tile: [36, 18] },
    { key: 'roundabout', name: '湯德章紀念公園圓環', tile: [24, 30] },
    { key: 'nmtl', name: '國立臺灣文學館', tile: [19, 38], foot: { x0: 16, y0: 34, x1: 25, y1: 42 } },
    { key: 'hayashi', name: '林百貨', tile: [6, 41], foot: { x0: 2, y0: 33, x1: 8, y1: 44 } },
    { key: 'jiankang_turn', name: '忠義路底 → 健康路一段（左轉）', tile: [13, 59] },
    { key: 'tncvs_gate', name: '臺南高商 健康路大門', tile: [33, 65], foot: { x0: 27, y0: 64, x1: 39, y1: 72 } },
  ],
  roundabout: { x: 24, y: 30, r: 6.5, island: 3.9, ring: 2.6 },
  // 民族路 carries on west past 中山路; 健康路 runs both ways from the end of 忠義路 (OSM)
  sideStreets: [[35, 16.4, 2, 16, 2.2], [15, 62.5, 2, 62.5, 2.2], [32, 62.5, 88, 62.5, 2.2]],
  // beside the 南商 gate, on the asphalt by the south kerb of 健康路 (road edge at y 64.7)
  park: { x: 34.1, y: 63.85 },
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
};

export const LAYOUTS: Record<LayoutId, DriveLayout> = { city: CITY, forest: FOREST };
