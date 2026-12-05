// 尾聲｜竹北，到了 — the playable ending. The kart is ready: she is in the passenger seat, he is at the wheel, 摸摸 and
// 沐沐 in the back. The camera settles on them and holds, then 「一起出發」 appears — the player presses it. An easy
// drive of about ten seconds down a simple, original street (hold → to hurry a little, ← to dawdle) ends at a
// 「新竹・竹北」 road sign. They get out; the last frame has both of them and both cats, the ending line, and room to
// linger: 「拍張照」 saves the photo, and the album is open for more. Words are in CONFIG.ending.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { DEBUG, applySpeed, hooks, report, type LayoutItem } from '../debug';
import { play } from '../story/play';
import { button, text } from '../ui';
import { card } from './pages';

const S = 2; // everything here is drawn twice size
const ROAD_Y = 200; // top of the road
const KART_Y = 252; // kart wheels
const KART_X = 150;
const SIDEWALK = 198; // where people stand
/** the drive, in street units; about 100 a second, slowing for the last DECEL */
const DISTANCE = 800;
const CRUISE = 100;
const DECEL = 100;
const SIGN_STOP_X = 388;
/** drawn here in code, not one of the generated PNGs */
const LANE_DASH = 'lane_dash';

export class ZhubeiScene extends Phaser.Scene {
  private done = false;
  private beat: 'card' | 'settle' | 'ready' | 'drive' | 'arrived' | 'linger' | 'photo' = 'card';
  private kart!: Phaser.GameObjects.Image;
  private street!: Phaser.GameObjects.TileSprite;
  private dashes!: Phaser.GameObjects.TileSprite;
  private sign!: Phaser.GameObjects.Container;
  private departBtn: Phaser.GameObjects.Container | null = null;
  private photoBtn: Phaser.GameObjects.Container | null = null;
  private controls: Controls | null = null;
  private dist = 0;
  private driveTime = 0;

  constructor() {
    super('Zhubei');
  }

  create() {
    report.scene = 'Zhubei';
    report.ending = { beat: 'card', departed: false, driveTime: 0 };
    report.action = '';
    applySpeed(this);
    this.done = false;
    this.beat = 'card';
    this.departBtn = this.photoBtn = null;
    this.controls = null;
    this.dist = this.driveTime = 0;
    this.street_();
    card(this, CONFIG.ending.chapterCard, '', 1800, () => this.settle());
    this.cameras.main.fadeIn(300, 59, 47, 54);

    const kb = this.input.keyboard;
    const confirm = () => {
      if (this.beat === 'ready') this.depart();
      else if (this.beat === 'linger') this.takePhoto();
    };
    kb?.on('keydown-ENTER', confirm);
    kb?.on('keydown-SPACE', confirm);
    kb?.on('keydown-E', confirm);

    hooks.layout = () => {
      const items: LayoutItem[] = [];
      const add = (name: string, o?: { getBounds: () => Phaser.Geom.Rectangle; visible?: boolean } | null) => {
        if (!o || o.visible === false) return;
        const b = o.getBounds();
        items.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
      };
      add('the kart', this.kart); add(CONFIG.ending.departButton, this.departBtn); add(CONFIG.ending.photoButton, this.photoBtn);
      return { items, buttons: this.controls?.visibleButtons() ?? [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); sfx.engineOff(); });
  }

  /** the street: evening sky, a row of low shophouses, the pavement, the road */
  private street_() {
    this.add.image(0, 0, 'sky_dusk').setOrigin(0);
    this.street = this.add.tileSprite(0, ROAD_Y - 2 - 70 * S, 480 / S, 70, 'street_strip').setOrigin(0).setScale(S);
    const g = this.add.graphics();
    g.fillStyle(0xd8cfc4, 1).fillRect(0, ROAD_Y - 6, 480, 8);
    g.fillStyle(0xb9aea3, 1).fillRect(0, ROAD_Y + 2, 480, 3);
    g.fillStyle(0x6b6872, 1).fillRect(0, ROAD_Y + 5, 480, 270 - ROAD_Y - 5);
    // the lane markings, a texture of one dash that tiles along the road
    if (!this.textures.exists(LANE_DASH)) {
      const d = this.make.graphics({}, false);
      d.fillStyle(0xf2eee6, 1).fillRect(0, 0, 14, 3);
      d.generateTexture(LANE_DASH, 32, 3);
      d.destroy();
    }
    this.dashes = this.add.tileSprite(0, 262, 480, 3, LANE_DASH).setOrigin(0);
    // the sign, still somewhere far up the road
    const E = CONFIG.ending.sign;
    const top = -66 * S; // the panel top, from the pole's foot
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.image(0, 0, 'road_sign').setOrigin(0.5, 1).setScale(S),
      text(this, 0, top + 11 * S, E.top, 12, '#ffffff').setOrigin(0.5),
      text(this, E.en ? -22 : 0, top + 29 * S, E.bottom, 24, '#ffffff').setOrigin(0.5),
    ];
    if (E.en) parts.push(text(this, 42, top + 30 * S, E.en, 12, '#ffffff').setOrigin(0.5));
    this.sign = this.add.container(this.signX(), ROAD_Y, parts).setDepth(4);
    // the four of them, ready to go
    this.kart = this.add.image(KART_X, KART_Y, 'kart_duo', 0).setOrigin(0.5, 1).setScale(S).setDepth(10);
  }

  private signX() {
    return SIGN_STOP_X + (DISTANCE - this.dist) * S;
  }

  /** the camera comes in close on the four of them, draws back and holds — then the button */
  private settle() {
    if (this.done) return;
    this.beat = 'settle';
    report.ending.beat = 'settle';
    const cam = this.cameras.main;
    const view = { x: KART_X, y: KART_Y - 40, z: 1.6 };
    const look = () => cam.setZoom(view.z).centerOn(view.x, view.y);
    look();
    this.tweens.add({ targets: this.kart, y: KART_Y - 1, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    this.tweens.add({ targets: view, x: 240, y: 135, z: 1, delay: 700, duration: 1600, ease: 'Sine.InOut', onUpdate: look, onComplete: look });
    this.at(3000, () => {
      this.beat = 'ready';
      report.ending.beat = 'ready';
      report.action = CONFIG.ending.departButton;
      sfx.chime();
      this.departBtn = button(this, 240, 60, CONFIG.ending.departButton, () => this.depart(), { width: 120, fill: 0xffd9e4 }).setDepth(50);
      this.tweens.add({ targets: this.departBtn, scale: 1.06, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      if (DEBUG.autopilot) this.at(4000, () => this.depart());
    });
  }

  private depart() {
    if (this.beat !== 'ready' || this.done) return;
    this.beat = 'drive';
    report.ending.beat = 'drive';
    report.ending.departed = true;
    report.action = '';
    sfx.unlock();
    sfx.click();
    this.tweens.killTweensOf(this.kart);
    this.kart.setY(KART_Y);
    const b = this.departBtn;
    this.departBtn = null;
    if (b) { this.tweens.killTweensOf(b); this.tweens.add({ targets: b, alpha: 0, scale: 0.8, duration: 200, onComplete: () => b.destroy() }); }
    this.controls = new Controls(this, 'picnic');
    for (const a of ['jump', 'action', 'action2'] as const) this.controls.setVisible(a, false);
  }

  update(_t: number, rawDelta: number) {
    if (this.done) return;
    this.controls?.update();
    if (this.beat === 'linger' && this.controls?.pressed('action')) { this.takePhoto(); return; }
    if (this.beat !== 'drive') return;
    const dt = Math.min(0.05, (rawDelta / 1000) * DEBUG.speed);
    this.driveTime += dt;
    const left = DISTANCE - this.dist;
    let pace = 1;
    if (this.controls?.held('right')) pace = 1.25;
    else if (this.controls?.held('left')) pace = 0.85;
    // ease off over the last stretch and roll up to the sign
    const ease = Math.max(0.12, Math.min(1, left / DECEL));
    const v = CRUISE * pace * ease;
    const step = Math.min(left, v * dt);
    this.dist += step;
    this.street.tilePositionX += step;
    this.dashes.tilePositionX += step * S;
    this.sign.x = this.signX();
    // a little bob on the road
    this.kart.y = KART_Y - (Math.floor(this.driveTime * 8) % 2) * (ease > 0.3 ? 1 : 0);
    sfx.engine(0.6 * ease);
    report.ending.driveTime = Math.round(this.driveTime * 10) / 10;
    if (left - step <= 0.5) this.arrive();
  }

  /** at the sign: they get out, and the last frame has all four of them */
  private arrive() {
    this.beat = 'arrived';
    report.ending.beat = 'arrived';
    this.dist = DISTANCE;
    this.sign.x = SIGN_STOP_X;
    this.kart.y = KART_Y;
    sfx.engineOff();
    for (const a of ['left', 'right'] as const) this.controls?.setVisible(a, false);
    const E = CONFIG.ending;
    this.at(700, () => {
      sfx.pop();
      this.kart.setFrame(2);
      const out = (key: string, frame: number, x: number, delay: number, flip = false) => {
        const sp = this.add.sprite(KART_X + 10, KART_Y - 30, key, frame).setOrigin(0.5, 1).setScale(S).setDepth(8).setFlipX(flip).setAlpha(0);
        this.tweens.add({ targets: sp, alpha: 1, x, y: SIDEWALK, delay, duration: 380, ease: 'Quad.Out' });
        return sp;
      };
      const girl = out('girl_work', 0, 214, 0);
      const boy = out('boy', 0, 244, 200);
      const momo = out('cat_momo', 1, 278, 420);
      const mumu = out('cat_mumu', 3, 306, 560);
      this.at(1300, () => {
        sfx.meow(1.1);
        girl.setFrame(12); boy.setFrame(12); momo.setFrame(3); mumu.setFrame(4).setFlipX(true);
        this.tweens.add({ targets: [girl, boy], y: SIDEWALK - 1, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      });
    });
    this.at(2300, () => {
      const t1 = text(this, 240, 30, E.endText, 12, '#5a4650').setOrigin(0.5).setStroke('#fff8ee', 4).setDepth(40).setAlpha(0);
      this.tweens.add({ targets: t1, alpha: 1, duration: 700 });
      if (E.more) {
        const t2 = text(this, 240, 52, E.more, 12, '#7a5a8a').setOrigin(0.5).setStroke('#fff8ee', 4).setDepth(40).setAlpha(0);
        this.tweens.add({ targets: t2, alpha: 1, delay: 1000, duration: 700 });
      }
      sfx.fanfare();
    });
    this.at(3800, () => {
      this.beat = 'linger';
      report.ending.beat = 'linger';
      report.action = '拍照';
      this.photoBtn = button(this, 240, 80, `📷 ${E.photoButton}`, () => this.takePhoto(), { width: 100 }).setDepth(50);
      this.controls?.setLabel('action', '拍照');
      if (DEBUG.autopilot) this.at(1500, () => this.takePhoto());
    });
  }

  private takePhoto() {
    if (this.beat !== 'linger' || this.done) return;
    this.done = true;
    this.beat = 'photo';
    report.ending.beat = 'photo';
    sfx.click();
    this.cameras.main.flash(220, 255, 255, 255);
    this.time.delayedCall(300, () => play.done(this));
  }

  private at(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => { if (!this.done) fn(); });
  }
}
