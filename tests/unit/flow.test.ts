import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/config';
import type { Photo } from '../../src/storage';
import { FLOWS, Journey, chapterPhoto, isDone, photoPlace, resume, started, storyOrder, unlocked, type FlowId, type Progress } from '../../src/story/flow';

const photo = (id: string, extra: Partial<Photo> = {}): Photo =>
  ({ id, dataURL: '', createdAt: 0, strawberries: 0, cookies: 0, spot: 'tree', ...extra });
const fresh: Progress = { photos: [], done: [], pairSeen: false, prologueSeen: false };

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
  it('第一章 runs phone message → drive to 南商 → picnic → photo', () => {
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
    expect(p1).toMatchObject({ title: CONFIG.story.photoTitle, content: 'picnic', next: 'chapter2', pairWith: 'memory' });
    expect(p2).toMatchObject({ title: CONFIG.chapter2.photoTitle, content: 'exit4', next: 'chapter3', chapter: 2 });
    const p3 = Journey.at('chapter3', 'photo').enter(fresh).data;
    const p4 = Journey.at('chapter4', 'photo').enter(fresh).data;
    const p5 = Journey.at('ending', 'photo').enter(fresh).data;
    expect(p3).toMatchObject({ title: CONFIG.chapter3.photoTitle, content: 'distance', next: 'chapter4', chapter: 3, pairWith: null });
    expect(p4).toMatchObject({ title: CONFIG.chapter4.photoTitle, content: 'graduation', next: 'ending', chapter: 4, pairWith: null });
    expect(p5).toMatchObject({ title: CONFIG.ending.photoTitle, content: 'zhubei', next: 'travels', chapter: 5, pairWith: null });
    const p6 = Journey.at('travels', 'photo').enter(fresh).data;
    expect(p6).toMatchObject({ title: CONFIG.travels.photoTitle, content: 'travels', next: null, chapter: 6, pairWith: null });
  });

  it('第三章 is the 台北 | 捷克 spread; 第四章 the evening then graduation; 尾聲 the drive to 竹北', () => {
    expect(walk('chapter3').map((x) => x.scene)).toEqual(['LongDistance', 'Photo']);
    expect(walk('chapter4').map((x) => x.scene)).toEqual(['Evening', 'Graduation', 'Photo']);
    expect(walk('ending').map((x) => x.scene)).toEqual(['Zhubei', 'Photo']);
    expect(walk('travels').map((x) => x.scene)).toEqual(['Travels', 'Photo']);
  });

  it('a step can be entered directly with stand-in state', () => {
    const j = Journey.at('chapter1', 'picnic', { trip: { fromRoadside: 1, fromCrates: 1, cookies: 3 } });
    expect(j.enter(fresh).data).toEqual({ trip: { fromRoadside: 1, fromCrates: 1, cookies: 3 } });
    expect(() => Journey.at('chapter1', 'nope')).toThrow();
  });

  it('every flow ends: the last step has no successor, except 前導, which leads straight into 第一章 from scratch', () => {
    for (const f of Object.values(FLOWS)) {
      const next = Journey.at(f.id, f.steps.at(-1)!.id).advance({ spot: 'rock' });
      if (f.id === 'prologue') expect(next).toMatchObject({ flow: 'chapter1', index: 0, state: {} });
      else expect(next).toBeNull();
    }
  });

  it('前導 is the 國中 memory, then the whole of 第一章', () => {
    expect(walk('prologue').map((s) => s.scene)).toEqual(['Prologue', 'Intro', 'Drive', 'Picnic', 'Photo']);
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
    expect(photoPlace(photo('b', { chapter: 2, kind: 'meet' }))).toBe('北科校門口'); // saved before the move to 4 號出口
    expect(photoPlace(photo('e', { chapter: 2, kind: 'meet', place: 'exit4' }))).toBe('忠孝新生站 4 號出口');
    expect(photoPlace(photo('c', { chapter: 2, kind: 'roadside' }))).toBe('兜風路上');
    expect(photoPlace(photo('d', { chapter: 3, kind: 'meet', place: 'distance' }))).toBe(CONFIG.chapter3.place);
    expect(photoPlace(photo('g', { chapter: 4, kind: 'meet', place: 'graduation' }))).toBe(CONFIG.chapter4.graduation.spot || CONFIG.chapter4.graduation.school);
    expect(photoPlace(photo('z', { chapter: 5, kind: 'meet', place: 'zhubei' }))).toBe(CONFIG.ending.place);
    expect(photoPlace(photo('r5', { chapter: 5, kind: 'roadside' }))).toBe('兜風路上');
    expect(photoPlace(photo('t1', { chapter: 6, kind: 'trip', place: 'osaka' }))).toBe('日本・大阪城');
    expect(photoPlace(photo('t2', { chapter: 6, kind: 'meet', place: 'travels' }))).toBe(CONFIG.travels.place);
  });

  it("a stop's photo of 一起去過的地方 doesn't close the chapter; its closing photo does", () => {
    const stop = photo('s', { chapter: 6, kind: 'trip', place: 'busan' });
    expect(chapterPhoto([stop], 6)).toBeNull();
    expect(isDone(6, { photos: [stop], done: [] })).toBe(false);
    const closing = photo('c6', { chapter: 6, kind: 'meet', place: 'travels' });
    expect(chapterPhoto([stop, closing], 6)).toBe(closing);
  });

  it('each later chapter is offered once the one before it is done', () => {
    expect(unlocked('chapter3', kept([], [1]))).toBe(false);
    expect(unlocked('chapter3', kept([], [1, 2]))).toBe(true);
    expect(unlocked('chapter4', kept([], [1, 2]))).toBe(false);
    expect(unlocked('chapter4', kept([], [1, 2, 3]))).toBe(true);
    expect(unlocked('ending', kept([], [1, 2, 3]))).toBe(false);
    expect(unlocked('ending', kept([], [1, 2, 3, 4]))).toBe(true);
  });

  it('the title only offers 第二章 once 第一章 is done', () => {
    expect(unlocked('chapter1', kept([]))).toBe(true);
    expect(unlocked('chapter2', kept([]))).toBe(false);
    expect(unlocked('chapter2', kept([photo('r', { kind: 'roadside' })]))).toBe(false);
    expect(unlocked('chapter2', kept([photo('m', { chapter: 1, kind: 'meet' })]))).toBe(true);
    expect(unlocked('chapter2', kept([], [1]))).toBe(true);
  });

  it('the two chapter photos are shown side by side only the first time 第二章 is finished', () => {
    const at = Journey.at('chapter2', 'photo');
    expect(at.enter({ ...fresh, pairSeen: false }).data).toMatchObject({ pairWith: 'chapter1' });
    expect(at.enter({ ...fresh, pairSeen: true }).data).toMatchObject({ pairWith: null });
  });

  it("第一章's photo always lands on the page after the 國中 memory", () => {
    const at = Journey.at('chapter1', 'photo');
    expect(at.enter(fresh).data).toMatchObject({ pairWith: 'memory' });
    expect(at.enter({ ...fresh, prologueSeen: true, done: [1, 2], pairSeen: true }).data).toMatchObject({ pairWith: 'memory' });
  });
});

describe('開始 and 繼續', () => {
  it('a new player starts at 前導', () => {
    expect(started(fresh)).toBe(false);
    expect(resume(fresh)).toBe('prologue');
  });

  it('after 前導 (watched or skipped), 繼續 walks the chapters in order: 第一章 … 第四章, then 尾聲', () => {
    expect(resume({ ...fresh, prologueSeen: true })).toBe('chapter1');
    expect(resume({ ...fresh, prologueSeen: true, done: [1] })).toBe('chapter2');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2] })).toBe('chapter3');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2, 3] })).toBe('chapter4');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2, 3, 4] })).toBe('ending');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2, 3, 4, 5] })).toBe('travels');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2, 3, 4, 5, 6] })).toBe('travels');
    expect(unlocked('travels', { photos: [], done: [1, 2, 3, 4, 5] })).toBe(true);
  });

  it('a save that finished 第二章 goes on to 第三章, even with the album emptied', () => {
    // 第二章 finished before chapters were tracked: only the pair-seen flag is left
    expect(resume({ ...fresh, prologueSeen: true, pairSeen: true })).toBe('chapter3');
    expect(resume({ ...fresh, prologueSeen: true, done: [1, 2], photos: [] })).toBe('chapter3');
    expect(unlocked('chapter3', { photos: [], done: [1], pairSeen: true })).toBe(true);
  });

  it('players from before 前導 existed keep their place and are not sent back to it', () => {
    expect(resume({ ...fresh, done: [1] })).toBe('chapter2');
    expect(resume({ ...fresh, photos: [photo('r', { kind: 'roadside' })] })).toBe('chapter1');
    expect(started({ ...fresh, photos: [photo('r', { kind: 'roadside' })] })).toBe(true);
  });
});

describe('the album in story order', () => {
  it('later chapters follow on in story order', () => {
    const photos = [photo('e', { chapter: 5, createdAt: 1 }), photo('c3', { chapter: 3, createdAt: 9 }), photo('c4', { chapter: 4, createdAt: 2 }), photo('c2', { chapter: 2, createdAt: 50 })];
    expect(storyOrder(photos).map((p) => p.id)).toEqual(['c2', 'c3', 'c4', 'e']);
  });

  it('第一章 before 第二章, oldest first within each; old photos without a chapter count as 第一章', () => {
    const photos = [
      photo('c2', { chapter: 2, createdAt: 5 }),
      photo('c1b', { chapter: 1, createdAt: 9 }),
      photo('old', { createdAt: 1 }),
      photo('road', { chapter: 2, kind: 'roadside', createdAt: 3 }),
    ];
    expect(storyOrder(photos).map((p) => p.id)).toEqual(['old', 'c1b', 'road', 'c2']);
  });
});
