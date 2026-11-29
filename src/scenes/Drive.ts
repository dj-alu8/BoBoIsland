import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { DEBUG, applySpeed, report, virtualInput } from '../debug';
import { Trip, type BerrySource } from '../story/trip';
import { Storage } from '../storage';
import { SpeechBubble, button, goto, iconButton, muteButton, panel, text } from '../ui';
import { Ground, T, TILE, buildWorld, nearestSample, type Sample, type WorldData } from '../drive/world';
import { LAYOUTS, type Beat, type DriveLayout, type LayoutId } from '../drive/layouts';
import { composePolaroid, formatDate } from './Photo';

/** a point on a cubic Bézier curve */
function bezier(p: [number, number][], t: number): [number, number] {
  const a = 1 - t;
  return [
    a * a * a * p[0][0] + 3 * a * a * t * p[1][0] + 3 * a * t * t * p[2][0] + t * t * t * p[3][0],
    a * a * a * p[0][1] + 3 * a * a * t * p[1][1] + 3 * a * t * t * p[2][1] + t * t * t * p[3][1],
  ];
}

interface Box { tx: number; ty: number; sprite: Phaser.GameObjects.Sprite; open: boolean }
interface Balloon { tx: number; ty: number; sprite: Phaser.GameObjects.Sprite; fuse: number; id: number }
interface Berry { sprite: Phaser.GameObjects.Image; taken: boolean }

const BALLOON_FUSE = 1.5;
const SPLASH_REACH = 3;
const CAR_R = 8;
const BOX_R = 6;
/** height of the 2.5D shop buildings, px */
const BUILDING_H = 26;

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
  private layout: DriveLayout = LAYOUTS.city;
  /** 2.5D look for this map (the city prototype zone); the forest stays flat top-down */
  private oblique = false;
  private cells = new Map<string, Phaser.GameObjects.Image[]>();
  /** every 2.5D building cell, also the ones baked into the background texture */
  private roofs = new Set<string>();
  private occluders: Phaser.GameObjects.Image[] = [];
  private faded = new Set<Phaser.GameObjects.Image>();
  private lookX = 0;
  private lookY = 0;
  private roadSign: { x: number; y: number } | null = null;
  private beatWindows: { beat: Beat; from: number; to: number }[] = [];
  /** seconds of driving (game time, unaffected by the test speed-up) */
  private driveTime = 0;
  private hudCount!: Phaser.GameObjects.Text;
  private basket!: Phaser.GameObjects.Image;
  private bubble!: SpeechBubble;
  private driftFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private paused = false;
  /** the scripted pull-in at the end of the city drive (player input ignored while it runs) */
  private parking: null | { t: number; T: number; D: number; pts: [number, number][]; lut: number[]; h3: number; done: boolean } = null;
  /** route index where the game takes the wheel to park (layout.park.from) */
  private parkFrom = Infinity;
  /** roadside photos (chapter 2): the 📷 pill shown while stopped */
  private camBtn?: Phaser.GameObjects.Text;
  private shooting = false;
  private pauseLayer?: Phaser.GameObjects.GameObject[];
  private finished = false;
  private milestones = new Set<string>();
  private tutorial = true;
  // autopilot (tests only)
  private ap = { state: 'route', wp: 0, dropped: false, wait: 0 };

  constructor() {
    super('Drive');
  }

  init(data: { layout?: LayoutId }) {
    this.layout = LAYOUTS[data?.layout ?? 'city'];
    this.oblique = !!this.layout.oblique;
    this.cells = new Map();
    this.roofs = new Set();
    this.occluders = [];
    this.faded = new Set();
    this.lookX = this.lookY = 0;
  }

  create() {
    report.scene = 'Drive';
    report.driveLayout = this.layout.id;
    report.driveTime = 0;
    report.driveFinished = false;
    report.forestEndShown = false;
    report.park = null;
    applySpeed(this);
    Object.assign(this, {
      heading: 0, moveAngle: 0, speed: 0, routeIdx: 0, driftTime: 0, drifting: false, boostT: 0, driveTime: 0,
      boxes: [], balloons: [], berries: [], trip: new Trip(CONFIG.cookies), paused: false, finished: false,
      milestones: new Set<string>(), ap: { state: 'route', wp: 0, dropped: false, wait: 0 }, parking: null,
    });
    this.tutorial = !Storage.tutorialDone();
    // the forest is a free drive: its strawberries are counted on their own and never reach the date
    if (this.layout.id !== 'forest') report.trip = this.trip.toJSON();
    else report.forestTrip = this.trip.toJSON();

    const L = this.layout;
    this.world = buildWorld(L);
    this.route = this.world.route;
    const idx = ([x, y]: [number, number]) => nearestSample(this.route, (x + 0.5) * TILE, (y + 0.5) * TILE).index;
    this.parkFrom = L.park ? idx(L.park.from) : Infinity;
    this.beatWindows = L.beats.map((b) => {
      const i = idx(b.at);
      return { beat: b, from: i + b.from, to: b.until ? idx(b.until) : i + (b.to ?? 0) };
    });

    // 2.5D: inside the oblique zone, shops become buildings with height (roof + street front)
    const zone = L.oblique;
    const inZone = (tx: number, ty: number) => !!zone && tx >= zone.x0 && tx <= zone.x1 && ty >= zone.y0 && ty <= zone.y1;
    if (zone) this.buildOblique(inZone);

    const map = this.make.tilemap({ data: this.world.tiles, tileWidth: TILE, tileHeight: TILE });
    const ts = map.addTilesetImage('tiles', 'tiles', TILE, TILE, 0, 0)!;
    map.createLayer(0, ts, 0, 0)!.setDepth(-10);

    for (const d of this.world.decor) {
      const tx = Math.floor(d.x / TILE), ty = Math.floor((d.y - 1) / TILE);
      if (inZone(tx, ty)) {
        // rooftop water tanks sit up on the raised roofs; nothing else is drawn inside the zone
        if (d.key === 'tank_top' && this.roofs.has(`${tx},${ty}`)) this.add.image(d.x, d.y - BUILDING_H, d.key, d.frame).setOrigin(0.5, 1).setDepth((ty + 1) * TILE + 1);
        else if (d.key === 'tree_top') this.add.image(d.x, d.y, d.key, d.frame).setOrigin(0.5, 1).setDepth(d.y);
        continue;
      }
      this.add.image(d.x, d.y, d.key, d.frame).setOrigin(0.5, 1).setDepth(d.y);
    }

    // what stands at the start and at the end of this route
    if (L.landmarks) this.placeLandmarks();
    else this.placeStartEnd();
    if (L.roadSign) {
      this.roadSign = { x: (L.roadSign.tile[0] + 0.5) * TILE, y: (L.roadSign.tile[1] + 1) * TILE };
      this.add.image(this.roadSign.x, this.roadSign.y, 'sign_big').setOrigin(0.5, 1).setDepth(9990);
      text(this, this.roadSign.x, this.roadSign.y - 22, L.roadSign.text, 12, '#5a4650').setOrigin(0.5).setDepth(9991);
    } else this.roadSign = null;
    for (const sn of L.streetNames ?? []) {
      const [tx, ty] = sn.tile;
      text(this, (tx + 0.5) * TILE, (ty + 0.5) * TILE, sn.text, 12, '#ffffff').setOrigin(0.5).setDepth(9000)
        .setBackgroundColor('#2f6fb0').setPadding(3, 1, 3, 1);
    }
    for (const sg of L.shopSigns ?? []) {
      const [tx, ty] = sg.tile;
      // inside the 2.5D zone a shop sign hangs on the building front, above the arcade
      const onFront = this.roofs.has(`${tx},${ty}`);
      const y = onFront ? (ty + 1) * TILE - BUILDING_H + 4 : (ty + 0.5) * TILE;
      const depth = onFront ? (ty + 1) * TILE + 2 : 5000;
      text(this, (tx + 0.5) * TILE, y, sg.text, 12, '#fff8ee').setOrigin(0.5).setDepth(depth).setBackgroundColor('#5a4650').setPadding(3, 1, 3, 1);
    }
    if (L.fruitStand && zone) {
      // the stall faces the road; drawn at its back-wall depth so the kart on the sidewalk is always in front
      const [fx, fy] = L.fruitStand;
      const st = this.add.image((fx + 0.5) * TILE, (fy + 2.5) * TILE, 'stand25').setOrigin(0.5, 1).setDepth((fy + 1) * TILE);
      this.occluders.push(st);
      text(this, (fx + 0.5) * TILE, st.y - 66, '水果攤', 12, '#fff8ee').setOrigin(0.5).setDepth((fy + 1) * TILE + 1)
        .setBackgroundColor('#4f9a51').setPadding(3, 1, 3, 1);
    } else if (L.fruitStand) {
      const [fx, fy] = L.fruitStand;
      this.add.image((fx + 0.5) * TILE, (fy + 1.6) * TILE, 'fruit_stand_top').setOrigin(0.5, 1).setDepth((fy + 1.6) * TILE);
      text(this, (fx + 0.5) * TILE, (fy + 1.6) * TILE - 44, '水果攤', 12, '#fff8ee').setOrigin(0.5).setDepth(5000)
        .setBackgroundColor('#4f9a51').setPadding(3, 1, 3, 1);
    } else if (L.boxTiles.length) {
      const p = L.plaza;
      this.add.image((p.x1 + 1.5) * TILE, (p.y1 + 0.6) * TILE, 'sign').setOrigin(0.5, 1).setDepth((p.y1 + 0.6) * TILE);
      text(this, (p.x1 + 1.5) * TILE, (p.y1 - 0.8) * TILE - 10, '空地', 12).setOrigin(0.5).setDepth((p.y1 + 1) * TILE);
    }

    for (const [tx, ty] of L.boxTiles) {
      const sprite = this.oblique
        ? this.add.sprite((tx + 0.5) * TILE, (ty + 1) * TILE, 'box25', 0).setOrigin(0.4, 1).setDepth((ty + 1) * TILE)
        : this.add.sprite((tx + 0.5) * TILE, (ty + 1) * TILE, 'box', 0).setOrigin(0.5, 1).setDepth((ty + 1) * TILE);
      this.boxes.push({ tx, ty, sprite, open: false });
    }
    for (const b of this.world.berries) {
      const sprite = this.add.image(b.x, b.y, 'strawberry').setDepth(b.y);
      this.tweens.add({ targets: sprite, y: b.y - 3, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut' });
      this.berries.push({ sprite, taken: false });
    }

    const start = this.route[0];
    this.car = this.oblique
      ? this.add.sprite(start.x, start.y, L.id === 'taipei' ? 'car25b' : 'car25', 0).setOrigin(0.5, 24 / 36).setDepth(start.y)
      : this.add.sprite(start.x, start.y, 'car').setDepth(start.y);
    this.heading = this.moveAngle = Math.atan2(this.route[6].y - start.y, this.route[6].x - start.x);
    if (DEBUG.enabled && DEBUG.startAt) {
      // tests / recordings: start part-way along the route, e.g. just before the fruit-stand corner
      const i = nearestSample(this.route, (DEBUG.startAt[0] + 0.5) * TILE, (DEBUG.startAt[1] + 0.5) * TILE).index;
      const a = this.route[i], b = this.route[Math.min(this.route.length - 1, i + 6)];
      this.car.setPosition(a.x, a.y);
      this.routeIdx = i;
      this.heading = this.moveAngle = Math.atan2(b.y - a.y, b.x - a.x);
    }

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
    cam.setBounds(0, 0, L.mapW * TILE, L.mapH * TILE).startFollow(this.car, true, 0.12, 0.12).setRoundPixels(true);
    cam.fadeIn(400, 253, 233, 240);

    this.controls = new Controls(this, 'drive');
    this.bubble = new SpeechBubble(this);
    this.buildHud();
    if (L.photoStops) this.buildPhotoStop();

    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
    this.input.keyboard?.on('keydown-P', () => this.togglePause());

    // the date drive is at dusk: a warm wash over the whole map (HUD stays above it)
    if (L.id === 'city') this.add.rectangle(240, 135, 480, 270, 0xff9a50, 0.11).setScrollFactor(0).setDepth(9400);
    this.time.delayedCall(700, () => this.say(CONFIG.cats.tabby, L.startLine));
    if (this.tutorial) {
      this.time.delayedCall(4200, () =>
        this.say(CONFIG.cats.mischief, this.controls.touch ? '按 ◀ ▶ 轉方向，按住「停」可以停車～' : '用 ← → 轉方向，按住 ↓ 可以停車～', 4500),
      );
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sfx.engineOff());
  }

  /**
   * Turn the blocked shop tiles inside the 2.5D zone into buildings: a roof lifted by BUILDING_H and, where the
   * street is in front, a shop front with its arcade. Everything is depth-sorted by where it meets the ground.
   */
  private buildOblique(inZone: (tx: number, ty: number) => boolean) {
    const L = this.layout;
    const tiles = this.world.tiles;
    const isShop = (tx: number, ty: number) => {
      const t = tiles[ty]?.[tx];
      return t === T.ARCADE || t === T.ROOF || t === T.ROOF2;
    };
    // the stall's footprint stays open (the stall sprite stands there)
    const stall = L.fruitStand ? { x0: L.fruitStand[0] - 2, x1: L.fruitStand[0] + 2, y0: L.fruitStand[1] - 3, y1: L.fruitStand[1] } : null;
    const building = new Set<string>();
    for (let ty = 0; ty < L.mapH; ty++) for (let tx = 0; tx < L.mapW; tx++) {
      if (!inZone(tx, ty) || !isShop(tx, ty)) continue;
      if (stall && tx >= stall.x0 && tx <= stall.x1 && ty >= stall.y0 && ty <= stall.y1) { tiles[ty][tx] = T.LOT; continue; }
      building.add(`${tx},${ty}`);
    }
    const shopOutside = (tx: number, ty: number) => !inZone(tx, ty) && isShop(tx, ty);
    // a piece can only ever overlap the kart if a drivable tile is close by; the rest is baked into one texture
    const nearRoad = (tx: number, ty: number) => {
      for (let dy = -3; dy <= 4; dy++) for (let dx = -3; dx <= 3; dx++) {
        const nx = tx + dx, ny = ty + dy;
        if (nx >= 0 && ny >= 0 && nx < L.mapW && ny < L.mapH && this.world.ground[ny * L.mapW + nx] !== Ground.Blocked) return true;
      }
      return false;
    };
    const baked: Phaser.GameObjects.Image[] = [];
    for (const key of building) {
      const [tx, ty] = key.split(',').map(Number);
      tiles[ty][tx] = T.LOT;
      // one shophouse is three tiles wide: same roof and same storefront across its width
      const house = Math.floor(tx / 3);
      const variant = house % 2;
      const openNorth = ty > 0 && !building.has(`${tx},${ty - 1}`) && !shopOutside(tx, ty - 1);
      const roof = this.add.image(tx * TILE, ty * TILE - BUILDING_H, 'b_roof', openNorth ? 2 + variant : variant).setOrigin(0).setDepth((ty + 1) * TILE);
      const pieces = [roof];
      if (!building.has(`${tx},${ty + 1}`)) {
        pieces.push(this.add.image(tx * TILE, (ty + 1) * TILE - BUILDING_H, 'b_front', (house + ty) % 3).setOrigin(0).setDepth((ty + 1) * TILE));
      }
      this.roofs.add(key);
      if (nearRoad(tx, ty)) this.cells.set(key, pieces);
      else baked.push(...pieces);
    }
    if (baked.length) {
      const rt = this.add.renderTexture(0, -BUILDING_H, L.mapW * TILE, L.mapH * TILE + BUILDING_H).setOrigin(0).setDepth(-5);
      baked.sort((a, b) => a.depth - b.depth);
      for (const o of baked) o.y += BUILDING_H;
      rt.draw(baked);
      for (const o of baked) o.destroy();
    }
  }

  /** a C press since the last frame (latched, so a quick tap is never missed) */
  private wantShot = false;

  /** Chapter 2: stop anywhere and press 📷 (C / Space) for a roadside photo; the 💧 button is not used here. */
  private buildPhotoStop() {
    this.controls.setVisible('balloon', false);
    this.input.keyboard?.on('keydown-C', () => (this.wantShot = true));
    this.camBtn = text(this, 240, 16, '📷 拍照', 12, '#ffffff').setOrigin(0.5).setScrollFactor(0).setDepth(9500)
      .setBackgroundColor('#5a4650').setPadding(8, 3, 8, 3).setVisible(false).setInteractive({ useHandCursor: true });
    this.camBtn.on('pointerup', () => this.takeRoadsidePhoto());
    report.roadsidePhotos = 0;
  }

  /** The nearest named place, for the roadside photo's caption. */
  private placeName() {
    const L = this.layout;
    let best: string = CONFIG.chapter2.schools.girl, bestD = Infinity;
    for (const l of L.landmarks ?? []) {
      if (!l.short) continue;
      const d = Math.hypot((l.tile[0] + 0.5) * TILE - this.car.x, (l.tile[1] + 0.5) * TILE - this.car.y);
      if (d < bestD && d < 14 * TILE) { bestD = d; best = l.short; }
    }
    if (bestD === Infinity) for (const n of L.streetNames ?? []) {
      const d = Math.hypot((n.tile[0] + 0.5) * TILE - this.car.x, (n.tile[1] + 0.5) * TILE - this.car.y);
      if (d < bestD) { bestD = d; best = n.text; }
    }
    return best;
  }

  /** Snap what is on screen (without the buttons) into a polaroid and keep it in the album. */
  private takeRoadsidePhoto() {
    if (this.shooting || this.finished || this.parking) return;
    this.shooting = true;
    const hidden = this.children.list.filter((o) => (o as unknown as { scrollFactorX?: number }).scrollFactorX === 0 && (o as unknown as { visible: boolean }).visible) as unknown as Phaser.GameObjects.Components.Visible[];
    hidden.forEach((o) => o.setVisible(false));
    const title = `${CONFIG.chapter2.roadsidePrefix}${this.placeName()}`;
    this.game.renderer.snapshot((img) => {
      hidden.forEach((o) => o.setVisible(true));
      sfx.click();
      this.cameras.main.flash(180, 255, 255, 255);
      const key = `roadside-${Date.now()}`;
      this.textures.addImage(key, img as HTMLImageElement);
      const createdAt = Date.now();
      const rt = composePolaroid(this, key, `${title}・${formatDate(createdAt)}`);
      rt.snapshot((out) => {
        const ok = Storage.addPhoto({
          id: `${createdAt}-${Math.floor(Math.random() * 1e6)}`, dataURL: (out as HTMLImageElement).src, createdAt,
          strawberries: 0, cookies: 0, spot: 'tree', title, chapter: 2, kind: 'roadside',
        });
        rt.destroy();
        this.textures.remove(key);
        report.roadsidePhotos += ok ? 1 : 0;
        this.say(CONFIG.cats.mischief, ok ? '拍好了～存進相簿！' : '相簿滿了…', 1800);
        this.time.delayedCall(600, () => (this.shooting = false));
      });
    });
  }

  /** The forest's cottage at the start and the flower arch at the end. */
  private placeStartEnd() {
    const L = this.layout;
    const [sx, sy] = L.start.tile;
    this.add.image(sx * TILE, sy * TILE, L.start.sprite).setOrigin(0.5, 1).setDepth(sy * TILE);
    this.add.ellipse(sx * TILE, sy * TILE - 8, 70, 22, 0xffc98a, 0.22).setDepth(sy * TILE).setBlendMode(Phaser.BlendModes.ADD);
    if (L.start.emblem) this.add.image(sx * TILE - 20, sy * TILE - 30, L.start.emblem).setDepth(sy * TILE + 1).setScale(0.8);
    text(this, sx * TILE + (L.start.emblem ? 6 : 0), sy * TILE - 30, L.start.label, 12).setOrigin(0.5).setDepth(sy * TILE + 1).setStroke('#fff4dc', 3);
    const end = this.route[this.route.length - 1];
    this.add.image(end.x, end.y + 6, 'arch_top').setOrigin(0.5, 1).setDepth(10000);
    if (L.end.emblem) this.add.image(end.x - 16, end.y - 11, L.end.emblem).setDepth(10001).setScale(0.55);
    text(this, end.x + (L.end.emblem ? 5 : 0), end.y - 11, L.end.label, 12).setOrigin(0.5).setDepth(10001);
  }

  /**
   * The real places along the city route (docs/route/), redrawn as original 2.5D pixel art: each sprite stands
   * with its feet at (x, y) in world px and is depth-sorted there. Name plates use the layout's labels.
   */
  private placeLandmarks() {
    const L = this.layout;
    const put = (key: string, tx: number, ty: number, frame = 0, occludes = true) => {
      const img = this.add.image(tx * TILE, ty * TILE, key, frame).setOrigin(0.5, 1).setDepth(ty * TILE);
      if (occludes) this.occluders.push(img);
      return img;
    };
    const plate = (label: string, x: number, y: number, depth: number, bg = '#5a4650') =>
      text(this, x, y, label, 12, '#fff8ee').setOrigin(0.5).setDepth(depth).setBackgroundColor(bg).setPadding(3, 1, 3, 1);
    for (const lm of L.landmarks ?? []) {
      if (lm.key === 'tnfsh_gate') {
        // ① 民族路正門 faces west, down 民族路: three pillars across the road's end, the gatehouse to the north,
        // the stone on the brick forecourt, banyans and the old hall behind
        put('tnfsh_hall', 84.5, 13, 0, false);
        put('banyan25', 81.5, 9.5, 0, false);
        put('banyan25', 87.5, 9, 0, false);
        put('tnfsh_guard', 80.5, 13.4);
        put('tnfsh_pillar', 78.5, 13.6);
        const mid = put('tnfsh_pillar', 78.5, 16.8, 1);
        put('tnfsh_pillar', 78.5, 20);
        put('tnfsh_rock', 81, 22.4);
        put('banyan25', 84, 25.5, 0, false);
        this.add.ellipse(78.5 * TILE, 16.9 * TILE - 10, 90, 30, 0xffc98a, 0.22).setDepth(mid.depth).setBlendMode(Phaser.BlendModes.ADD);
        if (L.start.emblem) this.add.image(78.5 * TILE - 24, mid.y - 60, L.start.emblem).setDepth(mid.depth + 1).setScale(0.8);
        text(this, 78.5 * TILE + 6, mid.y - 60, L.start.label, 12).setOrigin(0.5).setDepth(mid.depth + 1).setStroke('#fff4dc', 3);
      } else if (lm.key === 'utaipei_gate') {
        // ① 北市大 博愛校區 愛國西路大門: the two steles and the steel canopy, palms and the white building behind
        put('utaipei_bldg', 25.5, 56.5, 0, false);
        for (const [x, y] of [[19.5, 58.4], [22, 57.6], [29.5, 57.8], [32, 58.6]]) put('palm25', x, y, 0, false);
        const g = put('utaipei_gate25', 25.5, 61.6);
        this.add.ellipse(g.x, g.y - 8, 110, 26, 0xfff2c4, 0.18).setDepth(g.depth).setBlendMode(Phaser.BlendModes.ADD);
        plate(L.start.label, g.x, g.y - 74, 9000, '#3b3540');
      } else if (lm.key === 'president') {
        const b = put('president25', 6.4, 47.6);
        plate('總統府', b.x, b.y - 30, 9000, '#c6463c');
      } else if (lm.key === 'roundabout' && L.roundabout && L.id === 'taipei') {
        // ④ 景福門 in the middle of its roundabout, clipped shrubs round it
        const r = L.roundabout;
        for (const [dx, dy] of [[-2.4, 1.6], [2.4, 1.6], [-2.2, -1.2], [2.2, -1.2]]) put('bush_top', r.x + 0.5 + dx, r.y + 0.5 + dy, 0, false);
        const g = put('jingfu25', r.x + 0.5, r.y + 3.3, 0, false);
        plate('景福門', g.x, g.y - 104, 9000, '#3f8f6a');
      } else if (lm.key === 'ey') {
        const b = put('ey25', 44, 7.9);
        plate('行政院', b.x, b.y - 22, 9000);
      } else if (lm.key === 'ntut_gate') {
        // ⑦ 北科 忠孝東路正校門: the granite name tower beside the driveway, the tower block behind
        put('ntut_bldg25', 85.5, 6.6, 0, false);
        const g = put('ntut_gate25', 76.75, 8.4);
        this.add.ellipse(g.x + 20, g.y - 10, 100, 26, 0xfff2c4, 0.18).setDepth(g.depth).setBlendMode(Phaser.BlendModes.ADD);
        plate(L.end.label, g.x + 27, g.y - 104, 9000, '#2f6fb0');
      } else if (lm.key === 'roundabout' && L.roundabout) {
        // ③ 湯德章紀念公園: the statue on its white pedestal in the middle, palms and flowers round it
        const r = L.roundabout;
        const cx = r.x + 0.5, cy = r.y + 0.5;
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.4;
          put('palm25', cx + Math.cos(a) * 2.5, cy + Math.sin(a) * 2.5 + 0.4, 0, false);
        }
        const st = put('statue25', cx, cy + 0.6, 0, false);
        plate(lm.name, cx * TILE, st.y - 56, 9000, '#4f8f4c');
      } else if (lm.key === 'nmtl') {
        const b = put('nmtl25', 21.5, 44.5);
        plate('臺灣文學館', b.x, b.y - 34, 9000);
      } else if (lm.key === 'hayashi') {
        const b = put('hayashi25', 5.2, 45);
        plate('林百貨', b.x - 2, b.y - 17, 9000, '#3b3540');
      } else if (lm.key === 'tncvs_gate') {
        // ⑦ 健康路大門, on the right as we arrive heading east; the school building with its green glass behind
        const end = this.route[this.route.length - 1];
        const gx = L.park ? L.park.x : end.x / TILE + 1;
        const bl = put('tncvs_bldg25', gx, 73.6, 0, false);
        text(this, bl.x, bl.y - 72, '台南高商', 12, '#fff8ee').setOrigin(0.5).setDepth(bl.depth + 1).setStroke('#3f8f78', 3);
        const g = put('tncvs_gate25', gx, 68.6);
        if (L.end.emblem) this.add.image(g.x - 30, g.y - 52, L.end.emblem).setDepth(g.depth + 1).setScale(0.55);
        text(this, g.x, g.y - 52, L.end.label, 12, '#5a4650').setOrigin(0.5).setDepth(g.depth + 1);
        this.add.ellipse(g.x, g.y - 20, 120, 34, 0xffc98a, 0.2).setDepth(g.depth).setBlendMode(Phaser.BlendModes.ADD);
      }
    }
  }

  /** Fade whatever stands between the camera and the kart, so the kart is never hidden. */
  private fadeOccluders() {
    const car = this.car.getBounds();
    const carDepth = this.car.depth;
    const now = new Set<Phaser.GameObjects.Image>();
    const ctx = Math.floor(this.car.x / TILE), cty = Math.floor(this.car.y / TILE);
    const near: Phaser.GameObjects.Image[] = [...this.occluders];
    for (let ty = cty; ty <= cty + 3; ty++) for (let tx = ctx - 2; tx <= ctx + 2; tx++) near.push(...(this.cells.get(`${tx},${ty}`) ?? []));
    for (const o of near) {
      if (o.depth <= carDepth) continue;
      if (Phaser.Geom.Rectangle.Overlaps(car, o.getBounds())) now.add(o);
    }
    for (const o of this.faded) if (!now.has(o)) o.setAlpha(1);
    for (const o of now) o.setAlpha(0.45);
    this.faded = now;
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
    const L = this.layout;
    if (tx < 0 || ty < 0 || tx >= L.mapW || ty >= L.mapH) return Ground.Blocked;
    return this.world.ground[ty * L.mapW + tx];
  }

  private blockedAt(x: number, y: number) {
    if (this.groundAt(x, y) === Ground.Blocked) return true;
    return this.boxes.some((b) => Math.hypot((b.tx + 0.5) * TILE - x, (b.ty + 0.5) * TILE - y) < CAR_R + BOX_R);
  }

  update(_time: number, rawDelta: number) {
    this.bubble.update();
    if (this.paused || this.finished) return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    this.controls.update();
    if (this.parking) {
      this.park(dt);
      return;
    }
    if (DEBUG.autopilot) this.autopilot();
    this.drive(dt);
    this.updateBalloons(dt);
    if (this.camBtn) {
      const stopped = this.speed < 3 && this.driveTime > 1.5 && !this.shooting;
      this.camBtn.setVisible(stopped);
      if (stopped && (this.controls.pressed('balloon') || this.wantShot)) this.takeRoadsidePhoto();
      this.wantShot = false;
    }
    this.checkBerries();
    this.checkMilestones();
    if (!this.finished) this.driveTime += dt;
    if (this.oblique) {
      // look a little ahead of the kart; the camera never rotates
      const k = Math.min(1, this.speed / CONFIG.cruiseSpeed);
      this.lookX += (Math.cos(this.moveAngle) * 40 * k - this.lookX) * Math.min(1, dt * 2);
      this.lookY += (Math.sin(this.moveAngle) * 26 * k - this.lookY) * Math.min(1, dt * 2);
      this.cameras.main.setFollowOffset(-this.lookX, -this.lookY);
    }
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
    if (this.oblique) {
      // 2.5D: pick the pre-drawn view for this heading; depth by where the kart touches the ground
      const f = ((Math.round(this.heading / (Math.PI / 8)) % 16) + 16) % 16;
      this.car.setPosition(nx, ny).setFrame(f).setDepth(ny + 7);
      this.fadeOccluders();
    } else {
      this.car.setPosition(nx, ny).setRotation(this.heading + Math.PI / 2).setDepth(ny + 4);
    }
    sfx.engine(this.speed / CONFIG.cruiseSpeed);

    if (c.pressed('balloon') && !this.layout.photoStops) this.dropBalloon();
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
      // 2.5D: the splash runs along the ground, drawn over this row's crates but behind anything nearer the camera
      const s = this.add.sprite((tx + 0.5) * TILE, (ty + 0.5) * TILE, 'splash', i === 0 ? 0 : 1)
        .setDepth(this.oblique ? (ty + 1) * TILE + 3 : 15000).setScale(0.3);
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
        if (this.layout.id !== 'forest') report.trip = this.trip.toJSON();
        else report.forestTrip = this.trip.toJSON();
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
    const touch = this.controls.touch;
    const cat = (w: 'tabby' | 'mischief') => (w === 'tabby' ? CONFIG.cats.tabby : CONFIG.cats.mischief);
    for (const { beat: b, from, to } of this.beatWindows) {
      if (i <= from || i >= to) continue;
      this.once(b.key, () => {
        this.say(cat(b.who), this.tutorial && b.tutorial ? (touch ? b.tutorial.touch : b.tutorial.kb) : b.line, b.ms ?? 3200);
        const f = b.followUp;
        if (f && (!f.tutorialOnly || this.tutorial)) this.time.delayedCall(f.delay, () => this.say(cat(f.who), f.line, 3800));
      });
    }
    if (this.roadSign && Math.hypot(this.car.x - this.roadSign.x, this.car.y - (this.roadSign.y - 22)) < 80) report.roadSignSeen = true;
    const P = this.layout.park;
    if (P && this.oblique && (i >= this.parkFrom || i >= this.route.length - 6)) this.startParking();
    else if (!P && i >= this.route.length - 6) this.finish();
  }

  /**
   * Take the wheel for the last 1–1.5 s: keep rolling, ease over to the parking spot along a smooth curve and brake
   * gently to a stop in the layout's final pose (南商: by the kerb, nose east; 北科: turned in at the gate, nose
   * north). The camera settles on the kart and the gate.
   */
  private startParking() {
    if (this.parking || this.finished) return;
    const P = this.layout.park!;
    const x0 = this.car.x, y0 = this.car.y, h0 = this.moveAngle;
    const x3 = P.x * TILE, y3 = P.y * TILE, h3 = P.heading ?? 0;
    const k = Math.max(12, Math.hypot(x3 - x0, y3 - y0) * 0.42);
    const pts: [number, number][] = [[x0, y0], [x0 + Math.cos(h0) * k, y0 + Math.sin(h0) * k], [x3 - Math.cos(h3) * k, y3 - Math.sin(h3) * k], [x3, y3]];
    // arc length table, so the speed along the curve follows the braking profile exactly
    const lut = [0];
    let prev = bezier(pts, 0);
    for (let i = 1; i <= 40; i++) { const q = bezier(pts, i / 40); lut.push(lut[i - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1])); prev = q; }
    const D = Math.max(24, lut[40]);
    const v0 = Math.max(24, this.speed);
    // s(u) = D (1.5u − 0.5u³): starts at v0, ends at rest with no jolt
    const T = Phaser.Math.Clamp((1.5 * D) / v0, 1.0, 1.5);
    this.parking = { t: 0, T, D, pts, lut, h3, done: false };
    this.drifting = false;
    this.driftFx.emitting = false;
    this.boostT = 0;
    report.park = { state: 'parking', startedAt: this.driveTime, inputIgnored: 0 };
    const cam = this.cameras.main;
    const [vx, vy] = P.view ?? [-8, 18];
    cam.stopFollow();
    cam.pan(x3 + vx, y3 + vy, T * 1000, 'Sine.easeInOut');
  }

  private park(dt: number) {
    const p = this.parking!;
    if (p.done) return;
    // the player's keys / buttons do nothing now (counted, so the tests can see they were ignored)
    const c = this.controls;
    if (c.held('left') || c.held('right') || c.held('drift') || c.held('stop')) report.park!.inputIgnored! += 1;
    if (p.t === 0) report.park!.startedAt = this.driveTime;
    const step = Math.min(dt, p.T - p.t);
    p.t += step;
    this.driveTime += step;
    const u = p.t / p.T;
    const s = p.D * (1.5 * u - 0.5 * u * u * u);
    // distance along the curve → curve parameter
    let j = 1;
    while (j < 40 && p.lut[j] < s) j++;
    const q = Math.min(1, (j - 1 + (s - p.lut[j - 1]) / Math.max(1e-6, p.lut[j] - p.lut[j - 1])) / 40);
    const [x, y] = bezier(p.pts, q);
    const [ax, ay] = bezier(p.pts, Math.max(0, q - 0.02)), [bx, by] = bezier(p.pts, Math.min(1, q + 0.02));
    this.heading = this.moveAngle = u < 1 ? Math.atan2(by - ay, bx - ax) : p.h3;
    this.speed = ((1.5 * p.D) / p.T) * (1 - u * u);
    const f = ((Math.round(this.heading / (Math.PI / 8)) % 16) + 16) % 16;
    this.car.setPosition(x, y).setFrame(f).setDepth(y + 7);
    this.fadeOccluders();
    report.car = { x, y, heading: this.heading, speed: this.speed, drifting: false };
    if (p.t < p.T) return;
    // stopped: a short beat so it reads as parked, then a cat speaks
    p.done = true;
    this.speed = 0;
    this.heading = this.moveAngle = p.h3;
    this.car.setFrame(((Math.round(p.h3 / (Math.PI / 8)) % 16) + 16) % 16);
    sfx.engineOff();
    Object.assign(report.park!, { state: 'parked', stoppedAt: this.driveTime, stoppedClock: this.time.now, x, y, heading: p.h3 });
    this.time.delayedCall(350, () => this.finish());
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    report.driveFinished = true;
    report.driveTime = this.driveTime;
    this.driftFx.emitting = false;
    sfx.engineOff();
    sfx.fanfare();
    Storage.setTutorialDone();
    if (!this.parking) this.tweens.add({ targets: this.car, y: this.car.y - 10, duration: 600, ease: 'Sine.Out' });
    if (this.layout.id === 'city') {
      this.say(CONFIG.cats.tabby, `${CONFIG.story.schools.girl}到了～`, 2000);
      if (report.park) Object.assign(report.park, { lineAt: this.driveTime, lineClock: this.time.now, lineGapMs: (this.time.now - (report.park.stoppedClock ?? this.time.now)) * this.time.timeScale });
      this.time.delayedCall(1500, () => goto(this, 'Picnic', { trip: this.trip.toJSON() }));
    } else if (this.layout.id === 'taipei') {
      this.say(CONFIG.cats.tabby, CONFIG.chapter2.arriveLine, 2000);
      if (report.park) Object.assign(report.park, { lineAt: this.driveTime, lineClock: this.time.now, lineGapMs: (this.time.now - (report.park.stoppedClock ?? this.time.now)) * this.time.timeScale });
      this.time.delayedCall(1500, () => goto(this, 'Meet2', { trip: this.trip.toJSON() }));
    } else {
      this.say(CONFIG.cats.mischief, '兜風完畢～', 2000);
      this.time.delayedCall(1200, () => this.forestEnd());
    }
  }

  /** End of a free forest drive: what was picked up this time, and where to go next. */
  private forestEnd() {
    const dim = this.add.rectangle(240, 135, 480, 270, 0x5a4650, 0.35);
    const p = panel(this, 240, 135, 220, 132);
    const t = text(this, 240, 92, `${CONFIG.forest.endLabel}到了！`, 12).setOrigin(0.5);
    const berry = this.add.image(214, 116, 'strawberry');
    const n = text(this, 224, 109, `× ${this.trip.strawberries}　這趟撿到的`, 12);
    const again = button(this, 240, 146, '再跑一次', () => this.scene.restart({ layout: 'forest' }), { width: 120 });
    const home = button(this, 240, 180, '回首頁', () => goto(this, 'Title'), { width: 120 });
    report.forestEndShown = true;
    [dim, p, t, berry, n, again, home].forEach((o, i) =>
      (o as unknown as Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth).setScrollFactor(0).setDepth(20000 + i));
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.restart({ layout: 'forest' }));
  }

  // ------------------------------------------------------------------ test autopilot
  private steerToward(x: number, y: number) {
    const want = Math.atan2(y - this.car.y, x - this.car.x);
    const diff = Phaser.Math.Angle.Wrap(want - this.heading);
    virtualInput.left = diff < -0.06;
    virtualInput.right = diff > 0.06;
  }

  /**
   * 'plain' follows the road. 'balloon' follows it too until the layout's trigger point, then drives the
   * clearing's waypoints, drops one balloon when the car's rear is over the mark, waits for the crates, and rejoins.
   */
  private autopilot() {
    virtualInput.balloon = false;
    virtualInput.stop = false;
    const ap = this.ap;
    const plan = this.layout.balloonPlan;
    const at = ([tx, ty]: [number, number]) => [(tx + 0.5) * TILE, (ty + 0.5) * TILE] as const;
    const dist = (p: readonly [number, number]) => Math.hypot(p[0] - this.car.x, p[1] - this.car.y);
    const followRoute = () => {
      const a = this.route[Math.min(this.route.length - 1, this.routeIdx + 16)];
      this.steerToward(a.x, a.y);
    };
    if (DEBUG.autopilot !== 'balloon' || ap.state === 'done') return followRoute();

    if (ap.state === 'route') {
      followRoute();
      if (dist(at(plan.trigger)) < 26) ap.state = 'wps';
      return;
    }
    if (ap.state === 'braking') {
      // pull up so the kart's rear ends on the mark, then drop the balloon while standing still
      virtualInput.stop = true;
      virtualInput.left = virtualInput.right = false;
      if (this.speed < 0.5) { virtualInput.balloon = true; ap.dropped = true; ap.state = 'parked'; ap.wait = 0; }
      return;
    }
    if (ap.state === 'parked') {
      virtualInput.stop = true;
      virtualInput.left = virtualInput.right = false;
      ap.wait += 1;
      if ((report.boxesOpened >= 3 && ap.wait > 50) || ap.wait > 500) ap.state = 'wps';
      return;
    }
    if (ap.state === 'wait') {
      virtualInput.stop = true;
      virtualInput.left = virtualInput.right = false;
      ap.wait += 1;
      if (report.boxesOpened >= 3 || ap.wait > 400) ap.state = 'wps';
      return;
    }
    const target = at(plan.waypoints[ap.wp]);
    this.steerToward(...target);
    const rx = this.car.x - Math.cos(this.heading) * 14, ry = this.car.y - Math.sin(this.heading) * 14;
    if (!ap.dropped && plan.stopToDrop) {
      // start braking when the rear point would come to rest on the centre of the mark
      const [dx, dy] = at(plan.drop);
      const ahead = (dx - rx) * Math.cos(this.heading) + (dy - ry) * Math.sin(this.heading);
      const brake = (this.speed * this.speed) / (2 * 110);
      if (Math.floor(rx / TILE) === plan.drop[0] && ahead <= brake + 1) { ap.state = 'braking'; return; }
    } else if (!ap.dropped && Math.floor(rx / TILE) === plan.drop[0] && Math.floor(ry / TILE) === plan.drop[1]) {
      virtualInput.balloon = true;
      ap.dropped = true;
    }
    if (dist(target) < 12) {
      ap.wp++;
      if (ap.wp >= plan.waypoints.length) ap.state = 'done';
      else if (ap.wp === plan.waitAt) { ap.state = 'wait'; ap.wait = 0; }
    }
  }
}
