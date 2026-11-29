// 第二章・高鐵過場 — about ten seconds, skippable.
// The 南商 photo shrinks and the camera pulls back: it is in his hands, on a northbound high-speed train.
// 摸摸 dozes against his bag, 沐沐 watches its reflection in the window. The arrival chime, a fade, and the card
// 「後來，在台北的某個下課午後……」 lead into chapter 2.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { applySpeed, report, resetReport } from '../debug';
import { Storage } from '../storage';
import { chapterPhoto } from '../story/flow';
import { play } from '../story/play';
import { text } from '../ui';

const WIN_Y = 46; // top of the window holes in hsr_wall
const FLOOR = 262;

export class TrainScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super('Train');
  }

  create() {
    resetReport();
    report.scene = 'Train';
    report.chapter = 2;
    report.trainBeat = 'photo';
    applySpeed(this);
    this.done = false;
    const C = CONFIG.chapter2;

    // the view out of the window, sliding past behind the carriage wall
    const sky = this.add.rectangle(240, 100, 480, 140, 0xbfe3f2);
    const view = this.add.tileSprite(0, WIN_Y - 6, 480, 120, 'hsr_view').setOrigin(0);
    this.events.on('update', (_t: number, dt: number) => { view.tilePositionX += dt * 0.32; });
    const wall = this.add.image(0, 0, 'hsr_wall').setOrigin(0);
    const lower = this.add.rectangle(240, 216, 480, 108, 0xcfc8be);
    const floor = this.add.rectangle(240, FLOOR + 4, 480, 16, 0x9d968d);
    // the LED board over the windows
    const led = this.add.rectangle(240, 30, 200, 14, 0x2b2730).setStrokeStyle(1, 0x5a4650);
    const ledText = this.add.text(240, 30, '', { fontFamily: FONT, fontSize: '12px', color: '#ffb84d' }).setOrigin(0.5);

    // the window seat: him, holding the photo; 摸摸 asleep against his bag on the next seat; 沐沐 at the window
    const seat = this.add.image(250, FLOOR - 2, 'hsr_seat').setOrigin(0.5, 1);
    const boy = this.add.sprite(222, FLOOR - 28, 'boy', 10).setOrigin(0.5, 1);
    const bag = this.add.image(282, FLOOR - 30, 'bag_boy').setOrigin(0.5, 1).setScale(1.4);
    const momo = this.add.sprite(272, FLOOR - 30, 'cat_momo', 3).setOrigin(0.5, 1).setRotation(0.18);
    const zz = text(this, 286, FLOOR - 62, 'z z', 12, '#8a7f8a').setAlpha(0);
    this.tweens.add({ targets: zz, alpha: { from: 0, to: 1 }, y: '-=6', duration: 1200, repeat: -1 });
    // 沐沐 on the seat back by the window, nose to the glass; its faint reflection in the window
    const mumu = this.add.sprite(186, 152, 'cat_mumu', 4).setOrigin(0.5, 1).setFlipX(true);
    const ghost = this.add.sprite(170, 150, 'cat_mumu', 4).setOrigin(0.5, 1).setAlpha(0.28).setTint(0xdfefff);
    // everything in the carriage lives in one container, so the pull-back scales the room, not the camera
    // (the 略過 button stays put)
    const room = this.add.container(0, 0, [sky, view, wall, lower, floor, led, ledText, seat, boy, bag, momo, zz, mumu, ghost]);

    // the 南商 photo, full size at first — the latest one from the album (or a plain card if there is none)
    const p1 = chapterPhoto(Storage.photos(), 1);
    const holder = this.add.container(240, 128).setDepth(30);
    const white = this.add.rectangle(240, 135, 480, 270, 0xfff8ee).setDepth(29);
    const showPhoto = (key: string | null) => {
      holder.add(this.add.rectangle(3, 4, 212, 178, 0x5a4650, 0.25));
      if (key) holder.add(this.add.image(0, 0, key));
      else holder.add([this.add.rectangle(0, 0, 212, 178, 0xfffdf8), text(this, 0, 52, CONFIG.story.photoTitle, 12).setOrigin(0.5)]);
    };
    if (p1) {
      const key = `train-${p1.id}`;
      if (this.textures.exists(key)) showPhoto(key);
      else { this.textures.once(`addtexture-${key}`, () => showPhoto(key)); this.textures.addBase64(key, p1.dataURL); }
    } else showPhoto(null);

    const skip = this.add.text(440, 18, '略過 ▶▶', {
      fontFamily: FONT, fontSize: '12px', color: '#5a4650', backgroundColor: '#fff8eecc', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(60).setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish('skipped'));
    for (const k of ['keydown-ESC', 'keydown-ENTER', 'keydown-SPACE']) this.input.keyboard?.once(k, () => this.finish('skipped'));

    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    const cam = this.cameras.main;
    cam.fadeIn(300, 255, 248, 238);
    // the photo shrinks into his hands while the camera pulls back and the carriage appears
    at(900, () => {
      report.trainBeat = 'pullback';
      this.tweens.add({ targets: holder, x: boy.x, y: boy.y - 12, scale: 0.05, duration: 2200, ease: 'Sine.InOut', onComplete: () => holder.setVisible(false) });
      this.tweens.add({ targets: white, alpha: 0, duration: 1500, delay: 400 });
      const z = 1.6;
      room.setScale(z).setPosition(240 - boy.x * z, 135 - (boy.y - 30) * z);
      this.tweens.add({ targets: room, scale: 1, x: 0, y: 0, duration: 2600, ease: 'Sine.InOut' });
    });
    at(3600, () => { report.trainBeat = 'seat'; });
    // 沐沐 leans closer to the glass; the reflection leans too
    at(4600, () => {
      report.trainBeat = 'window';
      this.tweens.add({ targets: [mumu, ghost], x: '-=4', duration: 500, yoyo: true, hold: 600 });
    });
    // the arrival chime and the board
    at(6400, () => {
      report.trainBeat = 'arrival';
      sfx.chime();
      this.time.delayedCall(260, () => sfx.chime());
      ledText.setText(C.train.board);
      this.tweens.add({ targets: ledText, alpha: 0.4, duration: 300, yoyo: true, repeat: 3 });
    });
    at(8200, () => cam.fadeOut(700, 59, 47, 54));
    // the card
    at(9000, () => {
      report.trainBeat = 'card';
      room.setVisible(false);
      cam.resetFX();
      this.add.rectangle(240, 135, 480, 270, 0x3b2f36).setScrollFactor(0).setDepth(70);
      const t = text(this, 240, 135, C.train.after, 12, '#fff3e0').setOrigin(0.5).setScrollFactor(0).setDepth(71).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 500 });
    });
    at(11200, () => this.finish('watched'));
  }

  private finish(how: 'skipped' | 'watched') {
    if (this.done) return;
    this.done = true;
    report.trainBeat = how === 'skipped' ? 'skipped' : 'done';
    sfx.unlock();
    play.done(this);
  }
}
