import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { isTouchDevice } from '../controls';
import { report } from '../debug';
import { Storage } from '../storage';
import { unlocked } from '../story/flow';
import { play } from '../story/play';
import { ambientBubbles, button, goto, muteButton, text } from '../ui';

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
    text(this, 340, 100, `${CONFIG.cats.tabby} & ${CONFIG.cats.mischief}`, 12, '#8a6f7d').setOrigin(0.5).setStroke('#ffffff', 3);

    const start = () => {
      sfx.unlock();
      if (isTouchDevice(this)) {
        const el = document.documentElement;
        el.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
      }
      play.start(this, 'chapter1');
    };
    // the chapters in story order, then the album underneath
    let y = 140;
    button(this, 352, y, CONFIG.story.entry, start, { width: 120 });
    // anyone who already has chapter 1's photo can go straight on to chapter 2
    if (unlocked('chapter2', Storage.photos())) button(this, 352, (y += 34), CONFIG.chapter2.entry, () => { sfx.unlock(); play.start(this, 'chapter2'); }, { width: 120, fill: 0xd6ecff });
    button(this, 352, (y += 34), '相簿', () => goto(this, 'Album'), { width: 120 });
    muteButton(this, 460, 16);
    if (CONFIG.dedication) text(this, 240, 256, CONFIG.dedication, 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);

    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.once('pointerdown', () => sfx.unlock());
    this.cameras.main.fadeIn(400, 253, 233, 240);
  }
}
