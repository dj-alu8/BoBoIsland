// 第一幕｜南一中放學 — about five seconds, skippable.
// He swings his bag on, texts her, walks off; half a beat later 沐沐 pops up in the kart with the basket.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { applySpeed, report, resetReport } from '../debug';
import { play } from '../story/play';
import { SpeechBubble, text } from '../ui';

const GROUND = 232;

export class IntroScene extends Phaser.Scene {
  private done = false;

  constructor() {
    super('Intro');
  }

  create() {
    report.scene = 'Intro';
    resetReport();
    applySpeed(this);
    this.done = false;
    const S = CONFIG.story;

    // dusk backdrop: school building, walls and the gate with its name plate
    this.add.image(0, 0, 'sky_dusk').setOrigin(0);
    this.add.image(0, 206, 'hills_dusk').setOrigin(0, 1).setScale(1, 0.5);
    this.add.image(300, 204, 'school_bldg').setOrigin(0.5, 1);
    this.add.tileSprite(0, GROUND - 34, 218, 34, 'wall').setOrigin(0);
    this.add.tileSprite(382, GROUND - 34, 120, 34, 'wall').setOrigin(0);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(300, GROUND + 2, 'gate').setOrigin(0.5, 1);
    this.plate(300, 156, S.schools.boy, 'emblem_tnfsh');
    // warm light pooled at the gate
    this.add.ellipse(300, GROUND - 6, 190, 26, 0xffc98a, 0.25).setBlendMode(Phaser.BlendModes.ADD);
    for (const x of [227, 373]) this.add.circle(x, GROUND - 79, 14, 0xffe0a0, 0.25).setBlendMode(Phaser.BlendModes.ADD);

    const kart = this.add.image(108, GROUND + 2, 'kart_side', 3).setOrigin(0.5, 1);
    const boy = this.add.sprite(286, GROUND, 'boy', 0).setOrigin(0.5, 1);
    const bubble = new SpeechBubble(this);
    this.events.on('update', () => bubble.update());

    // chapter card
    const card = this.add.rectangle(240, 135, 480, 270, 0x3b2f36, 1).setDepth(50);
    const cardText = text(this, 240, 135, S.chapterCard, 12, '#fff3e0').setOrigin(0.5).setDepth(51).setAlpha(0);
    this.tweens.add({ targets: cardText, alpha: 1, duration: 300 });

    const skip = this.add.text(440, 18, '略過 ▶▶', {
      fontFamily: FONT, fontSize: '12px', color: '#5a4650', backgroundColor: '#fff8eecc', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(60).setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish('skipped'));
    for (const k of ['keydown-ESC', 'keydown-ENTER', 'keydown-SPACE']) this.input.keyboard?.once(k, () => this.finish('skipped'));

    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    at(700, () => this.tweens.add({ targets: [card, cardText], alpha: 0, duration: 300 }));
    // he swings the bag onto his shoulder
    at(1100, () => { report.introBeat = 'swing'; boy.setFrame(3); sfx.whoosh(); });
    at(1500, () => boy.setFrame(0));
    // texts her
    at(1700, () => {
      report.introBeat = 'message';
      boy.setFrame(4);
      this.phoneMessage(boy.x + 6, boy.y - 50, S.introMessage, S.introSent);
    });
    // pockets the phone and walks off to the right
    at(3100, () => {
      report.introBeat = 'leave';
      boy.setFrame(1);
      let step = 0;
      this.time.addEvent({ delay: 140, repeat: 12, callback: () => boy.setFrame(++step % 2 ? 2 : 1) });
      this.tweens.add({ targets: boy, x: 520, duration: 1700 });
    });
    // half a beat later, 沐沐 pops up in the kart next to 摸摸 and the basket
    at(5200, () => {
      report.introBeat = 'peek';
      kart.setFrame(4);
      sfx.pop();
      this.tweens.add({ targets: kart, y: GROUND, duration: 90, yoyo: true });
      bubble.say({ x: kart.x + 6, y: kart.y - 36 }, CONFIG.cats.mischief, S.introCatLine, 1600, 0);
    });
    at(6600, () => this.finish('watched'));
    this.cameras.main.fadeIn(250, 59, 47, 54);
  }

  /** Name plate on the gate beam: emblem + school name. */
  private plate(x: number, y: number, name: string, emblem: string) {
    this.add.image(x, y, 'plate');
    this.add.image(x - 26, y, emblem).setScale(0.8);
    text(this, x + 8, y, name, 12, '#5a4650').setOrigin(0.5);
  }

  /** A little phone-message card, like the chat app, popping up over his head. */
  private phoneMessage(x: number, y: number, msg: string, sent: string) {
    const t = text(this, 0, 0, msg, 12, '#ffffff').setOrigin(0.5);
    const w = t.width + 16;
    const g = this.add.graphics();
    g.fillStyle(0x5a4650, 1).fillRoundedRect(-w / 2 - 1, -11, w + 2, 22, 8);
    g.fillStyle(0x6fa8dc, 1).fillRoundedRect(-w / 2, -10, w, 20, 7);
    g.fillTriangle(w / 2 - 12, 9, w / 2 - 4, 9, w / 2 - 6, 15);
    const s = text(this, w / 2, 15, `${sent} ✓`, 12, '#5a4650').setOrigin(1, 0).setStroke('#fff3e0', 3);
    const c = this.add.container(Math.min(Math.max(x, w / 2 + 6), 474 - w / 2), y, [g, t, s]).setDepth(40).setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
    this.time.delayedCall(450, () => sfx.send());
    this.time.delayedCall(1300, () => this.tweens.add({ targets: c, alpha: 0, y: y - 8, duration: 250 }));
  }

  private finish(how: 'skipped' | 'watched') {
    if (this.done) return;
    this.done = true;
    report.intro = how;
    sfx.unlock();
    play.done(this);
  }
}

