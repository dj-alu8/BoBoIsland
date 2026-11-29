// 第五幕｜留下合照 — the memory photo is composed from the same picnic data the scene just used:
// who sits where (seating), what's on the mat (snackSpread, incl. the snack 沐沐 swatted), the strawberries of this trip.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { report } from '../debug';
import { Storage, type Photo, type Spot } from '../storage';
import { MAT_HALF, seating, snackSpread, type Snack } from '../story/picnic';
import { Trip, type TripData } from '../story/trip';
import { ambientBubbles, button, goto, text } from '../ui';

export const PHOTO_W = 212;
export const PHOTO_H = 178;
const PIC_W = 200;
const PIC_H = 136;
const SURFACE = 118;
const CX = PIC_W / 2;

export function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export class PhotoScene extends Phaser.Scene {
  private trip!: Trip;
  private spot: Spot = 'tree';
  private swatted: Snack | null = null;

  constructor() {
    super('Photo');
  }

  init(data: { trip?: Partial<TripData>; strawberries?: number; spot?: Spot; swatted?: Snack | null }) {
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
    const rt = this.composePhoto(createdAt);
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
          title: CONFIG.story.photoTitle,
        };
        this.afterSnapshot(photo);
      });
    });
  }

  private afterSnapshot(photo: Photo) {
    const full = Storage.photos().length >= CONFIG.maxPhotos;
    const saved = !full && Storage.addPhoto(photo);
    report.photoSaved = saved;
    report.photoStrawberries = photo.strawberries;
    report.spot = photo.spot;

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
    // secondary: take the cats for a free spin through the long forest loop
    button(this, x, 222, '再去兜風', () => goto(this, 'Drive', { layout: 'forest' }), { width: 90, fill: 0xe6f2dc });
    this.input.keyboard?.once('keydown-ENTER', () => goto(this, 'Title'));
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
