import Phaser from 'phaser';
import { FONT, INK } from './config';
import { sfx } from './audio';
import { Storage } from './storage';

export function text(scene: Phaser.Scene, x: number, y: number, str: string, size = 12, color = INK) {
  return scene.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, align: 'center' });
}

/** Rounded pill button with a label. */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onClick: () => void,
  opts: { width?: number; fill?: number; size?: number } = {},
) {
  const w = opts.width ?? 96;
  const h = 26;
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const top = -h / 2 + (pressed ? 2 : 0);
    g.fillStyle(0x5a4650, 1);
    g.fillRoundedRect(-w / 2 - 1, -h / 2 - 1 + (pressed ? 2 : 0), w + 2, h + (pressed ? 1 : 3), 9);
    g.fillStyle(0xd9c7c0, 1);
    g.fillRoundedRect(-w / 2, top, w, h, 8);
    g.fillStyle(pressed ? 0xffd0dc : (opts.fill ?? 0xfff8ee), 1);
    g.fillRoundedRect(-w / 2, top, w, h - 3, 8);
    g.fillStyle(0xffffff, 0.7);
    if (!pressed) g.fillRoundedRect(-w / 2 + 6, top + 2, w - 12, 2, 1);
  };
  draw(false);
  const t = text(scene, 0, -1, label, opts.size ?? 12).setOrigin(0.5, 0.5);
  c.add([g, t]);
  c.setSize(w, h);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => { draw(true); t.y = 2; });
  c.on('pointerout', () => { draw(false); t.y = -1; });
  c.on('pointerup', () => {
    draw(false);
    t.y = -1;
    sfx.unlock();
    sfx.click();
    onClick();
  });
  return c;
}

/** Small round icon button (pause / mute). */
export function iconButton(scene: Phaser.Scene, x: number, y: number, icon: string, onClick: () => void, frame = 0) {
  const base = scene.add.image(0, 0, 'btn_small', 0);
  const ic = scene.add.image(0, 0, icon, frame);
  const c = scene.add.container(x, y, [base, ic]).setSize(24, 24).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => base.setFrame(1));
  c.on('pointerout', () => base.setFrame(0));
  c.on('pointerup', () => { base.setFrame(0); sfx.unlock(); onClick(); });
  return { container: c, icon: ic };
}

export function muteButton(scene: Phaser.Scene, x: number, y: number) {
  const b = iconButton(scene, x, y, 'icon_sound', () => {
    sfx.setMuted(!sfx.muted);
    b.icon.setFrame(sfx.muted ? 1 : 0);
  }, Storage.muted() ? 1 : 0);
  return b.container;
}

/** Rounded panel graphics centred at (x, y). */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = 0xfff8ee) {
  const g = scene.add.graphics();
  g.fillStyle(0x5a4650, 1);
  g.fillRoundedRect(x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 4, 10);
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 9);
  return g;
}

/** Speech bubble that follows a target object (world space). */
export class SpeechBubble {
  private container: Phaser.GameObjects.Container;
  private scene: Phaser.Scene;
  private target: { x: number; y: number } | null = null;
  private offsetY = -26;
  private hideTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(5000).setVisible(false);
  }

  say(target: { x: number; y: number }, who: string, msg: string, ms = 3200, offsetY = -26) {
    this.target = target;
    this.offsetY = offsetY;
    this.container.removeAll(true);
    const label = who ? `${who}：${msg}` : msg;
    const t = text(this.scene, 0, 0, label, 12).setWordWrapWidth(170, true).setOrigin(0.5, 1);
    const w = Math.max(40, t.width + 12);
    const h = t.height + 8;
    const g = this.scene.add.graphics();
    g.fillStyle(0x5a4650, 1);
    g.fillRoundedRect(-w / 2 - 1, -h - 1, w + 2, h + 2, 6);
    g.fillTriangle(-5, 0, 5, 0, 0, 7);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-w / 2, -h, w, h, 5);
    g.fillTriangle(-4, -1, 4, -1, 0, 5);
    t.setPosition(0, -4);
    this.container.add([g, t]);
    this.container.setVisible(true).setScale(0.6);
    this.scene.tweens.add({ targets: this.container, scale: 1, duration: 160, ease: 'Back.Out' });
    this.update();
    this.hideTimer?.remove();
    this.hideTimer = this.scene.time.delayedCall(ms, () => this.hide());
  }

  hide() {
    this.container.setVisible(false);
  }

  get visible() {
    return this.container.visible;
  }

  /** World-space bounds while showing (for the "nothing under a thumb" check). */
  bounds(): Phaser.Geom.Rectangle | null {
    return this.container.visible && this.container.alpha > 0 ? this.container.getBounds() : null;
  }

  update() {
    if (!this.target || !this.container.visible) return;
    this.container.setPosition(Math.round(this.target.x), Math.round(this.target.y + this.offsetY));
  }
}

/** Quick fade transition to another scene. */
export function goto(scene: Phaser.Scene, key: string, data?: object) {
  scene.cameras.main.fadeOut(350, 253, 233, 240);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(key, data));
}

/** Floating bubbles drifting up in the background (screen space). */
export function ambientBubbles(scene: Phaser.Scene, depth = 1) {
  return scene.add.particles(0, 0, 'bubble', {
    x: { min: 0, max: 480 },
    y: 280,
    speedY: { min: -18, max: -8 },
    speedX: { min: -4, max: 4 },
    scale: { min: 0.6, max: 1.3 },
    alpha: { start: 0.9, end: 0 },
    lifespan: 14000,
    frequency: 900,
    tint: [0xffffff, 0xffd6e2, 0xd6f0ff, 0xfff3c4],
  }).setScrollFactor(0).setDepth(depth);
}
