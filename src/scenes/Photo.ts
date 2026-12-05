// 第五幕｜留下合照 — the memory photo is composed from the same picnic data the scene just used:
// who sits where (seating), what's on the mat (snackSpread, incl. the snack 沐沐 swatted), the strawberries of this trip.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { report } from '../debug';
import { Storage, type Photo, type Spot } from '../storage';
import { NEXT_LABEL, chapterPhoto, type SceneInputs } from '../story/flow';
import { play } from '../story/play';
import type { Snack } from '../story/picnic';
import { Trip } from '../story/trip';
import { ambientBubbles, button, goto, text } from '../ui';
import { PHOTO_H, PHOTO_W, compose, loadTexture, memoryPhoto } from '../photo/polaroid';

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
    const kind = this.given.content;
    const content = kind === 'picnic'
      ? { kind: 'picnic' as const, spot: this.spot, strawberries: this.trip.strawberries, cookies: this.trip.cookies, swatted: this.swatted }
      : { kind };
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
          ...(kind !== 'picnic' ? { place: kind } : {}),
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
    // the photo lands on its page of the album: 第一章's after the 國中 memory, 第二章's (the first time) after 第一章's
    const pairWith = this.given.pairWith;
    if (pairWith) {
      shown.forEach((o) => o.setVisible(false));
      const left = pairWith === 'memory' ? memoryPhoto(this) : Promise.resolve(first1);
      const lines = pairWith === 'memory'
        ? CONFIG.prologue.spread
        : { memory: CONFIG.chapter2.pair.first, chapter1: CONFIG.chapter2.pair.second };
      this.showSpread(left, photo, lines.memory, lines.chapter1, () => {
        shown.forEach((o) => o.setVisible(true));
        this.afterPanel(photo, saved, full);
      });
      return;
    }
    this.afterPanel(photo, saved, full);
  }

  /**
   * The album lying open: the earlier page on the left, and the new photo dropping onto the right-hand page — each with
   * its line underneath (國中，那時候就認識了。| 放學了，南商見。 or 放學了，南商見。| 下課了，北科見。).
   */
  private showSpread(firstP: Promise<Photo | null>, second: Photo, leftLine: string, rightLine: string, done: () => void) {
    const layer = this.add.container(0, 0).setDepth(50);
    // the open album: two cream pages and the spine
    const book = this.add.graphics();
    book.fillStyle(0x5a4650, 0.25).fillRoundedRect(10, 10, 464, 236, 10);
    book.fillStyle(0xb98d6b, 1).fillRoundedRect(6, 6, 468, 234, 10);
    book.fillStyle(0xfff6e6, 1).fillRoundedRect(12, 10, 226, 226, 6).fillRoundedRect(242, 10, 226, 226, 6);
    book.fillStyle(0xe9dcc6, 1).fillRect(234, 10, 12, 226);
    layer.add(book);
    const place = (key: string | null, x: number, rot: number, caption: string) => {
      const parts: Phaser.GameObjects.GameObject[] = [this.add.rectangle(x + 3, 118, PHOTO_W, PHOTO_H, 0x5a4650, 0.22).setRotation(rot)];
      if (key) parts.push(this.add.image(x, 114, key).setRotation(rot));
      else {
        parts.push(this.add.rectangle(x, 114, PHOTO_W, PHOTO_H, 0xfffdf8).setRotation(rot));
        parts.push(text(this, x, 104, '（第一章的合照）', 12, '#a8949f').setOrigin(0.5));
      }
      parts.push(text(this, x, 220, caption, 12).setOrigin(0.5).setStroke('#fff8ee', 3));
      const c = this.add.container(0, 0, parts);
      layer.add(c);
      return c;
    };
    Promise.all([firstP.then((p) => (p ? loadTexture(this, p) : null)), loadTexture(this, second)]).then(([k1, k2]) => {
      place(k1, 125, -0.03, leftLine);
      const right = place(k2, 355, 0.025, rightLine);
      layer.setAlpha(0);
      this.tweens.add({ targets: layer, alpha: 1, duration: 400 });
      // the new photo drops onto its page
      right.y = -40;
      right.alpha = 0;
      this.tweens.add({ targets: right, y: 0, alpha: 1, delay: 350, duration: 450, ease: 'Back.Out' });
      this.time.delayedCall(500, () => sfx.pop());
      report.photo.pairShown = true;
      report.photo.pairWith = this.given.pairWith ?? '';
      const go = () => { layer.destroy(); btn.destroy(); done(); };
      const btn = button(this, 240, 252, '繼續', go, { width: 80 });
      btn.setDepth(60);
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
    // on to the next chapter (第一章 → the HSR ride north, 第二章 → 等妳回來, …)
    const next = this.given.next;
    if (next) button(this, x, 116, NEXT_LABEL[next] ?? '下一章', () => play.start(this, next), { width: 140, fill: 0xd6ecff });
    // secondary: take the cats for a free spin through the long forest loop
    button(this, x, 222, '再去兜風', () => play.start(this, 'forest'), { width: 90, fill: 0xe6f2dc });
    this.input.keyboard?.once('keydown-ENTER', () => goto(this, 'Title'));
  }
}
