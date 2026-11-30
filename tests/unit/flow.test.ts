import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import type { Photo } from '../../src/storage';
import { FLOWS, Journey, chapterPhoto, isDone, photoPlace, unlocked, type FlowId, type Progress } from '../../src/story/flow';

const photo = (id: string, extra: Partial<Photo> = {}): Photo =>
  ({ id, dataURL: '', createdAt: 0, strawberries: 0, cookies: 0, spot: 'tree', ...extra });
const fresh: Progress = { photos: [], done: [], pairSeen: false };

/** Plays a flow through, every step reporting `result`, and lists the scenes it visits. */
function walk(flow: FlowId, progress = fresh, result = {}) {
  const seen: { scene: string; data: unknown }[] = [];
  let j: Journey | null = Journey.begin(flow);
  while (j) {
    seen.push(j.enter(progress));
    j = j.advance(result);
  }
  return seen;
}

describe('chapter routing', () => {
  it('序章 runs phone message → drive to 南商 → picnic → photo', () => {
    const s = walk('chapter1');
    expect(s.map((x) => x.scene)).toEqual(['Intro', 'Drive', 'Picnic', 'Photo']);
    expect(s[1].data).toEqual({ route: 'city', freeDrive: false });
  });

  it('第二章 runs train → phone message → drive to 北科 → meeting → photo', () => {
    const s = walk('chapter2');
    expect(s.map((x) => x.scene)).toEqual(['Train', 'Intro2', 'Drive', 'Meet2', 'Photo']);
    expect(s[2].data).toEqual({ route: 'taipei', freeDrive: false });
  });

  it('the forest 支線 is a single free drive', () => {
    expect(walk('forest')).toEqual([{ scene: 'Drive', data: { route: 'forest', freeDrive: true } }]);
  });

  it("what a step reports reaches later steps' input", () => {
    const trip = { fromRoadside: 2, fromCrates: 3, cookies: 4 };
    let j = Journey.begin('chapter1').advance()!.advance({ trip })!;
    expect(j.enter(fresh)).toEqual({ scene: 'Picnic', data: { trip } });
    j = j.advance({ spot: 'rock', swatted: 'cookie' })!;
    expect(j.enter(fresh).data).toMatchObject({ trip, spot: 'rock', swatted: 'cookie', chapter: 1, content: 'picnic' });
  });

  it('each chapter photo carries its own title, picture, and where to go on to', () => {
    const p1 = Journey.at('chapter1', 'photo').enter(fresh).data;
    const p2 = Journey.at('chapter2', 'photo').enter(fresh).data;
    expect(p1).toMatchObject({ title: CONFIG.story.photoTitle, content: 'picnic', next: 'chapter2', pair: false });
    expect(p2).toMatchObject({ title: CONFIG.chapter2.photoTitle, content: 'gate', next: null, chapter: 2 });
  });

  it('a step can be entered directly with stand-in state', () => {
    const j = Journey.at('chapter1', 'picnic', { trip: { fromRoadside: 1, fromCrates: 1, cookies: 3 } });
    expect(j.enter(fresh).data).toEqual({ trip: { fromRoadside: 1, fromCrates: 1, cookies: 3 } });
    expect(() => Journey.at('chapter1', 'nope')).toThrow();
  });

  it('every flow ends: the last step has no successor', () => {
    for (const f of Object.values(FLOWS)) expect(Journey.at(f.id, f.steps.at(-1)!.id).advance()).toBeNull();
  });
});

describe('完成 and first completion', () => {
  const kept = (photos: Photo[], done: (1 | 2)[] = []) => ({ photos, done });

  it("a chapter is done once its closing photo is reached, even if the album is emptied later", () => {
    expect(isDone(1, kept([]))).toBe(false);
    expect(isDone(1, kept([], [1]))).toBe(true);
    expect(isDone(2, kept([], [1]))).toBe(false);
  });

  it("devices from before progress was kept: the chapter's photo counts; a 路邊照 alone doesn't", () => {
    expect(isDone(1, kept([photo('a', { kind: 'roadside', chapter: 1 })]))).toBe(false);
    expect(isDone(1, kept([photo('b', { kind: 'meet', chapter: 1 })]))).toBe(true);
    expect(isDone(2, kept([photo('b', { kind: 'meet', chapter: 1 })]))).toBe(false);
  });

  it('photos from before chapters existed count as chapter 1', () => {
    expect(chapterPhoto([photo('old')], 1)?.id).toBe('old');
  });

  it("the chapter photo is the latest one that isn't a roadside snap", () => {
    const list = [photo('1', { chapter: 1 }), photo('2', { chapter: 2 }), photo('3', { chapter: 1 }), photo('4', { kind: 'roadside' })];
    expect(chapterPhoto(list, 1)?.id).toBe('3');
    expect(chapterPhoto(list, 2)?.id).toBe('2');
  });

  it('the album names where each photo was taken', () => {
    expect(photoPlace(photo('old'))).toBe('大樹下');
    expect(photoPlace(photo('a', { chapter: 1, kind: 'meet', spot: 'rock' }))).toBe('矮平台上');
    expect(photoPlace(photo('b', { chapter: 2, kind: 'meet' }))).toBe('北科校門口');
    expect(photoPlace(photo('c', { chapter: 2, kind: 'roadside' }))).toBe('兜風路上');
  });

  it('the title only offers 第二章 once 序章 is done', () => {
    expect(unlocked('chapter1', kept([]))).toBe(true);
    expect(unlocked('chapter2', kept([]))).toBe(false);
    expect(unlocked('chapter2', kept([photo('r', { kind: 'roadside' })]))).toBe(false);
    expect(unlocked('chapter2', kept([photo('m', { chapter: 1, kind: 'meet' })]))).toBe(true);
    expect(unlocked('chapter2', kept([], [1]))).toBe(true);
  });

  it('the two chapter photos are shown side by side only the first time 第二章 is finished', () => {
    const at = Journey.at('chapter2', 'photo');
    expect(at.enter({ photos: [], done: [], pairSeen: false }).data).toMatchObject({ pair: true });
    expect(at.enter({ photos: [], done: [], pairSeen: true }).data).toMatchObject({ pair: false });
  });
});
