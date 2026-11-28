import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { report } from '../debug';
import { Storage, type Photo, type Spot } from '../storage';
import { ambientBubbles, button, goto, text } from '../ui';

export const PHOTO_W = 212;
export const PHOTO_H = 178;
const PIC_W = 200;
const PIC_H = 136;
const SURFACE = 118;

export function formatDate(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
}

export class PhotoScene extends Phaser.Scene {
  private strawberries = 0;
  private spot: Spot = 'tree';

  constructor() {
    super('Photo');
  }

  init(data: { strawberries?: number; spot?: Spot }) {
    this.strawberries = data.strawberries ?? 0;
    this.spot = data.spot ?? 'tree';
  }

  create() {
    report.scene = 'Photo';
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(0xfff0f4);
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
        const dataURL = (img as HTMLImageElement).src;
        const photo: Photo = {
          id: `${createdAt}-${Math.floor(Math.random() * 1e6)}`,
          dataURL,
          createdAt,
          strawberries: this.strawberries,
          cookies: CONFIG.cookies,
          spot: this.spot,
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
      text(this, x, 66, '紀念照\n存進相簿囉 ♥', 12).setOrigin(0.5);
    } else {
      this.registry.set('pendingPhoto', photo);
      text(this, x, 66, full ? `相簿滿了（${CONFIG.maxPhotos} 張）\n先去整理一下吧` : '這台裝置存不下了\n先去整理一下吧', 12).setOrigin(0.5);
    }
    if (CONFIG.dedication) text(this, x, 104, CONFIG.dedication, 12, '#c0607a').setOrigin(0.5).setWordWrapWidth(150, true);
    button(this, x, 150, saved ? '看相簿' : '去相簿整理', () => goto(this, 'Album'), { width: 110 });
    button(this, x, 184, '回小屋', () => goto(this, 'Title'), { width: 110 });
    this.input.keyboard?.once('keydown-ENTER', () => goto(this, 'Title'));
  }

  /** Draws the polaroid into a RenderTexture: background, mat, both cats and this trip's snacks. */
  private composePhoto(createdAt: number) {
    const pic = this.add.renderTexture(0, 0, PIC_W, PIC_H).setOrigin(0).setVisible(false);
    const img = (x: number, y: number, key: string, frame = 0, ox = 0.5, oy = 1) =>
      this.make.image({ x, y, key, frame, add: false }).setOrigin(ox, oy);

    if (this.spot === 'tree') {
      pic.draw(img(-150, -62, 'sky', 0, 0, 0));
      for (let x = 0; x < PIC_W; x += 16) pic.draw(img(x, SURFACE - 4, 'ground', 0, 0, 0));
      pic.draw(img(30, SURFACE + 2, 'big_tree'));
      pic.draw(img(184, SURFACE, 'flowers_top'));
    } else {
      pic.draw(img(-210, -46, 'sky', 0, 0, 0));
      pic.draw(img(108, SURFACE + 46, 'rock').setScale(1.9, 1));
      pic.draw(img(20, SURFACE - 1, 'flowers_top'));
    }
    pic.draw(img(112, SURFACE + 2, 'mat').setScale(1.5, 1));

    // snacks
    for (let i = 0; i < CONFIG.cookies; i++) pic.draw(img(90 + i * 8, SURFACE - 1, 'cookie'));
    if (this.strawberries > 12) {
      pic.draw(img(124, SURFACE - 1, 'basket'));
    } else {
      for (let i = 0; i < this.strawberries; i++) {
        const row = Math.floor(i / 4);
        pic.draw(img(118 + (i % 4) * 7 + (row % 2) * 3, SURFACE - 1 - row * 5, 'strawberry'));
      }
    }
    pic.draw(img(70, SURFACE, 'cat_mochi', 3));
    pic.draw(img(156, SURFACE, 'cat_douhua', 4).setFlipX(true));
    pic.draw(img(112, 18, 'heart'));

    const rt = this.add.renderTexture(0, 0, PHOTO_W, PHOTO_H);
    rt.fill(0xfffdf8);
    rt.fill(0xe9e0d6, 1, 5, 5, PIC_W + 2, PIC_H + 2);
    rt.draw(pic, 6, 6);
    // Text is positioned on whole pixels: a half-pixel offset makes 1px-wide glyphs such as「1」vanish.
    const t1 = this.make.text({ x: 0, y: 0, text: `草莓野餐・${formatDate(createdAt)}`, style: { fontFamily: FONT, fontSize: '12px', color: '#5a4650' }, add: false }).setOrigin(0);
    t1.setPosition(Math.round((PHOTO_W - t1.width) / 2), Math.round(150 - t1.height / 2));
    rt.draw(t1);
    rt.draw(img(78, 172, 'strawberry'));
    rt.draw(this.make.text({ x: 86, y: 160, text: `× ${this.strawberries}`, style: { fontFamily: FONT, fontSize: '12px', color: '#c94b5e' }, add: false }));
    rt.draw(img(122, 171, 'cookie'));
    rt.draw(this.make.text({ x: 130, y: 160, text: `× ${CONFIG.cookies}`, style: { fontFamily: FONT, fontSize: '12px', color: '#a8754f' }, add: false }));
    pic.destroy();
    return rt;
  }
}
