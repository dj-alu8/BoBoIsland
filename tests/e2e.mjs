// Acceptance run for 泡泡島兜風日 — 第一章「放學後，南商見」.
// Starts the Vite dev server and plays the two required trips on desktop (keyboard/mouse) and on a phone held
// landscape (touch). Driving and walking use the in-game test autopilot, which presses the same virtual buttons
// as the keyboard/touch; every story choice (skip, 鋪墊, 坐一下, 起身, 拍照) is a real key press or tap.
// Usage: npm run test:e2e   (screenshots land in test-output/)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 5190;
const BASE = `http://localhost:${PORT}/`;
const OUT = 'test-output';
mkdirSync(OUT, { recursive: true });

const server = spawn(`npx vite --port ${PORT} --strictPort`, { shell: true, stdio: 'pipe' });
const stop = () => { try { process.platform === 'win32' ? spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']) : server.kill(); } catch {} };
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('vite did not start')), 30000);
  server.stdout.on('data', (d) => { if (String(d).includes('Local')) { clearTimeout(t); resolve(); } });
  server.stderr.on('data', (d) => { if (String(d).includes('in use')) { clearTimeout(t); reject(new Error(String(d))); } });
});

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await chromium.launch(process.env.PW_CHANNEL === 'chromium' ? {} : { channel: process.env.PW_CHANNEL || 'msedge' });
const errors = [];

const DESKTOP = { viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true };

async function newPage(opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}

const report = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.__bubble.report)));
const waitFor = (page, fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout, polling: 100 });
const waitScene = (page, scene, timeout = 30000) => waitFor(page, (s) => window.__bubble?.report.scene === s, scene, timeout);

async function gamePoint(page, gx, gy) {
  const box = await page.locator('canvas').boundingBox();
  return { x: box.x + (gx * box.width) / 480, y: box.y + (gy * box.height) / 270 };
}
/** Real input: a mouse click on desktop, a finger tap on the phone. */
async function press(page, gx, gy) {
  const p = await gamePoint(page, gx, gy);
  if (page.__touch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}
/** The picnic's context action (鋪墊／坐一下／拍照): E on the keyboard, the action button on the phone. */
async function action(page, label) {
  await waitFor(page, (l) => window.__bubble.report.action === l, label);
  if (page.__touch) await press(page, 398, 196);
  else await page.keyboard.press('e');
}

/** Saved photo, decoded in the page: counts the colours of everything that must be in the picture. */
const inspectLatestPhoto = (page) => page.evaluate(async () => {
  const list = JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]');
  const p = list[list.length - 1];
  const im = new Image();
  await new Promise((r) => { im.onload = r; im.src = p.dataURL; });
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(im, 0, 0);
  const d = ctx.getImageData(6, 6, 200, 136).data; // picture area only, not the caption
  const want = {
    strawberryRed: 0xef6b7b, momoGinger: 0xe9a65f, mumuGinger: 0xefb26e,
    boyShirt: 0xd8c08e, girlSkirt: 0x2c3b66, boyBag: 0x2c4f86, girlBag: 0xc9976b, schoolPlate: 0xfff4dc, exitBlue: 0x1f5fa8,
  };
  const n = Object.fromEntries(Object.keys(want).map((k) => [k, 0]));
  for (let i = 0; i < d.length; i += 4) {
    const rgb = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
    for (const [k, v] of Object.entries(want)) if (rgb === v) n[k]++;
  }
  return { ...n, strawberries: Math.round(n.strawberryRed / 28), size: [im.width, im.height] };
});

/** Phone only: nothing the story needs is under a touch button right now. */
async function checkNothingUnderThumbs(page, moment) {
  const lay = await page.evaluate(() => window.__bubble.layout());
  const hits = [];
  for (const b of lay.buttons) {
    for (const r of lay.items) {
      const nx = Math.max(r.x, Math.min(b.x, r.x + r.w));
      const ny = Math.max(r.y, Math.min(b.y, r.y + r.h));
      if ((b.x - nx) ** 2 + (b.y - ny) ** 2 < b.r * b.r) hits.push(`${r.name} under ${b.action}`);
    }
  }
  const offscreen = lay.items.filter((r) => r.x < 0 || r.x + r.w > 480).map((r) => `${r.name} off screen`);
  check(`Phone: nothing hidden under thumbs — ${moment}`, hits.length === 0 && offscreen.length === 0,
    [...hits, ...offscreen].join(', ') || `${lay.items.length} items, ${lay.buttons.length} buttons`);
}

/**
 * One full trip. plan 'A': skip the intro, plain drive, no strawberries. plan 'B': watch the intro, one balloon.
 * Both end with the picnic under the tree and a photo.
 */
async function playTrip(page, plan, label) {
  const ap = plan === 'A' ? 'plain' : 'balloon';
  await page.goto(`${BASE}?test&autopilot=${ap}&speed=4`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(500);
  if (plan === 'A') {
    // a new player: 開始 opens 前導 (the 國中 memory), which leads straight into 第一章
    const label0 = await page.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text') out.push(o.text); (o.list ?? []).forEach(walk); }; window.__game.scene.getScene('Title').children.list.forEach(walk); return out; });
    check(`${label}: a new player is offered 開始`, label0.includes('開始') && !label0.includes('繼續'), label0.join(' '));
    await press(page, 352, 140); // 開始
    await waitScene(page, 'Prologue');
    if (page.__touch) {
      // phone: watch 前導 all the way — the old album at home, a tap on the photo, 沐沐 walks up to the pair, the high-school spread
      await waitFor(page, () => window.__bubble.report.prologue.beat === 'walk', null, 30000);
      await page.screenshot({ path: `${OUT}/${label}-prologue-walk.png` });
      await waitFor(page, () => window.__bubble.report.prologue.beat === 'highschool', null, 60000);
      await page.screenshot({ path: `${OUT}/${label}-prologue-highschool.png` });
    } else {
      await waitFor(page, () => window.__bubble.report.prologue.beat === 'home', null, 20000);
      await page.keyboard.press('Escape'); // 略過
    }
  } else {
    // a returning player replays 第一章 from the 章節 menu (every chapter is listed, in two columns)
    await press(page, 352, 174); // 章節
    await page.waitForTimeout(300);
    await press(page, 160, 115); // 第一章・南商見
  }
  await waitScene(page, 'Intro', 90000);
  if (plan === 'A') {
    if (page.__touch) await press(page, 440, 18); // 略過 button
    else await page.keyboard.press('Escape');
  } else {
    await waitFor(page, () => window.__bubble.report.intro.beat === 'message', null, 20000);
    await page.screenshot({ path: `${OUT}/${label}-intro-message.png` });
    await waitFor(page, () => window.__bubble.report.intro.beat === 'peek', null, 20000);
    await page.screenshot({ path: `${OUT}/${label}-intro-peek.png` });
  }
  await waitScene(page, 'Drive');
  if (plan === 'B') {
    await waitFor(page, () => window.__bubble.report.drive.boxesOpened >= 3, null, 120000);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${OUT}/${label}-crates.png` });
  }
  await waitFor(page, () => window.__bubble.report.drive.roadSignSeen, null, 240000);
  await page.screenshot({ path: `${OUT}/${label}-roadsign.png` });
  // arrival: the game takes the wheel and parks by the 南商 gate; on the keyboard run, hold keys meanwhile
  await waitFor(page, () => window.__bubble.report.drive.park?.state === 'parking', null, 240000);
  if (!page.__touch && plan === 'B') {
    await page.keyboard.down('ArrowLeft'); await page.keyboard.down('Shift');
    await page.waitForTimeout(500);
    await page.keyboard.up('Shift'); await page.keyboard.up('ArrowLeft');
  }
  await waitFor(page, () => window.__bubble.report.drive.park?.state === 'parked', null, 20000);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${label}-parked.png` });
  await waitFor(page, () => window.__bubble.report.drive.park?.lineAt != null, null, 10000);
  await page.screenshot({ path: `${OUT}/${label}-arrived-line.png` });
  if (page.__touch) await checkNothingUnderThumbs(page, 'parked at the 南商 gate');
  await waitScene(page, 'Picnic', 240000);
  const atPark = await report(page);

  // meeting at the school gate
  await waitFor(page, () => window.__bubble.report.picnic.meetBeat === 'wave', null, 60000);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${label}-meeting-wave.png` });
  if (page.__touch) await checkNothingUnderThumbs(page, 'she sees him waving');
  await waitFor(page, () => window.__bubble.report.picnic.meetBeat === 'momoDown', null, 30000);
  await page.screenshot({ path: `${OUT}/${label}-meeting-momo.png` });
  await waitFor(page, () => window.__bubble.report.picnic.meetingDone, null, 30000);

  // lay the mat and sit together
  await action(page, '鋪墊');
  await action(page, '坐一下');
  await waitFor(page, () => window.__bubble.report.picnic.sitBeat === 'squeeze', null, 30000);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${label}-squeeze.png` });
  if (page.__touch) await checkNothingUnderThumbs(page, '摸摸 squeezes in between');
  await waitFor(page, () => window.__bubble.report.picnic.sitBeat === 'line', null, 30000);
  await page.screenshot({ path: `${OUT}/${label}-line.png` });
  if (page.__touch) await checkNothingUnderThumbs(page, 'his line while sitting');
  await waitFor(page, () => window.__bubble.report.picnic.phase === 'sat', null, 30000);
  await page.screenshot({ path: `${OUT}/${label}-sat.png` });

  // stand up and sit again (short version), then the photo
  await waitFor(page, () => window.__bubble.report.action2 === '起身', null);
  if (page.__touch) await press(page, 446, 184); else await page.keyboard.press('q');
  await waitFor(page, () => window.__bubble.report.picnic.phase === 'explore', null, 10000);
  await action(page, '坐一下');
  await waitFor(page, () => window.__bubble.report.picnic.phase === 'sat', null, 15000);
  await action(page, '拍照');
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photo.saved, null, 30000);
  await waitFor(page, () => window.__bubble.report.photo.pairShown, null, 15000);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${label}-photo.png` });
  const spread = await report(page);
  await press(page, 240, 252); // 繼續
  await page.waitForTimeout(500);
  return { pairWith: spread.photo.pairWith, ...(await report(page)), cityLayout: atPark.drive.route, cityDriveTime: atPark.drive.time, park: atPark.drive.park };
}

/** From the memory-photo page: 再去兜風 → the whole forest loop → 再跑一次 → the whole loop again → 回首頁. */
async function forestRun(page, device) {
  const photosBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]').length);
  const dateTrip = (await report(page)).trip;
  // open the forest's own crates on this first loop, so there is something to count separately
  await page.evaluate(() => { window.__bubble.DEBUG.autopilot = 'balloon'; });
  await press(page, 372, 222); // 再去兜風
  await waitFor(page, () => window.__bubble.report.scene === 'Drive' && window.__bubble.report.drive.route === 'forest', null, 15000);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${device}-forest-start.png` });
  await waitFor(page, () => window.__bubble.report.drive.forestEndShown, null, 300000);
  const f1 = await report(page);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${device}-forest-end.png` });
  check(`${device} forest: full loop driven to the end`, f1.drive.finished && f1.drive.time > 80, `${f1.drive.time.toFixed(1)}s of driving`);
  check(`${device} forest: its strawberries are counted on their own, the date's basket is untouched`,
    f1.drive.forestTrip.fromCrates === 3 && JSON.stringify(f1.trip) === JSON.stringify(dateTrip), `forest=${JSON.stringify(f1.drive.forestTrip)} date=${JSON.stringify(f1.trip)}`);
  await page.evaluate(() => { window.__bubble.DEBUG.autopilot = 'plain'; });
  await press(page, 240, 146); // 再跑一次
  await waitFor(page, () => !window.__bubble.report.drive.forestEndShown && window.__bubble.report.drive.route === 'forest' && !window.__bubble.report.drive.finished, null, 15000);
  check(`${device} forest: 再跑一次 starts the loop again, basket empty`, (await report(page)).drive.forestTrip.fromCrates === 0);
  await waitFor(page, () => window.__bubble.report.drive.forestEndShown, null, 300000);
  await press(page, 240, 180); // 回首頁
  await waitScene(page, 'Title');
  const photosAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]').length);
  check(`${device} forest: 回首頁 returns to the title, saved date photos kept`, photosAfter === photosBefore, `${photosBefore} → ${photosAfter}`);
}

/**
 * Chapter 2《下課了，北科見》: HSR ride → 北市大 → the Taipei drive → parked by 忠孝新生站 4 號出口 → the meeting →
 * the player takes the photo. entry 'next' = the 下一章 button on chapter 1's photo page, 'title' = the title-screen
 * entry for players who already have chapter 1's photo (cut-scenes skipped this time).
 */
async function chapter2Run(page, device, entry) {
  const label = `${device}-ch2-${entry}`;
  const watch = entry === 'next';
  const photosBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]').length);
  if (entry === 'next') await press(page, 372, 116); // 下一章・北科見
  else {
    await page.goto(`${BASE}?test&autopilot=plain&speed=4`);
    await waitScene(page, 'Title');
    await page.waitForTimeout(500);
    // 第二章 is done too by now (繼續 would go on to 第三章): replay it from the 章節 menu
    await press(page, 352, 174); // 章節
    await page.waitForTimeout(300);
    await press(page, 160, 149); // 第二章 (left column, under 前導 and 第一章)
  }
  await waitScene(page, 'Train');
  if (watch) {
    await waitFor(page, () => window.__bubble.report.train.beat === 'window', null, 30000);
    await page.screenshot({ path: `${OUT}/${label}-hsr-window.png` });
    await waitFor(page, () => window.__bubble.report.train.beat === 'card', null, 30000);
    await page.screenshot({ path: `${OUT}/${label}-hsr-card.png` });
  } else {
    await page.waitForTimeout(300);
    await press(page, 440, 18); // 略過
  }
  await waitScene(page, 'Intro2');
  if (watch) {
    await waitFor(page, () => window.__bubble.report.intro.beat === 'message', null, 30000);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${OUT}/${label}-utaipei-message.png` });
  } else {
    await page.waitForTimeout(300);
    if (page.__touch) await press(page, 440, 18); else await page.keyboard.press('Escape');
  }
  await waitFor(page, () => window.__bubble.report.scene === 'Drive' && window.__bubble.report.drive.route === 'taipei', null, 30000);
  if (watch) {
    // stop near 總統府 and take a roadside photo, then carry on
    await waitFor(page, () => { const c = window.__bubble.report.drive.car; return c.y < 50 * 16 && c.x < 20 * 16; }, null, 120000);
    if (page.__touch) await page.evaluate(() => { const b = window.__bubble; b.DEBUG.autopilot = null; b.virtualInput.left = b.virtualInput.right = false; b.virtualInput.stop = true; });
    else await page.keyboard.down('ArrowDown');
    await waitFor(page, () => window.__bubble.report.drive.car.speed < 1, null, 20000);
    await page.waitForTimeout(250);
    if (page.__touch) await press(page, 240, 16); else await page.keyboard.press('c');
    await waitFor(page, () => window.__bubble.report.drive.roadsidePhotos >= 1, null, 15000).catch(() => {});
    const rp = await report(page);
    const last = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]').at(-1));
    check(`${device} ch2: stopped by the road and took a photo (${page.__touch ? '📷 tapped' : 'C key'})`,
      rp.drive.roadsidePhotos === 1 && last?.kind === 'roadside' && last?.chapter === 2, `${last?.title}`);
    await page.screenshot({ path: `${OUT}/${label}-roadside-stop.png` });
    if (page.__touch) await page.evaluate(() => { window.__bubble.virtualInput.stop = false; window.__bubble.DEBUG.autopilot = 'plain'; });
    else await page.keyboard.up('ArrowDown');
  }
  await waitFor(page, () => window.__bubble.report.drive.park?.state === 'parked', null, 240000);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/${label}-parked.png` });
  const d = await report(page);
  await waitScene(page, 'Meet2', 30000);
  // first the exit and its ④, then she is already there waiting; she only waves once the kart has parked
  await waitFor(page, () => window.__bubble.report.meet2.beat === 'waiting', null, 30000);
  await page.screenshot({ path: `${OUT}/${label}-meet-exit4.png` });
  const parkedFirst = await page.evaluate(() => new Promise((ok) => {
    let parked = false;
    const t = setInterval(() => {
      const b = window.__bubble.report.meet2.beat;
      if (b === 'parked') parked = true;
      if (b === 'noticed' || b === 'wave') { clearInterval(t); ok(parked); }
    }, 10);
  }));
  await waitFor(page, () => window.__bubble.report.meet2.beat === 'wave', null, 30000);
  await page.screenshot({ path: `${OUT}/${label}-meet-wave.png` });
  await waitFor(page, () => window.__bubble.report.meet2.beat === 'point', null, 30000);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${OUT}/${label}-meet-point.png` });
  if (page.__touch) await checkNothingUnderThumbs(page, 'she points at the kart');
  await waitFor(page, () => window.__bubble.report.meet2.beat === 'peek', null, 30000);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${label}-meet-peek.png` });
  await action(page, '拍照');
  if (page.__touch) await checkNothingUnderThumbs(page, 'the photo moment');
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photo.saved, null, 30000);
  await page.waitForTimeout(900);
  const r = await report(page);
  await page.screenshot({ path: `${OUT}/${label}-photo.png` });
  if (r.photo.pairShown) await press(page, 240, 250); // 繼續
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]'));
  const p2 = saved.at(-1);
  const pic = await inspectLatestPhoto(page);
  return { parked: d, r, p2, pic, added: saved.length - photosBefore, watch, parkedFirst };
}

/**
 * 第三章 → 第四章 → 尾聲, from a save that has finished 第二章 (seed: which keys the save has). Autopilot plays, at
 * normal speed so the key moments can be photographed: the 台北 | 捷克 spread with her phone lit, the evening with
 * his message answered, and the kart waiting for 「一起出發」.
 */
async function laterRun(device, opts, seed) {
  const page = await newPage(opts);
  page.__touch = !!opts.hasTouch;
  const label = `${device}-later-${seed}`;
  await page.goto(`${BASE}?test`);
  await waitScene(page, 'Title');
  await page.evaluate((seed) => {
    localStorage.clear();
    localStorage.setItem('bubble-isle.prologueSeen', 'true');
    if (seed === 'flag') localStorage.setItem('bubble-isle.chapter2Done', 'true'); // from before chapters were tracked
    else localStorage.setItem('bubble-isle.chaptersDone', JSON.stringify([1, 2]));
  }, seed);
  await page.goto(`${BASE}?test&autopilot=plain&speed=1`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(500);
  await press(page, 352, 140); // 繼續
  const went = await waitScene(page, 'LongDistance', 10000).then(() => true, () => false);
  check(`${label}: 第二章 done, empty album: 繼續 goes straight on to 第三章`, went, await page.evaluate(() => window.__bubble.report.scene));
  if (!went) { await page.context().close(); return; }

  // 第三章: he sends a photo, her phone lights, it is opened from her side, the page turns: half a year
  await waitFor(page, () => window.__bubble.report.ch3.beat === 'lit', null, 60000);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${label}-ch3-spread-lit.png` });
  await waitFor(page, () => window.__bubble.report.ch3.beat === 'opened', null, 30000);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${label}-ch3-opened.png` });
  await waitFor(page, () => window.__bubble.report.ch3.beat === 'passing', null, 60000);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/${label}-ch3-passing.png` });
  const r3 = await report(page);
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.chapter === 3 && window.__bubble.report.photo.saved, null, 30000);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${label}-ch3-photo.png` });
  check(`${label} ch3: a photo was sent and opened on her side, then half a year passed`, r3.ch3.sent.length >= 1 && r3.ch3.opened >= 1, JSON.stringify(r3.ch3));
  await press(page, 372, 116); // 下一章

  // 第四章: the evening, then graduation
  await waitScene(page, 'Evening');
  await waitFor(page, () => window.__bubble.report.ch4.beat === 'reply', null, 30000);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${label}-ch4-evening.png` });
  await waitScene(page, 'Graduation', 30000);
  await waitFor(page, () => window.__bubble.report.ch4.beat === 'walk', null, 30000);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${label}-ch4-walk.png` });
  await waitFor(page, () => window.__bubble.report.ch4.beat === 'ready', null, 30000);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${label}-ch4-ready.png` });
  const r4 = await report(page);
  check(`${label} ch4: sent 今天幾點下班？, then 沐沐 walked up to them at 台大`, r4.ch4.sent === true && r4.ch4.mumuX >= 300, JSON.stringify(r4.ch4));
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.chapter === 4 && window.__bubble.report.photo.saved, null, 30000);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${label}-ch4-photo.png` });
  await press(page, 372, 116); // 下一章

  // 尾聲: all four in the kart, the camera holds, 「一起出發」, the drive, 竹北
  await waitScene(page, 'Zhubei');
  await waitFor(page, () => window.__bubble.report.ending.beat === 'ready', null, 30000);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${label}-ending-ready.png` });
  const before = await report(page);
  check(`${label} ending: nobody drives until 一起出發 is pressed`, before.ending.departed === false && before.action === '一起出發', JSON.stringify(before.ending));
  await waitFor(page, () => window.__bubble.report.ending.beat === 'drive', null, 30000);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: `${OUT}/${label}-ending-drive.png` });
  await waitFor(page, () => window.__bubble.report.ending.beat === 'linger', null, 30000);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/${label}-ending-zhubei.png` });
  const re = await report(page);
  check(`${label} ending: an easy drive of 8–12 s to the 竹北 sign`, re.ending.driveTime >= 8 && re.ending.driveTime <= 12, `${re.ending.driveTime}s`);
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.chapter === 5 && window.__bubble.report.photo.saved, null, 30000);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${label}-ending-photo.png` });

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]'));
  const byCh = Object.fromEntries(saved.map((p) => [p.chapter, p]));
  check(`${label}: three new photos, each with its own title and place`,
    saved.length === 3 && byCh[3]?.place === 'distance' && byCh[4]?.place === 'graduation' && byCh[5]?.place === 'zhubei' && new Set(saved.map((p) => p.title)).size === 3,
    JSON.stringify(saved.map((p) => [p.chapter, p.title, p.place])));
  const done = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.chaptersDone') || '[]'));
  check(`${label}: 第三章, 第四章 and 尾聲 recorded as done`, [3, 4, 5].every((c) => done.includes(c)), JSON.stringify(done));

  // back to the album: all three are there
  await press(page, 372, 150); // 看相簿
  await waitScene(page, 'Album');
  await waitFor(page, () => window.__bubble.report.album.shown >= 1, null, 10000);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${label}-album.png` });
  check(`${label}: the album opens again with the new photos`, (await report(page)).album.count === 3, JSON.stringify((await report(page)).album));

  // 後來・一起去過的地方, from the 章節 menu: the autopilot visits every stop, plays it and keeps its photo
  await page.goto(`${BASE}?test&autopilot=plain&speed=2`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(500);
  await press(page, 352, 174); // 章節
  await page.waitForTimeout(400);
  await press(page, 320, 149); // 後來・一起去過的地方 (right column, last)
  await waitScene(page, 'Travels', 10000);
  await waitFor(page, () => window.__bubble.report.travels.beat === 'map', null, 15000);
  await page.screenshot({ path: `${OUT}/${label}-travels-map.png` });
  for (const id of ['taipei101', 'seoul', 'pohang', 'busan', 'osaka', 'tokyo']) {
    await waitFor(page, (id) => window.__bubble.report.travels.at === id && window.__bubble.report.travels.beat === 'ready', id, 30000);
    await page.screenshot({ path: `${OUT}/${label}-travels-${id}.png` });
  }
  await waitFor(page, () => window.__bubble.report.travels.visited.length === 6 && window.__bubble.report.travels.beat === 'map', null, 30000);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${label}-travels-done.png` });
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.chapter === 6 && window.__bubble.report.photo.saved, null, 30000);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${label}-travels-photo.png` });
  const trips = (await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]'))).filter((p) => p.chapter === 6);
  check(`${label}: 一起去過的地方 keeps a photo of every stop, then its own`,
    trips.filter((p) => p.kind === 'trip').length === 6 && new Set(trips.map((p) => p.place)).size === 7 && trips.some((p) => p.place === 'travels'),
    JSON.stringify(trips.map((p) => [p.kind, p.title, p.place])));
  const done6 = await page.evaluate(() => JSON.parse(localStorage.getItem('bubble-isle.chaptersDone') || '[]'));
  check(`${label}: 一起去過的地方 recorded as done`, done6.includes(6), JSON.stringify(done6));

  // the chapter menu offers every chapter now; 尾聲 replays
  await page.goto(`${BASE}?test&autopilot=plain&speed=4`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(500);
  await press(page, 352, 174); // 章節
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${label}-chapters.png` });
  await press(page, 320, 115); // 尾聲 (right column, under 第四章)
  const replay = await waitScene(page, 'Zhubei', 10000).then(() => true, () => false);
  check(`${label}: 尾聲 can be replayed from the 章節 menu`, replay);
  await page.goto(`${BASE}?test&autopilot=plain&speed=4`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(500);
  await press(page, 352, 174);
  await page.waitForTimeout(400);
  await press(page, 160, 183); // 第三章 (left column, last)
  check(`${label}: 第三章 can be replayed from the 章節 menu`, await waitScene(page, 'LongDistance', 10000).then(() => true, () => false));
  await page.context().close();
}

async function suite(device, opts) {
  const page = await newPage(opts);
  page.__touch = !!opts.hasTouch;
  await page.goto(`${BASE}?test`);
  await page.evaluate(() => localStorage.clear());
  await waitScene(page, 'Title');
  // every picture in the asset list really loaded (no green-framed "missing texture" boxes)
  const { ASSETS } = await import('../src/assetKeys.ts');
  const missing = await page.evaluate((keys) => keys.filter((k) => !window.__game.textures.exists(k)), ASSETS.map((e) => e.key));
  check(`${device}: every sprite in the asset list is loaded`, missing.length === 0, missing.join(', '));

  const a = await playTrip(page, 'A', `${device}-A`);
  if (opts.hasTouch) check(`${device} A: 前導 watched to the end, 沐沐 walked up to the pair, then straight into 第一章`, a.prologue.how === 'watched' && a.prologue.mumuX >= 300, JSON.stringify(a.prologue));
  else check(`${device} A: 前導 skipped with Esc, then straight into 第一章`, a.prologue.how === 'skipped', JSON.stringify(a.prologue));
  check(`${device} A: 第一章's photo lands on the page after the 國中 memory`, a.pairWith === 'memory', a.pairWith);
  check(`${device}: 前導 is remembered`, (await page.evaluate(() => localStorage.getItem('bubble-isle.prologueSeen'))) !== null);
  check(`${device} A: intro skipped`, a.intro.how === 'skipped', a.intro.how);
  check(`${device} A: no drift, no balloon, no jump`, !a.drive.usedDrift && a.drive.balloonsDropped === 0 && !a.picnic.usedJump,
    `drift=${a.drive.usedDrift} balloons=${a.drive.balloonsDropped} jump=${a.picnic.usedJump}`);
  check(`${device} A: no strawberries, still arrives with the packed cookies`, a.trip.fromRoadside + a.trip.fromCrates === 0 && a.trip.cookies > 0, JSON.stringify(a.trip));
  check(`${device} A: met at the gate`, a.picnic.meetingDone);
  check(`${device} A: 沐沐 swats a cookie`, a.picnic.swat === 'cookie', a.picnic.swat);
  check(`${device} A: sat twice (stood up and sat again)`, a.picnic.sitCount === 2, `sitCount=${a.picnic.sitCount}`);
  check(`${device} A: city drive straight through takes 30–40 s`, a.cityLayout === 'city' && a.cityDriveTime >= 30 && a.cityDriveTime <= 40, `${a.cityDriveTime.toFixed(1)}s`);
  const pa = await inspectLatestPhoto(page);
  check(`${device} A: photo shows both of them, both bags, both cats, the 南商 plate, 0 strawberries`,
    pa.boyShirt > 20 && pa.girlSkirt > 10 && pa.boyBag > 10 && pa.girlBag > 10 && pa.momoGinger > 40 && pa.mumuGinger > 30 && pa.schoolPlate > 40 && pa.strawberries === 0,
    JSON.stringify(pa));
  await forestRun(page, device);

  const b = await playTrip(page, 'B', `${device}-B`);
  check(`${device} B: replayed from the 章節 menu, no 前導 this time`, b.prologue.how === '', JSON.stringify(b.prologue));
  check(`${device} B: 第一章's photo again lands after the 國中 memory`, b.pairWith === 'memory', b.pairWith);
  check(`${device} B: intro watched`, b.intro.how === 'watched', b.intro.how);
  check(`${device} B: city drive with the crate stop`, b.cityLayout === 'city', `${b.cityDriveTime.toFixed(1)}s`);
  check(`${device} B: one balloon opened all three crates`, b.drive.balloonsDropped === 1 && b.drive.maxBoxesByOneBalloon === 3,
    `balloons=${b.drive.balloonsDropped} max=${b.drive.maxBoxesByOneBalloon}`);
  check(`${device} B: crate strawberries carried into the picnic`, b.trip.fromCrates === 3 && b.picnic.strawberries === 3, `${JSON.stringify(b.trip)} picnic=${b.picnic.strawberries}`);
  check(`${device} B: 沐沐 swats a strawberry`, b.picnic.swat === 'strawberry', b.picnic.swat);
  const pb = await inspectLatestPhoto(page);
  check(`${device} B: photo shows 3 strawberries with everyone`, pb.strawberries === 3 && pb.boyShirt > 20 && pb.momoGinger > 40, JSON.stringify(pb));
  for (const [k, t] of [['A', a], ['B', b]]) {
    const pk = t.park ?? {};
    const pull = pk.stoppedAt - pk.startedAt;
    // the exact pose and the 1–1.5 s pull-in are unit tests (tests/unit/motion.test.ts); here: it parks, then a cat speaks
    check(`${device} ${k}: parks by the 南商 gate, then 摸摸 speaks`,
      pk.state === 'parked' && pk.lineGapMs >= 300,
      `pull-in ${pull?.toFixed(2)}s, stop (${pk.x?.toFixed(0)}, ${pk.y?.toFixed(0)}), line ${pk.lineGapMs?.toFixed(0)} ms (game time) after stopping, input ignored ${pk.inputIgnored} frames`);
  }

  // after a reload the album still has both photos and opens them
  await page.goto(`${BASE}?test`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(400);
  await press(page, 352, 208); // 相簿 (under both chapters)
  await waitScene(page, 'Album');
  await waitFor(page, () => window.__bubble.report.album.shown >= 1, null, 10000);
  const album = await report(page);
  check(`${device} B: after reload the album shows the 國中 memory, then both photos`, album.album.count === 2 && album.album.shown === 3, `count=${album.album.count} shown=${album.album.shown}`);
  const done = await page.evaluate(() => localStorage.getItem('bubble-isle.chaptersDone'));
  check(`${device}: reaching 第一章's photo records 第一章 as done`, done === '[1]', done);
  await press(page, 72, 92);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${device}-album-memory.png` });

  // ---- chapter 2, straight on from chapter 1's photo page (a fresh chapter-1 photo first), then again from the title
  await page.goto(`${BASE}?test&autopilot=plain&speed=4`);
  await waitScene(page, 'Title');
  await page.evaluate(() => window.__bubble.jump('chapter1', 'photo', { trip: { fromRoadside: 0, fromCrates: 3, cookies: 3 } }));
  await waitFor(page, () => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photo.pairShown, null, 20000);
  await page.waitForTimeout(700);
  await press(page, 240, 252); // 繼續 (past the 國中 / 第一章 spread)
  await page.waitForTimeout(500);
  for (const entry of ['next', 'title']) {
    const c2 = await chapter2Run(page, device, entry);
    const pk = c2.parked.drive.park ?? {};
    if (c2.watch) {
      check(`${device} ch2: HSR ride and the 北市大 start watched in full`, c2.r.train.beat === 'done' && c2.r.intro.how === 'watched', `${c2.r.train.beat} / ${c2.r.intro.how}`);
    } else {
      check(`${device} ch2: entered from the title screen (chapter 1's photo is in the album), cut-scenes skipped`, c2.r.train.beat === 'skipped' && c2.r.intro.how === 'skipped', `${c2.r.train.beat} / ${c2.r.intro.how}`);
      check(`${device} ch2: Taipei drive straight through takes 30–45 s`, c2.parked.drive.time >= 30 && c2.parked.drive.time <= 45, `${c2.parked.drive.time.toFixed(1)}s`);
    }
    check(`${device} ch2 (${entry}): parks by 4 號出口, then 摸摸 speaks`,
      pk.state === 'parked' && pk.lineGapMs >= 300,
      `stop (${pk.x?.toFixed(0)}, ${pk.y?.toFixed(0)}) heading ${pk.heading?.toFixed(2)}`);
    check(`${device} ch2 (${entry}): at 4 號出口 she is already waiting, and only looks up and waves once the kart has parked`, c2.parkedFirst === true);
    check(`${device} ch2 (${entry}): the meeting plays to the end and the player takes the photo at 4 號出口`, c2.r.meet2.beat === 'photo' && c2.r.photo.saved && c2.r.chapter === 2);
    check(`${device} ch2 (${entry}): photo saved as 下課了，北科見 with both of them and both cats and the ④ of 4 號出口, its place in the album`,
      c2.p2.chapter === 2 && c2.p2.kind === 'meet' && c2.p2.title === '下課了，北科見' && c2.pic.boyShirt > 20 && c2.pic.girlSkirt > 10 && c2.pic.momoGinger > 15 && c2.pic.mumuGinger > 30 && c2.pic.exitBlue > 200 && c2.p2.place === 'exit4',
      JSON.stringify({ title: c2.p2.title, ...c2.pic }));
    if (entry === 'next') check(`${device} ch2: first time through, the 南商 and 4 號出口 photos are shown side by side`, c2.r.photo.pairShown === true);
    else check(`${device} ch2: second time, no side-by-side again`, c2.r.photo.pairShown === false);
  }

  await page.context().close();
}

const PHONE_SHOT = { ...PHONE, deviceScaleFactor: 2 };

try {
  if (process.env.E2E_ONLY !== 'later') {
    await suite('desktop', DESKTOP);
    await suite('phone', PHONE);
  }
  await laterRun('phone', PHONE_SHOT, 'done');
  await laterRun('desktop', DESKTOP, 'flag');
  if (process.env.E2E_ONLY === 'later') throw 'only';

  // ---- old photos (saved before 第一章) still open in the album
  {
    const page = await newPage(DESKTOP);
    await page.goto(`${BASE}?test`);
    await waitScene(page, 'Title');
    await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 212; c.height = 178; c.getContext('2d').fillRect(0, 0, 212, 178);
      localStorage.setItem('bubble-isle.photos', JSON.stringify([{ id: 'old1', dataURL: c.toDataURL(), createdAt: Date.now() - 864e5, strawberries: 3, cookies: 3, spot: 'tree' }]));
    });
    await page.reload();
    await waitScene(page, 'Title');
    await page.waitForTimeout(400);
    await press(page, 352, 208); // 相簿
    await waitScene(page, 'Album');
    await waitFor(page, () => window.__bubble.report.album.shown >= 1, null, 10000).catch(() => {});
    check('Old photo from 草莓野餐 still opens, after the 國中 memory', (await report(page)).album.shown === 2);
    // a player from before 前導 existed: 繼續 keeps their place (the old photo counts as 第一章), no 前導
    await page.goto(`${BASE}?test`);
    await waitScene(page, 'Title');
    await page.waitForTimeout(400);
    await press(page, 352, 140); // 繼續
    const scene = await waitScene(page, 'Train', 10000).then(() => 'Train', () => page.evaluate(() => window.__bubble.report.scene));
    check('Old player: 繼續 goes on to 第二章, not back to 前導', scene === 'Train', scene);
    await page.context().close();
  }

  // ---- 第一章 done, album emptied since: the title still offers 第二章 (progress is kept apart from the photos)
  {
    const page = await newPage(DESKTOP);
    await page.goto(`${BASE}?test`);
    await waitScene(page, 'Title');
    await page.evaluate(() => {
      localStorage.removeItem('bubble-isle.photos');
      localStorage.setItem('bubble-isle.chaptersDone', JSON.stringify([1]));
    });
    await page.reload();
    await waitScene(page, 'Title');
    await page.waitForTimeout(400);
    await press(page, 352, 140); // 繼續
    const went = await waitScene(page, 'Train', 10000).then(() => true, () => false);
    check('第一章 done with an empty album: the title still offers 第二章', went, await page.evaluate(() => window.__bubble.report.scene));
    await page.context().close();
  }

  // ---- 前導's walk with real input, no autopilot: the hint names this device's button, short presses and releases
  // keep her going, it fades once she has walked a few steps, and she still reaches the pair → photo → high school
  for (const [device, opts] of [['Phone', PHONE], ['Desktop', DESKTOP]]) {
    const pg = await newPage(opts);
    const touch = !!opts.hasTouch;
    await pg.goto(`${BASE}?test`);
    await waitScene(pg, 'Title');
    await pg.waitForTimeout(500);
    if (touch) { pg.__touch = true; await press(pg, 352, 140); } else await pg.keyboard.press('Enter');
    await waitScene(pg, 'Prologue');
    // she taps the old photo (Enter on the keyboard) to step into it
    await waitFor(pg, () => window.__bubble.report.prologue.beat === 'tap', null, 30000);
    await pg.waitForTimeout(300);
    if (touch) {
      const at = await pg.evaluate(() => { const find = (l) => { for (const o of l) { if (o.type === 'Container' && o.input?.enabled) return o; const f = o.list && find(o.list); if (f) return f; } return null; }; const c = find(window.__game.scene.getScene('Prologue').children.list); const m = c.getWorldTransformMatrix(); return { x: m.tx, y: m.ty }; });
      await press(pg, at.x, at.y);
    } else await pg.keyboard.press('Enter');
    await waitFor(pg, () => window.__bubble.report.prologue.beat === 'walk', null, 30000);
    await pg.waitForTimeout(400);
    const want = touch ? '按住 ▶，帶沐沐去找他們' : '按住 →，帶沐沐去找他們';
    const onScreen = () => pg.evaluate(() => { const out = []; const walk = (o) => { if (o.type === 'Text' && o.visible && o.alpha > 0.05) out.push(o.text); (o.list ?? []).forEach(walk); }; window.__game.scene.getScene('Prologue').children.list.forEach(walk); return out; });
    const r0 = (await report(pg)).prologue;
    check(`${device} 前導: the walk hint appears once 沐沐 can move, naming ${touch ? 'the ▶ button' : 'the → key'}`, r0.hint === want && (await onScreen()).includes(want), JSON.stringify(r0));
    await pg.screenshot({ path: `${OUT}/${device.toLowerCase()}-prologue-hint.png` });
    // hold / release the right control, the way she would
    const cdp = touch ? await pg.context().newCDPSession(pg) : null;
    const btn = await gamePoint(pg, 84, 236);
    const down = async () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: btn.x, y: btn.y, id: 1 }] }) : pg.keyboard.down('ArrowRight');
    const up = async () => touch ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : pg.keyboard.up('ArrowRight');
    const x0 = r0.mumuX;
    await down(); await pg.waitForTimeout(120); await up();
    await pg.waitForTimeout(300);
    const r1 = (await report(pg)).prologue;
    check(`${device} 前導: a short press nudges 沐沐 along; the hint stays until she has walked a few steps`, r1.mumuX > x0 && !r1.hintGone, `${x0} → ${r1.mumuX}, hintGone ${r1.hintGone}`);
    await pg.waitForTimeout(300);
    const r1b = (await report(pg)).prologue;
    check(`${device} 前導: let go and 沐沐 stops`, r1b.mumuX === r1.mumuX, `${r1.mumuX} → ${r1b.mumuX}`);
    await down(); await pg.waitForTimeout(900); await up();
    await pg.waitForTimeout(700);
    const r2 = (await report(pg)).prologue;
    check(`${device} 前導: after a few steps right the hint has faded`, r2.hintGone && !(await onScreen()).includes(want), JSON.stringify(r2));
    await pg.screenshot({ path: `${OUT}/${device.toLowerCase()}-prologue-hint-gone.png` });
    await down();
    await waitFor(pg, () => window.__bubble.report.prologue.beat !== 'walk', null, 20000);
    await up();
    await waitFor(pg, () => window.__bubble.report.prologue.beat === 'freeze', null, 10000);
    const frozen = (await report(pg)).prologue.mumuX;
    await waitFor(pg, () => window.__bubble.report.prologue.beat === 'highschool', null, 20000);
    await pg.waitForTimeout(600);
    const later = '後來，我們念了不同的高中。';
    check(`${device} 前導: 沐沐 reaches the pair, the moment freezes, then 「${later}」`, frozen >= 318 && (await onScreen()).includes(later), `mumuX ${frozen}`);
    await pg.screenshot({ path: `${OUT}/${device.toLowerCase()}-prologue-later.png` });
    await pg.context().close();
  }

  // ---- keyboard wiring on the drive (real key presses, no autopilot)
  {
    const kb = await newPage(DESKTOP);
    await kb.goto(`${BASE}?test`);
    await waitScene(kb, 'Title');
    await kb.waitForTimeout(500);
    await kb.keyboard.press('Enter'); // 開始 → 前導
    await waitScene(kb, 'Prologue');
    await kb.waitForTimeout(300);
    await kb.keyboard.press('Escape');
    await waitScene(kb, 'Intro');
    await kb.keyboard.press('Escape');
    await waitScene(kb, 'Drive');
    await kb.waitForTimeout(1500);
    const h0 = (await report(kb)).drive.car.heading;
    await kb.keyboard.down('ArrowLeft'); await kb.waitForTimeout(500); await kb.keyboard.up('ArrowLeft');
    const h1 = (await report(kb)).drive.car.heading;
    const turned = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)); // wrapped: the city start faces west (±π)
    check('Keyboard ← steers left', turned < -0.3, `${h0.toFixed(2)} → ${h1.toFixed(2)} (turned ${turned.toFixed(2)})`);
    await kb.keyboard.down('Shift'); await kb.keyboard.down('ArrowRight'); await kb.waitForTimeout(250);
    const drifting = (await report(kb)).drive.car.drifting;
    await kb.keyboard.up('ArrowRight'); await kb.keyboard.up('Shift');
    check('Keyboard Shift + → drifts', drifting);
    await kb.keyboard.press('Space'); await kb.waitForTimeout(100);
    check('Keyboard Space drops a balloon', (await report(kb)).drive.balloonsDropped === 1);
    await kb.keyboard.down('ArrowDown'); await kb.waitForTimeout(1200);
    const stopped = (await report(kb)).drive.car.speed;
    await kb.keyboard.up('ArrowDown');
    check('Keyboard ↓ stops the car', stopped < 1, `speed=${stopped.toFixed(1)}`);
    await kb.keyboard.press('Escape'); await kb.waitForTimeout(300);
    check('Keyboard Esc pauses', await kb.evaluate(() => window.__game.scene.getScene('Drive').paused));
    await press(kb, 240, 162); // 回小屋
    await waitScene(kb, 'Title');
    check('Pause → 回到標題 works', true);
    await kb.context().close();
  }

  // ---- phone: the low rock is reachable with taps alone, and everyone follows over the plank
  {
    const pp = await newPage(PHONE);
    pp.__touch = true;
    await pp.goto(`${BASE}?test&autopilot=rock&speed=4`);
    await waitScene(pp, 'Title');
    await pp.evaluate(() => window.__bubble.jump('chapter1', 'picnic', { trip: { fromRoadside: 1, fromCrates: 1, cookies: 3 } }));
    await waitScene(pp, 'Picnic');
    await waitFor(pp, () => window.__bubble.report.picnic.meetingDone, null, 60000);
    await waitFor(pp, () => window.__bubble.report.picnic.onRock, null, 30000);
    check('Phone: 沐沐 reaches the low rock', true);
    await action(pp, '鋪墊');
    await action(pp, '坐一下');
    await waitFor(pp, () => window.__bubble.report.picnic.phase === 'sat', null, 40000);
    await pp.screenshot({ path: `${OUT}/phone-rock-sat.png` });
    await checkNothingUnderThumbs(pp, 'sitting on the rock');
    await action(pp, '拍照');
    await waitFor(pp, () => window.__bubble.report.photo.saved, null, 30000);
    const r = await report(pp);
    check('Phone: rock picnic photo saved with 2 strawberries', r.photo.spot === 'rock' && r.photo.strawberries === 2, `${r.photo.spot} ${r.photo.strawberries}`);
    await pp.waitForTimeout(800);
    await pp.screenshot({ path: `${OUT}/phone-rock-photo.png` });
    await pp.setViewportSize({ width: 390, height: 844 });
    await pp.waitForTimeout(400);
    check('Portrait phone shows “請把手機橫過來”', await pp.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none'));
    await pp.context().close();
  }

  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  if (e !== 'only') {
  check('Run completed', false, String(e).split('\n')[0]);
  console.log('page errors:', errors.slice(0, 5));
  }
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
