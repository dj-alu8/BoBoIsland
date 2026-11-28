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
  /** caption title (photos from before 序章 have none) */
  title?: string;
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
  tutorialDone(): boolean {
    return read<boolean>('tutorialDone', false);
  },
  setTutorialDone() {
    write('tutorialDone', true);
  },
};
