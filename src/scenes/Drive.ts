import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { DEBUG, applySpeed, report, virtualInput } from '../debug';
import { Trip, type BerrySource } from '../story/trip';
import { Storage } from '../storage';
import { SpeechBubble, button, goto, iconButton, muteButton, panel, text } from '../ui';
import {
  BOX_TILES, Ground, MAP_H, MAP_W, PLAZA, TILE, buildWorld, nearestSample, type Sample, type WorldData,
} from '../drive/world';

interface Box { tx: number; ty: number; sprite: Phaser.GameObjects.Sprite; open: boolean }
interface Balloon { tx: number; ty: number; sprite: Phaser.GameObjects.Sprite; fuse: number; id: number }
interface Berry { sprite: Phaser.GameObjects.Image; taken: boolean }

const BALLOON_FUSE = 1.5;
const SPLASH_REACH = 3;
const CAR_R = 8;
const BOX_R = 7;

export class DriveScene extends Phaser.Scene {
  private world!: WorldData;
  private route!: Sample[];
  private controls!: Controls;
  private car!: Phaser.GameObjects.Sprite;
  private heading = 0;
  private moveAngle = 0;
  private speed = 0;
  private routeIdx = 0;
  private driftTime = 0;
  private drifting = false;
  private boostT = 0;
  private lastBoing = 0;
  private boxes: Box[] = [];
  private balloons: Balloon[] = [];
  private balloonSeq = 0;
  private berries: Berry[] = [];
  private trip = new Trip(CONFIG.cookies);
  private roadSign = { x: 0, y: 0 };
  private hudCount!: Phaser.GameObjects.Text;
  private basket!: Phaser.GameObjects.Image;
  private bubble!: SpeechBubble;
  private driftFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private paused = false;
  private pauseLayer?: Phaser.GameObjects.GameObject[];
  private finished = false;
  private milestones = new Set<string>();
  private cp: number[] = [];
  private tutorial = true;
  // autopilot (tests only)
  private ap = { state: 'route', dropped: false, wait: 0 };

  constructor() {
    super('Drive');
  }

  create() {
    report.scene = 'Drive';
    applySpeed(this);
    Object.assign(this, {
      heading: 0, moveAngle: 0, speed: 0, routeIdx: 0, driftTime: 0, drifting: false, boostT: 0,
      boxes: [], balloons: [], berries: [], trip: new Trip(CONFIG.cookies), paused: false, finished: false,
      milestones: new Set<string>(), ap: { state: 'route', dropped: false, wait: 0 },
    });
    this.tutorial = !Storage.tutorialDone();
    report.trip = this.trip.toJSON();

    this.world = buildWorld();
    this.route = this.world.route;
    this.cp = [[60, 79], [46, 47], [31, 47], [20, 20], [40, 15], [134, 13]].map(
      ([x, y]) => nearestSample(this.route, (x + 0.5) * TILE, (y + 0.5) * TILE).index,
    );

    const map = this.make.tilemap({ data: this.world.tiles, tileWidth: TILE, tileHeight: TILE });
    const ts = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
    map.createLayer(0, ts, 0, 0)!.setDepth(-10);

    for (const d of this.world.decor) this.add.image(d.x, d.y, d.key, d.frame).setOrigin(0.5, 1).setDepth(d.y);

    // 南一中 at the start, the 南商 arch at the end, and the hand-painted sign at the last bend
    const S = CONFIG.story;
    this.add.image(8 * TILE, 84 * TILE, 'school_top').setOrigin(0.5, 1).setDepth(84 * TILE);
    this.add.ellipse(8 * TILE, 84 * TILE - 8, 70, 22, 0xffc98a, 0.22).setDepth(84 * TILE).setBlendMode(Phaser.BlendModes.ADD);
    this.add.image(8 * TILE - 20, 84 * TILE - 30, 'emblem_tnfsh').setDepth(84 * TILE + 1).setScale(0.8);
    text(this, 8 * TILE + 6, 84 * TILE - 30, S.schools.boy, 12).setOrigin(0.5).setDepth(84 * TILE + 1).setStroke('#fff4dc', 3);
    const end = this.route[this.route.length - 1];
    this.add.image(end.x, end.y + 6, 'arch_top').setOrigin(0.5, 1).setDepth(10000);
    this.add.image(end.x - 16, end.y - 11, 'emblem_tncvs').setDepth(10001).setScale(0.55);
    text(this, end.x + 5, end.y - 11, S.schools.girl, 12).setOrigin(0.5).setDepth(10001);
    this.roadSign = { x: 123.5 * TILE, y: 32 * TILE };
    this.add.image(this.roadSign.x, this.roadSign.y, 'sign_big').setOrigin(0.5, 1).setDepth(9990);
    text(this, this.roadSign.x, this.roadSign.y - 22, S.roadSign, 12, '#5a4650').setOrigin(0.5).setDepth(9991);
    this.add.image(41.5 * TILE, 45.6 * TILE, 'sign').setOrigin(0.5, 1).setDepth(45.6 * TILE);
    text(this, 41.5 * TILE, 44.2 * TILE - 10, '空地', 12).setOrigin(0.5).setDepth(46 * TILE);

    for (const [tx, ty] of BOX_TILES) {
      const sprite = this.add.sprite((tx + 0.5) * TILE, (ty + 1) * TILE, 'box', 0).setOrigin(0.5, 1).setDepth((ty + 1) * TILE);
      this.boxes.push({ tx, ty, sprite, open: false });
    }
    for (const b of this.world.berries) {
      const sprite = this.add.image(b.x, b.y, 'strawberry').setDepth(b.y);
      this.tweens.add({ targets: sprite, y: b.y - 3, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut' });
      this.berries.push({ sprite, taken: false });
    }

    const start = this.route[0];
    this.car = this.add.sprite(start.x, start.y, 'car').setDepth(start.y);
    this.heading = this.moveAngle = Math.atan2(this.route[6].y - start.y, this.route[6].x - start.x);

    this.driftFx = this.add.particles(0, 0, 'bubble', {
      speed: { min: 4, max: 14 },
      scale: { start: 1, end: 0.4 },
      alpha: { start: 1, end: 0 },
      lifespan: 900,
      frequency: 45,
      tint: [0xffd6e2, 0xd6f0ff, 0xfff3c4, 0xe3d6ff],
      emitting: false,
    }).setDepth(9);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * TILE, MAP_H * TILE).startFollow(this.car, true, 0.12, 0.12).setRoundPixels(true);
    cam.fadeIn(400, 253, 233, 240);

    this.controls = new Controls(this, 'drive');
    this.bubble = new SpeechBubble(this);
    this.buildHud();

    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-P', () => this.togglePause());

    // dusk: a warm wash over the whole drive (HUD stays above it)
    this.add.rectangle(240, 135, 480, 270, 0xff9a50, 0.11).setScrollFactor(0).setDepth(9400);
    this.time.delayedCall(700, () => this.say(CONFIG.cats.tabby, `出發囉～把野餐籃送去${CONFIG.story.schools.girl}！`));
    if (this.tutorial) {
      this.time.delayedCall(4200, () =>
        this.say(CONFIG.cats.mischief, this.controls.touch ? '按 ◀ ▶ 轉方向，按住「停」可以停車～' : '用 ← → 轉方向，按住 ↓ 可以停車～', 4500),
      );
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sfx.engineOff());
  }

  private buildHud() {
    this.add.graphics().setScrollFactor(0).setDepth(9499)
      .fillStyle(0x5a4650, 1).fillRoundedRect(4, 4, 58, 24, 9)
      .fillStyle(0xfff8ee, 0.95).fillRoundedRect(5, 5, 56, 21, 8);
    this.basket = this.add.image(18, 16, 'basket').setScrollFactor(0).setDepth(9500);
    this.hudCount = text(this, 30, 9, '× 0', 12).setScrollFactor(0).setDepth(9500);
    muteButton(this, 432, 16).setScrollFactor(0).setDepth(9500);
    iconButton(this, 460, 16, 'icon_pause', () => this.togglePause()).container.setScrollFactor(0).setDepth(9500);
  }

  private say(who: string, msg: string, ms = 3200) {
    this.bubble.say(this.car, who, msg, ms, -22);
  }

  private lastToggle = 0;

  private togglePause() {
    // Phaser can re-emit a key-down while handling the key-up of a very quick tap; ignore the echo.
    const now = performance.now();
    if (now - this.lastToggle < 200) return;
    this.lastToggle = now;
    if (this.finished) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.tweens.pauseAll();
      sfx.engineOff();
      const dim = this.add.rectangle(240, 135, 480, 270, 0x5a4650, 0.35);
      const p = panel(this, 240, 135, 180, 120);
      const t = text(this, 240, 95, '休息一下～', 12).setOrigin(0.5);
      const b1 = button(this, 240, 128, '繼續兜風', () => this.togglePause(), { width: 120 });
      const b2 = button(this, 240, 162, '回到標題', () => goto(this, 'Title'), { width: 120 });
      this.pauseLayer = [dim, p, t, b1, b2];
      this.pauseLayer.forEach((o, i) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(20000 + i));
    } else {
      this.tweens.resumeAll();
      this.pauseLayer?.forEach((o) => o.destroy());
      this.pauseLayer = undefined;
    }
  }

  private groundAt(x: number, y: number) {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return Ground.Blocked;
    return this.world.ground[ty * MAP_W + tx];
  }

  private blockedAt(x: number, y: number) {
    if (this.groundAt(x, y) === Ground.Blocked) return true;
    return this.boxes.some((b) => Math.hypot((b.tx + 0.5) * TILE - x, (b.ty + 0.5) * TILE - y) < CAR_R + BOX_R);
  }

  update(_time: number, rawDelta: number) {
    this.bubble.update();
    if (this.paused || this.finished) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    if (DEBUG.autopilot) this.autopilot();
    this.controls.update();
    this.drive(dt);
    this.updateBalloons(dt);
    this.checkBerries();
    this.checkMilestones();
    report.car = { x: this.car.x, y: this.car.y, heading: this.heading, speed: this.speed, drifting: this.drifting };
  }

  private drive(dt: number) {
    const c = this.controls;
    const steer = (c.held('right') ? 1 : 0) - (c.held('left') ? 1 : 0);
    const ground = this.groundAt(this.car.x, this.car.y);

    this.drifting = c.held('drift') && steer !== 0 && this.speed > 22;
    if (this.drifting) {
      this.driftTime += dt;
      if (this.driftTime > 0.3) report.usedDrift = true;
    } else if (this.driftTime > 0) {
      if (this.driftTime > 0.5) {
        this.boostT = 1.1;
        sfx.chime();
        this.say(Math.random() < 0.5 ? CONFIG.cats.mischief : CONFIG.cats.tabby, Phaser.Utils.Array.GetRandom(['呀呼～！', '好帥的甩尾！', '泡泡好漂亮～']), 1800);
      }
      this.driftTime = 0;
    }
    this.driftFx.emitting = this.drifting;
    if (this.drifting) {
      const rx = this.car.x - Math.cos(this.heading) * 12, ry = this.car.y - Math.sin(this.heading) * 12;
      this.driftFx.setPosition(rx, ry);
      if (Math.random() < 0.05) sfx.bubble();
    }

    const rate = this.drifting ? 3.0 : this.speed < 5 ? 1.4 : 1.9;
    this.heading += steer * rate * dt;

    // gentle steering assist along the road when no direction is held
    const near = nearestSample(this.route, this.car.x, this.car.y, this.routeIdx);
    this.routeIdx = near.index;
    if (steer === 0 && !this.drifting && ground === Ground.Road && CONFIG.steerAssist > 0 && this.speed > 10) {
      const ahead = this.route[Math.min(this.route.length - 1, this.routeIdx + 14)];
      const want = Math.atan2(ahead.y - this.car.y, ahead.x - this.car.x);
      const diff = Phaser.Math.Angle.Wrap(want - this.heading);
      this.heading += Phaser.Math.Clamp(diff, -CONFIG.steerAssist * dt, CONFIG.steerAssist * dt);
    }
    this.heading = Phaser.Math.Angle.Wrap(this.heading);

    const follow = this.drifting ? 2.2 : 12;
    const mdiff = Phaser.Math.Angle.Wrap(this.heading - this.moveAngle);
    this.moveAngle = Phaser.Math.Angle.Wrap(this.moveAngle + Phaser.Math.Clamp(mdiff, -follow * dt, follow * dt));

    // speed
    this.boostT = Math.max(0, this.boostT - dt);
    let target = CONFIG.cruiseSpeed * (ground === Ground.Grass ? 0.6 : 1);
    if (this.boostT > 0) target *= 1.5;
    if (c.held('stop')) target = 0;
    const accel = c.held('stop') ? 110 : this.speed > target ? 60 : 45;
    this.speed += Phaser.Math.Clamp(target - this.speed, -accel * dt, accel * dt);

    // move with soft bounce
    const vx = Math.cos(this.moveAngle) * this.speed * dt;
    const vy = Math.sin(this.moveAngle) * this.speed * dt;
    const probe = (x: number, y: number) =>
      this.blockedAt(x + Math.cos(this.moveAngle) * 6, y + Math.sin(this.moveAngle) * 6);
    let nx = this.car.x + vx, ny = this.car.y + vy;
    if (probe(nx, ny)) {
      const blockX = probe(this.car.x + vx, this.car.y);
      const blockY = probe(this.car.x, this.car.y + vy);
      let dx = Math.cos(this.moveAngle), dy = Math.sin(this.moveAngle);
      if (blockX || !blockY) dx = -dx;
      if (blockY || !blockX) dy = -dy;
      this.moveAngle = Math.atan2(dy, dx);
      this.heading = Phaser.Math.Angle.Wrap(this.heading + Phaser.Math.Angle.Wrap(this.moveAngle - this.heading) * 0.5);
      this.speed *= 0.5;
      nx = this.car.x + Math.cos(this.moveAngle) * 2;
      ny = this.car.y + Math.sin(this.moveAngle) * 2;
      if (this.blockedAt(nx, ny)) { nx = this.car.x; ny = this.car.y; }
      if (this.time.now - this.lastBoing > 450) {
        this.lastBoing = this.time.now;
        sfx.boing();
        this.tweens.add({ targets: this.car, scaleX: 1.15, scaleY: 0.88, yoyo: true, duration: 90 });
      }
    }
    this.car.setPosition(nx, ny).setRotation(this.heading + Math.PI / 2).setDepth(ny + 4);
    sfx.engine(this.speed / CONFIG.cruiseSpeed);

    if (c.pressed('balloon')) this.dropBalloon();
  }

  // ------------------------------------------------------------------ balloons
  private dropBalloon() {
    if (this.balloons.length >= 6) return;
    const rx = this.car.x - Math.cos(this.heading) * 14;
    const ry = this.car.y - Math.sin(this.heading) * 14;
    const tx = Math.floor(rx / TILE), ty = Math.floor(ry / TILE);
    if (this.balloons.some((b) => b.tx === tx && b.ty === ty)) return;
    const sprite = this.add.sprite((tx + 0.5) * TILE, (ty + 0.5) * TILE, 'balloon', 0).setDepth((ty + 0.5) * TILE);
    sprite.setScale(0.2);
    this.tweens.add({ targets: sprite, scale: 1, duration: 180, ease: 'Back.Out' });
    this.balloons.push({ tx, ty, sprite, fuse: BALLOON_FUSE, id: ++this.balloonSeq });
    report.balloonsDropped++;
    sfx.plop();
  }

  private updateBalloons(dt: number) {
    for (const b of [...this.balloons]) {
      b.fuse -= dt;
      b.sprite.setFrame(Math.floor(b.fuse * 6) % 2);
      if (b.fuse <= 0) {
        this.balloons.splice(this.balloons.indexOf(b), 1);
        b.sprite.destroy();
        this.explode(b);
      }
    }
  }

  private explode(b: Balloon) {
    sfx.splash();
    const tiles: [number, number][] = [[b.tx, b.ty]];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let k = 1; k <= SPLASH_REACH; k++) {
        const tx = b.tx + dx * k, ty = b.ty + dy * k;
        const isBox = this.boxes.some((x) => x.tx === tx && x.ty === ty);
        if (!isBox && this.groundAt((tx + 0.5) * TILE, (ty + 0.5) * TILE) === Ground.Blocked) break;
        tiles.push([tx, ty]); // the splash passes through crates
      }
    }
    let opened = 0;
    tiles.forEach(([tx, ty], i) => {
      const s = this.add.sprite((tx + 0.5) * TILE, (ty + 0.5) * TILE, 'splash', i === 0 ? 0 : 1).setDepth(15000).setScale(0.3);
      this.tweens.add({ targets: s, scale: 1, duration: 120, delay: i === 0 ? 0 : 40, ease: 'Back.Out' });
      this.tweens.add({ targets: s, alpha: 0, delay: 380, duration: 300, onComplete: () => s.destroy() });
      const box = this.boxes.find((x) => x.tx === tx && x.ty === ty && !x.open);
      if (box) { this.openBox(box); opened++; }
    });
    if (opened) {
      report.boxesOpened += opened;
      report.maxBoxesByOneBalloon = Math.max(report.maxBoxesByOneBalloon, opened);
    }
    if (opened === 3) {
      this.time.delayedCall(500, () => {
        sfx.fanfare();
        this.say(CONFIG.cats.mischief, '一顆水球開三箱！好厲害～', 2800);
        for (let i = 0; i < 6; i++) {
          const h = this.add.image(this.car.x + Phaser.Math.Between(-14, 14), this.car.y - 8, 'heart').setDepth(20001);
          this.tweens.add({ targets: h, y: h.y - 30 - i * 3, alpha: 0, duration: 1100, delay: i * 80, onComplete: () => h.destroy() });
        }
      });
    } else if (opened > 0) {
      this.time.delayedCall(400, () => this.say(CONFIG.cats.tabby, '打開了！有草莓～', 2200));
    }
    const ctx = Math.floor(this.car.x / TILE), cty = Math.floor(this.car.y / TILE);
    if (tiles.some(([tx, ty]) => tx === ctx && ty === cty)) {
      sfx.meow(1.2);
      this.car.setTint(0xbfe8ff);
      this.time.delayedCall(900, () => this.car.clearTint());
      this.time.delayedCall(250, () => this.say(CONFIG.cats.tabby, '哇！濕答答的～', 2000));
    }
  }

  private openBox(box: Box) {
    box.open = true;
    box.sprite.setFrame(1);
    this.tweens.add({ targets: box.sprite, scaleY: 1.2, yoyo: true, duration: 120 });
    sfx.pop();
    // the lid jumps off, spins and lands beside the crate
    const lid = this.add.image(box.sprite.x, box.sprite.y - 16, 'box_lid').setDepth(box.sprite.depth + 1);
    this.tweens.add({ targets: lid, y: lid.y - 16, angle: -35, duration: 220, ease: 'Quad.Out' });
    this.tweens.add({ targets: lid, y: box.sprite.y - 2, x: lid.x - 10, angle: -80, delay: 220, duration: 260, ease: 'Quad.In' });
    this.tweens.add({ targets: lid, alpha: 0, delay: 1400, duration: 400, onComplete: () => lid.destroy() });
    for (let i = 0; i < CONFIG.strawberriesPerBox; i++) {
      // the strawberry pops up out of the crate, then bounces off to the basket
      this.time.delayedCall(120 + i * 150, () => {
        const b = this.add.image(box.sprite.x, box.sprite.y - 12, 'strawberry').setDepth(box.sprite.depth + 2);
        this.tweens.add({
          targets: b, y: b.y - 20, duration: 230, ease: 'Quad.Out',
          onComplete: () => { b.destroy(); this.flyBerryToBasket(box.sprite.x, box.sprite.y - 32, 'crate'); },
        });
      });
    }
  }

  private flyBerryToBasket(wx: number, wy: number, source: BerrySource) {
    const cam = this.cameras.main;
    const s = this.add.image(wx - cam.worldView.x, wy - cam.worldView.y, 'strawberry').setScrollFactor(0).setDepth(9600);
    this.tweens.add({
      targets: s,
      x: this.basket.x,
      y: this.basket.y,
      duration: 650,
      ease: 'Quad.In',
      onComplete: () => {
        s.destroy();
        this.trip.collect(source);
        report.trip = this.trip.toJSON();
        this.hudCount.setText(`× ${this.trip.strawberries}`);
        this.tweens.add({ targets: this.basket, scale: 1.3, yoyo: true, duration: 100 });
        sfx.pop();
      },
    });
    this.tweens.add({ targets: s, scale: 1.6, yoyo: true, duration: 325 });
  }

  private checkBerries() {
    for (const b of this.berries) {
      if (b.taken) continue;
      if (Math.hypot(b.sprite.x - this.car.x, b.sprite.y - this.car.y) < 13) {
        b.taken = true;
        this.tweens.killTweensOf(b.sprite);
        b.sprite.destroy();
        this.flyBerryToBasket(b.sprite.x, b.sprite.y, 'roadside');
      }
    }
  }

  // ------------------------------------------------------------------ story beats
  private once(key: string, fn: () => void) {
    if (this.milestones.has(key)) return;
    this.milestones.add(key);
    fn();
  }

  private checkMilestones() {
    const i = this.routeIdx;
    const [curve, plazaA, plazaB, flowers, bridge, end] = this.cp;
    const touch = this.controls.touch;
    if (i > curve - 45 && i < curve) {
      this.once('curve', () => this.say(CONFIG.cats.tabby, this.tutorial
        ? (touch ? '前面是大彎道～轉彎時按住「甩」可以甩尾喔' : '前面是大彎道～轉彎時按住 Shift 可以甩尾喔')
        : '大彎道來囉～', 4200));
    }
    if (i > plazaA + 4 && i < plazaB) {
      this.once('plaza', () => {
        this.say(CONFIG.cats.mischief, this.tutorial
          ? (touch ? '右手邊有塊空地！開進去按水滴放水球看看？' : '右手邊有塊空地！開進去按空白鍵放水球看看？')
          : '是那塊空地！', 4200);
        if (this.tutorial) this.time.delayedCall(4600, () => this.say(CONFIG.cats.tabby, '水花是十字形的…箱子剛好排成一排呢', 3800));
      });
    }
    if (i > flowers - 10 && i < flowers + 30) this.once('flowers', () => this.say(CONFIG.cats.mischief, '花好香～', 2200));
    if (i > bridge - 20 && i < bridge + 20) this.once('bridge', () => this.say(CONFIG.cats.tabby, '橋下有小魚耶', 2200));
    if (Math.hypot(this.car.x - this.roadSign.x, this.car.y - this.roadSign.y) < 80) report.roadSignSeen = true;
    if (i >= end - 5) this.finish();
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.driftFx.emitting = false;
    sfx.engineOff();
    sfx.fanfare();
    Storage.setTutorialDone();
    this.say(CONFIG.cats.tabby, `${CONFIG.story.schools.girl}到了～`, 2000);
    this.tweens.add({ targets: this.car, y: this.car.y - 10, duration: 600, ease: 'Sine.Out' });
    this.time.delayedCall(1500, () => goto(this, 'Picnic', { trip: this.trip.toJSON() }));
  }

  // ------------------------------------------------------------------ test autopilot
  private steerToward(x: number, y: number) {
    const want = Math.atan2(y - this.car.y, x - this.car.x);
    const diff = Phaser.Math.Angle.Wrap(want - this.heading);
    virtualInput.left = diff < -0.06;
    virtualInput.right = diff > 0.06;
  }

  private autopilot() {
    virtualInput.balloon = false;
    virtualInput.stop = false;
    const ap = this.ap;
    const at = (tx: number, ty: number) => [(tx + 0.5) * TILE, (ty + 0.5) * TILE] as const;
    const dist = (p: readonly [number, number]) => Math.hypot(p[0] - this.car.x, p[1] - this.car.y);
    const followRoute = () => {
      const a = this.route[Math.min(this.route.length - 1, this.routeIdx + 16)];
      this.steerToward(a.x, a.y);
    };
    if (DEBUG.autopilot === 'plain' || ap.state === 'done') return followRoute();

    // balloon plan: drive into the clearing from the south along the marked column,
    // drop one balloon on the mark next to the crate row, then return to the road.
    const W1 = at(34, 44), W2 = at(34, 35), W3 = at(38, 36), W4 = at(38, 47);
    switch (ap.state) {
      case 'route':
        followRoute();
        if (this.routeIdx >= this.cp[1] + 30 && this.car.x < W1[0] + 40) ap.state = 'w1';
        break;
      case 'w1':
        this.steerToward(...W1);
        if (dist(W1) < 10) ap.state = 'w2';
        break;
      case 'w2': {
        this.steerToward(...W2);
        const rx = this.car.x - Math.cos(this.heading) * 14, ry = this.car.y - Math.sin(this.heading) * 14;
        if (!ap.dropped && Math.floor(rx / TILE) === 34 && Math.floor(ry / TILE) === 38) {
          virtualInput.balloon = true;
          ap.dropped = true;
        }
        if (dist(W2) < 12) ap.state = 'w3';
        break;
      }
      case 'w3':
        this.steerToward(...W3);
        if (dist(W3) < 12) { ap.state = 'wait'; ap.wait = 0; }
        break;
      case 'wait':
        virtualInput.stop = true;
        virtualInput.left = virtualInput.right = false;
        ap.wait += 1;
        if (report.boxesOpened >= 3 || ap.wait > 400) ap.state = 'w4';
        break;
      case 'w4':
        this.steerToward(...W4);
        if (dist(W4) < 14 || this.car.y > (PLAZA.y1 + 1) * TILE) ap.state = 'done';
        break;
    }
  }
}
