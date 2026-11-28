import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { isTouchDevice } from '../controls';
import { report } from '../debug';
import { ambientBubbles, button, goto, muteButton, text } from '../ui';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    report.scene = 'Title';
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.image(0, 206, 'hills').setOrigin(0, 1).setScale(1, 0.5);
    for (const [x, y] of [[90, 36], [300, 22], [440, 70]]) {
      const cl = this.add.image(x, y, 'cloud');
      this.tweens.add({ targets: cl, x: x + 24, duration: 8000 + x * 10, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    ambientBubbles(this, 2);
    this.add.tileSprite(0, 232, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, 248, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(96, 234, 'house_side').setOrigin(0.5, 1);
    // chimney bubbles
    this.add.particles(129, 116, 'bubble', {
      speedY: { min: -22, max: -12 }, speedX: { min: 2, max: 8 }, scale: { min: 0.6, max: 1.2 },
      alpha: { start: 1, end: 0 }, lifespan: 3000, frequency: 600, tint: [0xffffff, 0xffd6e2, 0xd6f0ff],
    });
    for (const x of [30, 170, 200, 460]) this.add.image(x, 233, 'flowers_top').setOrigin(0.5, 1);
    const kart = this.add.image(214, 234, 'kart_side', 0).setOrigin(0.5, 1);
    this.tweens.add({ targets: kart, y: 232, duration: 260, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    const title = text(this, 340, 52, '泡泡島兜風日', 24).setOrigin(0.5).setStroke('#ffffff', 4);
    this.tweens.add({ targets: title, y: 48, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    text(this, 340, 82, '～ 草莓野餐 ～', 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);
    text(this, 340, 100, `${CONFIG.cats.tabby} & ${CONFIG.cats.mischief}`, 12, '#8a6f7d').setOrigin(0.5).setStroke('#ffffff', 3);

    const start = () => {
      sfx.unlock();
      if (isTouchDevice(this)) {
        const el = document.documentElement;
        el.requestFullscreen?.().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
      }
      goto(this, 'Drive');
    };
    button(this, 352, 140, '出發兜風', start, { width: 110 });
    button(this, 352, 174, '相簿', () => goto(this, 'Album'), { width: 110 });
    muteButton(this, 460, 16);
    if (CONFIG.dedication) text(this, 240, 256, CONFIG.dedication, 12, '#c0607a').setOrigin(0.5).setStroke('#ffffff', 3);

    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.once('pointerdown', () => sfx.unlock());
    this.cameras.main.fadeIn(400, 253, 233, 240);
  }
}
