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

type TripFacts = { fromRoadside: number; fromCrates: number; cookies: number };
type ParkFacts = { state: 'parking' | 'parked'; startedAt: number; stoppedAt?: number; lineAt?: number; stoppedClock?: number; lineClock?: number; lineGapMs?: number; x?: number; y?: number; heading?: number; inputIgnored?: number };

/** What the game reports for verification (read by tests via window.__bubble.report): one section per scene. */
export interface Report {
  scene: string;
  /** set by the chapter flow; a 支線 keeps the chapter it was started from */
  chapter: 1 | 2 | 3 | 4 | 5 | 6;
  /** the chapter's Trip so far */
  trip: TripFacts;
  /** the context action buttons on offer (picnic, meeting): E / the action button, and the second one */
  action: string;
  action2: string;
  intro: { how: '' | 'skipped' | 'watched'; beat: string };
  /** 前導: how it ended and the beat it's on (card, home, tap, inside, walk, freeze, flip, highschool) */
  prologue: { how: '' | 'skipped' | 'watched'; beat: string; mumuX: number; /** the walk hint shown ('' = none yet) */ hint: string; /** it faded once 沐沐 had walked right a few steps */ hintGone: boolean };
  train: { beat: string };
  drive: {
    route: string;
    time: number;
    finished: boolean;
    balloonsDropped: number;
    boxesOpened: number;
    maxBoxesByOneBalloon: number;
    usedDrift: boolean;
    roadSignSeen: boolean;
    roadsidePhotos: number;
    /** the chapter arrival: the game parks the kart at the meeting point, then 摸摸 speaks */
    park: null | ParkFacts;
    car: { x: number; y: number; heading: number; speed: number; drifting: boolean };
    /** the forest 支線 counts its strawberries on their own */
    forestTrip: TripFacts;
    forestEndShown: boolean;
  };
  picnic: {
    phase: string;
    strawberries: number;
    meetBeat: string;
    meetingDone: boolean;
    sitBeat: string;
    sitCount: number;
    swat: '' | 'strawberry' | 'cookie';
    usedJump: boolean;
    onRock: boolean;
    spot: string;
  };
  meet2: { beat: string };
  /** 第三章: the beat, which photos were sent, and how many she opened */
  ch3: { beat: string; sent: string[]; opened: number };
  /** 第四章: the evening beat (and whether his message went), then the 台大 walk */
  ch4: { beat: string; sent: boolean; mumuX: number; hint: string; hintGone: boolean };
  /** 尾聲: the beat, whether the player pressed 一起出發, and how long the drive took (s) */
  ending: { beat: string; departed: boolean; driveTime: number };
  /** 一起去過的地方: the beat, the stop being visited, the stops seen and the photos saved there */
  travels: { beat: string; at: string; visited: string[]; saved: string[] };
  photo: { saved: boolean; strawberries: number; spot: string; pairShown: boolean; /** which page the photo landed next to */ pairWith: string };
  album: { count: number; shown: number };
}

const blank = (): Report => ({
  scene: '',
  chapter: 1,
  trip: { fromRoadside: 0, fromCrates: 0, cookies: 0 },
  action: '',
  action2: '',
  intro: { how: '', beat: '' },
  prologue: { how: '', beat: '', mumuX: 0, hint: '', hintGone: false },
  train: { beat: '' },
  drive: {
    route: '', time: 0, finished: false, balloonsDropped: 0, boxesOpened: 0, maxBoxesByOneBalloon: 0, usedDrift: false,
    roadSignSeen: false, roadsidePhotos: 0, park: null, car: { x: 0, y: 0, heading: 0, speed: 0, drifting: false },
    forestTrip: { fromRoadside: 0, fromCrates: 0, cookies: 0 }, forestEndShown: false,
  },
  picnic: { phase: '', strawberries: -1, meetBeat: '', meetingDone: false, sitBeat: '', sitCount: 0, swat: '', usedJump: false, onRock: false, spot: '' },
  meet2: { beat: '' },
  ch3: { beat: '', sent: [], opened: 0 },
  ch4: { beat: '', sent: false, mumuX: 0, hint: '', hintGone: false },
  ending: { beat: '', departed: false, driveTime: 0 },
  travels: { beat: '', at: '', visited: [], saved: [] },
  photo: { saved: false, strawberries: -1, spot: '', pairShown: false, pairWith: '' },
  album: { count: 0, shown: 0 },
});

export const report: Report = blank();

/** A chapter starts: forget everything from the previous one (the chapter flow calls this); 前導, which leads into 第一章, is kept. */
export function resetReport(chapter: 1 | 2 | 3 | 4 | 5 | 6) {
  Object.assign(report, blank(), { scene: report.scene, chapter, prologue: report.prologue });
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
