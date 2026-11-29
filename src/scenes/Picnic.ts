// 第三幕｜在南商碰面 + 第四幕｜坐一下.
// You walk 沐沐 from the parked kart past the 南商 gate; she comes out, he waves from the shade, 摸摸 finally
// climbs off the kart. Then: lay the mat, 坐一下, and the little seat-saving scene. Stand up / sit again anywhere.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { DEBUG, applySpeed, hooks, report, virtualInput, type LayoutItem } from '../debug';
import type { Spot } from '../storage';
import { MAT_HALF, seating, snackSpread, swatTarget, type Snack } from '../story/picnic';
import { GROUND_Y, STAGE, framing } from '../story/stage';
import { play } from '../story/play';
import { Trip, type TripData } from '../story/trip';
import { SpeechBubble, ambientBubbles, button, goto, iconButton, muteButton, panel, text } from '../ui';

const ROCK = STAGE.rock;
const PLANK = { x0: ROCK.left - 44, y0: GROUND_Y, x1: ROCK.left + 2, y1: ROCK.top };
const GRAVITY = 760;
const JUMP_V = -330;
const WALK = 72;
const PEOPLE_WALK = 64;

type Phase = 'explore' | 'meeting' | 'sitting' | 'sat' | 'leaving';

// person / cat sheet frames
const F = { stand: 0, walkA: 1, walkB: 2, wave: 5, sit: 6, sitPush: 7, sitLook: 8, photo: 9 };
const MOMO = { idle: 0, walkA: 1, walkB: 2, sit: 3, meow: 6, sitB: 7, climb: 8 };
const MUMU = { idle: 0, walkA: 1, walkB: 2, jump: 3, sit: 4, grin: 7, sitB: 8, paw: 9 };

interface Cat {
  sprite: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  onRock: boolean;
  climbDir?: number;
}

interface Mat {
  spot: Spot;
  x: number;
  y: number;
  parts: Phaser.GameObjects.GameObject[];
  snacks: { key: string; sprite: Phaser.GameObjects.Image }[];
  boyBag: Phaser.GameObjects.Image | null;
  girlBag: Phaser.GameObjects.Image | null;
}

export class PicnicScene extends Phaser.Scene {
  private trip!: Trip;
  private controls!: Controls;
  private mumu!: Cat;
  private momo!: Phaser.GameObjects.Sprite;
  private momoActive = false;
  private boy!: Phaser.GameObjects.Sprite;
  private girl!: Phaser.GameObjects.Sprite;
  private kart!: Phaser.GameObjects.Image;
  private zzz!: Phaser.GameObjects.Text;
  private phase: Phase = 'explore';
  private meetingDone = false;
  private girlOut = false;
  private fullSitDone = false;
  private swatted: Snack | null = null;
  private mat: Mat | null = null;
  private bubbles: SpeechBubble[] = [];
  private glows = {} as Record<Spot, Phaser.GameObjects.Ellipse>;
  private spotLabels: Phaser.GameObjects.Text[] = [];
  private plank!: Phaser.GameObjects.Image;
  private hint!: Phaser.GameObjects.Text;
  private walkClock = 0;
  private momoComplained = false;
  private rockHinted = false;
  private idleTimers: Phaser.Time.TimerEvent[] = [];
  private paused = false;
  private pauseLayer?: Phaser.GameObjects.GameObject[];
  private lastToggle = 0;

  constructor() {
    super('Picnic');
  }

  init(data: { trip?: Partial<TripData>; strawberries?: number }) {
    this.trip = Trip.from(data.trip ?? { fromCrates: data.strawberries ?? 0 }, CONFIG.cookies);
    Object.assign(this, {
      phase: 'explore', meetingDone: false, girlOut: false, fullSitDone: false, swatted: null, mat: null,
      bubbles: [], spotLabels: [], momoActive: false, momoComplained: false, rockHinted: false, idleTimers: [], paused: false,
    });
  }

  create() {
    report.scene = 'Picnic';
    report.picnic.phase = 'explore';
    report.trip = this.trip.toJSON();
    report.picnic.strawberries = this.trip.strawberries;
    applySpeed(this);
    this.buildStage();

    this.mumu = {
      sprite: this.add.sprite(STAGE.mumuStart, GROUND_Y, 'cat_mumu', MUMU.idle).setOrigin(0.5, 1).setDepth(14),
      x: STAGE.mumuStart, y: GROUND_Y, vx: 0, vy: 0, onGround: true, onRock: false,
    };
    this.momo = this.add.sprite(STAGE.kartX, GROUND_Y, 'cat_momo', MOMO.idle).setOrigin(0.5, 1).setDepth(13).setVisible(false);
    this.boy = this.add.sprite(STAGE.boyWait, GROUND_Y, 'boy', F.stand).setOrigin(0.5, 1).setDepth(11).setFlipX(true);
    this.girl = this.add.sprite(STAGE.gateX + 18, GROUND_Y, 'girl', F.stand).setOrigin(0.5, 1).setDepth(-31).setAlpha(0);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, STAGE.worldW, 270).startFollow(this.mumu.sprite, true, 0.1, 0).setRoundPixels(true);
    cam.fadeIn(400, 253, 233, 240);

    this.controls = new Controls(this, 'picnic');
    for (let i = 0; i < 4; i++) this.bubbles.push(new SpeechBubble(this));
    this.hint = text(this, 240, 34, '', 12).setOrigin(0.5).setScrollFactor(0).setDepth(9000).setStroke('#fff8ee', 3);
    this.add.graphics().setScrollFactor(0).setDepth(9499)
      .fillStyle(0x5a4650, 1).fillRoundedRect(4, 4, 58, 24, 9)
      .fillStyle(0xfff8ee, 0.95).fillRoundedRect(5, 5, 56, 21, 8);
    this.add.image(18, 16, 'basket').setScrollFactor(0).setDepth(9500);
    text(this, 30, 9, `× ${this.trip.strawberries}`, 12).setScrollFactor(0).setDepth(9500);
    muteButton(this, 432, 16).setScrollFactor(0).setDepth(9500);
    iconButton(this, 460, 16, 'icon_pause', () => this.togglePause()).container.setScrollFactor(0).setDepth(9500);
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-P', () => this.togglePause());

    hooks.layout = () => this.layoutForTest();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      sfx.ambientStop();
      hooks.layout = () => ({ items: [], buttons: [] });
    });

    this.time.delayedCall(600, () => this.say(this.mumu.sprite, CONFIG.cats.mischief, `走～去${CONFIG.story.schools.girl}門口！`, 2600));
    this.setAction(null, null, '← → 走路');
  }

  // ------------------------------------------------------------------ the set
  private buildStage() {
    const S = CONFIG.story;
    const W = STAGE.worldW;
    this.add.image(0, 0, 'sky_dusk').setOrigin(0).setScrollFactor(0).setDepth(-100);
    this.add.image(0, 204, 'hills_dusk').setOrigin(0, 1).setScale(1.4, 0.5).setScrollFactor(0.35, 0).setDepth(-90);
    for (const [x, y, sf] of [[60, 40, 0.1], [260, 26, 0.15], [520, 52, 0.12]]) {
      const cl = this.add.image(x, y, 'cloud').setScrollFactor(sf, 0).setDepth(-95).setAlpha(0.9).setTint(0xffe0cc);
      this.tweens.add({ targets: cl, x: x + 30, duration: 9000 + x * 4, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    ambientBubbles(this, -80);
    this.add.tileSprite(0, GROUND_Y, W, 16, 'ground', 0).setOrigin(0).setDepth(-50);
    this.add.tileSprite(0, GROUND_Y + 16, W, 24, 'ground', 1).setOrigin(0).setDepth(-50);

    // after-school street by the parked kart
    this.add.image(60, GROUND_Y + 2, 'shop').setOrigin(0.5, 1).setDepth(-40);
    for (const x of [120, 420]) {
      this.add.image(x, GROUND_Y + 2, 'lamp').setOrigin(0.5, 1).setDepth(-38);
      this.add.ellipse(x, GROUND_Y - 56, 34, 22, 0xffd89a, 0.3).setDepth(-37).setBlendMode(Phaser.BlendModes.ADD);
    }
    this.add.image(330, GROUND_Y + 2, 'bike').setOrigin(0.5, 1).setDepth(-38);
    this.kart = this.add.image(STAGE.kartX, GROUND_Y + 2, 'kart_side', 2).setOrigin(0.5, 1).setDepth(-20);
    this.zzz = text(this, STAGE.kartX - 2, GROUND_Y - 38, 'z z', 12, '#8a6f7d').setOrigin(0.5).setDepth(-19);
    this.tweens.add({ targets: this.zzz, y: this.zzz.y - 4, alpha: 0.4, duration: 900, yoyo: true, repeat: -1 });

    // 南商: building, walls, gate with its warm lamps and the name plate
    const gx = STAGE.gateX;
    this.add.image(gx, 204, 'school_bldg').setOrigin(0.5, 1).setDepth(-45);
    this.add.tileSprite(gx - 230, GROUND_Y - 34, 148, 34, 'wall').setOrigin(0).setDepth(-34);
    this.add.tileSprite(gx + 82, GROUND_Y - 34, 120, 34, 'wall').setOrigin(0).setDepth(-34);
    this.add.image(gx, GROUND_Y + 2, 'gate').setOrigin(0.5, 1).setDepth(-30);
    this.add.ellipse(gx, GROUND_Y - 6, 200, 26, 0xffc98a, 0.25).setDepth(-29).setBlendMode(Phaser.BlendModes.ADD);
    for (const x of [gx - 73, gx + 73]) this.add.circle(x, GROUND_Y - 79, 14, 0xffe0a0, 0.25).setDepth(-29).setBlendMode(Phaser.BlendModes.ADD);
    const py = STAGE.plateY + STAGE.plateH / 2;
    this.add.image(gx, py, 'plate').setDepth(-28);
    this.add.image(gx - 26, py, 'emblem_tncvs').setScale(0.8).setDepth(-27);
    text(this, gx + 8, py, S.schools.girl, 12, '#5a4650').setOrigin(0.5).setDepth(-27);

    // the tree he waits under, its dappled shade, and the low rock further on
    const tx = STAGE.spots.tree;
    this.add.image(tx, GROUND_Y + 2, 'big_tree').setOrigin(0.5, 1).setDepth(-30);
    this.add.ellipse(tx - 10, GROUND_Y + 2, 150, 14, 0x3b4a30, 0.18).setDepth(-26);
    for (let i = 0; i < 6; i++) {
      const d = this.add.ellipse(tx - 60 + i * 22, GROUND_Y + 1 - (i % 2) * 3, 10, 3, 0xfff0c0, 0.25).setDepth(-25).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: d, alpha: 0.05, duration: 1300 + i * 230, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    this.add.image(ROCK.x, GROUND_Y + 2, 'rock').setOrigin(0.5, 1).setDepth(-25);
    for (const x of [470, 900, 1230]) this.add.image(x, GROUND_Y + 1, 'flowers_top').setOrigin(0.5, 1).setDepth(-21);
    this.add.image(1260, GROUND_Y + 2, 'bush_top').setOrigin(0.5, 1).setDepth(-22);

    const plankLen = Math.hypot(PLANK.x1 - PLANK.x0, PLANK.y1 - PLANK.y0);
    this.plank = this.add.image((PLANK.x0 + PLANK.x1) / 2, (PLANK.y0 + PLANK.y1) / 2 + 2, 'plank')
      .setRotation(Math.atan2(PLANK.y1 - PLANK.y0, PLANK.x1 - PLANK.x0)).setScale(plankLen / 40, 1).setDepth(-24).setVisible(false);

    for (const s of ['tree', 'rock'] as Spot[]) {
      const x = STAGE.spots[s];
      const y = s === 'tree' ? GROUND_Y : ROCK.top;
      const g = this.add.ellipse(x, y, MAT_HALF * 2, 8, 0xfff3c4, 0.35).setDepth(-10).setVisible(false);
      this.tweens.add({ targets: g, alpha: 0.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      this.glows[s] = g;
      this.spotLabels.push(text(this, x, y - 52, s === 'tree' ? '大樹下' : '矮平台', 12, '#8a6f7d').setOrigin(0.5).setAlpha(0).setDepth(-9));
    }
  }

  // ------------------------------------------------------------------ helpers
  private say(target: { x: number; y: number }, who: string, msg: string, ms = 2600, offsetY = -28) {
    if (!msg) return;
    const b = this.bubbles.find((x) => !x.visible) ?? this.bubbles[0];
    b.say(target, who, msg, ms, offsetY);
  }

  private personSay(p: Phaser.GameObjects.Sprite, name: string, msg: string, ms: number) {
    const seated = Number(p.frame.name) >= F.sit;
    this.say(p, name, msg, ms, seated ? -38 : -50);
  }

  /** Timed beat that is skipped if the scene was left meanwhile. */
  private at(ms: number, fn: () => void) {
    return this.time.delayedCall(ms, () => { if (this.scene.isActive()) fn(); });
  }

  private setAction(a1: string | null, a2: string | null, kbHint?: string) {
    this.controls.setLabel('action', a1);
    this.controls.setLabel('action2', a2);
    report.action = a1 ?? '';
    report.action2 = a2 ?? '';
    if (kbHint !== undefined) this.hint.setText(this.controls.touch ? '' : kbHint);
  }

  /** Walk a sprite through points (people and 摸摸 share frame numbers for stand/walk). */
  private walkTo(sp: Phaser.GameObjects.Sprite, pts: { x: number; y: number }[], speed: number, done?: () => void) {
    this.tweens.killTweensOf(sp);
    sp.setScale(1);
    const next = (i: number) => {
      if (i >= pts.length) { sp.setFrame(0); done?.(); return; }
      const p = pts[i];
      const d = Math.hypot(p.x - sp.x, p.y - sp.y);
      if (d < 1) { next(i + 1); return; }
      if (Math.abs(p.x - sp.x) > 0.5) sp.setFlipX(p.x < sp.x);
      let t = 0;
      this.tweens.add({
        targets: sp, x: p.x, y: p.y, duration: (d / speed) * 1000,
        onUpdate: () => { t++; sp.setFrame(1 + (Math.floor(t / 7) % 2)); },
        onComplete: () => next(i + 1),
      });
    };
    next(0);
  }

  /** Route from where a sprite stands to a seat at x on the given spot (via the plank for the rock). */
  private routeTo(sp: Phaser.GameObjects.Sprite, x: number, spot: Spot) {
    const onRockNow = sp.y < GROUND_Y - 10;
    if (spot === 'tree') {
      return onRockNow ? [{ x: PLANK.x1, y: PLANK.y1 }, { x: PLANK.x0, y: GROUND_Y }, { x, y: GROUND_Y }] : [{ x, y: GROUND_Y }];
    }
    return onRockNow ? [{ x, y: ROCK.top }] : [{ x: PLANK.x0, y: GROUND_Y }, { x: PLANK.x1, y: PLANK.y1 }, { x, y: ROCK.top }];
  }

  private pan(minX: number, maxX: number, ms = 700) {
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(framing(minX, maxX) + 240, 135, ms, 'Sine.easeInOut', true);
  }

  private follow() {
    this.cameras.main.startFollow(this.mumu.sprite, true, 0.1, 0);
  }

  // ------------------------------------------------------------------ update
  update(_t: number, rawDelta: number) {
    for (const b of this.bubbles) b.update();
    if (this.paused) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    this.walkClock += dt;
    if (DEBUG.autopilot) this.autopilot();
    this.controls.update();
    report.picnic.phase = this.phase;
    report.picnic.onRock = this.mumu.onRock;

    if (this.phase === 'explore') {
      this.moveMumu(dt);
      if (this.momoActive) this.followMomo(dt);
      if (!this.girlOut && this.mumu.x >= STAGE.girlTrigger) this.girlWalksOut();
      if (!this.meetingDone) {
        if (this.mumu.x >= STAGE.meetTrigger) this.startMeeting();
        return;
      }
      const near = this.nearSpot();
      this.glows.tree.setFillStyle(0xfff3c4, near === 'tree' ? 0.9 : 0.35);
      this.glows.rock.setFillStyle(0xfff3c4, near === 'rock' ? 0.9 : 0.35);
      if (!near) this.setAction(null, null, '');
      else if (!this.mat) this.setAction('鋪墊', null, `按 E 在${near === 'tree' ? '大樹下' : '矮平台'}鋪野餐墊`);
      else this.setAction('坐一下', null, '按 E 坐一下');
      if (near && this.controls.pressed('action')) {
        if (!this.mat) this.layMat(near);
        else this.sit(near);
      }
    } else if (this.phase === 'sat') {
      if (this.controls.pressed('action')) this.takePhoto();
      else if (this.controls.pressed('action2')) this.standUp();
    }
  }

  // ------------------------------------------------------------------ 沐沐 (player) and 摸摸 (follows)
  private moveMumu(dt: number) {
    const c = this.mumu;
    const dir = (this.controls.held('right') ? 1 : 0) - (this.controls.held('left') ? 1 : 0);
    c.vx = dir * WALK;
    const wallGap = Math.min(Math.abs(c.x - (ROCK.left - 8)), Math.abs(c.x - (ROCK.right + 8)));
    if (this.meetingDone && c.onGround && !c.onRock && wallGap < 28 && !this.rockHinted) {
      this.rockHinted = true;
      this.say(c.sprite, CONFIG.cats.mischief, this.controls.touch ? '按「跳」可以跳上石頭！' : '按 ↑ 可以跳上石頭！', 2600);
    }
    if (this.controls.pressed('jump') && c.onGround) {
      c.vy = JUMP_V;
      c.climbDir = !c.onRock && wallGap < 28 ? (c.x < ROCK.x ? 1 : -1) : 0;
      c.onGround = false;
      report.picnic.usedJump = true;
      sfx.bubble();
      this.squash(c.sprite, 0.85, 1.15);
    }
    const airborne = !c.onGround;
    if (airborne && c.climbDir) {
      if (dir === 0 || dir === c.climbDir) c.vx = c.climbDir * WALK;
      else c.climbDir = 0;
    }
    if (c.vx) c.sprite.setFlipX(c.vx < 0);
    c.vy += GRAVITY * dt;
    let nx = Phaser.Math.Clamp(c.x + c.vx * dt, 16, STAGE.worldW - 16);
    if (!this.meetingDone) nx = Math.min(nx, STAGE.meetTrigger + 4);
    let ny = c.y + c.vy * dt;
    c.onGround = false;
    c.onRock = false;
    // land on the rock first: on a slow frame the feet can cross its top by several px in one step
    if (c.vy >= 0 && c.y <= ROCK.top + 4 && ny >= ROCK.top && nx > ROCK.left - 4 && nx < ROCK.right + 4) {
      ny = ROCK.top; c.vy = 0; c.onGround = true; c.onRock = true;
    } else if (c.y > ROCK.top + 4 && ny > ROCK.top + 4 && nx > ROCK.left - 8 && nx < ROCK.right + 8) {
      nx = c.x <= ROCK.x ? ROCK.left - 8 : ROCK.right + 8;
    }
    if (ny >= GROUND_Y) { ny = GROUND_Y; c.vy = 0; c.onGround = true; }
    if (c.onGround) { c.climbDir = 0; if (airborne) this.squash(c.sprite, 1.18, 0.84); }
    c.x = nx;
    c.y = ny;
    c.sprite.setPosition(Math.round(c.x), Math.round(c.y));
    if (!c.onGround) c.sprite.setFrame(MUMU.jump);
    else if (c.vx) c.sprite.setFrame(1 + (Math.floor(this.walkClock * 8) % 2));
    else c.sprite.setFrame(MUMU.idle);
  }

  private squash(sp: Phaser.GameObjects.Sprite, sx: number, sy: number) {
    sp.setScale(sx, sy);
    this.tweens.add({ targets: sp, scaleX: 1, scaleY: 1, duration: 140, ease: 'Quad.Out' });
  }

  /** 摸摸 waddles after 沐沐 — slow when close, a bit quicker when left far behind. */
  private followMomo(dt: number) {
    const m = this.momo;
    const d = this.mumu;
    let target = d.x - (d.sprite.flipX ? -28 : 28);
    if (d.onRock || d.y < GROUND_Y - 4) {
      if (target > ROCK.left - 30 && target < ROCK.right + 30) target = d.x < ROCK.x ? ROCK.left - 22 : ROCK.right + 22;
      if (d.onRock && Math.abs(m.x - target) < 30 && !this.momoComplained) {
        this.momoComplained = true;
        m.setFrame(MOMO.meow);
        sfx.meow(0.85);
        this.say(m, CONFIG.cats.tabby, '喵～我跳不上去啦', 2400);
      }
    }
    if (target > ROCK.left - 22 && target < ROCK.right + 22) target = m.x < ROCK.x ? ROCK.left - 22 : ROCK.right + 22;
    const diff = target - m.x;
    const speed = Phaser.Math.Clamp(Math.abs(diff) * 0.6, 40, 110);
    if (Math.abs(diff) > 4) {
      m.x += Math.sign(diff) * Math.min(Math.abs(diff), speed * dt);
      m.setFlipX(diff < 0).setFrame(1 + (Math.floor(this.walkClock * 6) % 2));
    } else if (Number(m.frame.name) !== MOMO.meow) {
      m.setFrame(MOMO.idle);
    }
    m.y = GROUND_Y;
  }

  private nearSpot(): Spot | null {
    const d = this.mumu;
    if (!d.onGround) return null;
    if (!d.onRock && Math.abs(d.x - STAGE.spots.tree) < 40) return 'tree';
    if (d.onRock && Math.abs(d.x - STAGE.spots.rock) < 48) return 'rock';
    return null;
  }

  // ------------------------------------------------------------------ 第三幕：碰面
  private girlWalksOut() {
    this.girlOut = true;
    const g = this.girl;
    // walkTo clears the sprite's tweens, so start walking first and fade her in afterwards
    this.walkTo(g, [{ x: STAGE.girlStop, y: GROUND_Y }], PEOPLE_WALK * 0.7, () => g.setFlipX(false));
    this.tweens.add({ targets: g, alpha: 1, duration: 300 });
    this.time.delayedCall(250, () => g.setDepth(10));
  }

  private startMeeting() {
    this.phase = 'meeting';
    this.setAction(null, null, '');
    if (!this.girlOut) this.girlWalksOut();
    const M = CONFIG.story.meet;
    const { mumu, boy, girl } = this;
    report.picnic.meetBeat = 'start';

    // 沐沐 trots ahead to watch; the camera settles on the two of them
    this.walkTo(mumu.sprite, [{ x: STAGE.mumuWatch, y: GROUND_Y }], WALK, () => { mumu.sprite.setFlipX(false).setFrame(MUMU.sit); });
    this.pan(STAGE.girlStop - 20, STAGE.boyWait + 20, 800);

    // he raises a hand … she sees him and waves back
    this.at(1100, () => { report.picnic.meetBeat = 'boyWave'; boy.setFlipX(true).setFrame(F.wave); sfx.click(); });
    this.at(1800, () => {
      girl.setFlipX(false);
      const bang = text(this, girl.x + 2, girl.y - 56, '！', 12, '#c94b5e').setOrigin(0.5).setDepth(5000);
      this.tweens.add({ targets: bang, y: bang.y - 4, duration: 150, yoyo: true, onComplete: () => this.time.delayedCall(350, () => bang.destroy()) });
    });
    this.at(2200, () => { report.picnic.meetBeat = 'wave'; girl.setFrame(F.wave); });
    // they lower their hands and start to walk off together …
    this.at(3300, () => {
      boy.setFrame(F.stand);
      girl.setFrame(F.stand);
      boy.setFlipX(false);
      this.walkTo(girl, [{ x: STAGE.boyWait - 24, y: GROUND_Y }], PEOPLE_WALK * 0.8, () => girl.setFlipX(false));
    });
    // … and both look back: 摸摸 is only now climbing off the kart
    this.at(5200, () => {
      report.picnic.meetBeat = 'lookBack';
      boy.setFlipX(true).setFrame(F.stand);
      girl.setFlipX(true).setFrame(F.stand);
      this.pan(STAGE.kartX - 100, STAGE.kartX + 100, 900);
    });
    this.at(6300, () => {
      report.picnic.meetBeat = 'momoClimb';
      this.zzz.setVisible(false);
      this.kart.setFrame(1);
      const m = this.momo;
      m.setVisible(true).setPosition(STAGE.kartX + 4, GROUND_Y - 13).setFrame(MOMO.climb).setFlipX(false);
      this.tweens.add({ targets: m, x: STAGE.kartX + 30, duration: 1500, ease: 'Sine.InOut' });
      this.tweens.add({ targets: m, y: GROUND_Y, duration: 1500, ease: 'Quad.In' });
    });
    this.at(7900, () => {
      report.picnic.meetBeat = 'momoDown';
      this.momo.setFrame(MOMO.idle);
      this.squash(this.momo, 1.15, 0.86);
      sfx.meow(0.8);
    });
    // once it's steady on its feet, back to them; 沐沐 grumbles, he says let's go
    this.at(8600, () => {
      this.pan(STAGE.girlStop - 20, STAGE.boyWait + 20, 900);
      this.momoActive = true;
    });
    this.at(9600, () => this.say(mumu.sprite, CONFIG.cats.mischief, M.catLine, 1800));
    this.at(10400, () => {
      report.picnic.meetBeat = 'line';
      this.personSay(boy, CONFIG.story.boyName, M.boyLine, 2400);
    });
    this.at(12000, () => {
      this.meetingDone = true;
      report.picnic.meetingDone = true;
      report.picnic.meetBeat = 'done';
      this.phase = 'explore';
      mumu.x = mumu.sprite.x;
      mumu.y = GROUND_Y;
      this.follow();
      this.showSpotHints(true);
      // they stroll over to the shade of the tree
      this.walkTo(boy, [{ x: STAGE.spots.tree - 64, y: GROUND_Y }], PEOPLE_WALK, () => boy.setFlipX(false));
      this.walkTo(girl, [{ x: STAGE.spots.tree - 86, y: GROUND_Y }], PEOPLE_WALK, () => girl.setFlipX(false));
    });
  }

  /** The glowing spot markers and their labels: shown while looking for a place, hidden while sitting. */
  private showSpotHints(on: boolean) {
    for (const g of Object.values(this.glows)) g.setVisible(on);
    for (const t of this.spotLabels) { this.tweens.killTweensOf(t); this.tweens.add({ targets: t, alpha: on ? 0.85 : 0, duration: 300 }); }
  }

  // ------------------------------------------------------------------ 第四幕：鋪墊、坐一下
  private layMat(spot: Spot) {
    this.mat = this.createMat(spot, true);
    sfx.pop();
  }

  private createMat(spot: Spot, withLabel: boolean): Mat {
    const x = STAGE.spots[spot];
    const y = spot === 'tree' ? GROUND_Y : ROCK.top;
    const parts: Phaser.GameObjects.GameObject[] = [];
    // warm light pools on the mat
    parts.push(this.add.ellipse(x, y - 4, MAT_HALF * 2 + 30, 26, 0xffc98a, 0.22).setDepth(4).setBlendMode(Phaser.BlendModes.ADD));
    const mat = this.add.image(x, y + 2, 'mat').setOrigin(0.5, 1).setDepth(5).setScale(0.05, 1);
    this.tweens.add({ targets: mat, scaleX: (MAT_HALF * 2) / 66, duration: 450, ease: 'Back.Out' });
    parts.push(mat);
    const snacks = snackSpread(this.trip.strawberries, this.trip.cookies).map((it, i) => {
      const s = this.add.image(x + it.dx, y + 3 + it.dy, it.key).setOrigin(0.5, 1).setDepth(16 - it.dy * 0.01).setAlpha(0);
      this.time.delayedCall(350 + i * 90, () => { s.setAlpha(1).setScale(0.3); this.tweens.add({ targets: s, scale: 1, duration: 180, ease: 'Back.Out' }); });
      return { key: it.key, sprite: s };
    });
    if (this.swatted) {
      // keep the paw-swatted snack where 沐沐 left it
      const s = [...snacks].reverse().find((n) => n.key === this.swatted);
      if (s) s.sprite.x += 7;
    }
    if (withLabel) {
      const label = this.add.container(x, y - 66).setDepth(30).setAlpha(0);
      const g = this.add.graphics();
      g.fillStyle(0x5a4650, 1).fillRoundedRect(-41, -10, 82, 21, 7);
      g.fillStyle(0xffffff, 1).fillRoundedRect(-40, -9, 80, 18, 6);
      label.add([g, this.add.image(-30, 0, 'strawberry'), text(this, -22, -7, `× ${this.trip.strawberries}`, 12),
        this.add.image(8, 0, 'cookie'), text(this, 15, -7, `× ${this.trip.cookies}`, 12)]);
      this.tweens.add({ targets: label, alpha: 1, duration: 300, delay: 400 });
      this.tweens.add({ targets: label, alpha: 0, duration: 400, delay: 3200, onComplete: () => label.destroy() });
    }
    if (spot === 'rock') { this.plank.setVisible(true).setAlpha(0); this.tweens.add({ targets: this.plank, alpha: 1, duration: 300 }); }
    return { spot, x, y, parts, snacks, boyBag: null, girlBag: null };
  }

  private moveMat(spot: Spot) {
    const old = this.mat!;
    const { boyBag, girlBag } = old;
    for (const p of old.parts) p.destroy();
    for (const s of old.snacks) s.sprite.destroy();
    this.mat = this.createMat(spot, false);
    const s = seating(this.mat.x);
    // the bags come along
    if (boyBag) { boyBag.setPosition(s.boyBag, this.mat.y + 1); this.mat.boyBag = boyBag; }
    if (girlBag) { girlBag.setPosition(s.girlBag, this.mat.y + 1); this.mat.girlBag = girlBag; }
  }

  private sit(spot: Spot) {
    if (this.mat && this.mat.spot !== spot) this.moveMat(spot);
    const mat = this.mat!;
    report.picnic.spot = spot;
    this.phase = 'sitting';
    this.setAction(null, null, '');
    this.controls.setVisible('jump', false);
    this.showSpotHints(false);
    const s = seating(mat.x);
    this.pan(s.boyBag - 10, s.mumu + 10, 600);

    // 沐沐 hops to the end of the mat, right by the snacks
    const mumu = this.mumu;
    this.walkTo(mumu.sprite, this.routeTo(mumu.sprite, s.mumu, spot), WALK, () => mumu.sprite.setFlipX(true).setFrame(MUMU.sit));
    if (!this.fullSitDone) this.fullSit(mat, s);
    else this.quickSit(mat, s);
  }

  /** The first time: he sits and moves his bag, she sits beside him, 摸摸 squeezes in, he says his line, 沐沐 swats. */
  private fullSit(mat: Mat, s: ReturnType<typeof seating>) {
    const { boy, girl, momo } = this;
    const y = mat.y;
    report.picnic.sitBeat = 'start';
    this.walkTo(boy, this.routeTo(boy, s.boy, mat.spot), PEOPLE_WALK, () => {
      boy.setFlipX(false).setFrame(F.sit);
      // his bag is right where she'll sit; he slides it to his far side
      mat.boyBag = this.add.image(s.boy + 14, y + 1, 'bag_boy').setOrigin(0.5, 1).setDepth(9);
      this.at(350, () => {
        report.picnic.sitBeat = 'bag';
        boy.setFrame(F.sitPush);
        this.tweens.add({ targets: mat.boyBag, x: s.boyBag, duration: 600, ease: 'Sine.InOut', onComplete: () => boy.setFrame(F.sit) });
        sfx.whoosh();
      });
      this.at(1300, () => {
        report.picnic.sitBeat = 'girl';
        this.walkTo(girl, this.routeTo(girl, s.girl, mat.spot), PEOPLE_WALK, () => {
          girl.setFlipX(false).setFrame(F.sit);
          mat.girlBag = this.add.image(s.girlBag, y + 1, 'bag_girl').setOrigin(0.5, 1).setDepth(9).setScale(0.3);
          this.tweens.add({ targets: mat.girlBag, scale: 1, duration: 200, ease: 'Back.Out' });
          // just as they settle, 摸摸 plods in between them
          this.at(500, () => {
            this.momoActive = false;
            momo.setVisible(true);
            this.walkTo(momo, this.routeTo(momo, s.momo, mat.spot), 52, () => {
              report.picnic.sitBeat = 'squeeze';
              momo.setFlipX(false).setFrame(MOMO.sit);
              this.tweens.add({ targets: boy, x: s.boy - 3, duration: 300 });
              this.tweens.add({ targets: girl, x: s.girl + 3, duration: 300 });
              this.squash(momo, 1.12, 0.9);
              sfx.meow(0.75);
              this.at(900, () => this.theLine(mat));
            });
          });
        });
      });
    });
  }

  private theLine(mat: Mat) {
    const { boy, girl } = this;
    report.picnic.sitBeat = 'line';
    boy.setFrame(F.sitLook);
    girl.setFrame(F.sitLook);
    this.personSay(boy, CONFIG.story.boyName, CONFIG.story.sit.boyLine, 3600);
    // while everyone looks at 摸摸, 沐沐 paws a snack off to the side
    this.at(1500, () => {
      const target = swatTarget(this.trip.strawberries);
      const snack = [...mat.snacks].reverse().find((n) => n.key === target) ?? mat.snacks[mat.snacks.length - 1];
      this.mumu.sprite.setFrame(MUMU.paw);
      if (snack) {
        this.tweens.add({ targets: snack.sprite, x: snack.sprite.x + 7, duration: 160, ease: 'Quad.Out' });
        this.tweens.add({ targets: snack.sprite, y: snack.sprite.y - 3, duration: 80, yoyo: true });
      }
      sfx.tap();
      this.swatted = target;
      report.picnic.swat = target;
      report.picnic.sitBeat = 'swat';
      this.at(700, () => this.mumu.sprite.setFrame(MUMU.grin));
    });
    this.at(3900, () => {
      this.fullSitDone = true;
      this.settle();
    });
  }

  /** Sitting again later: everyone just takes their places, no dialogue. */
  private quickSit(mat: Mat, s: ReturnType<typeof seating>) {
    const { boy, girl, momo } = this;
    const y = mat.y;
    let pending = 3;
    const arrived = () => { if (--pending === 0) this.at(300, () => this.settle()); };
    this.walkTo(boy, this.routeTo(boy, s.boy - 3, mat.spot), PEOPLE_WALK * 1.6, () => { boy.setFlipX(false).setFrame(F.sit); arrived(); });
    this.walkTo(girl, this.routeTo(girl, s.girl + 3, mat.spot), PEOPLE_WALK * 1.6, () => { girl.setFlipX(false).setFrame(F.sit); arrived(); });
    this.momoActive = false;
    momo.setVisible(true);
    this.walkTo(momo, this.routeTo(momo, s.momo, mat.spot), 90, () => { momo.setFlipX(false).setFrame(MOMO.sit); arrived(); });
    if (!mat.boyBag) mat.boyBag = this.add.image(s.boyBag, y + 1, 'bag_boy').setOrigin(0.5, 1).setDepth(9);
    if (!mat.girlBag) mat.girlBag = this.add.image(s.girlBag, y + 1, 'bag_girl').setOrigin(0.5, 1).setDepth(9);
  }

  /** Dialogue gone: tails sway, the shade flickers, the evening hums. Stay as long as you like. */
  private settle() {
    this.boy.setFrame(F.sit);
    this.girl.setFrame(F.sit);
    this.mumu.sprite.setFlipX(true).setFrame(MUMU.sit);
    this.idleTimers.forEach((t) => t.remove());
    let a = 0, b = 0;
    this.idleTimers = [
      this.time.addEvent({ delay: 800, loop: true, callback: () => this.momo.setFrame(++a % 2 ? MOMO.sitB : MOMO.sit) }),
      this.time.addEvent({ delay: 950, loop: true, callback: () => this.mumu.sprite.setFrame(++b % 2 ? MUMU.sitB : MUMU.sit) }),
    ];
    sfx.ambientStart();
    this.phase = 'sat';
    report.picnic.sitCount++;
    report.picnic.sitBeat = 'sat';
    this.setAction('拍照', '起身', '按 E 拍照　Q 起身');
  }

  private standUp() {
    this.idleTimers.forEach((t) => t.remove());
    this.idleTimers = [];
    sfx.ambientStop();
    this.boy.setFrame(F.stand);
    this.girl.setFrame(F.stand);
    this.momo.setFrame(MOMO.idle);
    const m = this.mumu;
    m.x = m.sprite.x;
    m.y = m.sprite.y;
    m.onRock = m.y < GROUND_Y - 10;
    m.onGround = true;
    m.vy = 0;
    m.sprite.setFrame(MUMU.idle);
    this.momoActive = true;
    this.controls.setVisible('jump', true);
    this.showSpotHints(true);
    this.phase = 'explore';
    this.follow();
    this.setAction(null, null, '');
  }

  private takePhoto() {
    this.phase = 'leaving';
    this.setAction(null, null, '');
    this.idleTimers.forEach((t) => t.remove());
    sfx.shutter();
    this.cameras.main.flash(250, 255, 255, 255);
    this.time.delayedCall(400, () => play.done(this, { trip: this.trip.toJSON(), spot: this.mat!.spot, swatted: this.swatted }));
  }

  // ------------------------------------------------------------------ pause
  private togglePause() {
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
      const b1 = button(this, 240, 128, '繼續', () => this.togglePause(), { width: 120 });
      const b2 = button(this, 240, 162, '回到標題', () => { this.time.paused = false; goto(this, 'Title'); }, { width: 120 });
      this.pauseLayer = [dim, p, t, b1, b2];
      this.pauseLayer.forEach((o, i) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(20000 + i));
    } else {
      this.tweens.resumeAll();
      this.time.paused = false;
      this.pauseLayer?.forEach((o) => o.destroy());
      this.pauseLayer = undefined;
    }
  }

  // ------------------------------------------------------------------ tests
  private layoutForTest() {
    const cam = this.cameras.main;
    const items: LayoutItem[] = [];
    const add = (name: string, o: { getBounds: () => Phaser.Geom.Rectangle } | null | undefined, visible = true) => {
      if (!o || !visible) return;
      const b = o.getBounds();
      items.push({ name, x: b.x - cam.scrollX, y: b.y - cam.scrollY, w: b.width, h: b.height });
    };
    add('him', this.boy);
    add('her', this.girl, this.girl.alpha > 0.5);
    add('沐沐', this.mumu.sprite);
    if (this.phase === 'meeting') {
      items.push({ name: '南商 plate', x: STAGE.gateX - STAGE.plateW / 2 - cam.scrollX, y: STAGE.plateY, w: STAGE.plateW, h: STAGE.plateH });
    } else {
      add('摸摸', this.momo, this.momo.visible);
      add('his bag', this.mat?.boyBag);
      add('her bag', this.mat?.girlBag);
    }
    this.bubbles.forEach((b, i) => {
      const r = b.bounds();
      if (r) items.push({ name: `speech ${i}`, x: r.x - cam.scrollX, y: r.y - cam.scrollY, w: r.width, h: r.height });
    });
    return { items, buttons: this.controls.visibleButtons() };
  }

  private autopilot() {
    const v = virtualInput;
    v.left = v.right = v.jump = false;
    if (this.phase !== 'explore') return;
    const d = this.mumu;
    if (!this.meetingDone) { v.right = true; return; }
    if (DEBUG.autopilot !== 'rock') {
      const diff = STAGE.spots.tree - d.x;
      if (Math.abs(diff) > 4) { v.right = diff > 0; v.left = diff < 0; }
    } else if (!d.onRock) {
      v.right = true;
      if (d.onGround && d.x > ROCK.left - 30) v.jump = true;
    } else {
      const diff = STAGE.spots.rock - d.x;
      if (Math.abs(diff) > 4) { v.right = diff > 0; v.left = diff < 0; }
    }
  }
}
