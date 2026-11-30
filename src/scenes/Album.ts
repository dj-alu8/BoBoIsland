import Phaser from 'phaser';
import { CONFIG } from '../config';
import { report } from '../debug';
import { Storage, type Photo } from '../storage';
import { button, goto, panel, text } from '../ui';
import { preparePhoto, savePhoto, type PreparedPhoto } from '../savePhoto';
import { PHOTO_H, PHOTO_W, formatDate, loadTexture, memoryPhoto } from '../photo/polaroid';
import { photoPlace, storyOrder } from '../story/flow';

const PER_PAGE = 8;
const THUMB = 0.42;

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
    this.add.image(0, 0, 'sky_dusk').setOrigin(0).setTint(0xfff4ee);
    this.add.rectangle(240, 135, 464, 254, 0xfff8ee, 0.85).setStrokeStyle(2, 0x5a4650);
    text(this, 240, 22, '相簿', 24).setOrigin(0.5);
    button(this, 62, 24, '回到標題', () => goto(this, 'Title'), { width: 84 });
    this.input.keyboard?.on('keydown-ESC', () => (this.overlay ? this.closeOverlay() : goto(this, 'Title')));
    this.cameras.main.fadeIn(300, 253, 233, 240);
    this.render();
  }

  /** The album in story order: the 國中 page first (once 前導 was seen, or anyone with photos), then the chapters. */
  private async photos(): Promise<Photo[]> {
    const stored = storyOrder(Storage.photos());
    const withMemory = Storage.prologueSeen() || stored.length > 0;
    return withMemory ? [await memoryPhoto(this), ...stored] : stored;
  }

  private isMemory(p: Photo) {
    return p.id === 'memory';
  }

  private async render() {
    this.layer?.destroy();
    const layer = (this.layer = this.add.container(0, 0));
    report.scene = 'Album';
    report.album.count = Storage.photos().length;
    report.album.shown = 0;
    const photos = await this.photos();
    if (this.layer !== layer) return;

    const pending = this.registry.get('pendingPhoto') as Photo | undefined;
    if (pending && Storage.photos().length < CONFIG.maxPhotos) {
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

    const keys = await Promise.all(slice.map((p) => loadTexture(this, p)));
    if (this.layer !== layer) return;
    slice.forEach((p, i) => {
      const x = 72 + (i % 4) * 112;
      const y = 92 + Math.floor(i / 4) * 92;
      const img = this.add.image(x, y, keys[i]).setScale(THUMB).setRotation(((i % 3) - 1) * 0.03);
      img.setInteractive({ useHandCursor: true }).on('pointerup', () => this.openPhoto(p, keys[i]));
      layer.add(this.add.rectangle(x + 2, y + 2, PHOTO_W * THUMB, PHOTO_H * THUMB, 0x5a4650, 0.2));
      layer.add(img);
    });
    report.album.shown = slice.length;
  }

  private closeOverlay() {
    this.overlay?.destroy();
    this.overlay = undefined;
  }

  private openPhoto(p: Photo, key: string) {
    this.closeOverlay();
    const dim = this.add.rectangle(240, 135, 480, 270, 0x5a4650, 0.55).setInteractive();
    const img = this.add.image(150, 136, key).setScale(1.2);
    const memory = this.isMemory(p);
    const about = memory ? `${p.title}
${CONFIG.prologue.pageLabel}的回憶` : `${p.title ?? '草莓野餐'}
${formatDate(p.createdAt)}
${photoPlace(p)}`;
    const info = text(this, 378, 70, about, 12, '#ffffff').setOrigin(0.5);
    let prepared: PreparedPhoto | null = null;
    preparePhoto(p).then((r) => (prepared = r)).catch(() => {});
    const phone = window.matchMedia('(pointer: coarse)').matches;
    const b1 = button(this, 378, 122, phone ? '存到手機' : '下載到裝置', () => {
      if (prepared) savePhoto(prepared);
    }, { width: 110 });
    // the 國中 page isn't a photo they took: it can be saved, but not deleted
    const b2 = memory ? null : button(this, 378, 156, '刪除', () => this.confirmDelete(p), { width: 110 });
    const b3 = button(this, 378, memory ? 156 : 190, '返回', () => this.closeOverlay(), { width: 110 });
    this.overlay = this.add.container(0, 0, [dim, img, info, b1, ...(b2 ? [b2] : []), b3]).setDepth(100);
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
