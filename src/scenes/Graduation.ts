// 第四章｜這次，一起走 — 「後來，我畢業了。」 台大's campus on graduation day: he stands in his gown in front of the
// hall, she is beside him with a bouquet. The player walks 沐沐 over to them, 摸摸 half a beat behind; once there, both
// turn to the camera and 「拍張照」 saves the chapter's photo. School, department, date and the spot are in
// CONFIG.chapter4.graduation (blank = not shown).
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls, isTouchDevice } from '../controls';
import { DEBUG, applySpeed, hooks, report, virtualInput, type LayoutItem } from '../debug';
import { PICNIC_TOUCH } from '../story/stage';
import { play } from '../story/play';
import { SpeechBubble, text } from '../ui';
import { card } from './pages';

const GROUND = 232;
const BOY_X = 336;
const GIRL_X = 362;
/** where 沐沐 stops, at their feet */
const ARRIVE = 300;
const WALK_SPEED = 64;
const HINT_STEPS = 36;
const F = { stand: 0, walkA: 1, walkB: 2, front: 12 };

export class GraduationScene extends Phaser.Scene {
  private done = false;
  private beat: 'card' | 'walk' | 'arrived' | 'ready' | 'photo' = 'card';
  private controls: Controls | null = null;
  private mumu!: Phaser.GameObjects.Sprite;
  private momo!: Phaser.GameObjects.Sprite;
  private boy!: Phaser.GameObjects.Sprite;
  private girl!: Phaser.GameObjects.Sprite;
  private bubble!: SpeechBubble;
  private shutter!: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.GameObject[] = [];
  private walkClock = 0;
  private walkedRight = 0;
  private said = 0;

  constructor() {
    super('Graduation');
  }

  create() {
    report.scene = 'Graduation';
    report.action = '';
    report.ch4.beat = 'graduation';
    applySpeed(this);
    this.done = false;
    this.beat = 'card';
    this.controls = null;
    this.hint = [];
    this.walkClock = this.walkedRight = this.said = 0;
    this.bubble = new SpeechBubble(this);
    this.events.on('update', () => this.bubble.update());
    this.campus();
    card(this, '', CONFIG.chapter4.graduation.line, 2000, () => this.at(400, () => this.startWalk()));
    this.cameras.main.fadeIn(300, 59, 47, 54);

    hooks.layout = () => {
      const items: LayoutItem[] = [];
      const add = (name: string, o: { getBounds: () => Phaser.Geom.Rectangle; visible?: boolean }) => {
        if (o.visible === false) return;
        const b = o.getBounds();
        items.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
      };
      add('him', this.boy); add('her', this.girl); add('沐沐', this.mumu);
      if (this.shutter.visible) add('拍照', this.shutter);
      return { items, buttons: this.controls?.visibleButtons() ?? [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); virtualInput.right = false; });
  }

  private campus() {
    const G = CONFIG.chapter4.graduation;
    this.add.image(0, 0, 'sky').setOrigin(0);
    // the campus, not the island: a lawn and two rows of trees where the sky meets the ground
    const g = this.add.graphics();
    g.fillStyle(0xcfe6c4, 1).fillRect(0, 128, 480, GROUND - 128);
    for (let x = -10; x < 500; x += 26) g.fillStyle(0xa9d39e, 1).fillCircle(x, 166 + (x % 3) * 3, 20);
    for (let x = 3; x < 500; x += 22) g.fillStyle(0x8cc183, 1).fillCircle(x, 196 + (x % 4) * 2, 16);
    this.add.image(352, GROUND + 2, 'campus_hall').setOrigin(0.5, 1);
    for (const [x, s] of [[200, 1], [244, 0.85], [452, 1]] as const) this.add.image(x, GROUND + 2, 'palm').setOrigin(0.5, 1).setScale(s);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);
    // the name on the hall
    const plateY = GROUND - 78;
    this.add.image(352, plateY, 'plate');
    text(this, 352, plateY, G.school, 12, '#5a4650').setOrigin(0.5);
    if (G.department) text(this, 352, plateY + 18, G.department, 12, '#fff3e0').setOrigin(0.5).setStroke('#5a4650', 3);
    // a few petals / confetti drifting
    for (let i = 0; i < 10; i++) {
      const p = this.add.rectangle(Phaser.Math.Between(0, 480), Phaser.Math.Between(-40, 120), 2, 2, i % 2 ? 0xffb7c9 : 0xfff3c0).setDepth(3);
      this.tweens.add({ targets: p, y: GROUND, x: p.x + 30, duration: Phaser.Math.Between(4000, 7000), repeat: -1, delay: i * 300 });
    }
    this.boy = this.add.sprite(BOY_X, GROUND, 'boy_grad', F.stand).setOrigin(0.5, 1).setDepth(5);
    this.girl = this.add.sprite(GIRL_X, GROUND, 'girl_work', F.stand).setOrigin(0.5, 1).setDepth(5).setFlipX(true);
    this.add.image(GIRL_X - 8, GROUND - 18, 'bouquet').setOrigin(0.5, 1).setDepth(6);
    this.tweens.add({ targets: [this.boy, this.girl], y: GROUND - 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.momo = this.add.sprite(-10, GROUND, 'cat_momo', 0).setOrigin(0.5, 1).setDepth(7);
    this.mumu = this.add.sprite(24, GROUND, 'cat_mumu', 0).setOrigin(0.5, 1).setDepth(8);

    this.shutter = this.add.text(240, 86, `📷 ${G.photoButton}`, { fontFamily: 'Cubic11, sans-serif', fontSize: '12px', color: '#ffffff', backgroundColor: '#5a4650', padding: { x: 10, y: 4 } })
      .setOrigin(0.5).setDepth(40).setVisible(false).setInteractive({ useHandCursor: true });
    this.shutter.on('pointerup', () => this.takePhoto());
  }

  private startWalk() {
    if (this.done) return;
    this.beat = 'walk';
    report.ch4.beat = 'walk';
    this.controls = new Controls(this, 'picnic');
    for (const a of ['jump', 'action', 'action2'] as const) this.controls.setVisible(a, false);
    const G = CONFIG.chapter4.graduation;
    const touch = isTouchDevice(this);
    const words = touch ? G.walkHint.touch : G.walkHint.keys;
    const label = text(this, 240, 40, words, 12, '#5a4650').setOrigin(0.5).setStroke('#ffffff', 3).setAlpha(0).setDepth(30);
    this.hint = [label];
    this.tweens.add({ targets: label, alpha: 1, duration: 300 });
    if (touch) {
      const btn = PICNIC_TOUCH.find((b) => b.action === 'right')!;
      const r = this.add.circle(btn.x, btn.y, btn.r + 4).setStrokeStyle(2, 0xff8fb1).setDepth(9001).setScrollFactor(0);
      this.tweens.add({ targets: r, scale: 1.18, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.hint.push(r);
    }
    report.ch4.hint = words;
  }

  update(_t: number, rawDelta: number) {
    if (this.done) return;
    this.controls?.update();
    if (this.beat === 'ready') {
      if (this.controls?.pressed('action')) this.takePhoto();
      return;
    }
    if (this.beat !== 'walk' || !this.controls) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    if (DEBUG.autopilot) virtualInput.right = true;
    const m = this.mumu;
    const dir = (this.controls.held('right') ? 1 : 0) - (this.controls.held('left') ? 1 : 0);
    this.walkClock += dt;
    if (dir) {
      const x0 = m.x;
      m.x = Phaser.Math.Clamp(m.x + dir * WALK_SPEED * dt, 14, ARRIVE);
      if (dir > 0) {
        this.walkedRight += m.x - x0;
        if (this.walkedRight >= HINT_STEPS) this.fadeHint();
      }
      m.setFlipX(dir < 0).setFrame(1 + (Math.floor(this.walkClock * 6) % 2));
    } else m.setFrame(0);
    const diff = m.x - 30 - this.momo.x;
    if (Math.abs(diff) > 2) {
      this.momo.x += Math.sign(diff) * Math.min(Math.abs(diff), WALK_SPEED * 0.9 * dt);
      this.momo.setFlipX(diff < 0).setFrame(1 + (Math.floor(this.walkClock * 5) % 2));
    } else this.momo.setFrame(0);
    report.ch4.mumuX = Math.round(m.x);
    // their own lines, if any were written in, as 沐沐 comes close
    const lines = CONFIG.chapter4.graduation.lines;
    if (this.said < lines.length && m.x >= 180 + this.said * 30) {
      const l = lines[this.said++];
      const who = l.who === 'boy' ? this.boy : this.girl;
      this.bubble.say({ x: who.x, y: who.y - 50 }, '', l.text, 1800, 0);
    }
    if (m.x >= ARRIVE) this.arrive();
  }

  private fadeHint() {
    if (!this.hint.length) return;
    const parts = this.hint;
    this.hint = [];
    report.ch4.hintGone = true;
    this.tweens.killTweensOf(parts);
    this.tweens.add({ targets: parts, alpha: 0, duration: 600, ease: 'Sine.Out', onComplete: () => parts.forEach((p) => p.destroy()) });
  }

  private arrive() {
    this.beat = 'arrived';
    report.ch4.beat = 'arrived';
    virtualInput.right = false;
    this.fadeHint();
    for (const a of ['left', 'right'] as const) this.controls?.setVisible(a, false);
    this.mumu.setFrame(4).setFlipX(false);
    this.momo.setFrame(3).setFlipX(false);
    sfx.meow(1.15);
    const G = CONFIG.chapter4.graduation;
    const cap = [G.caption, G.date].filter(Boolean).join('　');
    const t = text(this, 240, 60, cap, 12, '#5a4650').setOrigin(0.5).setStroke('#ffffff', 3).setAlpha(0).setDepth(30);
    this.tweens.add({ targets: t, alpha: 1, duration: 400 });
    this.at(900, () => {
      this.beat = 'ready';
      report.ch4.beat = 'ready';
      report.action = '拍照';
      this.boy.setFrame(F.front);
      this.girl.setFlipX(false).setFrame(F.front);
      this.shutter.setVisible(true);
      this.controls?.setLabel('action', '拍照');
      if (DEBUG.autopilot) this.at(1500, () => this.takePhoto());
    });
  }

  private takePhoto() {
    if (this.beat !== 'ready' || this.done) return;
    this.done = true;
    this.beat = 'photo';
    report.ch4.beat = 'photo';
    sfx.click();
    this.cameras.main.flash(220, 255, 255, 255);
    this.time.delayedCall(300, () => play.done(this));
  }

  private at(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => { if (!this.done) fn(); });
  }
}
