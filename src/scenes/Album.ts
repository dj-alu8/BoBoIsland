import Phaser from 'phaser';
import { CONFIG } from '../config';
import { report } from '../debug';
import { Storage, type Photo } from '../storage';
import { button, goto, panel, text } from '../ui';
import { PHOTO_H, PHOTO_W, formatDate } from './Photo';

const PER_PAGE = 8;
const THUMB = 0.42;

function loadPhotoTexture(scene: Phaser.Scene, p: Photo): Promise<string> {
  const key = `photo-${p.id}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  return new Promise((resolve) => {
    scene.textures.once(`addtexture-${key}`, () => resolve(key));
    scene.textures.addBase64(key, p.dataURL);
  });
}

/** Save a photo to the device, upscaled so the pixels stay crisp. */
function downloadPhoto(p: Photo) {
  const im = new Image();
  im.onload = () => {
    const f = 4;
    const c = document.createElement('canvas');
    c.width = im.width * f;
    c.height = im.height * f;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, 0, 0, c.width, c.height);
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `泡泡島兜風日-草莓野餐-${formatDate(p.createdAt).replace(/\//g, '')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  im.src = p.dataURL;
}

export class AlbumScene extends Phaser.Scene {
  private page = 0;
  private layer?: Phaser.GameObjects.Container;
  private overlay?: Phaser.GameObjects.Container;

  constructor() {
    super('Album');
  }

  create() {
    report.scene = 'Album';
    this.page = 0;
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(0xfff4f7);
    this.add.rectangle(240, 135, 464, 254, 0xfff8ee, 0.85).setStrokeStyle(2, 0x5a4650);
    text(this, 240, 22, '相簿', 24).setOrigin(0.5);
    button(this, 58, 24, '回小屋', () => goto(this, 'Title'), { width: 76 });
    this.input.keyboard?.on('keydown-ESC', () => (this.overlay ? this.closeOverlay() : goto(this, 'Title')));
    this.cameras.main.fadeIn(300, 253, 233, 240);
    this.render();
  }

  private photos() {
    return Storage.photos().slice().reverse();
  }

  private async render() {
    this.layer?.destroy();
    const layer = (this.layer = this.add.container(0, 0));
    const photos = this.photos();
    report.scene = 'Album';
    (report as Record<string, unknown>).albumCount = photos.length;

    const pending = this.registry.get('pendingPhoto') as Photo | undefined;
    if (pending && photos.length < CONFIG.maxPhotos) {
      layer.add(button(this, 400, 24, '存入剛拍的照片', () => {
        if (Storage.addPhoto(pending)) this.registry.remove('pendingPhoto');
        this.render();
      }, { width: 120 }));
    }

    if (!photos.length) {
      layer.add(text(this, 240, 130, '還沒有照片～\n去兜風野餐吧！', 12).setOrigin(0.5));
      return;
    }
    const pages = Math.ceil(photos.length / PER_PAGE);
    this.page = Math.min(this.page, pages - 1);
    const slice = photos.slice(this.page * PER_PAGE, this.page * PER_PAGE + PER_PAGE);
    layer.add(text(this, 240, 252, `${this.page + 1} / ${pages}　（共 ${photos.length} 張）`, 12).setOrigin(0.5));
    if (this.page > 0) layer.add(button(this, 140, 252, '◀ 上一頁', () => { this.page--; this.render(); }, { width: 80 }));
    if (this.page < pages - 1) layer.add(button(this, 340, 252, '下一頁 ▶', () => { this.page++; this.render(); }, { width: 80 }));

    const keys = await Promise.all(slice.map((p) => loadPhotoTexture(this, p)));
    if (this.layer !== layer) return;
    slice.forEach((p, i) => {
      const x = 72 + (i % 4) * 112;
      const y = 92 + Math.floor(i / 4) * 92;
      const img = this.add.image(x, y, keys[i]).setScale(THUMB).setRotation(((i % 3) - 1) * 0.03);
      img.setInteractive({ useHandCursor: true }).on('pointerup', () => this.openPhoto(p, keys[i]));
      layer.add(this.add.rectangle(x + 2, y + 2, PHOTO_W * THUMB, PHOTO_H * THUMB, 0x5a4650, 0.2));
      layer.add(img);
    });
  }

  private closeOverlay() {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  private openPhoto(p: Photo, key: string) {
    this.closeOverlay();
    const dim = this.add.rectangle(240, 135, 480, 270, 0x5a4650, 0.55).setInteractive();
    const img = this.add.image(150, 136, key).setScale(1.2);
    const info = text(this, 378, 70, `${formatDate(p.createdAt)}\n${p.spot === 'rock' ? '矮平台上' : '大樹下'}`, 12, '#ffffff').setOrigin(0.5);
    const b1 = button(this, 378, 122, '下載到裝置', () => downloadPhoto(p), { width: 110 });
    const b2 = button(this, 378, 156, '刪除', () => this.confirmDelete(p), { width: 110 });
    const b3 = button(this, 378, 190, '返回', () => this.closeOverlay(), { width: 110 });
    this.overlay = this.add.container(0, 0, [dim, img, info, b1, b2, b3]).setDepth(100);
  }

  private confirmDelete(p: Photo) {
    const parts: Phaser.GameObjects.GameObject[] = [];
    const dim = this.add.rectangle(240, 135, 480, 270, 0x000000, 0.3).setInteractive();
    const box = panel(this, 240, 135, 220, 100);
    const t = text(this, 240, 110, '真的要刪掉這張照片嗎？', 12).setOrigin(0.5);
    const yes = button(this, 190, 152, '刪除', () => {
      Storage.deletePhoto(p.id);
      this.textures.remove(`photo-${p.id}`);
      c.destroy();
      this.closeOverlay();
      this.render();
    }, { width: 80, fill: 0xffd0dc });
    const no = button(this, 290, 152, '取消', () => c.destroy(), { width: 80 });
    parts.push(dim, box, t, yes, no);
    const c = this.add.container(0, 0, parts).setDepth(200);
  }
}
