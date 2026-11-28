import Phaser from 'phaser';
import { text } from '../ui';

interface Entry { key: string; file: string; type: 'image' | 'sheet'; fw?: number; fh?: number }

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    this.load.json('manifest', 'assets/manifest.json');
  }

  create() {
    const label = text(this, 240, 135, '準備野餐籃中…', 12).setOrigin(0.5);
    const list = this.cache.json.get('manifest') as Entry[];
    for (const e of list) {
      if (e.type === 'sheet') this.load.spritesheet(e.key, `assets/${e.file}`, { frameWidth: e.fw!, frameHeight: e.fh! });
      else this.load.image(e.key, `assets/${e.file}`);
    }
    this.load.on('progress', (p: number) => label.setText(`準備野餐籃中… ${Math.round(p * 100)}%`));
    this.load.once('complete', () => this.scene.start('Title'));
    this.load.start();
  }
}
