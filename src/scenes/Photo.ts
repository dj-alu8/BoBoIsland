// 第五幕｜留下合照 — the memory photo is composed from the same picnic data the scene just used:
// who sits where (seating), what's on the mat (snackSpread, incl. the snack 沐沐 swatted), the strawberries of this trip.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { report } from '../debug';
import { Storage, latestChapter1Photo, type Photo, type Spot } from '../storage';
import { MAT_HALF, seating, snackSpread, type Snack } from '../story/picnic';
import { Trip, type TripData } from '../story/trip';
import { ambientBubbles, button, goto, text } from '../ui';

export const PHOTO_W = 212;
export const PHOTO_H = 178;
const PIC_W = 200;
const PIC_H = 136;
const SURFACE = 118;
const CX = PIC_W / 2;

/**
 * A roadside snapshot (any texture) as a polaroid: the picture fills the frame, the caption on the white border.
 * The caller destroys the returned RenderTexture after taking its snapshot.
 */
export function composePolaroid(scene: Phaser.Scene, key: string, caption: string) {
  const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
  const s = Math.max(PIC_W / src.width, PIC_H / src.height);
  const pic = scene.add.renderTexture(0, 0, PIC_W, PIC_H).setOrigin(0).setVisible(false);
  pic.draw(scene.make.image({ x: PIC_W / 2, y: PIC_H / 2, key, add: false }).setScale(s));
  const rt = scene.add.renderTexture(-1000, -1000, PHOTO_W, PHOTO_H).setOrigin(0).setScrollFactor(0);
  rt.fill(0xfffdf8);
  rt.fill(0xe9e0d6, 1, 5, 5, PIC_W + 2, PIC_H + 2);
  rt.draw(pic, 6, 6);
  const t = scene.make.text({ x: 0, y: 0, text: caption, style: { fontFamily: FONT, fontSize: '12px', color: '#5a4650' }, add: false });
  rt.draw(t, Math.round(PHOTO_W / 2 - t.width / 2), Math.round(158 - t.height / 2));
  pic.destroy();
  t.destroy();
  return rt;
}

export function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export class PhotoScene extends Phaser.Scene {
  private trip!: Trip;
  private spot: Spot = 'tree';
  private swatted: Snack | null = null;
  /** 1 = 放學後，南商見 (picnic photo), 2 = 下課了，北科見 (at the 北科 gate) */
  private chapter: 1 | 2 = 1;

  constructor() {
    super('Photo');
  }

  init(data: { trip?: Partial<TripData>; strawberries?: number; spot?: Spot; swatted?: Snack | null; chapter?: 1 | 2 }) {
    this.chapter = data.chapter ?? 1;
    this.trip = Trip.from(data.trip ?? { fromCrates: data.strawberries ?? 0 }, CONFIG.cookies);
    this.spot = data.spot ?? 'tree';
    this.swatted = data.swatted ?? null;
  }

  create() {
    report.scene = 'Photo';
    this.add.image(0, 0, 'sky_dusk').setOrigin(0).setTint(0xfff4ee);
    ambientBubbles(this, 1);
    this.cameras.main.fadeIn(300, 255, 255, 255);

    const createdAt = Date.now();
    const rt = this.chapter === 2 ? this.composePhoto2(createdAt) : this.composePhoto(createdAt);
    rt.setPosition(150, 132).setRotation(-0.035).setDepth(10);
    const shadow = this.add.rectangle(153, 136, PHOTO_W, PHOTO_H, 0x5a4650, 0.25).setRotation(-0.035).setDepth(9);
    rt.setScale(0.2).setAlpha(0);
    shadow.setScale(0.2).setAlpha(0);
    this.tweens.add({ targets: [rt, shadow], scale: 1, alpha: { from: 0, to: 1 }, duration: 500, ease: 'Back.Out' });

    this.time.delayedCall(120, () => {
      rt.snapshot((img) => {
        const photo: Photo = {
          id: `${createdAt}-${Math.floor(Math.random() * 1e6)}`,
          dataURL: (img as HTMLImageElement).src,
          createdAt,
          strawberries: this.trip.strawberries,
          cookies: this.trip.cookies,
          spot: this.spot,
          title: this.chapter === 2 ? CONFIG.chapter2.photoTitle : CONFIG.story.photoTitle,
          chapter: this.chapter,
          kind: 'meet',
        };
        this.afterSnapshot(photo, [rt, shadow]);
      });
    });
  }

  private afterSnapshot(photo: Photo, shown: Phaser.GameObjects.Components.Visible[]) {
    const first1 = latestChapter1Photo(Storage.photos());
    const full = Storage.photos().length >= CONFIG.maxPhotos;
    const saved = !full && Storage.addPhoto(photo);
    report.photoSaved = saved;
    report.photoStrawberries = photo.strawberries;
    report.spot = photo.spot;
    report.chapter = this.chapter;
    // the first time chapter 2 is finished: the 南商 photo and the 北科 photo side by side
    if (this.chapter === 2 && !Storage.chapter2Done()) {
      Storage.setChapter2Done();
      shown.forEach((o) => o.setVisible(false));
      this.showPair(first1, photo, () => {
        shown.forEach((o) => o.setVisible(true));
        this.afterPanel(photo, saved, full);
      });
      return;
    }
    this.afterPanel(photo, saved, full);
  }

  /** 放學了，南商見。 | 下課了，北科見。 — both photos next to each other, each with its line underneath. */
  private showPair(first: Photo | null, second: Photo, done: () => void) {
    const C = CONFIG.chapter2.pair;
    const layer = this.add.container(0, 0).setDepth(50);
    const place = (key: string | null, x: number, rot: number, caption: string) => {
      layer.add(this.add.rectangle(x + 3, 118, PHOTO_W, PHOTO_H, 0x5a4650, 0.22).setRotation(rot));
      if (key) layer.add(this.add.image(x, 114, key).setRotation(rot));
      else {
        layer.add(this.add.rectangle(x, 114, PHOTO_W, PHOTO_H, 0xfffdf8).setRotation(rot));
        layer.add(text(this, x, 104, '（第一章的合照）', 12, '#a8949f').setOrigin(0.5));
      }
      layer.add(text(this, x, 220, caption, 12).setOrigin(0.5).setStroke('#fff8ee', 3));
    };
    const load = (p: Photo, key: string) => new Promise<string>((resolve) => {
      if (this.textures.exists(key)) return resolve(key);
      this.textures.once(`addtexture-${key}`, () => resolve(key));
      this.textures.addBase64(key, p.dataURL);
    });
    Promise.all([first ? load(first, `pair-${first.id}`) : Promise.resolve(null), load(second, `pair-${second.id}`)]).then(([k1, k2]) => {
      place(k1, 122, -0.03, C.first);
      place(k2, 358, 0.025, C.second);
      layer.setAlpha(0);
      this.tweens.add({ targets: layer, alpha: 1, duration: 500 });
      report.pairShown = true;
      const go = () => { layer.destroy(); btn.destroy(); done(); };
      const btn = button(this, 240, 250, '繼續', go, { width: 80 });
      this.input.keyboard?.once('keydown-ENTER', go);
    });
  }

  private afterPanel(photo: Photo, saved: boolean, full: boolean) {
    const x = 372;
    if (saved) {
      sfx.chime();
      text(this, x, 66, '合照\n存進相簿囉 ♥', 12).setOrigin(0.5).setStroke('#fff8ee', 3);
    } else {
      this.registry.set('pendingPhoto', photo);
      text(this, x, 66, full ? `相簿滿了（${CONFIG.maxPhotos} 張）\n先去整理一下吧` : '這台裝置存不下了\n先去整理一下吧', 12).setOrigin(0.5).setStroke('#fff8ee', 3);
    }
    if (CONFIG.dedication) text(this, x, 104, CONFIG.dedication, 12, '#c0607a').setOrigin(0.5).setWordWrapWidth(150, true).setStroke('#fff8ee', 3);
    button(this, x, 150, saved ? '看相簿' : '去相簿整理', () => goto(this, 'Album'), { width: 110 });
    button(this, x, 184, '回到標題', () => goto(this, 'Title'), { width: 110 });
    // chapter 1 → on to chapter 2 (the HSR ride north)
    if (this.chapter === 1) button(this, x, 116, CONFIG.chapter2.nextChapter, () => goto(this, 'Train'), { width: 120, fill: 0xd6ecff });
    // secondary: take the cats for a free spin through the long forest loop
    button(this, x, 222, '再去兜風', () => goto(this, 'Drive', { layout: 'forest' }), { width: 90, fill: 0xe6f2dc });
    this.input.keyboard?.once('keydown-ENTER', () => goto(this, 'Title'));
  }

  /**
   * Chapter 2's photo at the 北科 main gate: the name tower and the tower block behind, the two of them standing
   * side by side facing the camera, the kart parked beside them with 摸摸 just peeking out, 沐沐 sitting in front.
   */
  private composePhoto2(createdAt: number) {
    const pic = this.add.renderTexture(0, 0, PIC_W, PIC_H).setOrigin(0).setVisible(false);
    const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) =>
      this.make.image({ x, y, key, frame, add: false }).setOrigin(ox, oy);
    pic.draw(img(-120, -40, 'sky', 0, 0, 0));
    pic.draw(img(-150, SURFACE + 2, 'skyline', 0, 0, 1));
    pic.draw(img(170, SURFACE - 2, 'ntut_bldg').setScale(0.75));
    pic.draw(img(62, SURFACE + 2, 'ntut_gate').setScale(0.75));
    for (let x = 0; x < PIC_W; x += 16) { pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0)); pic.draw(img(x, SURFACE + 12, 'ground', 1, 0, 0)); }
    pic.draw(img(28, SURFACE + 2, 'kart_side', 3));
    const glow = this.make.graphics({}, false);
    glow.fillStyle(0xfff2c4, 0.22).fillEllipse(CX + 10, SURFACE - 8, 120, 36);
    pic.draw(glow);
    pic.draw(img(CX - 2, SURFACE, 'boy', 12));
    pic.draw(img(CX + 22, SURFACE, 'girl', 12).setFlipX(true));
    pic.draw(img(CX + 48, SURFACE, 'cat_mumu', 4).setFlipX(true));
    pic.draw(img(CX + 10, 14, 'heart'));

    const rt = this.add.renderTexture(0, 0, PHOTO_W, PHOTO_H);
    rt.fill(0xfffdf8);
    rt.fill(0xe9e0d6, 1, 5, 5, PIC_W + 2, PIC_H + 2);
    rt.draw(pic, 6, 6);
    const label = (y: number, s: string, color = '#5a4650') => {
      const t = this.make.text({ x: 0, y: 0, text: s, style: { fontFamily: FONT, fontSize: '12px', color }, add: false });
      rt.draw(t, Math.round(PHOTO_W / 2 - t.width / 2), Math.round(y - t.height / 2));
      t.destroy();
    };
    label(150, `${CONFIG.chapter2.photoTitle}・${formatDate(createdAt)}`);
    label(166, `${CONFIG.cats.tabby} ♥ ${CONFIG.cats.mischief}`, '#c0607a');
    pic.destroy();
    glow.destroy();
    return rt;
  }

  /**
   * Draws the polaroid into a RenderTexture: the two of them (faces to the camera), both bags, 摸摸 squeezed in
   * between, 沐沐 with its paw out, and the snacks this trip actually brought. Under the tree the 南商 gate and name
   * plate stand behind them; on the low rock it's the sunset sea.
   */
  private composePhoto(createdAt: number) {
    const pic = this.add.renderTexture(0, 0, PIC_W, PIC_H).setOrigin(0).setVisible(false);
    const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) =>
      this.make.image({ x, y, key, frame, add: false }).setOrigin(ox, oy);
    const label = (x: number, y: number, s: string, color = '#5a4650') => {
      const t = this.make.text({ x: 0, y: 0, text: s, style: { fontFamily: FONT, fontSize: '12px', color }, add: false });
      t.setPosition(Math.round(x - t.width / 2), Math.round(y - t.height / 2));
      return t;
    };

    if (this.spot === 'tree') {
      pic.draw(img(-150, -70, 'sky_dusk', 0, 0, 0));
      pic.draw(img(CX, SURFACE - 16, 'school_bldg'));
      pic.draw(img(CX, SURFACE + 2, 'gate'));
      // the 南商 name plate on the gate beam, right behind them
      pic.draw(img(CX, 46, 'plate', 0, 0.5, 0.5));
      pic.draw(img(CX - 26, 46, 'emblem_tncvs', 0, 0.5, 0.5).setScale(0.8));
      pic.draw(label(CX + 8, 46, CONFIG.story.schools.girl));
      for (let x = 0; x < PIC_W; x += 16) pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0));
      pic.draw(img(4, SURFACE + 2, 'big_tree'));
    } else {
      pic.draw(img(-230, -64, 'sky_dusk', 0, 0, 0));
      pic.draw(img(CX, SURFACE + 46, 'rock'));
    }
    // warm evening light pooled on the mat
    const glow = this.make.graphics({}, false);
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

    const items = snackSpread(this.trip.strawberries, this.trip.cookies);
    const swatIndex = this.swatted ? items.map((i) => i.key).lastIndexOf(this.swatted) : -1;
    items.forEach((it, i) => pic.draw(img(CX + it.dx + (i === swatIndex ? 7 : 0), SURFACE + 3 + it.dy, it.key)));
    pic.draw(img(CX, 14, 'heart'));

    const rt = this.add.renderTexture(0, 0, PHOTO_W, PHOTO_H);
    rt.fill(0xfffdf8);
    rt.fill(0xe9e0d6, 1, 5, 5, PIC_W + 2, PIC_H + 2);
    rt.draw(pic, 6, 6);
    // Text sits on whole pixels: a half-pixel offset makes 1px-wide glyphs such as「1」vanish.
    rt.draw(label(PHOTO_W / 2, 150, `${CONFIG.story.photoTitle}・${formatDate(createdAt)}`));
    rt.draw(img(78, 172, 'strawberry'));
    rt.draw(this.make.text({ x: 86, y: 160, text: `× ${this.trip.strawberries}`, style: { fontFamily: FONT, fontSize: '12px', color: '#c94b5e' }, add: false }));
    rt.draw(img(122, 171, 'cookie'));
    rt.draw(this.make.text({ x: 130, y: 160, text: `× ${this.trip.cookies}`, style: { fontFamily: FONT, fontSize: '12px', color: '#a8754f' }, add: false }));
    pic.destroy();
    glow.destroy();
    return rt;
  }
}
