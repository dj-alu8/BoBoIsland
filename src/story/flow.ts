// The chapter flow (see docs/adr/0001): every 章節 and 支線 as a table of 步驟, and the story rules about progress.
// Scenes never name their successor: they report what happened, and a Journey works out the next scene and the
// typed input it gets. Pure — no Phaser, no storage — so the whole story order is unit-testable.
import { CONFIG } from '../config';
import type { LayoutId } from '../drive/layouts';
import type { Photo, Spot } from '../storage';
import type { Snack } from './picnic';
import type { TripData } from './trip';

export type FlowId = 'chapter1' | 'chapter2' | 'forest';
export type ChapterId = 1 | 2;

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
}

type Empty = Record<string, never>;

/** The input each scene gets when a step starts it. */
export interface SceneInputs {
  Intro: Empty;
  Train: Empty;
  Intro2: Empty;
  Drive: { route: LayoutId; /** a side trip: no next step, the drive offers another go instead */ freeDrive: boolean };
  Picnic: { trip: TripData };
  Meet2: { trip: TripData };
  Photo: {
    chapter: ChapterId;
    title: string;
    /** which picture the polaroid shows */
    content: 'picnic' | 'gate';
    trip: TripData;
    spot: Spot;
    swatted: Snack | null;
    /** show both chapter photos side by side before the menu */
    pair: boolean;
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
  steps: Step[];
}

const tripOf = (s: ChapterState): TripData => s.trip ?? { fromRoadside: 0, fromCrates: 0, cookies: CONFIG.cookies };
const none = (): Empty => ({});

export const FLOWS: Record<FlowId, Flow> = {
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
          trip: tripOf(s), spot: s.spot ?? 'tree', swatted: s.swatted ?? null, pair: false, next: 'chapter2',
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
          chapter: 2, title: CONFIG.chapter2.photoTitle, content: 'gate',
          trip: tripOf(s), spot: 'tree', swatted: null, pair: !p.pairSeen, next: null,
        }),
      },
    ],
  },
  forest: {
    id: 'forest',
    chapter: null,
    after: null,
    steps: [{ id: 'drive', scene: 'Drive', input: () => ({ route: 'forest', freeDrive: true }) }],
  },
};

/** The latest photo that closed this chapter (older photos without a chapter count as chapter 1; 路邊照 never count). */
export function chapterPhoto(photos: Photo[], chapter: ChapterId): Photo | null {
  return photos.filter((p) => (p.chapter ?? 1) === chapter && p.kind !== 'roadside').at(-1) ?? null;
}

/** Where a photo was taken, as the album says it. */
export function photoPlace(p: Photo): string {
  if (p.kind === 'roadside') return '兜風路上';
  if (p.chapter === 2) return `${CONFIG.chapter2.schools.girl}校門口`;
  return p.spot === 'rock' ? '矮平台上' : '大樹下';
}

type Kept = Pick<Progress, 'photos' | 'done'>;

/** 完成: the chapter's closing photo was reached (or, on devices from before progress was kept, is in the album). */
export function isDone(chapter: ChapterId, p: Kept) {
  return p.done.includes(chapter) || chapterPhoto(p.photos, chapter) !== null;
}

/** Whether the title screen offers this flow. */
export function unlocked(flow: FlowId, p: Kept) {
  const after = FLOWS[flow].after;
  return after === null || isDone(after, p);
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

  /** The step is over: fold in its result. Null when the flow has no further step. */
  advance(result: ChapterState = {}): Journey | null {
    if (this.index + 1 >= FLOWS[this.flow].steps.length) return null;
    return new Journey(this.flow, this.index + 1, { ...this.state, ...result });
  }
}
