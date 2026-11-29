import Phaser from 'phaser';
import { text } from '../ui';

interface Entry { key: string; file: string; type: 'image' | 'sheet'; fw?: number; fh?: number; v?: string }

declare const __BUILD_ID__: string;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // versioned URLs: after an update no cache (browser, GitHub Pages, the offline worker) can mix old and new files
    this.load.json('manifest', `assets/manifest.json?b=${__BUILD_ID__}`);
  }

  create() {
    const label = text(this, 240, 135, '準備野餐籃中…', 12).setOrigin(0.5);
    const list = this.cache.json.get('manifest') as Entry[];
    for (const e of list) {
      const url = `assets/${e.file}?v=${e.v ?? __BUILD_ID__}`;
      if (e.type === 'sheet') this.load.spritesheet(e.key, url, { frameWidth: e.fw!, frameHeight: e.fh! });
      else this.load.image(e.key, url);
    }
    this.load.on('progress', (p: number) => label.setText(`準備野餐籃中… ${Math.round(p * 100)}%`));
    this.load.once('complete', () => this.scene.start('Title'));
    this.load.start();
  }
}
