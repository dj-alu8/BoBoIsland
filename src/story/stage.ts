// Where things stand in the side-view meeting/picnic scene, and the on-screen touch layout.
// Pure data + geometry so the "nothing important hides under a thumb button" rule can be unit-tested.

export const W = 480;
export const H = 270;
export const GROUND_Y = 232;

/** Collision/visual boxes (px) of things standing on their feet. */
export const PERSON_BOX = { w: 16, h: 46 };
export const PERSON_SEATED_BOX = { w: 18, h: 34 };
export const CAT_BOX = { w: 26, h: 22 };
/** Height reserved for a speech bubble (two lines of 12px text + padding + tail). */
export const BUBBLE_H = 34;

export const STAGE = {
  worldW: 1340,
  /** parked kart, 摸摸 napping on it; far enough right that 摸摸 climbing down clears the ◀ ▶ buttons */
  kartX: 170,
  /** 沐沐 starts here, beside the kart */
  mumuStart: 214,
  /** 南商 gate centre and its name plate (out of view at the start, revealed as 沐沐 walks right) */
  gateX: 620,
  plateW: 80,
  plateH: 24,
  /** top of the name plate, which sits on the gate's beam */
  plateY: 144,
  /** 沐沐 reaching this x sends her out of the gate (the name plate is already on screen) */
  girlTrigger: 430,
  /** where she stops after walking out of the gate */
  girlStop: 660,
  /** where he waits in the shade */
  boyWait: 770,
  /** 沐沐 reaching this x starts the meeting (both of them are on screen by then) */
  meetTrigger: 560,
  /** where 沐沐 sits to watch the meeting */
  mumuWatch: 612,
  spots: { tree: 820, rock: 1080 },
  rock: { x: 1080, left: 992, right: 1168, top: 190 },
};

export interface Rect { x: number; y: number; w: number; h: number }
export interface TouchButton { action: string; x: number; y: number; r: number }

/** Touch buttons in the picnic scene (screen space). r is the finger hit radius. */
export const PICNIC_TOUCH: TouchButton[] = [
  { action: 'left', x: 34, y: 236, r: 23 },
  { action: 'right', x: 84, y: 236, r: 23 },
  { action: 'jump', x: 446, y: 236, r: 23 },
  { action: 'action', x: 398, y: 196, r: 23 },
  { action: 'action2', x: 446, y: 184, r: 23 },
];

/** Drive scene touch buttons (screen space). */
export const DRIVE_TOUCH: TouchButton[] = [
  { action: 'left', x: 34, y: 236, r: 23 },
  { action: 'right', x: 84, y: 236, r: 23 },
  { action: 'balloon', x: 446, y: 236, r: 23 },
  { action: 'stop', x: 398, y: 244, r: 23 },
  { action: 'drift', x: 436, y: 188, r: 23 },
];

/** Camera scrollX that centres the world span [minX, maxX], kept inside the world. */
export function framing(minX: number, maxX: number) {
  const centre = (minX + maxX) / 2;
  return Math.max(0, Math.min(STAGE.worldW - W, Math.round(centre - W / 2)));
}

export function circleHitsRect(c: { x: number; y: number; r: number }, r: Rect) {
  const nx = Math.max(r.x, Math.min(c.x, r.x + r.w));
  const ny = Math.max(r.y, Math.min(c.y, r.y + r.h));
  return (c.x - nx) ** 2 + (c.y - ny) ** 2 < c.r * c.r;
}
