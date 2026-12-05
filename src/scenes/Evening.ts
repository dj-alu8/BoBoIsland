// 第四章｜這次，一起走 — the evening. 「她回台北工作了，我還在念研究所。」 The album lies open: on the left page he
// packs up his research papers at 台大; on the right page she gets ready to leave work. The player taps his phone and
// 「今天幾點下班？」 goes out — the same habit as 「放學了，南商見。」 and 「下課了，北科見。」. Her phone lights, she
// answers, and the player turns the page. Lines and places live in CONFIG.chapter4.evening.
import Phaser from 'phaser';
import { CONFIG } from '../config';
import { sfx } from '../audio';
import { DEBUG, applySpeed, hooks, report, type LayoutItem } from '../debug';
import { play } from '../story/play';
import { button, text } from '../ui';
import { PAGE, card, drawBook, pageLabel, replyBubble, ring, sentBubble, stamp, turnLeaf, windowPic } from './pages';

const FLOOR = 200;
const L_PHONE = { x: 190, y: 176 };
const R_PHONE = { x: 436, y: 172 };

export class EveningScene extends Phaser.Scene {
  private done = false;
  private mode: 'card' | 'tap' | 'waiting' | 'turn' | 'turning' = 'card';
  private lPhone!: Phaser.GameObjects.Image;
  private rPhone!: Phaser.GameObjects.Image;
  private girl!: Phaser.GameObjects.Sprite;
  private hintText!: Phaser.GameObjects.Text;
  private tapRing: Phaser.GameObjects.Arc | null = null;
  private turnBtn: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('Evening');
  }

  create() {
    report.scene = 'Evening';
    report.ch4 = { beat: '', sent: false, mumuX: 0, hint: '', hintGone: false };
    applySpeed(this);
    this.done = false;
    this.mode = 'card';
    this.tapRing = this.turnBtn = null;
    this.cameras.main.fadeIn(300, 59, 47, 54);
    const C = CONFIG.chapter4;
    this.setBeat('card');
    this.spread();
    card(this, C.chapterCard, C.openingLine, 2600, () => this.ready());

    const kb = this.input.keyboard;
    const confirm = () => {
      if (this.mode === 'tap') this.sendMessage();
      else if (this.mode === 'turn') this.turnPage();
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
      add('his phone', this.lPhone); add('her phone', this.rPhone); add('hint', this.hintText); add('翻頁', this.turnBtn);
      return { items, buttons: [] };
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { hooks.layout = () => ({ items: [], buttons: [] }); });
  }

  private spread() {
    const E = CONFIG.chapter4.evening;
    drawBook(this, 0);
    const L = PAGE.left, R = PAGE.right;

    // 台大・研究室: dusk through the window, the desk, him packing his papers up
    pageLabel(this, L.cx, 20, E.boyPlace);
    windowPic(this, 22, 36, 198, 92, (rt) => {
      stamp(this, rt, 'sky_dusk', 0, -40, { ox: 0, oy: 0 });
      stamp(this, rt, 'palm', 40, 96, { tint: 0x8a6a7a });
      stamp(this, rt, 'campus_hall', 140, 100, { scale: 0.7, tint: 0xd8a890 });
    });
    this.add.rectangle(L.x, FLOOR, L.w, L.y + L.h - FLOOR, 0xe3c59a).setOrigin(0);
    this.add.image(150, FLOOR + 2, 'desk').setOrigin(0.5, 1);
    const stack = this.add.rectangle(166, 176, 22, 14, 0xffffff).setOrigin(0.5, 1).setStrokeStyle(1, 0xd9c7c0);
    const boy = this.add.sprite(64, FLOOR, 'boy', 3).setOrigin(0.5, 1);
    // his bag waits on the floor, filling up
    const bag = this.add.rectangle(92, FLOOR, 16, 12, 0x2c4f86).setOrigin(0.5, 1).setStrokeStyle(1, 0x1f3a66);
    this.time.addEvent({
      delay: 650, loop: true, callback: () => {
        if (this.done) return;
        boy.setFrame(boy.frame.name === '3' ? 0 : 3);
        if (stack.displayHeight > 3) {
          stack.displayHeight -= 1;
          bag.displayHeight = Math.min(16, bag.displayHeight + 0.5);
        }
      },
    });
    this.lPhone = this.add.image(L_PHONE.x, L_PHONE.y, 'phone', 0).setOrigin(0.5, 1).setDepth(5);

    // 公司: the office window, evening light, her getting ready to go
    pageLabel(this, R.cx, 20, E.girlPlace);
    windowPic(this, 260, 36, 198, 92, (rt) => {
      stamp(this, rt, 'sky_dusk', 0, -40, { ox: 0, oy: 0 });
      stamp(this, rt, 'office_view', 50, 96, { scale: 0.9 });
      stamp(this, rt, 'office_view', 150, 100, { scale: 1.1, flip: true });
    });
    this.add.rectangle(R.x, FLOOR, R.w, R.y + R.h - FLOOR, 0xdcd6e4).setOrigin(0);
    const g = this.add.graphics();
    g.fillStyle(0x9aa3b5, 1).fillRect(384, 168, 76, 5).fillRect(388, 173, 4, 27).fillRect(452, 173, 4, 27);
    g.fillStyle(0x3b3f4c, 1).fillRect(400, 150, 26, 18);
    g.fillStyle(0x8fb4d9, 1).fillRect(402, 152, 22, 13);
    this.girl = this.add.sprite(330, FLOOR, 'girl_work', 0).setOrigin(0.5, 1);
    this.time.addEvent({ delay: 900, loop: true, callback: () => { if (this.mode !== 'waiting' && !this.done && this.girl.frame.name !== '4') this.girl.setFlipX(!this.girl.flipX); } });
    this.rPhone = this.add.image(R_PHONE.x, R_PHONE.y - 4, 'phone', 0).setOrigin(0.5, 1).setDepth(5);

    const hit = this.add.zone(L_PHONE.x, L_PHONE.y - 13, 48, 48).setInteractive({ useHandCursor: true }).setDepth(20);
    hit.on('pointerup', () => { if (this.mode === 'tap') this.sendMessage(); });
    this.hintText = text(this, 240, PAGE.hintY, '', 12, '#fff3e0').setOrigin(0.5).setDepth(50);
  }

  /** the card has lifted: tap his phone */
  private ready() {
    if (this.done) return;
    this.mode = 'tap';
    this.setBeat('evening');
    this.hintText.setText(CONFIG.chapter4.evening.tapHint);
    this.tapRing = ring(this, L_PHONE.x, L_PHONE.y - 13, 18);
    if (DEBUG.autopilot) this.at(900, () => this.sendMessage());
  }

  private sendMessage() {
    if (this.mode !== 'tap') return;
    const E = CONFIG.chapter4.evening;
    this.mode = 'waiting';
    report.ch4.sent = true;
    this.setBeat('sent');
    sfx.tap();
    this.tapRing?.destroy();
    this.tapRing = null;
    this.hintText.setText('');
    this.lPhone.setFrame(1);
    sentBubble(this, L_PHONE.x - 40, 64, E.message, E.sent, [14, 228]).setDepth(40);
    this.at(1100, () => {
      this.lPhone.setFrame(0);
      this.rPhone.setFrame(1);
      sfx.pop();
      this.tweens.add({ targets: this.rPhone, y: R_PHONE.y - 6, duration: 90, yoyo: true, repeat: 3 });
    });
    this.at(1900, () => {
      this.girl.setFlipX(false).setFrame(4);
      this.rPhone.setFrame(0);
    });
    this.at(2700, () => {
      if (E.reply) replyBubble(this, PAGE.right.cx - 20, 64, E.reply, [252, 466]);
      this.girl.setFrame(5);
      this.setBeat('reply');
    });
    this.at(3500, () => {
      this.mode = 'turn';
      this.turnBtn = button(this, 240, PAGE.hintY, E.turnHint, () => this.turnPage(), { width: 120, fill: 0xd6ecff }).setDepth(50);
      if (DEBUG.autopilot) this.at(1200, () => this.turnPage());
    });
  }

  private turnPage() {
    if (this.mode !== 'turn' || this.done) return;
    this.mode = 'turning';
    this.setBeat('turn');
    this.turnBtn?.destroy();
    turnLeaf(this, 80, 450);
    this.at(500, () => {
      this.done = true;
      play.done(this);
    });
  }

  private at(ms: number, fn: () => void) {
    this.time.delayedCall(ms, () => { if (!this.done) fn(); });
  }

  private setBeat(b: string) {
    report.ch4.beat = b;
  }
}
