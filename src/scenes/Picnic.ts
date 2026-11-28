import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { DEBUG, applySpeed, report, virtualInput } from '../debug';
import type { Spot } from '../storage';
import { SpeechBubble, ambientBubbles, button, goto, iconButton, muteButton, panel, text } from '../ui';

const GROUND_Y = 232;
const WORLD_W = 960;
const ROCK = { x: 700, left: 644, right: 756, top: 190 };
const PLANK = { x0: 606, y0: GROUND_Y, x1: 650, y1: ROCK.top };
const SPOTS: Record<Spot, { x: number; y: number; label: string }> = {
  tree: { x: 330, y: GROUND_Y, label: '大樹下' },
  rock: { x: 702, y: ROCK.top, label: '矮平台' },
};
const GRAVITY = 760;
const JUMP_V = -330;
const WALK = 72;

type Phase = 'explore' | 'laying' | 'ready' | 'eating' | 'done' | 'leaving';

interface Cat {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  onRock: boolean;
  /** Jumped from right beside the rock: drifts toward it in the air so it lands on top (no precise timing needed). */
  climbDir?: number;
}

export class PicnicScene extends Phaser.Scene {
  private strawberries = 0;
  private controls!: Controls;
  private mumu!: Cat;
  private momo!: Cat;
  private phase: Phase = 'explore';
  private spot: Spot | null = null;
  private bubble!: SpeechBubble;
  private bubble2!: SpeechBubble;
  private glows = {} as Record<Spot, Phaser.GameObjects.Ellipse>;
  private plank!: Phaser.GameObjects.Image;
  private momoPath: { x: number; y: number }[] = [];
  private momoComplained = false;
  private mumuSeated = false;
  private spotLabels: Phaser.GameObjects.Text[] = [];
  private rockHinted = false;
  private walkClock = 0;
  private hint!: Phaser.GameObjects.Text;
  private paused = false;
  private pauseLayer?: Phaser.GameObjects.GameObject[];

  constructor() {
    super('Picnic');
  }

  init(data: { strawberries?: number }) {
    this.strawberries = data.strawberries ?? 0;
    this.phase = 'explore';
    this.spot = null;
    this.momoPath = [];
    this.momoComplained = false;
    this.mumuSeated = false;
    this.spotLabels = [];
    this.rockHinted = false;
    this.paused = false;
  }

  create() {
    report.scene = 'Picnic';
    report.picnicPhase = 'explore';
    applySpeed(this);

    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(-100);
    this.add.image(0, 204, 'hills').setOrigin(0, 1).setScale(1, 0.5).setScrollFactor(0.35, 0).setDepth(-90);
    for (const [x, y, sf] of [[60, 40, 0.1], [260, 26, 0.15], [520, 52, 0.12], [760, 30, 0.1]]) {
      const cl = this.add.image(x, y, 'cloud').setScrollFactor(sf, 0).setDepth(-95).setAlpha(0.95);
      this.tweens.add({ targets: cl, x: x + 30, duration: 9000 + x * 4, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    ambientBubbles(this, -80);
    this.add.tileSprite(0, GROUND_Y, WORLD_W, 16, 'ground', 0).setOrigin(0).setDepth(-50);
    this.add.tileSprite(0, GROUND_Y + 16, WORLD_W, 24, 'ground', 1).setOrigin(0).setDepth(-50);

    this.add.image(70, GROUND_Y + 2, 'kart_side', 1).setOrigin(0.5, 1).setDepth(-20);
    this.add.image(SPOTS.tree.x, GROUND_Y + 2, 'big_tree').setOrigin(0.5, 1).setDepth(-30);
    this.add.image(ROCK.x, GROUND_Y + 2, 'rock').setOrigin(0.5, 1).setDepth(-25);
    for (const x of [180, 470, 560, 860, 920]) this.add.image(x, GROUND_Y + 1, 'flowers_top').setOrigin(0.5, 1).setDepth(-21);
    this.add.image(520, GROUND_Y + 2, 'bush_top').setOrigin(0.5, 1).setDepth(-22);
    this.add.image(880, GROUND_Y + 2, 'bush_top').setOrigin(0.5, 1).setDepth(-22);

    const plankLen = Math.hypot(PLANK.x1 - PLANK.x0, PLANK.y1 - PLANK.y0);
    this.plank = this.add.image((PLANK.x0 + PLANK.x1) / 2, (PLANK.y0 + PLANK.y1) / 2 + 2, 'plank')
      .setRotation(Math.atan2(PLANK.y1 - PLANK.y0, PLANK.x1 - PLANK.x0))
      .setScale(plankLen / 40, 1).setDepth(-24).setVisible(false);

    for (const s of ['tree', 'rock'] as Spot[]) {
      const sp = SPOTS[s];
      const g = this.add.ellipse(sp.x, sp.y, 70, 8, 0xfff3c4, 0.35).setDepth(-10);
      this.tweens.add({ targets: g, alpha: 0.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.glows[s] = g;
      this.spotLabels.push(text(this, sp.x, sp.y - 38, sp.label, 12, '#8a6f7d').setOrigin(0.5).setAlpha(0.8).setDepth(-9));
    }

    const mk = (key: string, x: number): Cat => ({
      sprite: this.add.sprite(x, GROUND_Y, key, 0).setOrigin(0.5, 1).setDepth(10),
      x, y: GROUND_Y, vx: 0, vy: 0, onGround: true, onRock: false,
    });
    this.momo = mk('cat_momo', 96);
    this.mumu = mk('cat_mumu', 124);
    this.mumu.sprite.setDepth(11);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, 270).startFollow(this.mumu.sprite, true, 0.1, 0).setRoundPixels(true);
    cam.fadeIn(400, 253, 233, 240);

    this.controls = new Controls(this, 'picnic');
    this.bubble = new SpeechBubble(this);
    this.bubble2 = new SpeechBubble(this);
    this.hint = text(this, 240, 34, '', 12).setOrigin(0.5).setScrollFactor(0).setDepth(9000);

    this.add.graphics().setScrollFactor(0).setDepth(9499)
      .fillStyle(0x5a4650, 1).fillRoundedRect(4, 4, 58, 24, 9)
      .fillStyle(0xfff8ee, 0.95).fillRoundedRect(5, 5, 56, 21, 8);
    this.add.image(18, 16, 'basket').setScrollFactor(0).setDepth(9500);
    text(this, 30, 9, `× ${this.strawberries}`, 12).setScrollFactor(0).setDepth(9500);
    muteButton(this, 432, 16).setScrollFactor(0).setDepth(9500);
    iconButton(this, 460, 16, 'icon_pause', () => this.togglePause()).container.setScrollFactor(0).setDepth(9500);
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-P', () => this.togglePause());

    this.time.delayedCall(500, () => this.say(this.mumu, CONFIG.cats.mischief, '要在哪裡鋪野餐墊呢？', 3000));
    this.time.delayedCall(3800, () => this.say(this.momo, CONFIG.cats.tabby, '大樹下涼涼的…石頭上看得到海喔', 3600, true));
  }

  private say(cat: Cat, who: string, msg: string, ms = 2600, second = false) {
    (second ? this.bubble2 : this.bubble).say(cat.sprite, who, msg, ms, -26);
  }

  private lastToggle = 0;

  private togglePause() {
    // Phaser can re-emit a key-down while handling the key-up of a very quick tap; ignore the echo.
    const now = performance.now();
    if (now - this.lastToggle < 200) return;
    this.lastToggle = now;
    if (this.phase === 'leaving') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.tweens.pauseAll();
      this.time.paused = true;
      const dim = this.add.rectangle(240, 135, 480, 270, 0x5a4650, 0.35);
      const p = panel(this, 240, 135, 180, 120);
      const t = text(this, 240, 95, '休息一下～', 12).setOrigin(0.5);
      const b1 = button(this, 240, 128, '繼續野餐', () => this.togglePause(), { width: 120 });
      const b2 = button(this, 240, 162, '回小屋', () => { this.time.paused = false; goto(this, 'Title'); }, { width: 120 });
      this.pauseLayer = [dim, p, t, b1, b2];
      this.pauseLayer.forEach((o, i) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(20000 + i));
    } else {
      this.tweens.resumeAll();
      this.time.paused = false;
      this.pauseLayer?.forEach((o) => o.destroy());
      this.pauseLayer = undefined;
    }
  }

  update(_t: number, rawDelta: number) {
    this.bubble.update();
    this.bubble2.update();
    if (this.paused) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    this.walkClock += dt;
    if (DEBUG.autopilot) this.autopilot();
    this.controls.update();
    report.picnicPhase = this.phase;

    if (this.phase === 'explore') {
      this.moveMumu(dt);
      this.followMomo(dt);
      const near = this.nearSpot();
      this.glows.tree.setFillStyle(0xfff3c4, near === 'tree' ? 0.9 : 0.35);
      this.glows.rock.setFillStyle(0xfff3c4, near === 'rock' ? 0.9 : 0.35);
      this.setAction(near ? '鋪墊' : null, near ? `按 E 在${SPOTS[near].label}鋪野餐墊` : '');
      if (near && this.controls.pressed('action')) this.layMat(near);
    } else if (this.phase === 'laying') {
      this.walkPath(dt);
    } else if (this.phase === 'ready') {
      if (this.controls.pressed('action')) this.eat();
    } else if (this.phase === 'done') {
      if (this.controls.pressed('action')) this.takePhoto();
    }
  }

  private setAction(label: string | null, kbHint: string) {
    this.controls.setActionLabel(label);
    this.hint.setText(this.controls.touch ? '' : kbHint);
  }

  // ------------------------------------------------------------------ movement
  private moveMumu(dt: number) {
    const c = this.mumu;
    const dir = (this.controls.held('right') ? 1 : 0) - (this.controls.held('left') ? 1 : 0);
    c.vx = dir * WALK;
    const wallGap = Math.min(Math.abs(c.x - (ROCK.left - 8)), Math.abs(c.x - (ROCK.right + 8)));
    if (c.onGround && !c.onRock && wallGap < 28 && !this.rockHinted) {
      this.rockHinted = true;
      this.say(c, CONFIG.cats.mischief, this.controls.touch ? '按「跳」跳上石頭！' : '按 ↑ 跳上石頭！', 2600);
    }
    if (this.controls.pressed('jump') && c.onGround) {
      c.vy = JUMP_V;
      // jumping beside the rock carries 沐沐 over onto it in a normal arc, no direction needed
      c.climbDir = !c.onRock && wallGap < 28 ? (c.x < ROCK.x ? 1 : -1) : 0;
      c.onGround = false;
      report.usedJump = true;
      sfx.bubble();
      this.squash(c, 0.85, 1.15);
    }
    const airborne = !c.onGround;
    if (airborne && c.climbDir) {
      if (dir === 0 || dir === c.climbDir) c.vx = c.climbDir * WALK;
      else c.climbDir = 0; // player steered away: respect that
    }
    if (c.vx) c.sprite.setFlipX(c.vx < 0);
    c.vy += GRAVITY * dt;
    let nx = Phaser.Math.Clamp(c.x + c.vx * dt, 16, WORLD_W - 16);
    let ny = c.y + c.vy * dt;

    c.onGround = false;
    c.onRock = false;
    // land on rock top first: on a slow frame the feet can cross the top by several px in one step
    if (c.vy >= 0 && c.y <= ROCK.top + 4 && ny >= ROCK.top && nx > ROCK.left - 4 && nx < ROCK.right + 4) {
      ny = ROCK.top;
      c.vy = 0;
      c.onGround = true;
      c.onRock = true;
    } else if (c.y > ROCK.top + 4 && ny > ROCK.top + 4 && nx > ROCK.left - 8 && nx < ROCK.right + 8) {
      // beside the rock (feet below its top): the side is solid
      nx = c.x <= ROCK.x ? ROCK.left - 8 : ROCK.right + 8;
    }
    if (ny >= GROUND_Y) {
      ny = GROUND_Y;
      c.vy = 0;
      c.onGround = true;
    }
    if (c.onGround) {
      c.climbDir = 0;
      if (airborne) this.squash(c, 1.18, 0.84);
    }
    c.x = nx;
    c.y = ny;
    c.sprite.setPosition(Math.round(c.x), Math.round(c.y));
    if (!c.onGround) c.sprite.setFrame(3);
    else if (c.vx) c.sprite.setFrame(1 + (Math.floor(this.walkClock * 8) % 2));
    else c.sprite.setFrame(0);
  }

  /** Little stretch/squash on take-off and landing (sprite origin is at the feet). */
  private squash(c: Cat, sx: number, sy: number) {
    this.tweens.killTweensOf(c.sprite);
    c.sprite.setScale(sx, sy);
    this.tweens.add({ targets: c.sprite, scaleX: 1, scaleY: 1, duration: 140, ease: 'Quad.Out' });
  }

  private followMomo(dt: number) {
    const m = this.momo;
    const d = this.mumu;
    let target = d.x - (d.sprite.flipX ? -26 : 26);
    if (d.onRock || d.y < GROUND_Y - 4) {
      if (target > ROCK.left - 30 && target < ROCK.right + 30) target = d.x < ROCK.x ? ROCK.left - 22 : ROCK.right + 22;
      if (d.onRock && Math.abs(m.x - target) < 30 && !this.momoComplained) {
        this.momoComplained = true;
        m.sprite.setFrame(6);
        sfx.meow(0.85);
        this.say(m, CONFIG.cats.tabby, '喵～我跳不上去啦', 2600, true);
      }
    }
    // never walk into the rock
    if (target > ROCK.left - 22 && target < ROCK.right + 22) target = m.x < ROCK.x ? ROCK.left - 22 : ROCK.right + 22;
    const diff = target - m.x;
    if (Math.abs(diff) > 4) {
      m.x += Math.sign(diff) * Math.min(Math.abs(diff), 48 * dt);
      m.sprite.setFlipX(diff < 0).setFrame(1 + (Math.floor(this.walkClock * 6) % 2));
    } else if (Number(m.sprite.frame.name) !== 6) {
      m.sprite.setFrame(0);
    }
    m.sprite.setPosition(Math.round(m.x), Math.round(m.y));
  }

  private nearSpot(): Spot | null {
    const d = this.mumu;
    if (!d.onGround) return null;
    if (!d.onRock && Math.abs(d.x - SPOTS.tree.x) < 34) return 'tree';
    if (d.onRock && Math.abs(d.x - SPOTS.rock.x) < 44) return 'rock';
    return null;
  }

  // ------------------------------------------------------------------ picnic sequence
  private layMat(spot: Spot) {
    this.spot = spot;
    report.spot = spot;
    this.phase = 'laying';
    this.setAction(null, '');
    this.glows.tree.setVisible(false);
    this.glows.rock.setVisible(false);
    this.spotLabels.forEach((t) => t.setVisible(false));
    const sp = SPOTS[spot];
    sfx.pop();

    const mat = this.add.image(sp.x, sp.y + 2, 'mat').setOrigin(0.5, 1).setDepth(5).setScale(0.05, 1);
    this.tweens.add({ targets: mat, scaleX: 1.15, duration: 450, ease: 'Back.Out' });

    // snacks: cookies always, then the strawberries actually collected
    const items: { key: string; x: number }[] = [];
    for (let i = 0; i < CONFIG.cookies; i++) items.push({ key: 'cookie', x: sp.x - 15 + i * 8 });
    const shown = Math.min(this.strawberries, 12);
    if (this.strawberries > 12) items.push({ key: 'basket', x: sp.x + 12 });
    else for (let i = 0; i < shown; i++) items.push({ key: 'strawberry', x: sp.x + 9 + (i % 4) * 7 - (i >= 4 ? 3 : 0) });
    items.forEach((it, i) => {
      const row = it.key === 'strawberry' ? Math.floor(items.filter((x) => x.key === 'strawberry').indexOf(it) / 4) : 0;
      const s = this.add.image(it.x, sp.y - 4 - row * 5, it.key).setOrigin(0.5, 1).setDepth(6 + row * -0.1).setAlpha(0);
      this.time.delayedCall(500 + i * 120, () => {
        s.setAlpha(1).setScale(0.3);
        this.tweens.add({ targets: s, scale: 1, duration: 200, ease: 'Back.Out' });
        sfx.pop();
      });
    });

    // label showing what's on the mat
    const label = this.add.container(sp.x, sp.y - 44).setDepth(30).setAlpha(0);
    const g = this.add.graphics();
    g.fillStyle(0x5a4650, 1).fillRoundedRect(-41, -10, 82, 21, 7);
    g.fillStyle(0xffffff, 1).fillRoundedRect(-40, -9, 80, 18, 6);
    label.add([
      g,
      this.add.image(-30, 0, 'strawberry'),
      text(this, -22, -7, `× ${this.strawberries}`, 12),
      this.add.image(8, 0, 'cookie'),
      text(this, 15, -7, `× ${CONFIG.cookies}`, 12),
    ]);
    this.tweens.add({ targets: label, alpha: 1, y: sp.y - 48, delay: 700, duration: 300 });

    // both cats walk over and sit on the mat
    const m = this.momo;
    if (spot === 'rock') {
      this.momoPath = [
        { x: PLANK.x0 - 6, y: GROUND_Y },
        { x: PLANK.x0, y: GROUND_Y },
        { x: PLANK.x1, y: PLANK.y1 },
        { x: sp.x - 30, y: sp.y },
      ];
      if (m.x > ROCK.x) this.momoPath = [{ x: ROCK.right + 22, y: GROUND_Y }, { x: ROCK.left - 22, y: GROUND_Y }, ...this.momoPath];
      this.plank.setVisible(true).setAlpha(0);
      this.tweens.add({ targets: this.plank, alpha: 1, duration: 300 });
      this.time.delayedCall(300, () => this.say(this.mumu, CONFIG.cats.mischief, `${CONFIG.cats.tabby}，走木板上來～`, 2400));
    } else {
      this.momoPath = [{ x: sp.x - 30, y: sp.y }];
    }
    this.time.delayedCall(800, () => {
      this.mumu.x = sp.x + 31;
      this.mumu.y = sp.y;
      this.tweens.add({ targets: this.mumu.sprite, x: sp.x + 31, y: sp.y, duration: 400 });
      this.mumu.sprite.setFlipX(true).setFrame(4);
      this.mumuSeated = true;
      if (this.strawberries === 0) this.time.delayedCall(1200, () => this.say(this.mumu, CONFIG.cats.mischief, '沒有草莓也沒關係，我們帶了餅乾！', 3000));
      else this.time.delayedCall(1200, () => this.say(this.mumu, CONFIG.cats.mischief, `有 ${this.strawberries} 顆草莓耶～`, 2600));
    });
  }

  private walkPath(dt: number) {
    const m = this.momo;
    const next = this.momoPath[0];
    if (!next) {
      if (this.phase === 'laying' && this.mumuSeated) {
        m.sprite.setFlipX(false).setFrame(3);
        this.phase = 'ready';
        this.setAction('開吃', '按 E 開動！');
        sfx.meow(0.9);
      }
      return;
    }
    const dx = next.x - m.x, dy = next.y - m.y;
    const dist = Math.hypot(dx, dy);
    const step = 46 * dt;
    if (dist <= step) {
      m.x = next.x;
      m.y = next.y;
      this.momoPath.shift();
    } else {
      m.x += (dx / dist) * step;
      m.y += (dy / dist) * step;
    }
    m.sprite.setFlipX(dx < 0).setFrame(1 + (Math.floor(this.walkClock * 6) % 2)).setPosition(Math.round(m.x), Math.round(m.y));
  }

  private eat() {
    this.phase = 'eating';
    this.setAction(null, '');
    const sp = SPOTS[this.spot!];
    let t = 0;
    const munch = this.time.addEvent({
      delay: 260,
      repeat: 20,
      callback: () => {
        t++;
        this.momo.sprite.setFrame(t % 2 ? 4 : 5);
        if (Number(this.mumu.sprite.frame.name) !== 7) this.mumu.sprite.setFrame(t % 2 ? 6 : 5);
        if (t % 2) sfx.munch();
        const crumb = this.add.rectangle(sp.x + Phaser.Math.Between(-28, 28), sp.y - 14, 1, 1, 0xc98f4f).setDepth(20);
        this.tweens.add({ targets: crumb, y: sp.y - 4, alpha: 0, duration: 500, onComplete: () => crumb.destroy() });
      },
    });
    // the mischief: 沐沐 swipes the cookie 摸摸 is holding
    const held = this.add.image(this.momo.x + 8, this.momo.y - 10, 'cookie').setDepth(25);
    this.time.delayedCall(2400, () => {
      this.tweens.add({
        targets: held, x: this.mumu.x - 9, y: this.mumu.y - 12, duration: 260, ease: 'Quad.Out',
        onComplete: () => { held.destroy(); this.mumu.sprite.setFrame(7); },
      });
      sfx.bubble();
      this.time.delayedCall(300, () => this.say(this.mumu, CONFIG.cats.mischief, '嘿嘿～', 1800));
      this.time.delayedCall(700, () => { sfx.meow(0.8); this.say(this.momo, CONFIG.cats.tabby, '喂～那是我的餅乾！', 2200, true); });
    });
    this.time.delayedCall(5600, () => {
      munch.remove();
      this.momo.sprite.setFrame(3);
      this.mumu.sprite.setFrame(4);
      for (let i = 0; i < 5; i++) {
        const h = this.add.image(sp.x + Phaser.Math.Between(-20, 20), sp.y - 20, 'heart').setDepth(30);
        this.tweens.add({ targets: h, y: h.y - 24, alpha: 0, delay: i * 120, duration: 900, onComplete: () => h.destroy() });
      }
      this.say(this.momo, CONFIG.cats.tabby, '好飽～來拍張紀念照吧！', 2600, true);
      this.phase = 'done';
      this.setAction('拍照', '按 E 拍紀念照');
    });
  }

  private takePhoto() {
    this.phase = 'leaving';
    this.setAction(null, '');
    sfx.shutter();
    this.cameras.main.flash(250, 255, 255, 255);
    this.time.delayedCall(400, () => goto(this, 'Photo', { strawberries: this.strawberries, spot: this.spot }));
  }

  // ------------------------------------------------------------------ test autopilot
  private autopilot() {
    const v = virtualInput;
    v.left = v.right = v.jump = v.action = false;
    const wantRock = DEBUG.autopilot === 'balloon';
    const d = this.mumu;
    if (this.phase === 'explore') {
      if (!wantRock) {
        const diff = SPOTS.tree.x - d.x;
        if (Math.abs(diff) > 4) { v.right = diff > 0; v.left = diff < 0; }
        else v.action = this.walkClock % 0.5 < 0.1;
      } else if (!d.onRock) {
        v.right = true;
        if (d.onGround && d.x > ROCK.left - 30) v.jump = true;
      } else {
        const diff = SPOTS.rock.x - d.x;
        if (Math.abs(diff) > 4) { v.right = diff > 0; v.left = diff < 0; }
        else v.action = this.walkClock % 0.5 < 0.1;
      }
    } else if (this.phase === 'ready' || this.phase === 'done') {
      v.action = this.walkClock % 0.6 < 0.1;
    }
  }
}
