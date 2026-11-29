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
 * The short city drive of 放學後，南商見: 南一中 gate → arcade shops → fruit-stand corner (crate clearing) →
 * wide bend → along the 南商 campus wall → last bend (往南商 →) → stop at the gate. About 30–40 s straight through.
 * Laid out right-to-left so that the final turn really goes to the right on screen, as the sign's arrow says.
 */
export const CITY: DriveLayout = {
  id: 'city',
  theme: 'city',
  mapW: 64,
  mapH: 50,
  control: [
    [57, 16, 2.2], // 南一中 gate
    [43, 16, 2.2], // arcade shops (騎樓) on both sides
    [27, 17, 2.4], // fruit-stand corner: the clearing opens to the north (right-hand side)
    [17, 18, 2.8],
    [8, 24, 3.4], // wide bend, good for drifting
    [8, 34, 3.4],
    [16, 41, 3.0],
    [27, 42, 2.4], // 南商 campus wall from here on
    [40, 43, 2.2],
    [49, 41, 2.2], // last bend: 往南商 →
    [52, 36, 2.2], // 南商 gate
  ],
  // the clearing north of the road, beside the fruit stand; opens straight onto the road
  plaza: { x0: 22, y0: 8, x1: 31, y1: 14 },
  boxTiles: [[25, 11], [26, 11], [27, 11]],
  markTiles: [[24, 11], [28, 11]],
  roadsideStrawberries: CONFIG.cityRoadsideStrawberries,
  berryPicks: [0.62, 0.45, 0.8],
  campus: [{ x0: 56, y0: 27, x1: 63, y1: 49 }, { x0: 19, y0: 46, x1: 55, y1: 49 }],
  start: { label: S.schools.boy, sprite: 'school_top', tile: [56, 13], emblem: 'emblem_tnfsh' },
  end: { label: S.schools.girl, emblem: 'emblem_tncvs' },
  // the stall stands west of the clearing, facing the road; its awning reaches over the sidewalk
  fruitStand: [19, 12],
  fruitStandHalfW: 2,
  roadSign: { tile: [46, 38], text: S.roadSign },
  shopSigns: [{ tile: [53, 12], text: '書局' }, { tile: [39, 12], text: '冰果室' }, { tile: [47, 20], text: '雞蛋糕' }],
  startLine: `出發囉～把野餐籃送去${S.schools.girl}！`,
  beats: [
    { key: 'arcade', at: [43, 16], from: -20, to: 10, who: 'mischief', line: '騎樓下好多好吃的～', ms: 2200 },
    {
      key: 'plaza', at: [33, 17], from: -8, until: [22, 17], who: 'mischief', line: '是水果攤！', ms: 4200,
      tutorial: { kb: '右手邊是水果攤的空地！開進去按空白鍵放水球看看？', touch: '右手邊是水果攤的空地！開進去按水滴放水球看看？' },
      followUp: { who: 'tabby', line: '水花是十字形的…箱子剛好排成一排呢', delay: 4400, tutorialOnly: true },
    },
    {
      key: 'curve', at: [8, 24], from: -40, to: 0, who: 'tabby', line: '大彎道來囉～', ms: 3600,
      tutorial: { kb: '大彎道～轉彎時按住 Shift 可以甩尾喔', touch: '大彎道～轉彎時按住「甩」可以甩尾喔' },
    },
    { key: 'wall', at: [27, 42], from: -10, to: 20, who: 'mischief', line: `是${S.schools.girl}的圍牆！快到了～`, ms: 2400 },
  ],
  // turn in from the road, drive up the marked column, stop on the mark, drop one balloon, wait, rejoin
  balloonPlan: { trigger: [32, 16], waypoints: [[29, 15], [28, 13], [28, 9], [23, 9], [21, 16]], drop: [28, 11], waitAt: 4, stopToDrop: true },
  // 2.5D prototype: drawn with height (buildings, stall, crates, kart) inside this tile rect
  oblique: { x0: 10, y0: 0, x1: 42, y1: 24 },
};

export const LAYOUTS: Record<LayoutId, DriveLayout> = { city: CITY, forest: FOREST };
