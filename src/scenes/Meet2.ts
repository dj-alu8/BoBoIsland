// 第二章・忠孝新生站 4 號出口. The camera opens close on the MRT entrance and its big ④, then draws back to show her
// already waiting beside it, looking at her phone. The kart rolls in and parks at the kerb; only then does she
// look up and wave. He gets out and walks over: 「等很久了嗎？」 She points at the kart:
// 「我也是剛到。摸摸是不是又睡著了？」 They both turn round, and only then does 摸摸 slowly peek out of the back seat.
// Then it's the player's turn: 拍照 (E / Enter / the 拍照 button) takes the photo at the exit.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { Controls } from '../controls';
import { applySpeed, hooks, report, type LayoutItem } from '../debug';
import type { SceneInputs } from '../story/flow';
import { play } from '../story/play';
import type { TripData } from '../story/trip';
import { SpeechBubble, text } from '../ui';

const GROUND = 232;
const KART_X = 92;
const EXIT_X = 380; // the entrance box (mrt_exit, 170 wide, its sign column on the left)
const SIGN = { x: EXIT_X - 68, y: GROUND + 2 - 124 + 19 }; // the ④ on the sign column
const SPOT_X = 272; // where she waits: on the sidewalk just left of the sign column
const POLE_X = 196; // the street-name pole on the corner
const F = { stand: 0, walkA: 1, walkB: 2, phone: 4, wave: 5, point: 11, front: 12 };

export class Meet2Scene extends Phaser.Scene {
  private controls?: Controls;
  private trip!: TripData;
  private ready = false;
  private done = false;
  private bubbles: SpeechBubble[] = [];

  constructor() {
    super('Meet2');
  }

  init(data: SceneInputs['Meet2']) {
    this.trip = data.trip;
  }

  create() {
    report.scene = 'Meet2';
    report.meet2.beat = '';
    report.action = '';
    applySpeed(this);
    this.ready = false;
    this.done = false;
    this.controls = undefined;
    const C = CONFIG.chapter2;
    const P = C.meetPlace;

    // a city corner: 忠孝東路 × 新生南路, the exit on the north-east corner
    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.image(0, 206, 'hills').setOrigin(0, 1).setScale(1, 0.5).setAlpha(0.5);
    this.add.image(0, 214, 'skyline').setOrigin(0, 1);
    this.add.image(112, GROUND - 6, 'tree_top').setOrigin(0.5, 1).setScale(2.2);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);

    // the street-name pole: blue plates, white text, as on Taipei corners
    this.add.rectangle(POLE_X, GROUND, 3, 96, 0x6b7078).setOrigin(0.5, 1);
    const plate = (y: number, s: string) => {
      this.add.rectangle(POLE_X, y, 74, 14, 0x1f5fa8).setStrokeStyle(1, 0xffffff);
      text(this, POLE_X, y, s, 10, '#ffffff').setOrigin(0.5);
    };
    plate(GROUND - 90, '忠孝東路三段');
    plate(GROUND - 74, '新生南路一段');

    // 4 號出口: the glass box over the escalator, its sign column with ④ and the station name down it
    this.add.image(EXIT_X, GROUND + 2, 'mrt_exit').setOrigin(0.5, 1).setDepth(1);
    text(this, SIGN.x, SIGN.y + 19, [...P.station].join('\n'), 10, '#ffffff')
      .setOrigin(0.5, 0).setLineSpacing(-1).setDepth(1);
    text(this, EXIT_X + 6, GROUND + 2 - 124 + 32, `捷運${P.station}站`, 10, '#ffffff').setOrigin(0.5).setDepth(1);

    // the kart arrives with him at the wheel, 摸摸 asleep behind him and 沐沐 up front
    const kart = this.add.image(-40, GROUND + 2, 'kart_side', 6).setOrigin(0.5, 1).setDepth(10);
    const mumu = this.add.sprite(KART_X - 30, GROUND, 'cat_mumu', 4).setOrigin(0.5, 1).setDepth(11).setVisible(false);
    const boy = this.add.sprite(KART_X + 6, GROUND, 'boy', F.stand).setOrigin(0.5, 1).setDepth(12).setAlpha(0);
    const girl = this.add.sprite(SPOT_X, GROUND, 'girl', F.phone).setOrigin(0.5, 1).setDepth(12).setFlipX(true);
    const zz = text(this, KART_X - 8, GROUND - 40, 'z z', 12, '#8a7f8a').setDepth(13).setVisible(false);
    const boyBubble = new SpeechBubble(this), girlBubble = new SpeechBubble(this), catBubble = new SpeechBubble(this);
    this.bubbles = [boyBubble, girlBubble, catBubble];

    const hint = text(this, 240, 60, C.meet.photoHint, 12).setOrigin(0.5).setStroke('#fff8ee', 3).setVisible(false).setDepth(40);
    const shutter = this.add.text(240, 86, '📷 拍照', { fontFamily: 'Cubic11, sans-serif', fontSize: '12px', color: '#ffffff', backgroundColor: '#5a4650', padding: { x: 10, y: 4 } })
      .setOrigin(0.5).setDepth(40).setVisible(false).setInteractive({ useHandCursor: true });
    shutter.on('pointerup', () => this.takePhoto());

    // tests: what must stay clear of the thumbs on a phone
    hooks.layout = () => {
      const items: LayoutItem[] = [];
      const add = (name: string, o: { getBounds: () => Phaser.Geom.Rectangle; visible?: boolean }) => {
        if (o.visible === false) return;
        const b = o.getBounds();
        items.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
      };
      add('him', boy); add('her', girl); add('the kart', kart); add('沐沐', mumu);
      items.push({ name: P.exit, x: SIGN.x - 13, y: SIGN.y - 15, w: 26, h: 30 });
      this.bubbles.forEach((bb, i) => { const r = bb.bounds(); if (r) items.push({ name: `speech ${i}`, x: r.x, y: r.y, w: r.width, h: r.height }); });
      if (shutter.visible) add('拍照', shutter);
      return { items, buttons: this.controls?.visibleButtons() ?? [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); });

    const walk = (sp: Phaser.GameObjects.Sprite, x: number, ms: number, done?: () => void) => {
      let step = 0;
      sp.setFlipX(x < sp.x);
      const ev = this.time.addEvent({ delay: 140, loop: true, callback: () => sp.setFrame(++step % 2 ? F.walkB : F.walkA) });
      this.tweens.add({ targets: sp, x, duration: ms, onComplete: () => { ev.remove(); sp.setFrame(F.stand); done?.(); } });
    };
    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    // camera moves as tweens, so they follow the test speed like everything else
    const cam = this.cameras.main;
    const view = { x: SIGN.x + 70, y: SIGN.y + 28, z: 2.4 };
    const look = () => cam.setZoom(view.z).centerOn(view.x, view.y);
    const moveTo = (x: number, y: number, z: number, duration: number) =>
      this.tweens.add({ targets: view, x, y, z, duration, ease: 'Sine.InOut', onUpdate: look, onComplete: look });
    look();
    cam.fadeIn(350, 255, 255, 255);

    // first the entrance and its ④ …
    report.meet2.beat = 'exit';
    // … then, drawing back, she is already there beside it, on her phone
    at(1500, () => moveTo(304, 172, 1.7, 1300));
    at(2800, () => { report.meet2.beat = 'waiting'; });
    // the whole corner, and the kart rolls in to the kerb
    at(4400, () => moveTo(240, 135, 1, 1100));
    at(5000, () => {
      report.meet2.beat = 'arrive';
      sfx.engine(0.5);
      this.tweens.add({
        targets: kart, x: KART_X, duration: 1500, ease: 'Quad.Out',
        onUpdate: (tw) => sfx.engine(0.5 * (1 - tw.progress)),
        onComplete: () => {
          report.meet2.beat = 'parked';
          sfx.engineOff();
          this.controls = new Controls(this, 'picnic');
          for (const a of ['left', 'right', 'jump', 'action2'] as const) this.controls.setVisible(a, false);
          this.controls.setLabel('action', null);
        },
      });
    });
    // parked: only now does she look up from her phone, and wave
    at(7200, () => { report.meet2.beat = 'noticed'; girl.setFrame(F.stand); sfx.click(); });
    at(7700, () => { report.meet2.beat = 'wave'; girl.setFrame(F.wave); });
    // he climbs out; 沐沐 hops down too, and 摸摸 sleeps on in the back
    at(8800, () => {
      report.meet2.beat = 'out';
      kart.setFrame(2);
      boy.setAlpha(1).setY(GROUND - 8);
      this.tweens.add({ targets: boy, x: KART_X + 30, y: GROUND, duration: 300, ease: 'Quad.Out' });
      mumu.setVisible(true).setPosition(KART_X + 10, GROUND - 10);
      this.tweens.add({ targets: mumu, x: KART_X - 30, y: GROUND, duration: 360, ease: 'Quad.Out' });
      zz.setVisible(true);
      this.tweens.add({ targets: zz, alpha: { from: 0.2, to: 1 }, y: '-=5', duration: 1100, repeat: -1 });
      sfx.pop();
    });
    at(9600, () => { report.meet2.beat = 'spot'; boy.setFlipX(false); girl.setFrame(F.stand); });
    at(10200, () => walk(boy, SPOT_X - 30, 1900, () => {
      report.meet2.beat = 'ask';
      boyBubble.say(boy, CONFIG.story.boyName, C.meet.boyLine, 2400, -52);
    }));
    // she points at the kart
    at(14700, () => {
      report.meet2.beat = 'point';
      girl.setFrame(F.point).setFlipX(true);
      girlBubble.say(girl, CONFIG.story.girlName, C.meet.girlLine, 3200, -52);
    });
    // both turn round … and 摸摸 slowly peeks out of the back seat
    at(18200, () => { report.meet2.beat = 'turn'; boy.setFlipX(true); girl.setFrame(F.stand).setFlipX(true); });
    at(19000, () => {
      report.meet2.beat = 'peek';
      zz.setVisible(false);
      this.tweens.add({ targets: kart, y: GROUND + 1, duration: 500, yoyo: true, onComplete: () => kart.setFrame(3) });
      sfx.pop();
    });
    at(20200, () => { mumu.setFrame(7); catBubble.say(mumu, CONFIG.cats.mischief, '睡飽了喔～', 1600, -26); });
    // the player's turn: take the photo
    at(21400, () => {
      report.meet2.beat = 'ready';
      report.action = '拍照';
      boy.setFlipX(false).setFrame(F.front);
      girl.setFlipX(true).setFrame(F.front);
      mumu.setFrame(4);
      this.ready = true;
      hint.setVisible(true);
      shutter.setVisible(true);
      this.controls?.setLabel('action', '拍照');
    });
  }

  update() {
    this.bubbles.forEach((b) => b.update());
    this.controls?.update();
    if (this.ready && this.controls?.pressed('action')) this.takePhoto();
  }

  private takePhoto() {
    if (!this.ready || this.done) return;
    this.done = true;
    report.meet2.beat = 'photo';
    sfx.click();
    this.cameras.main.flash(220, 255, 255, 255);
    this.time.delayedCall(300, () => play.done(this, { trip: this.trip }));
  }
}
