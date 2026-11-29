import Phaser from 'phaser';
// Test hooks. Only active when the URL contains ?test — never in normal play.
// ?test&autopilot=plain|balloon&speed=4&touch=1
const params = new URLSearchParams(location.search);

export type AutopilotPlan = 'plain' | 'balloon' | 'rock' | null;

export const DEBUG = {
  enabled: params.has('test'),
  autopilot: (params.has('test') ? params.get('autopilot') : null) as AutopilotPlan,
  speed: params.has('test') ? Math.max(1, Number(params.get('speed') ?? 1)) : 1,
  forceTouch: params.get('touch') === '1',
  /** start the drive part-way along the route, at the road nearest this tile: ?startAt=44,16 */
  startAt: params.has('test') && params.get('startAt') ? (params.get('startAt')!.split(',').map(Number) as [number, number]) : null,
};

/** Virtual buttons the autopilot presses; they go through the same Controls path as keys and touch. */
export const virtualInput = {
  left: false,
  right: false,
  stop: false,
  drift: false,
  balloon: false,
  jump: false,
  action: false,
  action2: false,
};

/** Facts the game reports for verification (read by tests via window.__bubble.state). */
export const report = {
  scene: '',
  // intro
  intro: '' as '' | 'skipped' | 'watched',
  introBeat: '',
  // drive
  balloonsDropped: 0,
  boxesOpened: 0,
  maxBoxesByOneBalloon: 0,
  usedDrift: false,
  roadSignSeen: false,
  /** the city arrival: the game parks the kart by the 南商 gate, then 摸摸 speaks */
  park: null as null | { state: 'parking' | 'parked'; startedAt: number; stoppedAt?: number; lineAt?: number; stoppedClock?: number; lineClock?: number; lineGapMs?: number; x?: number; y?: number; heading?: number; inputIgnored?: number },
  driveLayout: '' as string,
  /** chapter 2 */
  roadsidePhotos: 0,
  trainBeat: '',
  meet2Beat: '',
  pairShown: false,
  chapter: 1 as 1 | 2,
  driveTime: 0,
  driveFinished: false,
  forestTrip: { fromRoadside: 0, fromCrates: 0, cookies: 0 },
  forestEndShown: false,
  trip: { fromRoadside: 0, fromCrates: 0, cookies: 0 },
  car: { x: 0, y: 0, heading: 0, speed: 0, drifting: false },
  // picnic
  picnicPhase: '',
  picnicStrawberries: -1,
  meetBeat: '',
  meetingDone: false,
  sitBeat: '',
  sitCount: 0,
  swat: '' as '' | 'strawberry' | 'cookie',
  usedJump: false,
  onRock: false,
  action: '' as string,
  action2: '' as string,
  spot: '' as string,
  // photo + album
  photoSaved: false,
  photoStrawberries: -1,
  albumCount: 0,
  albumShown: 0,
};

const fresh = JSON.parse(JSON.stringify(report));

/** A new trip starts: forget everything from the previous one. */
export function resetReport() {
  const scene = report.scene;
  Object.assign(report, JSON.parse(JSON.stringify(fresh)), { scene });
}

/** Screen-space layout of what matters right now, for the "nothing under a thumb" check. */
export interface LayoutItem { name: string; x: number; y: number; w: number; h: number }
export const hooks = {
  layout: (): { items: LayoutItem[]; buttons: { action: string; x: number; y: number; r: number }[] } => ({ items: [], buttons: [] }),
};

export function applySpeed(scene: Phaser.Scene) {
  if (DEBUG.speed !== 1) {
    scene.time.timeScale = DEBUG.speed;
    scene.tweens.timeScale = DEBUG.speed;
  }
}

if (DEBUG.enabled) {
  (window as unknown as Record<string, unknown>).__bubble = { report, virtualInput, DEBUG, layout: () => hooks.layout() };
}
