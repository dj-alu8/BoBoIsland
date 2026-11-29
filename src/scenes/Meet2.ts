// 第二章・北科碰面. The kart is parked by the 北科 main gate. He gets out and sees her at the spot they agreed on —
// she spots him first, pockets her phone and waves. He walks over: 「等很久了嗎？」 She points at the kart:
// 「我也是剛到。摸摸是不是又睡著了？」 They both turn round, and only then does 摸摸 slowly peek out of the back seat.
// Then it's the player's turn: 拍照 (E / Enter / the 拍照 button) takes the 北科 photo.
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
const SPOT_X = 344; // where she waits: in front of the granite name tower
const F = { stand: 0, walkA: 1, walkB: 2, phone: 4, wave: 5, point: 11, front: 12 };

export class Meet2Scene extends Phaser.Scene {
  private controls!: Controls;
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
    report.chapter = 2;
    report.meet2Beat = '';
    report.action = '';
    applySpeed(this);
    this.ready = false;
    this.done = false;
    const C = CONFIG.chapter2;

    this.add.image(0, 0, 'sky').setOrigin(0);
    this.add.image(0, 206, 'hills').setOrigin(0, 1).setScale(1, 0.5).setAlpha(0.5);
    this.add.image(0, 214, 'skyline').setOrigin(0, 1);
    this.add.image(420, GROUND - 4, 'ntut_bldg').setOrigin(0.5, 1);
    this.add.image(250, GROUND - 6, 'tree_top').setOrigin(0.5, 1).setScale(2.2);
    this.add.tileSprite(0, GROUND, 480, 16, 'ground', 0).setOrigin(0);
    this.add.tileSprite(0, GROUND + 16, 480, 24, 'ground', 1).setOrigin(0);
    this.add.image(250, GROUND + 4, 'ntut_gate').setOrigin(0.5, 1);
    this.add.image(400, 120, 'plate').setDepth(2);
    text(this, 400, 120, C.schools.girl, 12, '#5a4650').setOrigin(0.5).setDepth(2);

    // the parked kart: 摸摸 curled up asleep in the back
    const kart = this.add.image(KART_X, GROUND + 2, 'kart_side', 2).setOrigin(0.5, 1).setDepth(10);
    const mumu = this.add.sprite(KART_X - 30, GROUND, 'cat_mumu', 4).setOrigin(0.5, 1).setDepth(11);
    const boy = this.add.sprite(KART_X + 6, GROUND, 'boy', F.stand).setOrigin(0.5, 1).setDepth(12).setAlpha(0);
    const girl = this.add.sprite(SPOT_X, GROUND, 'girl', F.phone).setOrigin(0.5, 1).setDepth(12).setFlipX(true);
    const zz = text(this, KART_X - 8, GROUND - 40, 'z z', 12, '#8a7f8a').setDepth(13);
    this.tweens.add({ targets: zz, alpha: { from: 0.2, to: 1 }, y: '-=5', duration: 1100, repeat: -1 });
    const boyBubble = new SpeechBubble(this), girlBubble = new SpeechBubble(this), catBubble = new SpeechBubble(this);
    this.bubbles = [boyBubble, girlBubble, catBubble];

    this.controls = new Controls(this, 'picnic');
    for (const a of ['left', 'right', 'jump', 'action2'] as const) this.controls.setVisible(a, false);
    this.controls.setLabel('action', null);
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
      items.push({ name: '北科 plate', x: 360, y: 108, w: 80, h: 24 });
      this.bubbles.forEach((bb, i) => { const r = bb.bounds(); if (r) items.push({ name: `speech ${i}`, x: r.x, y: r.y, w: r.width, h: r.height }); });
      if (shutter.visible) add('拍照', shutter);
      return { items, buttons: this.controls.visibleButtons() };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); });

    const walk = (sp: Phaser.GameObjects.Sprite, x: number, ms: number, done?: () => void) => {
      let step = 0;
      sp.setFlipX(x < sp.x);
      const ev = this.time.addEvent({ delay: 140, loop: true, callback: () => sp.setFrame(++step % 2 ? F.walkB : F.walkA) });
      this.tweens.add({ targets: sp, x, duration: ms, onComplete: () => { ev.remove(); sp.setFrame(F.stand); done?.(); } });
    };
    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, () => { if (!this.done) fn(); });
    this.cameras.main.fadeIn(350, 255, 255, 255);

    // he climbs out of the kart; 沐沐 hops down too
    at(400, () => {
      report.meet2Beat = 'out';
      boy.setAlpha(1).setY(GROUND - 8);
      this.tweens.add({ targets: boy, x: KART_X + 30, y: GROUND, duration: 300, ease: 'Quad.Out' });
      sfx.pop();
    });
    // he looks up — she is at the spot, on her phone; she notices him first, pockets the phone and waves
    at(1300, () => { report.meet2Beat = 'spot'; boy.setFlipX(false); });
    at(2000, () => { report.meet2Beat = 'noticed'; girl.setFrame(F.stand); sfx.click(); });
    at(2400, () => { report.meet2Beat = 'wave'; girl.setFrame(F.wave); });
    at(3300, () => { girl.setFrame(F.stand); walk(boy, SPOT_X - 30, 1900, () => {
      report.meet2Beat = 'ask';
      boyBubble.say(boy, CONFIG.story.boyName, C.meet.boyLine, 2400, -52);
    }); });
    // she points at the kart
    at(7800, () => {
      report.meet2Beat = 'point';
      girl.setFrame(F.point).setFlipX(true);
      girlBubble.say(girl, CONFIG.story.girlName, C.meet.girlLine, 3200, -52);
    });
    // both turn round … and 摸摸 slowly peeks out of the back seat
    at(11300, () => { report.meet2Beat = 'turn'; boy.setFlipX(true); girl.setFrame(F.stand).setFlipX(true); });
    at(12100, () => {
      report.meet2Beat = 'peek';
      zz.setVisible(false);
      this.tweens.add({ targets: kart, y: GROUND + 1, duration: 500, yoyo: true, onComplete: () => kart.setFrame(3) });
      sfx.pop();
    });
    at(13300, () => { mumu.setFrame(7); catBubble.say(mumu, CONFIG.cats.mischief, '睡飽了喔～', 1600, -26); });
    // the player's turn: take the photo
    at(14500, () => {
      report.meet2Beat = 'ready';
      report.action = '拍照';
      boy.setFlipX(false).setFrame(F.front);
      girl.setFlipX(true).setFrame(F.front);
      mumu.setFrame(4);
      this.ready = true;
      hint.setVisible(true);
      shutter.setVisible(true);
      this.controls.setLabel('action', '拍照');
    });
  }

  update() {
    this.bubbles.forEach((b) => b.update());
    this.controls.update();
    if (this.ready && this.controls.pressed('action')) this.takePhoto();
  }

  private takePhoto() {
    if (!this.ready || this.done) return;
    this.done = true;
    report.meet2Beat = 'photo';
    sfx.click();
    this.cameras.main.flash(220, 255, 255, 255);
    this.time.delayedCall(300, () => play.done(this, { trip: this.trip }));
  }
}
