// 前導｜原來，你們那時候就認識了 — skippable, about twenty seconds, then straight on into 第一章.
// Home: 摸摸 asleep on the old album, 沐沐 paws out a page marked 「國中」. A tap on it: the school bell, and the cats
// step into the photo. 沐沐 walks (player-controlled) up to the two of them in their 國中 uniforms; the moment freezes
// into a photo, the album turns a few pages to 南一中 | 南商, and the camera pushes into the left page — 第一章 begins.
// Everything that will become the real story (the school, uniforms, lines) lives in CONFIG.prologue.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { Controls, isTouchDevice } from '../controls';
import { DEBUG, applySpeed, report, virtualInput } from '../debug';
import { PHOTO_H, PHOTO_W, loadTexture, memoryPhoto } from '../photo/polaroid';
import { Storage } from '../storage';
import { PICNIC_TOUCH } from '../story/stage';
import { play } from '../story/play';
import { SpeechBubble, text } from '../ui';

const GROUND = 232;
/** where 沐沐 stops, beside the two of them */
const ARRIVE = 318;
const WALK_SPEED = 64;
/** how far right 沐沐 walks on her own before the walk hint fades */
const HINT_STEPS = 36;

type Beat = 'card' | 'home' | 'tap' | 'inside' | 'walk' | 'arrived' | 'freeze' | 'flip' | 'highschool';

export class PrologueScene extends Phaser.Scene {
  private done = false;
  private beat: Beat = 'card';
  private bubble!: SpeechBubble;
  private controls: Controls | null = null;
  private mumu: Phaser.GameObjects.Sprite | null = null;
  private momo: Phaser.GameObjects.Sprite | null = null;
  private walkClock = 0;
  /** the walk hint (and, on touch, the ring round the ▶ button) while it's up */
  private hint: Phaser.GameObjects.GameObject[] = [];
  private walkedRight = 0;

  constructor() {
    super('Prologue');
  }

  create() {
    report.scene = 'Prologue';
    report.prologue = { how: '', beat: '', mumuX: 0, hint: '', hintGone: false };
    applySpeed(this);
    this.done = false;
    this.controls = null;
    this.mumu = this.momo = null;
    this.hint = [];
    this.walkedRight = 0;
    this.bubble = new SpeechBubble(this);
    this.events.on('update', () => this.bubble.update());
    memoryPhoto(this); // start composing the frozen moment early

    const skip = this.add.text(440, 18, '略過 ▶▶', {
      fontFamily: FONT, fontSize: '12px', color: '#5a4650', backgroundColor: '#fff8eecc', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(100).setScrollFactor(0).setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish('skipped'));
    this.input.keyboard?.on('keydown-ESC', () => this.finish('skipped'));

    // title card
    this.setBeat('card');
    const card = this.add.rectangle(240, 135, 480, 270, 0x3b2f36, 1).setDepth(90);
    const cardText = text(this, 240, 135, CONFIG.prologue.title, 12, '#fff3e0').setOrigin(0.5).setDepth(91).setAlpha(0);
    this.tweens.add({ targets: cardText, alpha: 1, duration: 300 });
    this.at(1300, () => this.tweens.add({ targets: [card, cardText], alpha: 0, duration: 300, onComplete: () => { card.destroy(); cardText.destroy(); } }));
    this.home();
    this.cameras.main.fadeIn(250, 59, 47, 54);
  }

  update(_t: number, rawDelta: number) {
    if (this.done || this.beat !== 'walk' || !this.controls || !this.mumu || !this.momo) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    if (DEBUG.autopilot) virtualInput.right = true;
    this.controls.update();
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
    // 摸摸 ambles after, a body-length behind
    const target = m.x - 30;
    const diff = target - this.momo.x;
    if (Math.abs(diff) > 2) {
      this.momo.x += Math.sign(diff) * Math.min(Math.abs(diff), WALK_SPEED * 0.9 * dt);
      this.momo.setFlipX(diff < 0).setFrame(1 + (Math.floor(this.walkClock * 5) % 2));
    } else this.momo.setFrame(0);
    report.prologue.mumuX = Math.round(m.x);
    if (m.x >= ARRIVE) this.arrive();
  }

  // ── 1. home ────────────────────────────────────────────────────────────────────────────────────────────────────
  private home() {
    const P = CONFIG.prologue;
    const layer = this.add.container(0, 0);
    layer.add(this.add.image(0, 0, 'room').setOrigin(0));
    // the old album on the rug
    const book = this.add.graphics();
    book.fillStyle(0x5a4650, 0.25).fillEllipse(240, 236, 150, 14);
    book.fillStyle(0x8a5a44, 1).fillRoundedRect(172, 212, 136, 22, 4);
    book.fillStyle(0xb98d6b, 1).fillRoundedRect(174, 210, 132, 20, 4);
    book.fillStyle(0xfff6e6, 1).fillRect(178, 213, 124, 3);
    book.fillStyle(0xe3c59a, 1).fillRect(234, 210, 12, 20);
    layer.add(book);
    // the page 沐沐 hooks out, hidden under the book at first
    const pageCard = this.memoryPage(222, 222).setScale(0.35).setAlpha(0);
    layer.add(pageCard);
    // 摸摸 asleep on top
    const momo = this.add.sprite(244, 213, 'cat_momo', 9).setOrigin(0.5, 1).setScale(2);
    layer.add(momo);
    const zzz = text(this, 270, 168, 'z z z', 12, '#8a7a96').setOrigin(0.5).setStroke('#ffffff', 3);
    layer.add(zzz);
    this.tweens.add({ targets: zzz, y: 160, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: momo, scaleY: 2.06, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    const mumu = this.add.sprite(-30, 232, 'cat_mumu', 1).setOrigin(0.5, 1).setScale(2);
    layer.add(mumu);

    this.at(1500, () => {
      this.setBeat('home');
      let step = 0;
      const walk = this.time.addEvent({ delay: 130, loop: true, callback: () => mumu.setFrame(++step % 2 ? 2 : 1) });
      this.tweens.add({ targets: mumu, x: 172, duration: 1100, onComplete: () => { walk.remove(); mumu.setFrame(9); } });
    });
    // a paw under 摸摸's tummy… and out comes a page marked 國中
    this.at(2800, () => {
      sfx.pop();
      pageCard.setAlpha(1);
      this.tweens.add({ targets: pageCard, x: 150, y: 150, scale: 0.6, angle: -6, duration: 500, ease: 'Back.Out' });
    });
    this.at(3500, () => { mumu.setFrame(4); this.bubble.say({ x: mumu.x, y: mumu.y - 40 }, CONFIG.cats.mischief, P.home.mumuLine, 2200, 0); });
    // 摸摸 wakes and comes to look
    this.at(5400, () => {
      this.tweens.killTweensOf([momo, zzz]);
      zzz.destroy();
      momo.setScale(2).setFrame(6).setFlipX(true);
      sfx.meow(0.85);
      this.bubble.say({ x: momo.x, y: momo.y - 40 }, CONFIG.cats.tabby, P.home.momoLine, 1800, 0);
    });
    this.at(6800, () => {
      momo.setFrame(1);
      this.tweens.add({ targets: momo, x: 214, y: 232, duration: 500, onComplete: () => momo.setFrame(3) });
      this.tweens.add({ targets: pageCard, x: 240, y: 112, scale: 1, angle: -2, duration: 600, ease: 'Sine.InOut' });
    });
    this.at(7500, () => this.awaitTap(layer, pageCard, mumu, momo));
  }

  /** The handwritten page: a little snapshot of the school with 「國中」 under it. */
  private memoryPage(x: number, y: number) {
    const W = 120, H = 104;
    const rt = this.add.renderTexture(0, -8, 104, 74);
    const draw = (key: string, dx: number, dy: number, scale: number, tint?: number, frame?: number) => {
      const im = this.make.image({ key, frame, add: false }).setOrigin(0.5, 1).setScale(scale);
      if (tint) im.setTint(tint);
      rt.draw(im, dx, dy);
      im.destroy();
    };
    rt.draw(this.make.image({ key: 'sky_dusk', add: false }).setOrigin(0).setScale(0.25), 0, -8);
    draw('school_bldg', 52, 66, 0.4, CONFIG.prologue.campus.buildingTint);
    draw('gate', 52, 72, 0.4);
    rt.fill(0xd9b98a, 1, 0, 66, 104, 8);
    draw('boy_young', 46, 70, 0.55);
    draw('girl_young', 58, 70, 0.55);
    const parts = [
      this.add.rectangle(3, 4, W, H, 0x5a4650, 0.25),
      this.add.rectangle(0, 0, W, H, 0xfffdf8).setStrokeStyle(1, 0xd9c7c0),
      rt,
      this.add.rectangle(0, -8, 104, 74, 0xffd9a0, 0.18),
      text(this, 0, 39, CONFIG.prologue.pageLabel, 12, '#7a5a8a').setOrigin(0.5),
    ];
    return this.add.container(x, y, parts).setSize(W, H);
  }

  private awaitTap(layer: Phaser.GameObjects.Container, pageCard: Phaser.GameObjects.Container, mumu: Phaser.GameObjects.Sprite, momo: Phaser.GameObjects.Sprite) {
    this.setBeat('tap');
    const hint = text(this, 240, 175, CONFIG.prologue.home.tapHint, 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);
    layer.add(hint);
    this.tweens.add({ targets: hint, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: pageCard, scale: 1.04, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    let gone = false;
    const go = () => {
      if (gone || this.done) return;
      gone = true;
      sfx.unlock();
      hint.destroy();
      this.tweens.killTweensOf(pageCard);
      this.stepInside(layer, pageCard, mumu, momo);
    };
    pageCard.setInteractive({ useHandCursor: true }).on('pointerup', go);
    this.input.keyboard?.once('keydown-ENTER', go);
    this.input.keyboard?.once('keydown-SPACE', go);
    if (DEBUG.autopilot) this.at(700, go);
  }

  // ── 2. into the photo ─────────────────────────────────────────────────────────────────────────────────────────
  private stepInside(layer: Phaser.GameObjects.Container, pageCard: Phaser.GameObjects.Container, mumu: Phaser.GameObjects.Sprite, momo: Phaser.GameObjects.Sprite) {
    this.setBeat('inside');
    sfx.bell();
    this.at(500, () => sfx.schoolyard());
    // the picture stirs: a soft glow
    const glow = this.add.rectangle(pageCard.x, pageCard.y - 8, 104, 74, 0xfff3c0, 0).setBlendMode(Phaser.BlendModes.ADD);
    layer.add(glow);
    this.tweens.add({ targets: glow, alpha: 0.5, duration: 400, yoyo: true, repeat: 1 });
    // 沐沐 steps in, 摸摸 half a beat behind
    const hop = (cat: Phaser.GameObjects.Sprite, delay: number, frame: number) => this.at(delay, () => {
      cat.setFrame(frame).setFlipX(false);
      sfx.whoosh();
      this.tweens.add({ targets: cat, x: pageCard.x, y: pageCard.y, scale: 0.3, alpha: 0, duration: 450, ease: 'Quad.In' });
    });
    hop(mumu, 900, 3);
    hop(momo, 1350, 1);
    this.at(1900, () => {
      this.tweens.add({ targets: pageCard, scale: 4, duration: 500, ease: 'Quad.In' });
      this.cameras.main.fadeOut(500, 255, 250, 240);
    });
    this.at(2450, () => {
      layer.destroy(true);
      this.campus();
      this.cameras.main.fadeIn(500, 255, 250, 240);
    });
  }

  // ── 3. the 國中 campus ────────────────────────────────────────────────────────────────────────────────────────
  private campus() {
    const C = CONFIG.prologue.campus;
    this.add.image(0, 0, 'sky_dusk').setOrigin(0);
    this.add.image(0, 206, 'hills_dusk').setOrigin(0, 1).setScale(1, 0.5);
    this.add.image(340, 204, 'school_bldg').setOrigin(0.5, 1).setTint(C.buildingTint);
    this.add.tileSprite(0, GROUND - 34, 60, 34, 'wall').setOrigin(0).setTint(C.wallTint);
    this.add.tileSprite(200, GROUND - 34, 80, 34, 'wall').setOrigin(0).setTint(C.wallTint);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(130, GROUND + 2, 'gate').setOrigin(0.5, 1);
    this.add.image(130, 156, 'plate');
    text(this, 130, 156, C.school, 12, '#5a4650').setOrigin(0.5);
    this.add.ellipse(370, GROUND - 4, 120, 18, 0xffc98a, 0.25).setBlendMode(Phaser.BlendModes.ADD);
    // the two of them, back then, facing each other
    const boy = this.add.sprite(358, GROUND, 'boy_young', 0).setOrigin(0.5, 1);
    const girl = this.add.sprite(384, GROUND, 'girl_young', 0).setOrigin(0.5, 1).setFlipX(true);
    this.tweens.add({ targets: [boy, girl], y: GROUND - 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.momo = this.add.sprite(-10, GROUND, 'cat_momo', 0).setOrigin(0.5, 1).setDepth(5);
    this.mumu = this.add.sprite(24, GROUND, 'cat_mumu', 0).setOrigin(0.5, 1).setDepth(6);

    this.controls = new Controls(this, 'picnic');
    for (const a of ['jump', 'action', 'action2'] as const) this.controls.setVisible(a, false);
    this.at(300, () => { this.setBeat('walk'); this.showHint(); });
    // their own lines, if any were written in, as 沐沐 comes close
    let said = 0;
    const listen = this.time.addEvent({
      delay: 200, loop: true, callback: () => {
        if (!this.mumu || said >= C.lines.length || this.mumu.x < 240 + said * 30) return;
        const l = C.lines[said++];
        const who = l.who === 'boy' ? boy : girl;
        this.bubble.say({ x: who.x, y: who.y - 50 }, '', l.text, 1800, 0);
        if (said >= C.lines.length) listen.remove();
      },
    });
    this.events.once('prologue-arrived', () => { this.fadeHint(); listen.remove(); });
  }

  /** 沐沐 can walk now: say which button and where to, in the way this device plays. */
  private showHint() {
    const touch = isTouchDevice(this);
    const words = touch ? CONFIG.prologue.campus.walkHint.touch : CONFIG.prologue.campus.walkHint.keys;
    const label = text(this, 240, 40, words, 12, '#5a4650').setOrigin(0.5).setStroke('#ffffff', 3).setAlpha(0);
    this.hint = [label];
    this.tweens.add({ targets: label, alpha: 1, duration: 300 });
    if (touch) {
      // a soft ring round the ▶ button the words point at
      const btn = PICNIC_TOUCH.find((b) => b.action === 'right')!;
      const ring = this.add.circle(btn.x, btn.y, btn.r + 4).setStrokeStyle(2, 0xff8fb1).setDepth(9001).setScrollFactor(0);
      this.tweens.add({ targets: ring, scale: 1.18, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.hint.push(ring);
    }
    report.prologue.hint = words;
  }

  /** She's got it: the hint eases away, and she walks the rest of the way on her own. */
  private fadeHint() {
    if (!this.hint.length) return;
    const parts = this.hint;
    this.hint = [];
    report.prologue.hintGone = true;
    this.tweens.killTweensOf(parts);
    this.tweens.add({ targets: parts, alpha: 0, duration: 600, ease: 'Sine.Out', onComplete: () => parts.forEach((p) => p.destroy()) });
  }

  private arrive() {
    if (this.beat !== 'walk') return;
    this.setBeat('arrived');
    virtualInput.right = false;
    this.events.emit('prologue-arrived');
    for (const a of ['left', 'right'] as const) this.controls?.setVisible(a, false);
    this.controls = null;
    this.mumu?.setFrame(4).setFlipX(false);
    this.momo?.setFrame(3);
    sfx.meow(1.15);
    const cap = text(this, 240, 70, CONFIG.prologue.campus.caption, 12, '#5a4650').setOrigin(0.5).setStroke('#ffffff', 3).setAlpha(0);
    this.tweens.add({ targets: cap, alpha: 1, duration: 400 });
    this.at(1800, () => this.freeze());
  }

  // ── 4. the moment freezes into a photo; the album turns to high school ────────────────────────────────────────
  private freeze() {
    this.setBeat('freeze');
    sfx.shutter();
    const flash = this.add.rectangle(240, 135, 480, 270, 0xffffff, 1).setDepth(70);
    this.tweens.add({ targets: flash, alpha: 0, duration: 500, onComplete: () => flash.destroy() });
    memoryPhoto(this).then((p) => loadTexture(this, p)).then((key) => {
      if (this.done) return;
      const dim = this.add.rectangle(240, 135, 480, 270, 0x3b2f36, 0.55).setDepth(60).setAlpha(0);
      this.tweens.add({ targets: dim, alpha: 1, duration: 300 });
      const pic = this.add.image(240, 130, key).setDepth(61).setScale(1.6).setAlpha(0);
      this.tweens.add({ targets: pic, scale: 1.1, alpha: 1, angle: -2, duration: 500, ease: 'Quad.Out' });
      this.at(1800, () => this.flip(pic));
    });
  }

  private flip(pic: Phaser.GameObjects.Image) {
    this.setBeat('flip');
    const P = CONFIG.prologue;
    const layer = this.add.container(0, 0).setDepth(80);
    const book = this.add.graphics();
    book.fillStyle(0x3b2f36, 1).fillRect(0, 0, 480, 270);
    book.fillStyle(0xb98d6b, 1).fillRoundedRect(6, 22, 468, 226, 10);
    book.fillStyle(0xfff6e6, 1).fillRoundedRect(12, 26, 226, 218, 6).fillRoundedRect(242, 26, 226, 218, 6);
    book.fillStyle(0xe9dcc6, 1).fillRect(234, 26, 12, 218);
    layer.add(book);
    // the memory photo settles onto a page, then a few pages turn past it
    this.tweens.add({ targets: pic, x: 355, y: 120, scale: 0.9, angle: 2, duration: 500, ease: 'Sine.InOut', onComplete: () => pic.setDepth(81) });
    pic.setDepth(81);
    for (let i = 0; i < 3; i++) {
      this.at(700 + i * 380, () => {
        sfx.whoosh();
        const leaf = this.add.rectangle(242, 135, 226, 218, 0xfffaf0).setOrigin(0, 0.5).setStrokeStyle(1, 0xe0d2bc).setDepth(85);
        if (i === 0) this.tweens.add({ targets: pic, alpha: 0, duration: 200 });
        this.tweens.add({ targets: leaf, scaleX: -1, duration: 360, ease: 'Sine.InOut', onComplete: () => leaf.destroy() });
      });
    }
    this.at(1900, () => {
      pic.destroy();
      this.setBeat('highschool');
      const later = text(this, 240, 12, P.laterLine, 12, '#fff3e0').setOrigin(0.5).setDepth(90).setAlpha(0);
      this.tweens.add({ targets: later, alpha: 1, duration: 400 });
      layer.add(this.schoolPage(125, CONFIG.story.schools.boy, 'emblem_tnfsh', 'boy'));
      layer.add(this.schoolPage(355, CONFIG.story.schools.girl, 'emblem_tncvs', 'girl'));
    });
    // push into the left page: 南一中, where 第一章 begins
    this.at(4300, () => {
      this.cameras.main.pan(125, 135, 900, 'Sine.easeInOut');
      this.cameras.main.zoomTo(2.4, 900, 'Sine.easeInOut');
    });
    this.at(4900, () => this.cameras.main.fadeOut(400, 59, 47, 54));
    this.at(5400, () => this.finish('watched'));
  }

  /** One high-school page: a photo-sized picture of the gate, its plate, and the one of them who went there. */
  private schoolPage(x: number, name: string, emblem: string, who: 'boy' | 'girl') {
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(x + 3, 122, PHOTO_W, PHOTO_H, 0x5a4650, 0.22),
      this.add.rectangle(x, 118, PHOTO_W, PHOTO_H, 0xfffdf8).setStrokeStyle(1, 0xd9c7c0),
      this.add.image(x, 112, 'sky_dusk').setDisplaySize(PHOTO_W - 16, PHOTO_H - 46),
      this.add.image(x, 160, 'gate').setOrigin(0.5, 1).setScale(0.62),
      this.add.rectangle(x, 166, PHOTO_W - 16, 12, 0xd9b98a),
      this.add.image(x, 80, 'plate'),
      this.add.image(x - 26, 80, emblem).setScale(0.8),
      text(this, x + 8, 80, name, 12, '#5a4650').setOrigin(0.5),
      this.add.sprite(x + (who === 'boy' ? -10 : 10), 162, who, who === 'boy' ? 4 : 0).setOrigin(0.5, 1).setFlipX(who === 'girl'),
      text(this, x, 196, name, 12, '#7a5a8a').setOrigin(0.5),
    ];
    const c = this.add.container(0, 0, parts).setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 400 });
    return c;
  }

  private at(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => { if (!this.done) fn(); });
  }

  private setBeat(b: Beat) {
    this.beat = b;
    report.prologue.beat = b;
  }

  private finish(how: 'skipped' | 'watched') {
    if (this.done) return;
    this.done = true;
    virtualInput.right = false;
    report.prologue.how = how;
    Storage.setPrologueSeen();
    sfx.unlock();
    play.done(this);
  }
}
