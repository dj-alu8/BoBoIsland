import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { isTouchDevice } from '../controls';
import { report } from '../debug';
import { resume, started, unlocked, type FlowId } from '../story/flow';
import { play } from '../story/play';
import { ambientBubbles, button, goto, muteButton, panel, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    report.scene = 'Title';
    this.add.image(0, 0, 'sky_dusk').setOrigin(0);
    this.add.image(0, 206, 'hills_dusk').setOrigin(0, 1).setScale(1, 0.5);
    for (const [x, y] of [[90, 36], [300, 22], [440, 70]]) {
      const cl = this.add.image(x, y, 'cloud').setTint(0xffe0cc);
      this.tweens.add({ targets: cl, x: x + 24, duration: 8000 + x * 10, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    ambientBubbles(this, 2);
    this.add.tileSprite(0, 232, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, 248, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(60, 234, 'lamp').setOrigin(0.5, 1);
    this.add.ellipse(60, 176, 40, 26, 0xffd89a, 0.3).setBlendMode(Phaser.BlendModes.ADD);
    for (const x of [24, 170, 200, 460]) this.add.image(x, 233, 'flowers_top').setOrigin(0.5, 1);
    // the kart with both cats and the picnic basket, puttering in place
    this.add.ellipse(140, 230, 90, 14, 0xffc98a, 0.3).setBlendMode(Phaser.BlendModes.ADD);
    const kart = this.add.image(140, 234, 'kart_side', 0).setOrigin(0.5, 1).setScale(2);
    this.tweens.add({ targets: kart, y: 232, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const title = text(this, 340, 52, '泡泡島兜風日', 24).setOrigin(0.5).setStroke('#ffffff', 4);
    this.tweens.add({ targets: title, y: 48, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    text(this, 340, 82, CONFIG.story.subtitle, 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);

    const go = (flow: FlowId) => {
      sfx.unlock();
      if (isTouchDevice(this)) {
        const el = document.documentElement;
        el.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
      }
      play.start(this, flow);
    };
    // 開始 for a new player (前導, then 第一章); 繼續 picks up where they are. Every chapter can be replayed from 章節.
    const progress = play.progress();
    const start = () => go(resume(progress));
    button(this, 352, 140, started(progress) ? '繼續' : '開始', start, { width: 120 });
    button(this, 352, 174, '章節', () => this.chapters(go), { width: 120, fill: 0xd6ecff });
    button(this, 352, 208, '相簿', () => goto(this, 'Album'), { width: 120 });
    muteButton(this, 460, 16);
    if (CONFIG.dedication) text(this, 240, 256, CONFIG.dedication, 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);

    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.once('pointerdown', () => sfx.unlock());
    this.cameras.main.fadeIn(400, 253, 233, 240);
  }

  /**
   * The chapter menu: 前導 and 第一章 always, every later chapter once the one before it is done. Up to three in one
   * column; past that, 第三章 onwards go into a second column beside the first.
   */
  private chapters(go: (flow: FlowId) => void) {
    const progress = play.progress();
    const all: [FlowId, string][] = [
      ['prologue', CONFIG.prologue.entry],
      ['chapter1', CONFIG.story.entry],
      ['chapter2', CONFIG.chapter2.entry],
      ['chapter3', CONFIG.chapter3.entry],
      ['chapter4', CONFIG.chapter4.entry],
      ['ending', CONFIG.ending.entry],
    ];
    const entries = all.filter(([flow]) => unlocked(flow, progress));
    const columns = entries.length > 3 ? [entries.slice(0, 3), entries.slice(3)] : [entries];
    const rows = Math.max(...columns.map((c) => c.length));
    const h = 64 + rows * 34;
    const top = 135 - h / 2;
    const w = columns.length > 1 ? 340 : 180;
    const parts: Phaser.GameObjects.GameObject[] = [this.add.rectangle(240, 135, 480, 270, 0x3b2f36, 0.45).setInteractive()];
    parts.push(panel(this, 240, 135, w, h), text(this, 240, top + 16, '章節', 12).setOrigin(0.5));
    columns.forEach((col, c) => {
      const x = columns.length > 1 ? 240 + (c ? 80 : -80) : 240;
      col.forEach(([flow, label], i) => parts.push(button(this, x, top + 46 + i * 34, label, () => go(flow), { width: 150 })));
    });
    parts.push(button(this, 240, top + 46 + rows * 34, '返回', () => menu.destroy(), { width: 80, fill: 0xf0e6e0 }));
    const menu = this.add.container(0, 0, parts).setDepth(100);
  }
}
