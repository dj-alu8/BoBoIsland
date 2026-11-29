import Phaser from 'phaser';
import { DEBUG, virtualInput } from './debug';
import { text } from './ui';
import { sfx } from './audio';
import { DRIVE_TOUCH, PICNIC_TOUCH, type TouchButton } from './story/stage';

export type Action = 'left' | 'right' | 'stop' | 'drift' | 'balloon' | 'jump' | 'action' | 'action2';
type Mode = 'drive' | 'picnic';

interface TouchBtn {
  action: Action;
  base: Phaser.GameObjects.Image;
  container: Phaser.GameObjects.Container;
  label?: Phaser.GameObjects.Text;
  pointers: Set<number>;
  spec: TouchButton;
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
    action2: ['Q', 'DOWN', 'S'],
  },
};

/** What each touch button shows: an icon key or a text label ('' = context label set later). */
const FACE: Partial<Record<Action, { icon?: string; label?: string }>> = {
  left: { icon: 'icon_left' },
  right: { icon: 'icon_right' },
  balloon: { icon: 'icon_drop' },
  stop: { label: '停' },
  drift: { label: '甩' },
  jump: { label: '跳' },
  action: { label: '' },
  action2: { label: '' },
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
    if (this.touch) this.buildTouch(scene, mode === 'drive' ? DRIVE_TOUCH : PICNIC_TOUCH);
  }

  private buildTouch(scene: Phaser.Scene, layout: TouchButton[]) {
    scene.input.addPointer(3);
    for (const spec of layout) {
      const action = spec.action as Action;
      const face = FACE[action] ?? {};
      const base = scene.add.image(0, 0, 'btn', 0);
      const parts: Phaser.GameObjects.GameObject[] = [base];
      let lbl: Phaser.GameObjects.Text | undefined;
      if (face.icon) parts.push(scene.add.image(0, 0, face.icon));
      if (face.label !== undefined) { lbl = text(scene, 0, 0, face.label, 12).setOrigin(0.5); parts.push(lbl); }
      const container = scene.add.container(spec.x, spec.y, parts).setScrollFactor(0).setDepth(9000).setAlpha(0.85);
      container.setSize(44, 44).setInteractive(new Phaser.Geom.Circle(22, 22, spec.r + 1), Phaser.Geom.Circle.Contains);
      const btn: TouchBtn = { action, base, container, label: lbl, pointers: new Set(), spec };
      container.on('pointerdown', (p: Phaser.Input.Pointer) => { btn.pointers.add(p.id); this.latched.add(action); base.setFrame(1); sfx.unlock(); });
      const release = (p: Phaser.Input.Pointer) => { btn.pointers.delete(p.id); if (!btn.pointers.size) base.setFrame(0); };
      container.on('pointerup', release);
      container.on('pointerout', release);
      this.buttons.push(btn);
      if (face.label === '') container.setVisible(false);
    }
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      for (const b of this.buttons) { b.pointers.delete(p.id); if (!b.pointers.size) b.base.setFrame(0); }
    });
  }

  /** Context label for a touch action button; null hides it. */
  setLabel(action: 'action' | 'action2', label: string | null) {
    const b = this.buttons.find((x) => x.action === action);
    if (!b || !b.label) return;
    b.container.setVisible(!!label);
    if (label) b.label.setText(label);
  }

  /** Show or hide a whole touch button (e.g. no jumping while everyone is sitting). */
  setVisible(action: Action, visible: boolean) {
    const b = this.buttons.find((x) => x.action === action);
    if (b) b.container.setVisible(visible);
  }

  /** Visible touch buttons, for the layout check. */
  visibleButtons() {
    return this.buttons.filter((b) => b.container.visible).map((b) => b.spec);
  }

  /** Call once per frame before reading. */
  update() {
    for (const a of ['left', 'right', 'stop', 'drift', 'balloon', 'jump', 'action', 'action2'] as Action[]) {
      this.prev.set(a, this.now.get(a) ?? false);
      const key = this.keys.get(a)?.some((k) => k.isDown) ?? false;
      const btn = this.buttons.some((b) => b.action === a && b.pointers.size > 0 && b.container.visible);
      this.now.set(a, key || btn || virtualInput[a] || this.latched.has(a));
    }
    // test recordings: light up the on-screen buttons the autopilot is pressing
    if (DEBUG.enabled) for (const b of this.buttons) if (!b.pointers.size) b.base.setFrame(virtualInput[b.action] ? 1 : 0);
    this.latched.clear();
  }

  held(a: Action) {
    return this.now.get(a) ?? false;
  }

  pressed(a: Action) {
    return (this.now.get(a) ?? false) && !(this.prev.get(a) ?? false);
  }
}
