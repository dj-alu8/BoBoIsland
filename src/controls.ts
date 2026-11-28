import Phaser from 'phaser';
import { DEBUG, virtualInput } from './debug';
import { text } from './ui';
import { sfx } from './audio';

export type Action = 'left' | 'right' | 'stop' | 'drift' | 'balloon' | 'jump' | 'action';
type Mode = 'drive' | 'picnic';

interface TouchBtn {
  action: Action;
  base: Phaser.GameObjects.Image;
  container: Phaser.GameObjects.Container;
  label?: Phaser.GameObjects.Text;
  pointers: Set<number>;
}

const KEYMAP: Record<Mode, Partial<Record<Action, string[]>>> = {
  drive: {
    left: ['LEFT', 'A'],
    right: ['RIGHT', 'D'],
    stop: ['DOWN', 'S'],
    drift: ['SHIFT'],
    balloon: ['SPACE'],
  },
  picnic: {
    left: ['LEFT', 'A'],
    right: ['RIGHT', 'D'],
    jump: ['UP', 'W', 'SPACE'],
    action: ['E', 'ENTER'],
  },
};

export function isTouchDevice(scene: Phaser.Scene) {
  return DEBUG.forceTouch || scene.sys.game.device.input.touch;
}

/** Merges keyboard, on-screen touch buttons and the test autopilot into one input state. */
export class Controls {
  private keys = new Map<Action, Phaser.Input.Keyboard.Key[]>();
  private buttons: TouchBtn[] = [];
  private prev = new Map<Action, boolean>();
  private now = new Map<Action, boolean>();
  /** Presses that started since the last frame, so taps shorter than a frame still count. */
  private latched = new Set<Action>();
  readonly touch: boolean;
  private actionLabel?: Phaser.GameObjects.Text;
  private actionBtn?: TouchBtn;

  constructor(scene: Phaser.Scene, mode: Mode) {
    this.touch = isTouchDevice(scene);
    const kb = scene.input.keyboard;
    if (kb) {
      for (const [action, names] of Object.entries(KEYMAP[mode]) as [Action, string[]][]) {
        const keys = names.map((n) => kb.addKey(n, true));
        keys.forEach((k) => k.on('down', () => this.latched.add(action)));
        this.keys.set(action, keys);
      }
    }
    if (this.touch) this.buildTouch(scene, mode);
  }

  private buildTouch(scene: Phaser.Scene, mode: Mode) {
    scene.input.addPointer(3);
    const make = (x: number, y: number, action: Action, icon: string | null, label: string | null) => {
      const base = scene.add.image(0, 0, 'btn', 0);
      const parts: Phaser.GameObjects.GameObject[] = [base];
      let lbl: Phaser.GameObjects.Text | undefined;
      if (icon) parts.push(scene.add.image(0, 0, icon));
      if (label !== null) { lbl = text(scene, 0, 0, label, 12).setOrigin(0.5); parts.push(lbl); }
      const container = scene.add.container(x, y, parts).setScrollFactor(0).setDepth(9000).setAlpha(0.85);
      container.setSize(44, 44).setInteractive(new Phaser.Geom.Circle(22, 22, 24), Phaser.Geom.Circle.Contains);
      const btn: TouchBtn = { action, base, container, label: lbl, pointers: new Set() };
      container.on('pointerdown', (p: Phaser.Input.Pointer) => { btn.pointers.add(p.id); this.latched.add(action); base.setFrame(1); sfx.unlock(); });
      const release = (p: Phaser.Input.Pointer) => { btn.pointers.delete(p.id); if (!btn.pointers.size) base.setFrame(0); };
      container.on('pointerup', release);
      container.on('pointerout', release);
      this.buttons.push(btn);
      return btn;
    };
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      for (const b of this.buttons) { b.pointers.delete(p.id); if (!b.pointers.size) b.base.setFrame(0); }
    });
    make(34, 236, 'left', 'icon_left', null);
    make(84, 236, 'right', 'icon_right', null);
    if (mode === 'drive') {
      make(446, 236, 'balloon', 'icon_drop', null);
      make(398, 244, 'stop', null, '停');
      make(436, 188, 'drift', null, '甩');
    } else {
      make(446, 236, 'jump', null, '跳');
      this.actionBtn = make(398, 196, 'action', null, '');
      this.actionLabel = this.actionBtn.label;
      this.setActionLabel(null);
    }
  }

  /** Context label for the picnic action button; null hides it. */
  setActionLabel(label: string | null) {
    if (!this.actionBtn || !this.actionLabel) return;
    this.actionBtn.container.setVisible(!!label);
    if (label) this.actionLabel.setText(label);
  }

  /** Call once per frame before reading. */
  update() {
    for (const a of ['left', 'right', 'stop', 'drift', 'balloon', 'jump', 'action'] as Action[]) {
      this.prev.set(a, this.now.get(a) ?? false);
      const key = this.keys.get(a)?.some((k) => k.isDown) ?? false;
      const btn = this.buttons.some((b) => b.action === a && b.pointers.size > 0 && b.container.visible);
      this.now.set(a, key || btn || virtualInput[a] || this.latched.has(a));
    }
    this.latched.clear();
  }

  held(a: Action) {
    return this.now.get(a) ?? false;
  }

  pressed(a: Action) {
    return (this.now.get(a) ?? false) && !(this.prev.get(a) ?? false);
  }
}
