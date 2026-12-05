// 第三章｜等妳回來. The 4 號出口 photo shrinks back into the album and the page turns: 「後來，我上了台大研究所。她去了捷克交換，
// 我們遠距了半年。」 The album then lies open as a spread — the left page his grad-school life in 台北, the right page her
// exchange in 捷克. The player taps his phone, picks a photo and sends it; her phone lights up; a tap on her page opens
// it from her side. Another page turn lets half a year go by — window light, the things on his desk, one line — and
// the chapter's photo is taken. No driving, no monthly check-ins. Photos, lines and places live in CONFIG.chapter3.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { DEBUG, applySpeed, hooks, report, type LayoutItem } from '../debug';
import { compose, loadTexture } from '../photo/polaroid';
import { Storage } from '../storage';
import { chapterPhoto } from '../story/flow';
import { play } from '../story/play';
import { button, text } from '../ui';
import { PAGE, card, drawBook, pageLabel, replyBubble, ring, sentBubble, stamp, turnLeaf, windowPic } from './pages';

type Look = (typeof CONFIG.chapter3.photos)[number]['look'];
const FLOOR = 200; // where feet stand on both pages
const L_PHONE = { x: 198, y: 172 };
const R_PHONE = { x: 432, y: 172 };
const THUMB = { w: 66, h: 50 };

/** The little picture each photo shows, drawn into a RenderTexture of any size (thumbnail, or opened on her phone). */
function paintLook(scene: Phaser.Scene, rt: Phaser.GameObjects.RenderTexture, look: Look) {
  const w = rt.width, h = rt.height;
  const s = h / 50;
  if (look === 'window') {
    stamp(scene, rt, 'sky_dusk', 0, 0, { ox: 0, oy: 0, scale: 0.3 * s });
    stamp(scene, rt, 'skyline', -30 * s, h, { ox: 0, oy: 1, scale: 0.45 * s });
    rt.fill(0xb98d6b, 1, w / 2 - 1, 0, 2, h);
    rt.fill(0xb98d6b, 1, 0, h - 3 * s, w, 3 * s);
  } else if (look === 'food') {
    rt.fill(0xf6e3c8);
    const g = scene.make.graphics({}, false);
    g.fillStyle(0xe3c59a, 1).fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle(0xffffff, 1).fillEllipse(w / 2, h * 0.66, w * 0.62, h * 0.32);
    g.fillStyle(0xd9773a, 1).fillEllipse(w / 2, h * 0.6, w * 0.5, h * 0.2);
    g.fillStyle(0xfff1c2, 1).fillEllipse(w / 2 - 6 * s, h * 0.57, 9 * s, 5 * s);
    g.fillStyle(0x7fb069, 1).fillRect(w / 2 + 4 * s, h * 0.56, 4 * s, 2 * s).fillRect(w / 2 + 9 * s, h * 0.59, 3 * s, 2 * s);
    g.lineStyle(Math.max(1, s), 0xffffff, 0.8);
    for (const dx of [-6, 0, 6]) g.lineBetween(w / 2 + dx * s, h * 0.42, w / 2 + (dx + 2) * s, h * 0.28);
    rt.draw(g);
    g.destroy();
  } else if (look === 'cats') {
    rt.fill(0xf3e0d2);
    rt.fill(0xe3c59a, 1, 0, h * 0.72, w, h * 0.28);
    stamp(scene, rt, 'cat_momo', w * 0.34, h * 0.86, { frame: 3, scale: s });
    stamp(scene, rt, 'cat_mumu', w * 0.66, h * 0.86, { frame: 4, scale: s, flip: true });
    stamp(scene, rt, 'heart', w / 2, h * 0.3, { scale: s });
  } else {
    stamp(scene, rt, 'sky', 0, 0, { ox: 0, oy: 0, scale: 0.3 * s });
    stamp(scene, rt, 'campus_hall', w / 2, h, { scale: 0.34 * s });
    stamp(scene, rt, 'palm', 8 * s, h, { scale: 0.45 * s });
  }
}

export class LongDistanceScene extends Phaser.Scene {
  private done = false;
  private mode: 'intro' | 'spread' | 'picking' | 'flying' | 'lit' | 'viewing' | 'turning' = 'intro';
  private picker: Phaser.GameObjects.Container | null = null;
  private pickIndex = 0;
  private sent: number | null = null;
  private opened = 0;
  private lPhone!: Phaser.GameObjects.Image;
  private rPhone!: Phaser.GameObjects.Image;
  private girl!: Phaser.GameObjects.Sprite;
  private hintText!: Phaser.GameObjects.Text;
  private tapRing: Phaser.GameObjects.Arc | null = null;
  private turnBtn: Phaser.GameObjects.Container | null = null;
  private viewer: Phaser.GameObjects.Container | null = null;
  private notes: Phaser.GameObjects.Container[] = [];

  constructor() {
    super('LongDistance');
  }

  create() {
    report.scene = 'LongDistance';
    report.ch3 = { beat: '', sent: [], opened: 0 };
    applySpeed(this);
    this.done = false;
    this.mode = 'intro';
    this.picker = this.viewer = this.turnBtn = this.tapRing = null;
    this.sent = null;
    this.opened = 0;
    this.notes = [];
    this.cameras.main.fadeIn(300, 59, 47, 54);
    this.opening();

    const kb = this.input.keyboard;
    kb?.on('keydown-ENTER', () => this.confirm());
    kb?.on('keydown-SPACE', () => this.confirm());
    kb?.on('keydown-E', () => this.confirm());
    kb?.on('keydown-LEFT', () => this.movePick(-1));
    kb?.on('keydown-RIGHT', () => this.movePick(1));
    kb?.on('keydown-ESC', () => { if (this.mode === 'picking') this.closePicker(); });

    hooks.layout = () => {
      const items: LayoutItem[] = [];
      const add = (name: string, o?: { getBounds: () => Phaser.Geom.Rectangle; visible?: boolean } | null) => {
        if (!o || o.visible === false) return;
        const b = o.getBounds();
        items.push({ name, x: b.x, y: b.y, w: b.width, h: b.height });
      };
      add('his phone', this.lPhone); add('her phone', this.rPhone); add('hint', this.hintText); add('翻頁', this.turnBtn);
      return { items, buttons: [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); });
  }

  // ── the 4 號出口 photo goes back into the album, the page turns ─────────────────────────────────────────────────
  private opening() {
    const C = CONFIG.chapter3;
    this.setBeat('opening');
    const book = drawBook(this, 60);
    const show = (pic: Phaser.GameObjects.Image | Phaser.GameObjects.RenderTexture) => {
      pic.setDepth(70).setPosition(240, 130).setScale(1.05).setRotation(0.02);
      // it shrinks back onto its page, the page turns over it …
      this.tweens.add({ targets: pic, x: PAGE.right.cx, y: 112, scale: 0.8, rotation: 0.025, delay: 500, duration: 650, ease: 'Sine.InOut' });
      this.at(1400, () => { turnLeaf(this, 80); this.tweens.add({ targets: pic, alpha: 0, duration: 200 }); });
      this.at(1800, () => turnLeaf(this, 80));
      // … and the next one says what came after
      this.at(2300, () => {
        pic.destroy();
        card(this, C.chapterCard, C.openingLine, 2600, () => {
          book.destroy();
          this.spread();
        });
      });
    };
    const saved = chapterPhoto(Storage.photos(), 2);
    if (saved) loadTexture(this, saved).then((key) => { if (!this.done) show(this.add.image(0, 0, key)); });
    else show(compose(this, { kind: 'exit4' }, CONFIG.chapter2.photoTitle, Date.now()));
  }

  // ── the spread: 台北 | 捷克 ──────────────────────────────────────────────────────────────────────────────────────
  private spread() {
    const C = CONFIG.chapter3;
    this.setBeat('spread');
    drawBook(this, 0);
    const L = PAGE.left, R = PAGE.right;

    // 台北: his window at night over the city, the desk, him, both cats
    pageLabel(this, L.cx, 20, `${C.left.label}・${C.left.school}`);
    windowPic(this, 22, 36, 198, 92, (rt) => {
      stamp(this, rt, 'sky_dusk', 0, 0, { ox: 0, oy: 0, tint: 0x8a8fc8 });
      stamp(this, rt, 'skyline', -40, 92, { ox: 0, oy: 1, tint: 0xb8b0e0 });
    });
    this.add.rectangle(L.x, FLOOR, L.w, L.y + L.h - FLOOR, 0xe3c59a).setOrigin(0);
    this.add.image(170, FLOOR + 2, 'desk').setOrigin(0.5, 1);
    this.add.sprite(98, FLOOR, 'boy', 4).setOrigin(0.5, 1);
    this.add.sprite(38, FLOOR, 'cat_momo', 9).setOrigin(0.5, 1);
    this.add.sprite(66, FLOOR, 'cat_mumu', 4).setOrigin(0.5, 1);
    this.lPhone = this.add.image(L_PHONE.x, L_PHONE.y, 'phone', 0).setOrigin(0.5, 1).setDepth(5);

    // 捷克: her window over the old town, a little table, her
    const place = [C.right.label, C.right.city, C.right.school].filter(Boolean).join('・');
    pageLabel(this, R.cx, 20, place);
    windowPic(this, 260, 36, 198, 92, (rt) => {
      stamp(this, rt, 'sky', 0, 0, { ox: 0, oy: 0 });
      stamp(this, rt, 'old_town', 99, 96, { scale: 0.95 });
    });
    this.add.rectangle(R.x, FLOOR, R.w, R.y + R.h - FLOOR, 0xead7bd).setOrigin(0);
    const table = this.add.graphics();
    table.fillStyle(0x8a5a44, 1).fillRect(400, 172, 60, 5).fillRect(404, 177, 4, 23).fillRect(452, 177, 4, 23);
    table.fillStyle(0xf6efe4, 1).fillRect(414, 164, 10, 8);
    if (C.right.home) text(this, R.cx, 140, C.right.home, 12, '#a8949f').setOrigin(0.5);
    this.girl = this.add.sprite(300, FLOOR, 'girl_work', 0).setOrigin(0.5, 1);
    this.rPhone = this.add.image(R_PHONE.x, R_PHONE.y, 'phone', 0).setOrigin(0.5, 1).setDepth(5);

    // tap targets: his phone (a generous box round it), and her whole page once it lights
    const lHit = this.add.zone(L_PHONE.x, L_PHONE.y - 13, 48, 48).setInteractive({ useHandCursor: true }).setDepth(20);
    lHit.on('pointerup', () => { if (this.mode === 'spread') this.openPicker(); });
    const rHit = this.add.zone(R.x, R.y, R.w, R.h).setOrigin(0).setInteractive({ useHandCursor: true }).setDepth(19);
    rHit.on('pointerup', () => { if (this.mode === 'lit') this.openOnHerSide(); });

    this.hintText = text(this, 240, PAGE.hintY, '', 12, '#fff3e0').setOrigin(0.5).setDepth(50);
    this.toSpread();
    if (DEBUG.autopilot) this.at(700, () => this.openPicker());
  }

  /** back to the spread, waiting for the player: tap his phone (and, once a photo was opened, 翻頁) */
  private toSpread() {
    this.mode = 'spread';
    this.hint(CONFIG.chapter3.hints.phone);
    this.tapRing?.destroy();
    this.tapRing = ring(this, L_PHONE.x, L_PHONE.y - 13, 18);
    if (this.opened > 0 && !this.turnBtn) {
      this.turnBtn = button(this, 420, PAGE.hintY, CONFIG.chapter3.hints.turn, () => this.turnPage(), { width: 90, fill: 0xd6ecff }).setDepth(50);
      this.hintText.setX(200);
      if (DEBUG.autopilot) this.at(900, () => this.turnPage());
    }
  }

  private openPicker() {
    if (this.mode !== 'spread') return;
    this.mode = 'picking';
    this.setBeat('pick');
    sfx.tap();
    this.tapRing?.destroy();
    this.tapRing = null;
    const C = CONFIG.chapter3;
    const L = PAGE.left;
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(L.x, L.y, L.w, L.h, 0x3b2f36, 0.35).setOrigin(0).setInteractive(),
      this.add.rectangle(L.cx, 124, 214, 120, 0xfff8ee).setStrokeStyle(2, 0x5a4650),
      text(this, L.cx, 78, C.hints.pick, 12).setOrigin(0.5),
    ];
    const n = C.photos.length;
    const gap = 74;
    C.photos.forEach((p, i) => {
      const x = L.cx + (i - (n - 1) / 2) * gap;
      const rt = this.add.renderTexture(x, 118, THUMB.w, THUMB.h);
      paintLook(this, rt, p.look);
      const frame = this.add.rectangle(x, 118, THUMB.w + 4, THUMB.h + 4).setStrokeStyle(2, 0xd9c7c0).setName(`frame${i}`);
      const zone = this.add.zone(x, 128, THUMB.w + 6, THUMB.h + 26).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.setPick(i));
      zone.on('pointerup', () => { this.setPick(i); this.send(); });
      parts.push(frame, rt, text(this, x, 156, p.title, 12).setOrigin(0.5), zone);
    });
    this.picker = this.add.container(0, 0, parts).setDepth(45);
    this.setPick(this.sent === null ? 0 : (this.sent + 1) % n);
    this.hint(C.hints.pick);
    if (DEBUG.autopilot) this.at(600, () => { this.setPick(n - 1); this.send(); });
  }

  private setPick(i: number) {
    this.pickIndex = i;
    CONFIG.chapter3.photos.forEach((_, j) => {
      const f = this.picker?.getByName(`frame${j}`) as Phaser.GameObjects.Rectangle | null;
      f?.setStrokeStyle(2, j === i ? 0xff6f9a : 0xd9c7c0);
    });
  }

  private movePick(d: number) {
    if (this.mode !== 'picking') return;
    const n = CONFIG.chapter3.photos.length;
    this.setPick((this.pickIndex + d + n) % n);
    sfx.tap();
  }

  private closePicker() {
    this.picker?.destroy();
    this.picker = null;
    this.toSpread();
  }

  /** The photo flies from his phone across the spine to hers; her phone lights up. */
  private send() {
    if (this.mode !== 'picking') return;
    const C = CONFIG.chapter3;
    const i = this.pickIndex;
    const p = C.photos[i];
    this.picker?.destroy();
    this.picker = null;
    this.mode = 'flying';
    this.sent = i;
    report.ch3.sent.push(p.title);
    this.setBeat('sent');
    this.notes.forEach((n) => n.destroy());
    this.notes = [];
    this.notes.push(sentBubble(this, L_PHONE.x - 30, L_PHONE.y - 46, p.message || p.title, CONFIG.chapter4.evening.sent, [12, 230]));
    this.lPhone.setFrame(1);
    const rt = this.add.renderTexture(L_PHONE.x, L_PHONE.y - 14, THUMB.w, THUMB.h).setDepth(46).setScale(0.3);
    paintLook(this, rt, p.look);
    this.tweens.add({ targets: rt, scale: 0.6, duration: 300, ease: 'Back.Out' });
    this.tweens.add({
      targets: rt, x: R_PHONE.x, delay: 300, duration: 900, ease: 'Sine.InOut',
      onUpdate: (tw) => { rt.y = L_PHONE.y - 14 - Math.sin(tw.progress * Math.PI) * 70; },
    });
    this.tweens.add({
      targets: rt, scale: 0.15, alpha: 0, delay: 1150, duration: 200,
      onComplete: () => {
        rt.destroy();
        this.lPhone.setFrame(0);
        this.rPhone.setFrame(1);
        this.tweens.add({ targets: this.rPhone, y: R_PHONE.y - 2, duration: 90, yoyo: true, repeat: 3 });
        sfx.pop();
        this.mode = 'lit';
        this.setBeat('lit');
        this.hint(C.hints.lit);
        this.tapRing = ring(this, R_PHONE.x, R_PHONE.y - 13, 18);
        if (DEBUG.autopilot) this.at(700, () => this.openOnHerSide());
      },
    });
  }

  /** From her side: she picks up the phone, and the photo fills her page; her reply (or a sticker) comes back. */
  private openOnHerSide() {
    if (this.mode !== 'lit' || this.sent === null) return;
    const p = CONFIG.chapter3.photos[this.sent];
    this.mode = 'viewing';
    this.opened++;
    report.ch3.opened = this.opened;
    this.setBeat('opened');
    this.tapRing?.destroy();
    this.tapRing = null;
    this.rPhone.setFrame(0);
    this.girl.setFrame(4);
    sfx.tap();
    const R = PAGE.right;
    const rt = this.add.renderTexture(R.cx, 104, THUMB.w, THUMB.h).setScale(2.4);
    paintLook(this, rt, p.look);
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(R.x, R.y, R.w, R.h, 0x3b2f36, 0.4).setOrigin(0),
      this.add.rectangle(R.cx, 112, THUMB.w * 2.4 + 12, THUMB.h * 2.4 + 32, 0xfffdf8).setStrokeStyle(1, 0xd9c7c0),
      rt,
      text(this, R.cx, 178, p.title, 12).setOrigin(0.5),
    ];
    this.viewer = this.add.container(0, 0, parts).setDepth(44).setAlpha(0);
    this.tweens.add({ targets: this.viewer, alpha: 1, duration: 250 });
    this.at(700, () => {
      if (!this.viewer) return;
      const reply = p.reply
        ? replyBubble(this, R.cx, 210, p.reply, [250, 470])
        : text(this, R.cx + 70, 54, CONFIG.chapter3.replySticker, 24, '#ff6f9a').setOrigin(0.5).setStroke('#ffffff', 4);
      if (!p.reply) { sfx.chime(); this.tweens.add({ targets: reply, scale: { from: 0.3, to: 1 }, duration: 260, ease: 'Back.Out' }); }
      this.viewer.add(reply);
      this.girl.setFrame(5);
    });
    this.hint('');
    this.at(1400, () => this.hint('點一下收起'));
    const close = () => this.closeViewer();
    this.at(400, () => this.input.once('pointerup', close));
    if (DEBUG.autopilot) this.at(1900, close);
  }

  private closeViewer() {
    if (this.mode !== 'viewing' || !this.viewer) return;
    const v = this.viewer;
    this.viewer = null;
    this.tweens.add({ targets: v, alpha: 0, duration: 200, onComplete: () => v.destroy() });
    this.girl.setFrame(0);
    this.toSpread();
  }

  /** Enter / Space / E: whatever the page is waiting for. */
  private confirm() {
    if (this.done) return;
    if (this.mode === 'picking') this.send();
    else if (this.mode === 'lit') this.openOnHerSide();
    else if (this.mode === 'viewing') this.closeViewer();
    else if (this.mode === 'spread') {
      if (this.turnBtn) this.turnPage();
      else this.openPicker();
    }
  }

  // ── half a year goes by ──────────────────────────────────────────────────────────────────────────────────────
  private turnPage() {
    if (this.mode !== 'spread' || this.done) return;
    this.mode = 'turning';
    this.setBeat('passing');
    this.tapRing?.destroy();
    this.turnBtn?.destroy();
    this.hint('');
    turnLeaf(this, 80, 450);
    this.at(450, () => this.passing());
  }

  private passing() {
    const book = drawBook(this, 60);
    const layer: Phaser.GameObjects.GameObject[] = [book];
    // one picture across the spread: his window, and the desk under it
    const win = windowPic(this, 40, 26, 400, 120, (rt) => {
      stamp(this, rt, 'sky', 0, 0, { ox: 0, oy: 0 });
      stamp(this, rt, 'skyline', 0, 120, { ox: 0, oy: 1 });
    });
    win.rt.setDepth(61);
    win.frame.setDepth(62);
    // the light outside goes round and round: day, dusk, night
    const shade = this.add.rectangle(40, 26, 400, 120, 0x1f2050, 0).setOrigin(0).setDepth(61);
    this.tweens.addCounter({
      from: 0, to: 6, duration: 4200,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const k = (Math.sin(v * Math.PI) + 1) / 2;
        shade.setFillStyle(k > 0.5 ? 0x1f2050 : 0xff9a5c, Math.abs(k - 0.5) * 0.9);
      },
    });
    const floor = this.add.rectangle(8, 176, 464, 60, 0xe3c59a).setOrigin(0).setDepth(61);
    const desk = this.add.image(240, 200, 'desk').setOrigin(0.5, 1).setScale(1.6).setDepth(62);
    // papers piling up, a plant growing on the corner of the desk
    const papers = this.add.rectangle(330, 158, 30, 2, 0xffffff).setOrigin(0.5, 1).setStrokeStyle(1, 0xd9c7c0).setDepth(63);
    this.tweens.add({ targets: papers, displayHeight: 22, duration: 4000, ease: 'Sine.Out' });
    const pot = this.add.rectangle(150, 158, 14, 10, 0xc97b5a).setOrigin(0.5, 1).setDepth(63);
    const stem = this.add.rectangle(150, 148, 2, 2, 0x5f9b54).setOrigin(0.5, 1).setDepth(63);
    this.tweens.add({ targets: stem, displayHeight: 24, duration: 4000, ease: 'Sine.Out' });
    const leaves: Phaser.GameObjects.Ellipse[] = [];
    for (let i = 0; i < 4; i++) {
      this.at(700 + i * 850, () => {
        const lf = this.add.ellipse(150 + (i % 2 ? 6 : -6), 144 - i * 5, 9, 5, 0x7fb069).setDepth(64).setScale(0);
        this.tweens.add({ targets: lf, scale: 1, duration: 300, ease: 'Back.Out' });
        leaves.push(lf);
      });
    }
    // his phone lights now and then: her messages, all through the half year
    const phone = this.add.image(196, 158, 'phone', 0).setOrigin(0.5, 1).setDepth(63);
    this.time.addEvent({ delay: 900, repeat: 4, callback: () => { phone.setFrame(1); sfx.tap(); this.at(350, () => phone.setFrame(0)); } });
    const line = text(this, 240, PAGE.hintY, CONFIG.chapter3.passingLine, 12, '#fff3e0').setOrigin(0.5).setDepth(70).setAlpha(0);
    this.tweens.add({ targets: line, alpha: 1, delay: 500, duration: 500 });
    layer.push(win.rt, win.frame, shade, floor, desk, papers, pot, stem, phone, line);
    this.at(5200, () => this.finish());
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    sfx.chime();
    play.done(this);
  }

  private hint(s: string) {
    this.hintText?.setText(s);
  }

  private at(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => { if (!this.done) fn(); });
  }

  private setBeat(b: string) {
    report.ch3.beat = b;
  }
}
