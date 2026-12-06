// The chapter flow (see docs/adr/0001): every 章節 and 支線 as a table of 步驟, and the story rules about progress.
// Scenes never name their successor: they report what happened, and a Journey works out the next scene and the
// typed input it gets. Pure — no Phaser, no storage — so the whole story order is unit-testable.
import { CONFIG } from '../config';
import type { LayoutId } from '../drive/layouts';
import type { Photo, Spot } from '../storage';
import type { Snack } from './picnic';
import type { TripData } from './trip';

export type FlowId = 'prologue' | 'chapter1' | 'chapter2' | 'chapter3' | 'chapter4' | 'ending' | 'travels' | 'forest';
/** 1–4 are 第一章…第四章; 5 is 尾聲・竹北; 6 is 後來・一起去過的地方 */
export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6;

/** What a chapter has gathered so far; each step's result is merged in. */
export interface ChapterState {
  trip?: TripData;
  spot?: Spot;
  swatted?: Snack | null;
}

/** What the device remembers about the story, as far as the flow needs it. */
export interface Progress {
  photos: Photo[];
  /** chapters whose closing photo was reached, kept apart from the album: deleting a photo doesn't undo it */
  done: ChapterId[];
  /** the two chapter photos have been shown side by side once */
  pairSeen: boolean;
  /** 前導 was played (watched or skipped) at least once */
  prologueSeen: boolean;
}

type Empty = Record<string, never>;

/** What a chapter's closing polaroid shows. */
export type PhotoKind = 'picnic' | 'exit4' | 'distance' | 'graduation' | 'zhubei' | 'travels';

/** The input each scene gets when a step starts it. */
export interface SceneInputs {
  Prologue: Empty;
  Intro: Empty;
  Train: Empty;
  Intro2: Empty;
  Drive: { route: LayoutId; /** a side trip: no next step, the drive offers another go instead */ freeDrive: boolean };
  Picnic: { trip: TripData };
  Meet2: { trip: TripData };
  LongDistance: Empty;
  Evening: Empty;
  Graduation: Empty;
  Zhubei: Empty;
  Travels: Empty;
  Photo: {
    chapter: ChapterId;
    title: string;
    /** which picture the polaroid shows */
    content: PhotoKind;
    trip: TripData;
    spot: Spot;
    swatted: Snack | null;
    /**
     * the page this photo lands next to, shown as an open spread before the menu: 第一章's photo always lands after the
     * 國中 memory; 第二章's next to 第一章's, the first time only
     */
    pairWith: 'memory' | 'chapter1' | null;
    /** the chapter the photo page offers to go on to */
    next: FlowId | null;
  };
}
export type StepScene = keyof SceneInputs;

type StepOf<K extends StepScene> = { id: string; scene: K; input: (s: ChapterState, p: Progress) => SceneInputs[K] };
export type Step = { [K in StepScene]: StepOf<K> }[StepScene];

export interface Flow {
  id: FlowId;
  /** null for a 支線 */
  chapter: ChapterId | null;
  /** the chapter that has to be done before this one can be started from the title */
  after: ChapterId | null;
  /** the flow that follows straight on when this one ends (前導 leads into 第一章) */
  then?: FlowId;
  steps: Step[];
}

const tripOf = (s: ChapterState): TripData => s.trip ?? { fromRoadside: 0, fromCrates: 0, cookies: CONFIG.cookies };
const none = (): Empty => ({});
/** A later chapter's closing photo: no picnic, no pair page — just the picture, then on to `next`. */
const closing = (s: ChapterState, chapter: ChapterId, title: string, content: PhotoKind, next: FlowId | null): SceneInputs['Photo'] => ({
  chapter, title, content, trip: tripOf(s), spot: 'tree', swatted: null, pairWith: null, next,
});

/** The label of the photo page's button that goes on to this flow. */
export const NEXT_LABEL: Partial<Record<FlowId, string>> = {
  chapter2: CONFIG.chapter2.nextChapter,
  chapter3: CONFIG.chapter3.nextChapter,
  chapter4: CONFIG.chapter4.nextChapter,
  ending: CONFIG.ending.nextChapter,
  travels: CONFIG.travels.nextChapter,
};

export const FLOWS: Record<FlowId, Flow> = {
  prologue: {
    id: 'prologue',
    chapter: null,
    after: null,
    then: 'chapter1',
    steps: [{ id: 'memory', scene: 'Prologue', input: none }],
  },
  chapter1: {
    id: 'chapter1',
    chapter: 1,
    after: null,
    steps: [
      { id: 'intro', scene: 'Intro', input: none },
      { id: 'drive', scene: 'Drive', input: () => ({ route: 'city', freeDrive: false }) },
      { id: 'picnic', scene: 'Picnic', input: (s) => ({ trip: tripOf(s) }) },
      {
        id: 'photo',
        scene: 'Photo',
        input: (s) => ({
          chapter: 1, title: CONFIG.story.photoTitle, content: 'picnic',
          trip: tripOf(s), spot: s.spot ?? 'tree', swatted: s.swatted ?? null, pairWith: 'memory', next: 'chapter2',
        }),
      },
    ],
  },
  chapter2: {
    id: 'chapter2',
    chapter: 2,
    after: 1,
    steps: [
      { id: 'train', scene: 'Train', input: none },
      { id: 'intro', scene: 'Intro2', input: none },
      { id: 'drive', scene: 'Drive', input: () => ({ route: 'taipei', freeDrive: false }) },
      { id: 'meet', scene: 'Meet2', input: (s) => ({ trip: tripOf(s) }) },
      {
        id: 'photo',
        scene: 'Photo',
        input: (s, p) => ({
          chapter: 2, title: CONFIG.chapter2.photoTitle, content: 'exit4',
          trip: tripOf(s), spot: 'tree', swatted: null, pairWith: p.pairSeen ? null : 'chapter1', next: 'chapter3',
        }),
      },
    ],
  },
  chapter3: {
    id: 'chapter3',
    chapter: 3,
    after: 2,
    steps: [
      { id: 'distance', scene: 'LongDistance', input: none },
      { id: 'photo', scene: 'Photo', input: (s) => closing(s, 3, CONFIG.chapter3.photoTitle, 'distance', 'chapter4') },
    ],
  },
  chapter4: {
    id: 'chapter4',
    chapter: 4,
    after: 3,
    steps: [
      { id: 'evening', scene: 'Evening', input: none },
      { id: 'graduation', scene: 'Graduation', input: none },
      { id: 'photo', scene: 'Photo', input: (s) => closing(s, 4, CONFIG.chapter4.photoTitle, 'graduation', 'ending') },
    ],
  },
  ending: {
    id: 'ending',
    chapter: 5,
    after: 4,
    steps: [
      { id: 'zhubei', scene: 'Zhubei', input: none },
      { id: 'photo', scene: 'Photo', input: (s) => closing(s, 5, CONFIG.ending.photoTitle, 'zhubei', 'travels') },
    ],
  },
  travels: {
    id: 'travels',
    chapter: 6,
    after: 5,
    steps: [
      { id: 'trips', scene: 'Travels', input: none },
      { id: 'photo', scene: 'Photo', input: (s) => closing(s, 6, CONFIG.travels.photoTitle, 'travels', null) },
    ],
  },
  forest: {
    id: 'forest',
    chapter: null,
    after: null,
    steps: [{ id: 'drive', scene: 'Drive', input: () => ({ route: 'forest', freeDrive: true }) }],
  },
};

/**
 * The latest photo that closed this chapter (older photos without a chapter count as chapter 1; 路邊照 and the photos
 * of each stop of 一起去過的地方 never count).
 */
export function chapterPhoto(photos: Photo[], chapter: ChapterId): Photo | null {
  return photos.filter((p) => (p.chapter ?? 1) === chapter && p.kind !== 'roadside' && p.kind !== 'trip').at(-1) ?? null;
}

/** Where a photo was taken, as the album says it. */
export function photoPlace(p: Photo): string {
  if (p.kind === 'roadside') return '兜風路上';
  if (p.kind === 'trip') return CONFIG.travels.places.find((t) => t.id === p.place)?.place ?? CONFIG.travels.place;
  if (p.chapter === 6) return CONFIG.travels.place;
  if (p.chapter === 2) return p.place === 'exit4' ? CONFIG.chapter2.meetPlace.place : `${CONFIG.chapter2.schools.girl}校門口`;
  if (p.chapter === 3) return CONFIG.chapter3.place;
  if (p.chapter === 4) return CONFIG.chapter4.graduation.spot || CONFIG.chapter4.graduation.school;
  if (p.chapter === 5) return CONFIG.ending.place;
  return p.spot === 'rock' ? '矮平台上' : '大樹下';
}

/** The album in story order: 國中 (the memory page, not stored), then 第一章 … 尾聲, 一起去過的地方; oldest first within each. */
export function storyOrder(photos: Photo[]): Photo[] {
  return photos
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.chapter ?? 1) - (b.p.chapter ?? 1) || a.p.createdAt - b.p.createdAt || a.i - b.i)
    .map(({ p }) => p);
}

type Kept = Pick<Progress, 'photos' | 'done'> & Partial<Pick<Progress, 'pairSeen'>>;

/**
 * 完成: the chapter's closing photo was reached (or, on devices from before progress was kept, is in the album; or,
 * for 第二章, the pair of chapter photos was shown, which only happens at its closing photo).
 */
export function isDone(chapter: ChapterId, p: Kept) {
  return p.done.includes(chapter) || chapterPhoto(p.photos, chapter) !== null || (chapter <= 2 && p.pairSeen === true);
}

/** The story chapters in order, as 繼續 walks them. */
const STORY: [ChapterId, FlowId][] = [[1, 'chapter1'], [2, 'chapter2'], [3, 'chapter3'], [4, 'chapter4'], [5, 'ending'], [6, 'travels']];

/** Whether the title screen offers this flow. */
export function unlocked(flow: FlowId, p: Kept) {
  const after = FLOWS[flow].after;
  return after === null || isDone(after, p);
}

/** Anyone who has played before: the title offers 繼續 instead of 開始. */
export function started(p: Kept & Pick<Progress, 'prologueSeen'>) {
  return p.prologueSeen || isDone(1, p) || p.photos.length > 0;
}

/**
 * Where 繼續 takes you: the first chapter not yet done (the last one once everything is done). A new player starts at
 * 前導, which leads into 第一章.
 */
export function resume(p: Kept & Pick<Progress, 'prologueSeen'>): FlowId {
  if (!started(p)) return 'prologue';
  return STORY.find(([c]) => !isDone(c, p))?.[1] ?? STORY[STORY.length - 1][1];
}

/** Where one play-through of a flow stands: which step, and what has been gathered. */
export class Journey {
  constructor(readonly flow: FlowId, readonly index = 0, readonly state: ChapterState = {}) {
    if (!FLOWS[flow].steps[index]) throw new Error(`${flow} has no step ${index}`);
  }

  static begin(flow: FlowId) {
    return new Journey(flow);
  }

  /** Straight to a step (tests and debugging), with whatever the earlier steps would have gathered. */
  static at(flow: FlowId, stepId: string, state: ChapterState = {}) {
    const i = FLOWS[flow].steps.findIndex((s) => s.id === stepId);
    if (i < 0) throw new Error(`${flow} has no step "${stepId}"`);
    return new Journey(flow, i, state);
  }

  get step(): Step {
    return FLOWS[this.flow].steps[this.index];
  }

  get chapter(): ChapterId | null {
    return FLOWS[this.flow].chapter;
  }

  /** The scene this step runs and its input. */
  enter(progress: Progress): { scene: StepScene; data: SceneInputs[StepScene] } {
    const step = this.step;
    return { scene: step.scene, data: step.input(this.state, progress) };
  }

  /** The step is over: fold in its result. At the end, the flow it leads into (from scratch), or null. */
  advance(result: ChapterState = {}): Journey | null {
    if (this.index + 1 >= FLOWS[this.flow].steps.length) {
      const then = FLOWS[this.flow].then;
      return then ? Journey.begin(then) : null;
    }
    return new Journey(this.flow, this.index + 1, { ...this.state, ...result });
  }
}
