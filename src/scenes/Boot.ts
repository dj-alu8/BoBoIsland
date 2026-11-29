import Phaser from 'phaser';
import { ASSETS } from '../assetKeys';
import { text } from '../ui';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    const label = text(this, 240, 135, '準備野餐籃中…', 12).setOrigin(0.5);
    // versioned URLs: after an update no cache (browser, GitHub Pages, the offline worker) can mix old and new files
    for (const e of ASSETS) {
      const url = `assets/${e.file}?v=${e.v}`;
      if (e.type === 'sheet') this.load.spritesheet(e.key, url, { frameWidth: e.fw!, frameHeight: e.fh! });
      else this.load.image(e.key, url);
    }
    this.load.on('progress', (p: number) => label.setText(`準備野餐籃中… ${Math.round(p * 100)}%`));
    this.load.once('complete', () => this.scene.start('Title'));
    this.load.start();
  }
}
