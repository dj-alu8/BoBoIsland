// 第二章・北市大出發 — the same composition as chapter 1's opening, so she recognises him and the habit at once:
// he walks out of the 北市大 gate, swings his bag on, texts her 「下課了，北科見。」 — she answers 「好，老地方。」 —
// pockets the phone, and this time climbs into the kart himself, with 摸摸 and 沐沐 already aboard. Skippable.
import Phaser from 'phaser';
import { CONFIG, FONT } from '../config';
import { sfx } from '../audio';
import { applySpeed, report } from '../debug';
import { play } from '../story/play';
import { SpeechBubble, text } from '../ui';

const GROUND = 232;

export class Intro2Scene extends Phaser.Scene {
  private done = false;

  constructor() {
    super('Intro2');
  }

  create() {
    report.scene = 'Intro2';
    report.intro.how = '';
    report.intro.beat = '';
    applySpeed(this);
    this.done = false;
    const C = CONFIG.chapter2;

    // a clear afternoon: the white teaching building, palms, the two steles of the 愛國西路 gate
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.image(0, 206, 'hills').setOrigin(0, 1).setScale(1, 0.5).setAlpha(0.6);
    this.add.image(0, 214, 'skyline').setOrigin(0, 1);
    this.add.image(300, 200, 'utaipei_bldg').setOrigin(0.5, 1);
    for (const x of [170, 205, 395, 430]) this.add.image(x, GROUND - 26, 'palm25').setOrigin(0.5, 1).setScale(1.6);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(300, GROUND + 2, 'utaipei_gate').setOrigin(0.5, 1);
    // name plate on the canopy beam
    this.add.image(300, 136, 'plate');
    text(this, 300, 136, C.schools.boy, 12, '#5a4650').setOrigin(0.5);
    this.add.ellipse(300, GROUND - 6, 190, 24, 0xfff2c4, 0.25).setBlendMode(Phaser.BlendModes.ADD);

    const kart = this.add.image(108, GROUND + 2, 'kart_side', 0).setOrigin(0.5, 1);
    const boy = this.add.sprite(300, GROUND, 'boy', 0).setOrigin(0.5, 1);
    const bubble = new SpeechBubble(this);
    this.events.on('update', () => bubble.update());

    const card = this.add.rectangle(240, 135, 480, 270, 0x3b2f36, 1).setDepth(50);
    const cardText = text(this, 240, 135, C.chapterCard, 12, '#fff3e0').setOrigin(0.5).setDepth(51).setAlpha(0);
    this.tweens.add({ targets: cardText, alpha: 1, duration: 300 });

    const skip = this.add.text(440, 18, '略過 ▶▶', {
      fontFamily: FONT, fontSize: '12px', color: '#5a4650', backgroundColor: '#fff8eecc', padding: { x: 6, y: 3 },
    }).setOrigin(0.5).setDepth(60).setInteractive({ useHandCursor: true });
    skip.on('pointerup', () => this.finish('skipped'));
    for (const k of ['keydown-ESC', 'keydown-ENTER', 'keydown-SPACE']) this.input.keyboard?.once(k, () => this.finish('skipped'));

    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    at(800, () => this.tweens.add({ targets: [card, cardText], alpha: 0, duration: 300 }));
    // he walks out through the gate
    at(1100, () => {
      report.intro.beat = 'out';
      let step = 0;
      const ev = this.time.addEvent({ delay: 140, repeat: 5, callback: () => boy.setFrame(++step % 2 ? 2 : 1) });
      boy.setFlipX(true);
      this.tweens.add({ targets: boy, x: 268, duration: 800, onComplete: () => { ev.remove(); boy.setFlipX(false).setFrame(0); } });
    });
    at(2000, () => { report.intro.beat = 'swing'; boy.setFrame(3); sfx.whoosh(); });
    at(2400, () => boy.setFrame(0));
    // the same habit: a short message to her
    at(2600, () => {
      report.intro.beat = 'message';
      boy.setFrame(4);
      this.phoneMessage(boy.x + 6, boy.y - 50, C.introMessage, C.introSent);
    });
    // her answer comes in: the old place
    at(3700, () => {
      report.intro.beat = 'reply';
      this.replyMessage(boy.x - 24, boy.y - 84, C.introReply);
    });
    at(5400, () => boy.setFrame(0));
    // pockets the phone, walks to the kart and climbs in; 沐沐 cheers
    at(5700, () => {
      report.intro.beat = 'board';
      boy.setFrame(1).setFlipX(true);
      let step = 0;
      const ev = this.time.addEvent({ delay: 140, repeat: 14, callback: () => boy.setFrame(++step % 2 ? 2 : 1) });
      this.tweens.add({
        targets: boy, x: kart.x + 18, duration: 1700, onComplete: () => {
          ev.remove();
          boy.setVisible(false);
          kart.setFrame(5);
          sfx.pop();
          this.tweens.add({ targets: kart, y: GROUND, duration: 90, yoyo: true });
          bubble.say({ x: kart.x + 14, y: kart.y - 36 }, CONFIG.cats.mischief, C.introCatLine, 1500, 0);
        },
      });
    });
    at(9200, () => this.finish('watched'));
    this.cameras.main.fadeIn(300, 255, 255, 255);
  }

  /** The same little chat-bubble card as chapter 1. */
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

  /** Her answer: a white bubble from the other side, with her name over it. */
  private replyMessage(x: number, y: number, msg: string) {
    const t = text(this, 0, 0, msg, 12, '#5a4650').setOrigin(0.5);
    const w = t.width + 16;
    const g = this.add.graphics();
    g.fillStyle(0x5a4650, 1).fillRoundedRect(-w / 2 - 1, -11, w + 2, 22, 8);
    g.fillStyle(0xfff8ee, 1).fillRoundedRect(-w / 2, -10, w, 20, 7);
    g.fillTriangle(-w / 2 + 4, 9, -w / 2 + 12, 9, -w / 2 + 6, 15);
    const parts: Phaser.GameObjects.GameObject[] = [g, t];
    if (CONFIG.story.girlName) parts.push(text(this, -w / 2, -13, CONFIG.story.girlName, 12, '#c0607a').setOrigin(0, 1).setStroke('#fff3e0', 3));
    const c = this.add.container(Math.min(Math.max(x, w / 2 + 6), 474 - w / 2), y, parts).setDepth(40).setScale(0.3).setAlpha(0);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
    sfx.chime();
    this.time.delayedCall(1700, () => this.tweens.add({ targets: c, alpha: 0, y: y - 8, duration: 250 }));
  }

  private finish(how: 'skipped' | 'watched') {
    if (this.done) return;
    this.done = true;
    report.intro.how = how;
    sfx.unlock();
    play.done(this);
  }
}
