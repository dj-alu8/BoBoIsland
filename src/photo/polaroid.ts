// The polaroid: one white frame for every photo in the game, whatever is in the picture.
// compose() draws a photo's content (the 國中 memory, a picnic, 忠孝新生站 4 號出口, a roadside snapshot) into the frame with its caption;
// loadTexture() brings a saved photo back as a texture. Scenes only place the result on screen.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { MAT_HALF, seating, snackSpread, type Snack } from '../story/picnic';
import type { Photo, Spot } from '../storage';

/** the whole polaroid */
export const PHOTO_W = 212;
export const PHOTO_H = 178;
/** the picture inside the white border */
const PIC_W = 200;
const PIC_H = 136;
/** where feet stand in the picture */
const SURFACE = 118;
const CX = PIC_W / 2;

/** What the picture shows. */
export type PhotoContent =
  /** 第一章 — the picnic: under the tree by the 南商 gate, or on the low rock by the sea */
  | { kind: 'picnic'; spot: Spot; strawberries: number; cookies: number; swatted: Snack | null }
  /** 第二章 — the two of them at 忠孝新生站 4 號出口, the old meeting place */
  | { kind: 'exit4' }
  /** a roadside snapshot: any texture, scaled to fill the picture */
  | { kind: 'snapshot'; key: string }
  /** 前導 — the 國中 memory: the two of them at the 國中 gate, and the cats who stepped into the photo */
  | { kind: 'memory' };

export function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The polaroid as a RenderTexture at (0, 0), origin centre: the picture, then `title・date` on the white border (and,
 * for the chapter photos, a second line). The caller places it, snapshots it, and destroys it when done.
 */
export function compose(scene: Phaser.Scene, content: PhotoContent, title: string, createdAt: number | null) {
  const pic = scene.add.renderTexture(0, 0, PIC_W, PIC_H).setOrigin(0).setVisible(false);
  const temp = PAINT[content.kind](scene, pic, content as never);

  const rt = scene.add.renderTexture(0, 0, PHOTO_W, PHOTO_H);
  rt.fill(0xfffdf8);
  rt.fill(0xe9e0d6, 1, 5, 5, PIC_W + 2, PIC_H + 2);
  rt.draw(pic, 6, 6);
  // Text sits on whole pixels: a half-pixel offset makes 1px-wide glyphs such as「1」vanish.
  const label = (x: number, y: number, s: string, color = '#5a4650') => {
    const t = textAt(scene, x, y, s, color);
    rt.draw(t);
    temp.push(t);
  };
  // the 國中 memory has no date: it was taken long before the game
  const caption = createdAt === null ? title : `${title}・${formatDate(createdAt)}`;
  if (content.kind === 'snapshot') label(PHOTO_W / 2, 158, caption);
  else label(PHOTO_W / 2, 150, caption);
  if (content.kind === 'picnic') {
    // what this trip brought along
    const small = (x: number, y: number, s: string, color: string) => {
      const t = scene.make.text({ x, y, text: s, style: { fontFamily: FONT, fontSize: '12px', color }, add: false });
      rt.draw(t);
      temp.push(t);
    };
    rt.draw(image(scene, 78, 172, 'strawberry'));
    small(86, 160, `× ${content.strawberries}`, '#c94b5e');
    rt.draw(image(scene, 122, 171, 'cookie'));
    small(130, 160, `× ${content.cookies}`, '#a8754f');
  }
  if (content.kind === 'exit4') label(PHOTO_W / 2, 166, `${CONFIG.cats.tabby} ♥ ${CONFIG.cats.mischief}`, '#c0607a');

  pic.destroy();
  temp.forEach((o) => o.destroy());
  return rt;
}

let memory: Photo | null = null;

/**
 * The 國中 memory as an album page: composed from CONFIG.prologue the first time it's asked for, then kept. It is
 * never stored — it is always the album's first page.
 */
export function memoryPhoto(scene: Phaser.Scene): Promise<Photo> {
  if (memory) return Promise.resolve(memory);
  return new Promise((resolve) => {
    const rt = compose(scene, { kind: 'memory' }, CONFIG.prologue.photoTitle, null).setVisible(false);
    rt.snapshot((img) => {
      rt.destroy();
      memory ??= {
        id: 'memory', dataURL: (img as HTMLImageElement).src, createdAt: 0, strawberries: 0, cookies: 0, spot: 'tree',
        title: CONFIG.prologue.photoTitle,
      };
      resolve(memory);
    });
  });
}

const pending = new Map<string, Promise<string>>();

/** A saved photo as a texture (decoded once, then shared by every scene); resolves to its texture key. */
export function loadTexture(scene: Phaser.Scene, photo: Photo): Promise<string> {
  const key = `photo-${photo.id}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  let p = pending.get(key);
  if (!p) {
    p = new Promise<string>((resolve) => {
      scene.textures.once(`addtexture-${key}`, () => {
        pending.delete(key);
        resolve(key);
      });
      scene.textures.addBase64(key, photo.dataURL);
    });
    pending.set(key, p);
  }
  return p;
}

// ------------------------------------------------------------------ painters, one per kind of photo

type Painter<C> = (scene: Phaser.Scene, pic: Phaser.GameObjects.RenderTexture, content: C) => { destroy(): void }[];

const image = (scene: Phaser.Scene, x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) =>
  scene.make.image({ x, y, key, frame, add: false }).setOrigin(ox, oy);

function textAt(scene: Phaser.Scene, x: number, y: number, s: string, color = '#5a4650') {
  const t = scene.make.text({ x: 0, y: 0, text: s, style: { fontFamily: FONT, fontSize: '12px', color }, add: false });
  return t.setPosition(Math.round(x - t.width / 2), Math.round(y - t.height / 2));
}

/**
 * The two of them (faces to the camera), both bags, 摸摸 squeezed in between, 沐沐 with its paw out, and the snacks
 * this trip actually brought. Under the tree the 南商 gate and name plate stand behind them; on the low rock it's the
 * sunset sea.
 */
const picnic: Painter<Extract<PhotoContent, { kind: 'picnic' }>> = (scene, pic, c) => {
  const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) => image(scene, x, y, key, frame, ox, oy);
  if (c.spot === 'tree') {
    pic.draw(img(-150, -70, 'sky_dusk', 0, 0, 0));
    pic.draw(img(CX, SURFACE - 16, 'school_bldg'));
    pic.draw(img(CX, SURFACE + 2, 'gate'));
    // the 南商 name plate on the gate beam, right behind them
    pic.draw(img(CX, 46, 'plate', 0, 0.5, 0.5));
    pic.draw(img(CX - 26, 46, 'emblem_tncvs', 0, 0.5, 0.5).setScale(0.8));
    pic.draw(textAt(scene, CX + 8, 46, CONFIG.story.schools.girl));
    for (let x = 0; x < PIC_W; x += 16) pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0));
    pic.draw(img(4, SURFACE + 2, 'big_tree'));
  } else {
    pic.draw(img(-230, -64, 'sky_dusk', 0, 0, 0));
    pic.draw(img(CX, SURFACE + 46, 'rock'));
  }
  // warm evening light pooled on the mat
  const glow = scene.make.graphics({}, false);
  glow.fillStyle(0xffb070, 0.18).fillEllipse(CX, SURFACE - 6, MAT_HALF * 2 + 40, 40);
  pic.draw(glow);
  pic.draw(img(CX, SURFACE + 2, 'mat').setScale((MAT_HALF * 2) / 66, 1));

  const s = seating(CX);
  pic.draw(img(s.boyBag, SURFACE + 1, 'bag_boy'));
  pic.draw(img(s.girlBag, SURFACE + 1, 'bag_girl'));
  pic.draw(img(s.boy - 3, SURFACE, 'boy', 9));
  pic.draw(img(s.girl + 3, SURFACE, 'girl', 9));
  pic.draw(img(s.momo, SURFACE, 'cat_momo', 3));
  pic.draw(img(s.mumu, SURFACE, 'cat_mumu', 9).setFlipX(true));

  const items = snackSpread(c.strawberries, c.cookies);
  const swatIndex = c.swatted ? items.map((i) => i.key).lastIndexOf(c.swatted) : -1;
  items.forEach((it, i) => pic.draw(img(CX + it.dx + (i === swatIndex ? 7 : 0), SURFACE + 3 + it.dy, it.key)));
  pic.draw(img(CX, 14, 'heart'));
  return [glow];
};

/**
 * 忠孝新生站 4 號出口: the glass entrance box with 捷運忠孝新生站 on its fascia and the tall sign column with a big ④,
 * the two of them standing side by side in front of it facing the camera, the kart parked at the kerb with 摸摸 just
 * peeking out, 沐沐 sitting at their feet. The ④ stands clear above their heads, so the photo alone says where it was.
 */
const exit4: Painter<Extract<PhotoContent, { kind: 'exit4' }>> = (scene, pic) => {
  const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) => image(scene, x, y, key, frame, ox, oy);
  const P = CONFIG.chapter2.meetPlace;
  const S = 0.85; // the exit, scaled to fit the picture
  const EX = 124; // its centre; the sign column is on its left
  const left = EX - 85 * S, top = SURFACE + 2 - 124 * S;
  const small = (x: number, y: number, s: string) => {
    const t = scene.make.text({ x: 0, y: 0, text: s, style: { fontFamily: FONT, fontSize: '10px', color: '#ffffff', align: 'center' }, add: false });
    t.setLineSpacing(-3);
    return t.setPosition(Math.round(x - t.width / 2), Math.round(y));
  };
  pic.draw(img(-120, -40, 'sky', 0, 0, 0));
  pic.draw(img(-150, SURFACE + 2, 'skyline', 0, 0, 1));
  for (let x = 0; x < PIC_W; x += 16) { pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0)); pic.draw(img(x, SURFACE + 12, 'ground', 1, 0, 0)); }
  pic.draw(img(EX, SURFACE + 2, 'mrt_exit').setScale(S));
  const names = [small(left + 17 * S, top + 32 * S, [...P.station].join('\n')), small(left + 100 * S, top + 27 * S, `捷運${P.station}站`)];
  names.forEach((t) => pic.draw(t));
  pic.draw(img(26, SURFACE + 2, 'kart_side', 3));
  const glow = scene.make.graphics({}, false);
  glow.fillStyle(0xfff2c4, 0.22).fillEllipse(CX + 24, SURFACE - 8, 110, 36);
  pic.draw(glow);
  pic.draw(img(CX + 12, SURFACE, 'boy', 12));
  pic.draw(img(CX + 36, SURFACE, 'girl', 12).setFlipX(true));
  pic.draw(img(CX + 62, SURFACE, 'cat_mumu', 4).setFlipX(true));
  pic.draw(img(CX - 52, 16, 'heart'));
  return [glow, ...names];
};

/**
 * The 國中 gate on a warm afternoon: the two of them in their uniforms facing each other, 沐沐 sitting at their feet
 * looking up and 摸摸 just behind, the cats who stepped into the photo. Slightly faded, like an old print.
 */
const memoryPic: Painter<Extract<PhotoContent, { kind: 'memory' }>> = (scene, pic) => {
  const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) => image(scene, x, y, key, frame, ox, oy);
  const C = CONFIG.prologue.campus;
  pic.draw(img(-150, -60, 'sky_dusk', 0, 0, 0));
  pic.draw(img(CX, SURFACE - 16, 'school_bldg').setTint(C.buildingTint));
  pic.draw(img(CX, SURFACE + 2, 'gate'));
  pic.draw(img(CX, 46, 'plate', 0, 0.5, 0.5));
  pic.draw(textAt(scene, CX, 46, C.school));
  for (let x = 0; x < PIC_W; x += 16) pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0));
  const glow = scene.make.graphics({}, false);
  glow.fillStyle(0xffc98a, 0.22).fillEllipse(CX + 10, SURFACE - 8, 120, 30);
  pic.draw(glow);
  pic.draw(img(CX - 2, SURFACE, 'boy_young', 0));
  pic.draw(img(CX + 26, SURFACE, 'girl_young', 0).setFlipX(true));
  pic.draw(img(CX - 34, SURFACE, 'cat_momo', 3));
  pic.draw(img(CX - 16, SURFACE, 'cat_mumu', 4));
  // the old print: a warm wash and soft corners
  const age = scene.make.graphics({}, false);
  age.fillStyle(0xf3d9a8, 0.22).fillRect(0, 0, PIC_W, PIC_H);
  age.fillStyle(0x8a6a50, 0.12).fillRect(0, 0, PIC_W, 6).fillRect(0, PIC_H - 6, PIC_W, 6);
  pic.draw(age);
  return [glow, age];
};

/** Whatever was on screen, scaled to fill the picture. */
const snapshot: Painter<Extract<PhotoContent, { kind: 'snapshot' }>> = (scene, pic, { key }) => {
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const s = Math.max(PIC_W / src.width, PIC_H / src.height);
  pic.draw(scene.make.image({ x: PIC_W / 2, y: PIC_H / 2, key, add: false }).setScale(s));
  return [];
};

const PAINT: { [K in PhotoContent['kind']]: Painter<Extract<PhotoContent, { kind: K }>> } = { picnic, exit4, snapshot, memory: memoryPic };
