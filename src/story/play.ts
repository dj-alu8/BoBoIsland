// The Phaser side of the chapter flow: holds the journey being played and moves between scenes.
// Scenes call start / done; which scene comes next, and with what input, is the flow's business (story/flow.ts).
import type Phaser from 'phaser';
import { resetReport } from '../debug';
import { Storage } from '../storage';
import { goto } from '../ui';
import { Journey, type ChapterState, type FlowId, type Progress, type SceneInputs } from './flow';

let current: Journey | null = null;

function progress(): Progress {
  return { photos: Storage.photos(), done: Storage.chaptersDone(), pairSeen: Storage.chapter2Done(), prologueSeen: Storage.prologueSeen() };
}

/** A chapter starts: the test report starts over with it (a 支線 keeps the chapter's report). */
function fresh(journey: Journey) {
  if (journey.chapter) resetReport(journey.chapter);
}

function enter(scene: Phaser.Scene, journey: Journey, fade = true) {
  current = journey;
  const { scene: key, data } = journey.enter(progress());
  // reaching the closing photo completes the chapter, even if the album turns out to be full
  if (key === 'Photo' && journey.chapter) Storage.markChapterDone(journey.chapter);
  // the pair of chapter photos is shown once: from now on it counts as seen
  if (key === 'Photo' && (data as SceneInputs['Photo']).pairWith === 'chapter1') Storage.setChapter2Done();
  if (fade) goto(scene, key, data);
  else scene.scene.start(key, data);
}

export const play = {
  /** What this device remembers about the story (the title asks it which chapters to offer). */
  progress,

  /** Begin a chapter or side trip from its first step. */
  start(scene: Phaser.Scene, flow: FlowId) {
    const j = Journey.begin(flow);
    fresh(j);
    enter(scene, j);
  },

  /** The current step is over, with what it gathered; on to the next step, or back to the title when the flow ends. */
  done(scene: Phaser.Scene, result: ChapterState = {}) {
    const next = current?.advance(result) ?? null;
    // a flow that leads into a chapter (前導 → 第一章) starts that chapter afresh
    if (next && next.flow !== current?.flow) fresh(next);
    if (next) enter(scene, next);
    else {
      current = null;
      goto(scene, 'Title');
    }
  },

  /** Straight into a step, as if the earlier ones had gathered `state` (tests and debugging). */
  jump(scene: Phaser.Scene, flow: FlowId, step: string, state: ChapterState = {}) {
    const j = Journey.at(flow, step, state);
    fresh(j);
    enter(scene, j, false);
  },
};

const w = window as unknown as { __bubble?: Record<string, unknown>; __game?: Phaser.Game };
if (w.__bubble) {
  w.__bubble.jump = (flow: FlowId, step: string, state?: ChapterState) => {
    const scene = w.__game?.scene.getScenes(true)[0];
    if (scene) play.jump(scene, flow, step, state);
  };
}
