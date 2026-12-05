// Shared pieces of the later chapters (第三章 · 第四章 · 尾聲): the album lying open as a two-page spread, a page
// turning, the dark title card, and phone messages (his blue bubble, her white one).
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { text } from '../ui';

/** The open album filling the screen: two pages, the spine, and a strip under it for hints and buttons. */
export const PAGE = {
  left: { x: 8, y: 8, w: 226, h: 228, cx: 121 },
  right: { x: 246, y: 8, w: 226, h: 228, cx: 359 },
  /** the strip under the book */
  hintY: 254,
};

export function drawBook(scene: Phaser.Scene, depth = 0) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x3b2f36, 1).fillRect(0, 0, 480, 270);
  g.fillStyle(0xb98d6b, 1).fillRoundedRect(4, 4, 472, 236, 10);
  g.fillStyle(0xfff6e6, 1).fillRoundedRect(8, 8, 226, 228, 6).fillRoundedRect(246, 8, 226, 228, 6);
  g.fillStyle(0xe9dcc6, 1).fillRect(234, 8, 12, 228);
  return g;
}

/** The right-hand page lifts and falls over to the left. */
export function turnLeaf(scene: Phaser.Scene, depth = 85, ms = 380) {
  sfx.whoosh();
  const leaf = scene.add.rectangle(246, 122, 226, 228, 0xfffaf0).setOrigin(0, 0.5).setStrokeStyle(1, 0xe0d2bc).setDepth(depth);
  scene.tweens.add({ targets: leaf, scaleX: -1, duration: ms, ease: 'Sine.InOut', onComplete: () => leaf.destroy() });
  return leaf;
}

/**
 * A dark card with a title and/or a line, held for `hold` ms then faded away; `gone` runs as it starts to fade. The scene
 * can be built underneath it straight away.
 */
export function card(scene: Phaser.Scene, title: string, line: string, hold: number, gone: () => void) {
  const bg = scene.add.rectangle(240, 135, 480, 270, 0x3b2f36, 1).setDepth(95);
  const words: Phaser.GameObjects.Text[] = [];
  if (title) words.push(text(scene, 240, line ? 116 : 135, title, 12, '#ffd9e4').setOrigin(0.5));
  if (line) words.push(text(scene, 240, title ? 146 : 135, line, 12, '#fff3e0').setOrigin(0.5).setWordWrapWidth(420, true));
  words.forEach((w) => w.setDepth(96).setAlpha(0));
  scene.tweens.add({ targets: words, alpha: 1, duration: 350 });
  scene.time.delayedCall(hold, () => {
    gone();
    scene.tweens.add({ targets: [bg, ...words], alpha: 0, duration: 400, onComplete: () => { bg.destroy(); words.forEach((w) => w.destroy()); } });
  });
}

/** A label on a page: the place, with a little underline. */
export function pageLabel(scene: Phaser.Scene, cx: number, y: number, s: string) {
  const t = text(scene, cx, y, s, 12, '#7a5a8a').setOrigin(0.5);
  scene.add.rectangle(cx, y + 9, t.width + 8, 1, 0xd9c7c0);
  return t;
}

const clampX = (x: number, w: number, min: number, max: number) => Math.min(Math.max(x, min + w / 2), max - w / 2);

/** His message going out: a blue bubble with 已傳送 ✓ under it. Stays until destroyed. */
export function sentBubble(scene: Phaser.Scene, x: number, y: number, msg: string, sent: string, bounds: [number, number]) {
  const t = text(scene, 0, 0, msg, 12, '#ffffff').setOrigin(0.5);
  const w = t.width + 16;
  const g = scene.add.graphics();
  g.fillStyle(0x5a4650, 1).fillRoundedRect(-w / 2 - 1, -11, w + 2, 22, 8);
  g.fillStyle(0x6fa8dc, 1).fillRoundedRect(-w / 2, -10, w, 20, 7);
  g.fillTriangle(w / 2 - 12, 9, w / 2 - 4, 9, w / 2 - 6, 15);
  const parts: Phaser.GameObjects.GameObject[] = [g, t];
  if (sent) parts.push(text(scene, w / 2, 14, `${sent} ✓`, 12, '#5a4650').setOrigin(1, 0).setStroke('#fff3e0', 3));
  const c = scene.add.container(clampX(x, w, bounds[0], bounds[1]), y, parts).setDepth(40).setScale(0.3).setAlpha(0);
  scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
  scene.time.delayedCall(300, () => sfx.send());
  return c;
}

/** Her answer: a white bubble with her name over it. Stays until destroyed. */
export function replyBubble(scene: Phaser.Scene, x: number, y: number, msg: string, bounds: [number, number]) {
  const t = text(scene, 0, 0, msg, 12, '#5a4650').setOrigin(0.5);
  const w = t.width + 16;
  const g = scene.add.graphics();
  g.fillStyle(0x5a4650, 1).fillRoundedRect(-w / 2 - 1, -11, w + 2, 22, 8);
  g.fillStyle(0xfff8ee, 1).fillRoundedRect(-w / 2, -10, w, 20, 7);
  g.fillTriangle(-w / 2 + 4, 9, -w / 2 + 12, 9, -w / 2 + 6, 15);
  const parts: Phaser.GameObjects.GameObject[] = [g, t];
  if (CONFIG.story.girlName) parts.push(text(scene, -w / 2, -13, CONFIG.story.girlName, 12, '#c0607a').setOrigin(0, 1).setStroke('#fff3e0', 3));
  const c = scene.add.container(clampX(x, w, bounds[0], bounds[1]), y, parts).setDepth(40).setScale(0.3).setAlpha(0);
  scene.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.Out' });
  sfx.chime();
  return c;
}

/** A soft pulsing ring: "tap here". */
export function ring(scene: Phaser.Scene, x: number, y: number, r: number, depth = 30) {
  const c = scene.add.circle(x, y, r).setStrokeStyle(2, 0xff8fb1).setDepth(depth);
  scene.tweens.add({ targets: c, scale: 1.18, alpha: 0.35, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  return c;
}

/** A small window picture on a page: a RenderTexture with a frame drawn round it. */
export function windowPic(scene: Phaser.Scene, x: number, y: number, w: number, h: number, paint: (rt: Phaser.GameObjects.RenderTexture) => void) {
  const rt = scene.add.renderTexture(x, y, w, h).setOrigin(0);
  paint(rt);
  const f = scene.add.graphics();
  f.lineStyle(3, 0xb98d6b, 1).strokeRect(x - 1, y - 1, w + 2, h + 2);
  f.lineStyle(2, 0xb98d6b, 1).lineBetween(x + w / 2, y, x + w / 2, y + h);
  return { rt, frame: f };
}

/** draw an image into a RenderTexture (origin bottom-centre by default) */
export function stamp(scene: Phaser.Scene, rt: Phaser.GameObjects.RenderTexture, key: string, x: number, y: number, opts: { frame?: number; scale?: number; ox?: number; oy?: number; tint?: number; flip?: boolean } = {}) {
  const im = scene.make.image({ key, frame: opts.frame ?? 0, add: false }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 1).setScale(opts.scale ?? 1);
  if (opts.tint !== undefined) im.setTint(opts.tint);
  if (opts.flip) im.setFlipX(true);
  rt.draw(im, x, y);
  im.destroy();
}
