// 後來・一起去過的地方 — after 竹北, the album opens on a map of the places the two of them went together. Each pin is a
// stop: tap it and you are there (an original pixel-art picture of the place, the two of them and both cats in front);
// tap the landmark and the place does its thing — petals over 大阪城, 晴空塔 turning blue and purple, fireworks over
// 廣安大橋, the rainbow fountain off 盤浦大橋, the sun coming up at 浦項, the countdown at 101. Then 📷 拍張照 keeps the
// moment in the album, and it's back to the map. Any order, as often as you like; once every stop has a photo the
// chapter can be closed. Words and places are in CONFIG.travels.
import Phaser from 'phaser';
import { CONFIG, type PlaceId } from '../config';
import { sfx } from '../audio';
import { DEBUG, applySpeed, hooks, report, type LayoutItem } from '../debug';
import { Storage } from '../storage';
import { play } from '../story/play';
import { compose } from '../photo/polaroid';
import { button, text } from '../ui';
import { PAGE, card, drawBook, ring } from './pages';

const S = 2; // the landmark pictures are drawn at half size
const FEET = 198; // where people stand in a landmark picture
type Place = (typeof CONFIG.travels.places)[number];
type Beat = 'card' | 'map' | 'visit' | 'effect' | 'ready' | 'shoot' | 'saved' | 'end';

/** where to tap in each picture (screen px) */
const TARGET: Record<PlaceId, [number, number, number, number]> = {
  taipei101: [306, 0, 44, 196],
  seoul: [150, 148, 320, 36],
  pohang: [160, 134, 150, 48],
  busan: [150, 48, 320, 74],
  osaka: [400, 96, 80, 104],
  tokyo: [318, 10, 36, 188],
};
const PETAL = 0xf7bfd0;
const FIREWORKS = [0xffd36e, 0xff8fb1, 0x9fdcff, 0xc9a7ff, 0xfff3cf, 0x8ff0c0];

export class TravelsScene extends Phaser.Scene {
  private done = false;
  private beat: Beat = 'card';
  private visited = new Set<PlaceId>();
  private map!: Phaser.GameObjects.Container;
  private mapUi: Phaser.GameObjects.GameObject[] = [];
  private pins = new Map<PlaceId, Phaser.GameObjects.Container>();
  private nextRing: Phaser.GameObjects.Arc | null = null;
  private here: Place | null = null;
  /** what the current stop put on screen, and its tweens and timers, all dropped on the way back to the map */
  private visit: Phaser.GameObjects.GameObject[] = [];
  private visitTweens: Phaser.Tweens.Tween[] = [];
  private visitTimers: Phaser.Time.TimerEvent[] = [];
  /** the buttons and words over the picture, hidden while it's photographed */
  private overlay: Phaser.GameObjects.GameObject[] = [];
  private photoBtn: Phaser.GameObjects.Container | null = null;
  private endBtn: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('Travels');
  }

  create() {
    report.scene = 'Travels';
    report.travels = { beat: 'card', at: '', visited: [], saved: [] };
    report.action = '';
    applySpeed(this);
    this.done = false;
    this.beat = 'card';
    this.visited = new Set();
    this.pins = new Map();
    this.nextRing = null;
    this.here = null;
    this.visit = []; this.visitTweens = []; this.visitTimers = []; this.overlay = [];
    this.photoBtn = this.endBtn = null;
    this.buildMap();
    card(this, CONFIG.travels.chapterCard, CONFIG.travels.openingLine, 2400, () => this.showMap());
    this.cameras.main.fadeIn(300, 59, 47, 54);

    const kb = this.input.keyboard;
    const confirm = () => {
      if (this.beat === 'map') {
        const next = this.nextStop();
        if (next) this.go(next);
        else this.finish();
      } else if (this.beat === 'visit') this.play_();
      else if (this.beat === 'ready') this.shoot();
    };
    kb?.on('keydown-ENTER', confirm);
    kb?.on('keydown-SPACE', confirm);
    kb?.on('keydown-E', confirm);
    kb?.on('keydown-ESC', () => { if (this.beat === 'visit' || this.beat === 'ready') this.backToMap(); });

    hooks.layout = () => {
      const items: LayoutItem[] = [];
      const add = (name: string, o?: { getBounds: () => Phaser.Geom.Rectangle; visible?: boolean } | null) => {
        if (!o || o.visible === false) return;
        const b = o.getBounds();
        items.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
      };
      if (this.beat === 'map' || this.beat === 'end') for (const [id, pin] of this.pins) add(id, pin);
      add(CONFIG.travels.photoButton, this.photoBtn);
      add(CONFIG.travels.endButton, this.endBtn);
      return { items, buttons: [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); });
  }

  private setBeat(b: Beat) {
    this.beat = b;
    report.travels.beat = b;
  }

  /** the first stop without a photo yet, in the order of CONFIG.travels.places */
  private nextStop(): Place | null {
    return CONFIG.travels.places.find((p) => !this.visited.has(p.id)) ?? null;
  }

  // ------------------------------------------------------------------ the map

  private buildMap() {
    const parts: Phaser.GameObjects.GameObject[] = [drawBook(this), this.add.image(8, 8, 'travel_map').setOrigin(0).setScale(S)];
    for (const p of CONFIG.travels.places) {
      const [x, y] = p.pin;
      const dot = this.add.graphics();
      dot.fillStyle(0x5a4650, 1).fillCircle(0, 0, 5);
      dot.fillStyle(0xff8fb1, 1).fillCircle(0, 0, 4);
      dot.fillStyle(0xffffff, 1).fillCircle(-1, -1, 1.2);
      // the map is true to scale, so Busan and Pohang sit close: their names go to the sides instead of below
      const side = p.label as 'below' | 'left' | 'right';
      const name = text(this, side === 'below' ? 0 : side === 'left' ? -8 : 8, side === 'below' ? 13 : 0, p.name, 12)
        .setOrigin(side === 'below' ? 0.5 : side === 'left' ? 1 : 0, 0.5).setStroke('#fff6e6', 3);
      const pin = this.add.container(x, y, [dot, name]).setSize(48, 40);
      // side-named pins take the dot and the name, split at the dot's height so the two close pins never share a tap
      const hit = side === 'left' ? new Phaser.Geom.Rectangle(-40, -6, 48, 16) : side === 'right' ? new Phaser.Geom.Rectangle(-8, -10, 48, 16) : undefined;
      (hit ? pin.setInteractive({ hitArea: hit, hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true }) : pin.setInteractive({ useHandCursor: true })).on('pointerup', () => { if (this.beat === 'map') this.go(p); });
      this.pins.set(p.id, pin);
      parts.push(pin);
    }
    const hint = text(this, 240, PAGE.hintY, CONFIG.travels.mapHint, 12, '#fff3e0').setOrigin(0.5);
    const count = text(this, 452, PAGE.hintY, '', 12, '#ffd9e4').setOrigin(1, 0.5);
    this.mapUi = [hint, count];
    parts.push(hint, count);
    this.map = this.add.container(0, 0, parts).setDepth(1);
  }

  private showMap() {
    if (this.done) return;
    this.map.setVisible(true);
    this.setBeat('map');
    report.travels.at = '';
    const n = this.visited.size, all = CONFIG.travels.places.length;
    const [hint, count] = this.mapUi as Phaser.GameObjects.Text[];
    count.setText(n ? `${n} / ${all}` : '');
    for (const [id, pin] of this.pins) {
      if (this.visited.has(id) && pin.length < 3) {
        // above the dot, except where the pin next door sits above (Busan, under Pohang): then below it
        const hy = CONFIG.travels.places.find((p) => p.id === id)?.label === 'left' ? 10 : -10;
        const heart = this.add.image(0, hy, 'heart').setScale(1.5);
        pin.add(heart);
        this.tweens.add({ targets: heart, y: hy - 3, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      }
    }
    this.nextRing?.destroy();
    this.nextRing = null;
    const next = this.nextStop();
    if (next) {
      this.nextRing = ring(this, next.pin[0], next.pin[1], 10, 2);
      report.action = next.name;
      if (DEBUG.autopilot) this.time.delayedCall(700, () => { if (this.beat === 'map' && this.nextStop() === next) this.go(next); });
      return;
    }
    // every stop has its photo
    hint.setText(CONFIG.travels.endLine).setX(200);
    if (!this.endBtn) {
      sfx.fanfare();
      this.endBtn = button(this, 410, PAGE.hintY, CONFIG.travels.endButton, () => this.finish(), { width: 90, fill: 0xffd9e4 }).setDepth(5);
      this.tweens.add({ targets: this.endBtn, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    this.endBtn.setVisible(true);
    report.action = CONFIG.travels.endButton;
    if (DEBUG.autopilot) this.time.delayedCall(1200, () => { if (this.beat === 'map') this.finish(); });
  }

  private finish() {
    if (this.done || this.beat !== 'map' || this.nextStop()) return;
    this.done = true;
    this.setBeat('end');
    sfx.click();
    this.cameras.main.fadeOut(400, 255, 255, 255);
    this.time.delayedCall(420, () => play.done(this));
  }

  // ------------------------------------------------------------------ a stop

  /** off to a stop: the page turns into the place, with the four of them standing in front */
  private go(p: Place) {
    if (this.done) return;
    sfx.whoosh();
    this.here = p;
    this.map.setVisible(false);
    this.endBtn?.setVisible(false);
    this.setBeat('visit');
    report.travels.at = p.id;
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => { this.visit.push(o); return o; };
    add(this.add.image(0, 0, `trip_${p.id}`).setOrigin(0).setScale(S).setDepth(2));
    const who: [string, number, number, boolean][] = [['cat_mumu', 4, 26, false], ['girl_work', 12, 64, false], ['boy', 12, 104, false], ['cat_momo', 3, 142, true]];
    for (const [key, frame, x, flip] of who) {
      const sp = add(this.add.sprite(x, FEET + (key.startsWith('cat') ? 2 : 0), key, frame).setOrigin(0.5, 1).setScale(S).setDepth(10).setFlipX(flip));
      if (!key.startsWith('cat')) this.track(this.tweens.add({ targets: sp, y: sp.y - 1, duration: 800 + x * 3, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
    }
    const label = add(text(this, 10, 8, p.place + (p.date ? `・${p.date}` : ''), 12, '#5a4650').setStroke('#fff8ee', 4).setDepth(40));
    const [tx, ty, tw, th] = TARGET[p.id];
    const zone = add(this.add.zone(tx, ty, tw, th).setOrigin(0).setDepth(30).setInteractive({ useHandCursor: true }));
    zone.on('pointerup', () => this.play_());
    const r = add(ring(this, tx + tw / 2, ty + Math.min(th / 2, 60), 14, 30));
    const hint = add(text(this, 240, 252, p.tapHint, 12, '#5a4650').setOrigin(0.5).setStroke('#fff8ee', 4).setDepth(40));
    const back = add(button(this, 44, 252, '地圖', () => this.backToMap(), { width: 60, fill: 0xf0e6e0 }).setDepth(40));
    this.overlay = [label, r, hint, back];
    this.cameras.main.fadeIn(250, 255, 246, 230);
    report.action = p.tapHint;
    if (DEBUG.autopilot) this.later(900, () => this.play_());
  }

  /** the landmark does its thing, then the line, then the camera */
  private play_() {
    const p = this.here;
    if (!p || this.beat !== 'visit' || this.done) return;
    this.setBeat('effect');
    sfx.chime();
    // the ring and hint go; the place takes over
    const [, r, hint] = this.overlay;
    (r as Phaser.GameObjects.Arc).setVisible(false);
    (hint as Phaser.GameObjects.Text).setVisible(false);
    const ms = this.effects[p.id]();
    this.later(ms, () => {
      const line = this.keep(text(this, 240, 30, p.line, 12, '#5a4650').setOrigin(0.5).setStroke('#fff8ee', 4).setDepth(40).setAlpha(0));
      this.track(this.tweens.add({ targets: line, alpha: 1, duration: 600 }));
      this.overlay.push(line);
      this.later(700, () => {
        this.setBeat('ready');
        report.action = CONFIG.travels.photoButton;
        this.photoBtn = this.keep(button(this, 424, 252, `📷 ${CONFIG.travels.photoButton}`, () => this.shoot(), { width: 92 }).setDepth(40));
        this.overlay.push(this.photoBtn);
        if (DEBUG.autopilot) this.later(900, () => this.shoot());
      });
    });
  }

  /** the picture on screen, without the buttons, into a polaroid in the album; then back to the map */
  private shoot() {
    const p = this.here;
    if (!p || this.beat !== 'ready' || this.done) return;
    this.setBeat('shoot');
    const hidden = this.overlay.filter((o) => (o as unknown as Phaser.GameObjects.Components.Visible).visible) as unknown as Phaser.GameObjects.Components.Visible[];
    hidden.forEach((o) => o.setVisible(false));
    const label = this.overlay[0] as Phaser.GameObjects.Text;
    this.game.renderer.snapshot((img) => {
      hidden.forEach((o) => o !== this.photoBtn && o.setVisible(true));
      sfx.click();
      this.cameras.main.flash(180, 255, 255, 255);
      const key = `trip-shot-${Date.now()}`;
      this.textures.addImage(key, img as HTMLImageElement);
      const createdAt = Date.now();
      const rt = compose(this, { kind: 'snapshot', key }, p.photoTitle, createdAt).setPosition(-1000, -1000);
      rt.snapshot((out) => {
        const full = Storage.photos().length >= CONFIG.maxPhotos;
        const ok = !full && Storage.addPhoto({
          id: `${createdAt}-${Math.floor(Math.random() * 1e6)}`, dataURL: (out as HTMLImageElement).src, createdAt,
          strawberries: 0, cookies: 0, spot: 'tree', title: p.photoTitle, chapter: 6, kind: 'trip', place: p.id,
        });
        rt.destroy();
        this.textures.remove(key);
        this.visited.add(p.id);
        report.travels.visited = [...this.visited];
        if (ok) report.travels.saved.push(p.id);
        if (this.done) return;
        this.setBeat('saved');
        sfx.chime();
        label.setVisible(true);
        const said = this.keep(text(this, 240, 56, ok ? CONFIG.travels.saved : `相簿滿了（${CONFIG.maxPhotos} 張）`, 12, '#c0607a').setOrigin(0.5).setStroke('#fff8ee', 4).setDepth(40));
        this.track(this.tweens.add({ targets: said, y: 50, duration: 500, ease: 'Back.Out' }));
        this.later(1500, () => this.backToMap());
      });
    });
  }

  private backToMap() {
    if (this.done || !this.here) return;
    if (this.beat === 'shoot') return; // the photo is still being kept
    this.visitTimers.forEach((t) => t.remove(false));
    this.visitTweens.forEach((t) => t.remove());
    this.visit.forEach((o) => o.destroy());
    this.visit = []; this.visitTweens = []; this.visitTimers = []; this.overlay = [];
    this.photoBtn = null;
    this.here = null;
    sfx.pop();
    this.cameras.main.fadeIn(250, 255, 246, 230);
    this.showMap();
  }

  // ------------------------------------------------------------------ what each place does (returns: ms until the line)

  private readonly effects: Record<PlaceId, () => number> = {
    /** 大阪城: the wind comes through the cherry trees and the petals drift all over */
    osaka: () => {
      sfx.whoosh();
      const rnd = new Phaser.Math.RandomDataGenerator(['osaka']);
      for (let i = 0; i < 46; i++) {
        const x = rnd.between(-40, 480), size = rnd.pick([2, 3, 3, 4]);
        const petal = this.keep(this.add.rectangle(x, rnd.between(-60, -4), size, size - 1, rnd.pick([PETAL, 0xfde4ec, 0xf3a6bf])).setDepth(20).setRotation(rnd.frac() * 3));
        this.track(this.tweens.add({
          targets: petal, y: 272, x: x + rnd.between(40, 110), rotation: petal.rotation + rnd.between(3, 7),
          delay: rnd.between(0, 2400), duration: rnd.between(3200, 4800), repeat: -1, ease: 'Sine.InOut',
        }));
      }
      return 1600;
    },

    /** 晴空塔: the lights come on — 粋 blue, then 雅 purple, back and forth */
    tokyo: () => {
      const light = this.keep(this.add.image(0, 0, 'trip_tokyo_light').setOrigin(0).setScale(S).setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      const halo = this.keep(this.add.ellipse(336, 110, 70, 200, 0x9fdcff, 0).setDepth(2.5).setBlendMode(Phaser.BlendModes.ADD));
      const iki = Phaser.Display.Color.ValueToColor(0x6fc8ff), miyabi = Phaser.Display.Color.ValueToColor(0xc184ff);
      const t = { v: 0 };
      this.track(this.tweens.add({ targets: light, alpha: 1, duration: 700 }));
      this.track(this.tweens.add({
        targets: t, v: 1, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.InOut',
        onUpdate: () => {
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(iki, miyabi, 100, t.v * 100);
          const col = Phaser.Display.Color.GetColor(c.r, c.g, c.b);
          light.setTint(col);
          halo.setFillStyle(col, 0.16);
        },
      }));
      return 1800;
    },

    /** 廣安里: the bridge runs through its colours and fireworks open over the bay */
    busan: () => {
      const light = this.keep(this.add.image(0, 0, 'trip_busan_light').setOrigin(0).setScale(S).setDepth(3).setBlendMode(Phaser.BlendModes.ADD));
      const h = { v: 0 };
      this.track(this.tweens.add({
        targets: h, v: 1, duration: 3000, repeat: -1,
        onUpdate: () => light.setTint(Phaser.Display.Color.HSVToRGB(h.v, 0.55, 1).color as number),
      }));
      const rnd = new Phaser.Math.RandomDataGenerator(['busan']);
      const volley = () => {
        this.firework(rnd.between(170, 450), rnd.between(24, 84), rnd.pick(FIREWORKS));
        this.later(rnd.between(420, 760), volley);
      };
      volley();
      return 2200;
    },

    /** 盤浦大橋: the rainbow fountain pours off both sides; 南山塔 lights up */
    seoul: () => {
      sfx.splash();
      const tower = this.keep(this.add.image(0, 0, 'trip_seoul_light').setOrigin(0).setScale(S).setDepth(3).setBlendMode(Phaser.BlendModes.ADD));
      const g = this.keep(this.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD));
      const t = { v: 0, on: 0 };
      this.track(this.tweens.add({ targets: t, on: 1, duration: 900, ease: 'Quad.Out' }));
      this.track(this.tweens.add({
        targets: t, v: 1, duration: 2400, repeat: -1,
        onUpdate: () => {
          g.clear();
          tower.setTint(Phaser.Display.Color.HSVToRGB((t.v + 0.5) % 1, 0.45, 1).color as number);
          for (let x = 166, i = 0; x < 476; x += 18, i++) {
            const col = Phaser.Display.Color.HSVToRGB((i * 0.09 + t.v) % 1, 0.6, 1).color as number;
            g.lineStyle(2, col, 0.75 * t.on);
            const reach = 22 * t.on;
            const pts: Phaser.Math.Vector2[] = [];
            for (let k = 0; k <= 8; k++) {
              const u = k / 8;
              pts.push(new Phaser.Math.Vector2(x + u * 10, 160 + u * reach - Math.sin(u * Math.PI) * 6 * t.on));
            }
            g.strokePoints(pts);
            // the spray where it meets the river
            if (t.on > 0.8) g.fillStyle(0xffffff, 0.5).fillRect(x + 9 + ((i + Math.floor(t.v * 20)) % 3), 182, 2, 1);
          }
        },
      }));
      return 1800;
    },

    /** 浦項: the sun comes up out of the sea, a road of gold across the water, gulls over the hand */
    pohang: () => {
      const SUN_X = 250, HORIZON = 132;
      const warm = this.keep(this.add.rectangle(240, HORIZON / 2, 480, HORIZON, 0xffb070, 0).setDepth(2.5).setBlendMode(Phaser.BlendModes.ADD));
      const sun = this.keep(this.add.circle(SUN_X, HORIZON + 16, 15, 0xffd77a).setDepth(2.6));
      const glow = this.keep(this.add.circle(SUN_X, HORIZON + 16, 28, 0xffc070, 0.35).setDepth(2.55).setBlendMode(Phaser.BlendModes.ADD));
      const sky = this.make.graphics({}, false).fillRect(0, 0, 480, HORIZON);
      const mask = sky.createGeometryMask();
      sun.setMask(mask); glow.setMask(mask);
      this.visit.push(sky);
      this.track(this.tweens.add({ targets: [sun, glow], y: HORIZON - 14, duration: 2600, ease: 'Sine.Out' }));
      this.track(this.tweens.add({ targets: warm, fillAlpha: 0.22, duration: 2600 }));
      // the road of light on the water
      for (let y = HORIZON + 3, i = 0; y < 184; y += 5, i++) {
        const w = 8 + i * 4;
        const bar = this.keep(this.add.rectangle(SUN_X + ((i % 2) * 2 - 1) * 2, y, w, 2, 0xffe2a0, 0).setDepth(2.7).setBlendMode(Phaser.BlendModes.ADD));
        this.track(this.tweens.add({ targets: bar, fillAlpha: 0.7, delay: 900 + i * 90, duration: 500 }));
        this.track(this.tweens.add({ targets: bar, scaleX: 0.7, delay: 1400 + i * 90, duration: 700 + i * 40, yoyo: true, repeat: -1, ease: 'Sine.InOut' }));
      }
      if (!this.anims.exists('gull_flap')) this.anims.create({ key: 'gull_flap', frames: this.anims.generateFrameNumbers('gull', { start: 0, end: 1 }), frameRate: 5, repeat: -1 });
      [[180, 40, 0], [230, 60, 500], [300, 34, 1100]].forEach(([x, y, delay]) => {
        const gull = this.keep(this.add.sprite(x - 220, y, 'gull').setScale(S).setDepth(5).play('gull_flap'));
        this.track(this.tweens.add({ targets: gull, x: x + 300, y: y - 16, delay, duration: 6000, repeat: -1, ease: 'Linear' }));
      });
      this.later(1600, () => sfx.chime());
      return 2800;
    },

    /** 101: ten to one, every segment lighting up, then 新年快樂 and the fireworks off the tower */
    taipei101: () => {
      const light = this.keep(this.add.image(0, 0, 'trip_taipei101_light').setOrigin(0).setScale(S).setDepth(3).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.15));
      const big = this.keep(text(this, 200, 96, '', 24, '#ffffff').setOrigin(0.5).setStroke('#5a4650', 5).setDepth(40));
      const STEP = 420;
      for (let n = 10; n >= 1; n--) {
        this.later((10 - n) * STEP, () => {
          big.setText(String(n)).setScale(1.4);
          this.track(this.tweens.add({ targets: big, scale: 1, duration: 260, ease: 'Back.Out' }));
          light.setAlpha(0.15 + (10 - n) * 0.085);
          sfx.tap();
        });
      }
      this.later(10 * STEP, () => {
        big.setText('新年快樂！');
        sfx.fanfare();
        const h = { v: 0 };
        this.track(this.tweens.add({ targets: h, v: 1, duration: 2000, repeat: -1, onUpdate: () => light.setTint(Phaser.Display.Color.HSVToRGB(h.v, 0.5, 1).color as number) }));
        const rnd = new Phaser.Math.RandomDataGenerator(['101']);
        const volley = () => {
          this.firework(328 + rnd.between(-90, 110), rnd.between(30, 110), rnd.pick(FIREWORKS));
          this.later(rnd.between(260, 520), volley);
        };
        volley();
        this.later(1600, () => this.track(this.tweens.add({ targets: big, alpha: 0, duration: 500 })));
      });
      return 10 * STEP + 2200;
    },
  };

  /** one shell: a burst of sparks that drift down and fade */
  private firework(x: number, y: number, color: number) {
    sfx.pop();
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const spark = this.keep(this.add.circle(x, y, 1.6, color).setDepth(3.5).setBlendMode(Phaser.BlendModes.ADD));
      this.track(this.tweens.add({
        targets: spark, x: x + Math.cos(a) * 34, y: y + Math.sin(a) * 34 + 12, alpha: 0, scale: 0.4, duration: 1100, ease: 'Quad.Out',
        onComplete: () => { spark.destroy(); this.visit = this.visit.filter((o) => o !== spark); },
      }));
    }
    const flash = this.keep(this.add.circle(x, y, 10, color, 0.5).setDepth(3.4).setBlendMode(Phaser.BlendModes.ADD));
    this.track(this.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 400, onComplete: () => { flash.destroy(); this.visit = this.visit.filter((o) => o !== flash); } }));
  }

  // ------------------------------------------------------------------ bookkeeping for the stop on screen

  private keep<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.visit.push(o);
    return o;
  }

  private track(t: Phaser.Tweens.Tween) {
    this.visitTweens.push(t);
    return t;
  }

  private later(ms: number, fn: () => void) {
    const ev = this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    this.visitTimers.push(ev);
    return ev;
  }
}
