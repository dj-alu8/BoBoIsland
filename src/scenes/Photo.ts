// 第五幕｜留下合照 — the memory photo is composed from the same picnic data the scene just used:
// who sits where (seating), what's on the mat (snackSpread, incl. the snack 沐沐 swatted), the strawberries of this trip.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { report } from '../debug';
import { Storage, type Photo, type Spot } from '../storage';
import { chapterPhoto, type SceneInputs } from '../story/flow';
import { play } from '../story/play';
import type { Snack } from '../story/picnic';
import { Trip } from '../story/trip';
import { ambientBubbles, button, goto, text } from '../ui';
import { PHOTO_H, PHOTO_W, compose, loadTexture } from '../photo/polaroid';

export class PhotoScene extends Phaser.Scene {
  private trip!: Trip;
  private spot: Spot = 'tree';
  private swatted: Snack | null = null;
  private given!: SceneInputs['Photo'];

  constructor() {
    super('Photo');
  }

  init(data: SceneInputs['Photo']) {
    this.given = data;
    this.trip = Trip.from(data.trip, CONFIG.cookies);
    this.spot = data.spot;
    this.swatted = data.swatted;
  }

  create() {
    report.scene = 'Photo';
    this.add.image(0, 0, 'sky_dusk').setOrigin(0).setTint(0xfff4ee);
    ambientBubbles(this, 1);
    this.cameras.main.fadeIn(300, 255, 255, 255);

    const createdAt = Date.now();
    const content = this.given.content === 'gate'
      ? { kind: 'gate' as const }
      : { kind: 'picnic' as const, spot: this.spot, strawberries: this.trip.strawberries, cookies: this.trip.cookies, swatted: this.swatted };
    const rt = compose(this, content, this.given.title, createdAt);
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
          title: this.given.title,
          chapter: this.given.chapter,
          kind: 'meet',
        };
        this.afterSnapshot(photo, [rt, shadow]);
      });
    });
  }

  private afterSnapshot(photo: Photo, shown: Phaser.GameObjects.Components.Visible[]) {
    const first1 = chapterPhoto(Storage.photos(), 1);
    const full = Storage.photos().length >= CONFIG.maxPhotos;
    const saved = !full && Storage.addPhoto(photo);
    report.photo.saved = saved;
    report.photo.strawberries = photo.strawberries;
    report.photo.spot = photo.spot;
    // the first time chapter 2 is finished: the 南商 photo and the 北科 photo side by side
    if (this.given.pair) {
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
    Promise.all([first ? loadTexture(this, first) : Promise.resolve(null), loadTexture(this, second)]).then(([k1, k2]) => {
      place(k1, 122, -0.03, C.first);
      place(k2, 358, 0.025, C.second);
      layer.setAlpha(0);
      this.tweens.add({ targets: layer, alpha: 1, duration: 500 });
      report.photo.pairShown = true;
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
    // on to the next chapter (chapter 1 → the HSR ride north)
    const next = this.given.next;
    if (next) button(this, x, 116, CONFIG.chapter2.nextChapter, () => play.start(this, next), { width: 120, fill: 0xd6ecff });
    // secondary: take the cats for a free spin through the long forest loop
    button(this, x, 222, '再去兜風', () => play.start(this, 'forest'), { width: 90, fill: 0xe6f2dc });
    this.input.keyboard?.once('keydown-ENTER', () => goto(this, 'Title'));
  }
}
