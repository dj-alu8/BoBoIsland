// Safe localStorage wrappers. Everything here must survive private mode / blocked storage.
const PREFIX = 'bubble-isle.';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export type Spot = 'tree' | 'rock';

export interface Photo {
  id: string;
  dataURL: string;
  createdAt: number;
  strawberries: number;
  cookies: number;
  spot: Spot;
  /** caption title (photos from before 第一章 have none) */
  title?: string;
  /** 1 = 放學後，南商見 (also older photos without this field), 2 = 下課了，北科見 */
  chapter?: 1 | 2;
  /** 'meet' = the chapter's own photo (default), 'roadside' = stopped along the way */
  kind?: 'meet' | 'roadside';
  /** 第二章's photo at 忠孝新生站 4 號出口; 第二章 photos without it were taken at the 北科 main gate */
  place?: 'exit4';
}

export const Storage = {
  photos(): Photo[] {
    return read<Photo[]>('photos', []);
  },
  /** Returns false when storage is full or unavailable. */
  addPhoto(p: Photo): boolean {
    const list = this.photos();
    list.push(p);
    return write('photos', list);
  },
  deletePhoto(id: string) {
    write('photos', this.photos().filter((p) => p.id !== id));
  },
  muted(): boolean {
    return read<boolean>('muted', false);
  },
  setMuted(m: boolean) {
    write('muted', m);
  },
  /** chapters whose closing photo was reached — kept apart from the photos, so emptying the album keeps them */
  chaptersDone(): (1 | 2)[] {
    return read<(1 | 2)[]>('chaptersDone', []);
  },
  markChapterDone(chapter: 1 | 2) {
    const done = this.chaptersDone();
    if (!done.includes(chapter)) write('chaptersDone', [...done, chapter]);
  },
  /** the two chapter photos have been shown side by side (named before chapters were tracked on their own) */
  chapter2Done(): boolean {
    return read<boolean>('chapter2Done', false);
  },
  setChapter2Done() {
    write('chapter2Done', true);
  },
  /** 前導 was played through (or skipped) once */
  prologueSeen(): boolean {
    return read<boolean>('prologueSeen', false);
  },
  setPrologueSeen() {
    write('prologueSeen', true);
  },
  tutorialDone(): boolean {
    return read<boolean>('tutorialDone', false);
  },
  setTutorialDone() {
    write('tutorialDone', true);
  },
};
