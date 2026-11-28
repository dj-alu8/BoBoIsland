// Acceptance run for 泡泡島兜風日.
// Starts the Vite dev server, plays both required routes with the in-game test autopilot
// (which presses the same virtual buttons as keyboard/touch), then checks keyboard and touch wiring.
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

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}

const report = (page) => page.evaluate(() => ({ ...window.__bubble.report }));
const waitScene = (page, scene, timeout = 30000) =>
  page.waitForFunction((s) => window.__bubble?.report.scene === s, scene, { timeout });

async function gamePoint(page, gx, gy) {
  const box = await page.locator('canvas').boundingBox();
  return { x: box.x + (gx * box.width) / 480, y: box.y + (gy * box.height) / 270 };
}
async function clickGame(page, gx, gy) {
  const p = await gamePoint(page, gx, gy);
  await page.mouse.click(p.x, p.y);
}

/** Count strawberries visible inside the saved photo's picture area (not the caption) by their red pixels. */
const countPhotoBerries = (page) => page.evaluate(async () => {
  const list = JSON.parse(localStorage.getItem('bubble-isle.photos') || '[]');
  const p = list[list.length - 1];
  const im = new Image();
  await new Promise((r) => { im.onload = r; im.src = p.dataURL; });
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(im, 0, 0);
  const d = ctx.getImageData(6, 6, 200, 136).data; // picture area only
  let red = 0, cat = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i] === 0xef && d[i + 1] === 0x6b && d[i + 2] === 0x7b) red++;
    if (d[i] === 0xe9 && d[i + 1] === 0xa6 && d[i + 2] === 0x5f) cat++; // 摸摸's ginger fur
  }
  return { berries: Math.round(red / 28), redPixels: red, momoPixels: cat, size: [im.width, im.height] };
});

async function playRoute(page, plan, label) {
  await page.goto(`${BASE}?test&autopilot=${plan}&speed=4`);
  await waitScene(page, 'Title');
  await page.waitForTimeout(600);
  await clickGame(page, 352, 140); // 出發兜風 (real mouse click)
  await waitScene(page, 'Drive');
  if (plan === 'balloon') {
    await page.waitForFunction(() => window.__bubble.report.boxesOpened >= 3, null, { timeout: 120000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/${label}-crates.png` });
  } else {
    await page.waitForTimeout(6000);
    await page.screenshot({ path: `${OUT}/${label}-drive.png` });
  }
  await waitScene(page, 'Picnic', 240000);
  await page.waitForFunction(() => ['eating', 'done'].includes(window.__bubble.report.picnicPhase), null, { timeout: 60000 });
  await page.screenshot({ path: `${OUT}/${label}-picnic.png` });
  await page.waitForFunction(() => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photoSaved, null, { timeout: 60000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${label}-photo.png` });
  return report(page);
}

try {
  const page = await newPage();
  await page.goto(`${BASE}?test`);
  await page.evaluate(() => localStorage.clear());

  // ---- Route 1: no drift, no balloon, no jump
  const r1 = await playRoute(page, 'plain', 'route1');
  check('Route 1 reaches the memory photo', r1.photoSaved);
  check('Route 1 used no drift', !r1.usedDrift);
  check('Route 1 dropped no water balloon', r1.balloonsDropped === 0, `balloons=${r1.balloonsDropped}`);
  check('Route 1 never jumped', !r1.usedJump);
  check('Route 1 picnic under the tree', r1.spot === 'tree', r1.spot);
  check('Route 1 photo has 0 strawberries (cookies only)', r1.photoStrawberries === 0, `strawberries=${r1.photoStrawberries}`);
  const px1 = await countPhotoBerries(page);
  check('Route 1 saved photo pixels: 0 strawberries, 摸摸 visible', px1.berries === 0 && px1.momoPixels > 50, JSON.stringify(px1));

  // ---- Route 2: one balloon opens all three crates
  const r2 = await playRoute(page, 'balloon', 'route2');
  check('Route 2 dropped exactly one balloon', r2.balloonsDropped === 1, `balloons=${r2.balloonsDropped}`);
  check('Route 2 one balloon opened 3 crates', r2.maxBoxesByOneBalloon === 3, `max=${r2.maxBoxesByOneBalloon}`);
  check('Route 2 basket holds 3 strawberries', r2.strawberries === 3, `strawberries=${r2.strawberries}`);
  check('Route 2 photo shows 3 strawberries', r2.photoStrawberries === 3, `photo=${r2.photoStrawberries}`);
  const px2 = await countPhotoBerries(page);
  check('Route 2 saved photo pixels: 3 strawberries, 摸摸 visible', px2.berries === 3 && px2.momoPixels > 50, JSON.stringify(px2));
  check('Route 2 jumped onto the low platform', r2.usedJump && r2.spot === 'rock', r2.spot);

  // ---- Album keeps both photos
  await clickGame(page, 372, 150); // 看相簿
  await waitScene(page, 'Album');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/album.png` });
  const album = await report(page);
  check('Album lists both photos', album.albumCount === 2, `count=${album.albumCount}`);
  await clickGame(page, 72, 92);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/album-open.png` });

  // ---- Keyboard wiring (real key presses, no autopilot), fresh page like a real visit
  await page.context().close();
  const kb = await newPage();
  await kb.goto(`${BASE}?test`);
  await waitScene(kb, 'Title');
  await kb.waitForTimeout(500);
  await kb.keyboard.press('Enter');
  await waitScene(kb, 'Drive');
  await kb.waitForTimeout(1500);
  const h0 = (await report(kb)).car.heading;
  await kb.keyboard.down('ArrowLeft');
  await kb.waitForTimeout(500);
  await kb.keyboard.up('ArrowLeft');
  const h1 = (await report(kb)).car.heading;
  check('Keyboard ← steers left', h1 < h0 - 0.3, `${h0.toFixed(2)} → ${h1.toFixed(2)}`);
  await kb.keyboard.down('Shift');
  await kb.keyboard.down('ArrowRight');
  await kb.waitForTimeout(250);
  const drifting = (await report(kb)).car.drifting;
  await kb.keyboard.up('ArrowRight');
  await kb.keyboard.up('Shift');
  check('Keyboard Shift + → drifts', drifting);
  await kb.keyboard.press('Space');
  await kb.waitForTimeout(100);
  check('Keyboard Space drops a balloon', (await report(kb)).balloonsDropped === 1);
  await kb.keyboard.down('ArrowDown');
  await kb.waitForTimeout(1200);
  const stopped = (await report(kb)).car.speed;
  await kb.keyboard.up('ArrowDown');
  check('Keyboard ↓ stops the car', stopped < 1, `speed=${stopped.toFixed(1)}`);
  await kb.keyboard.press('Escape');
  await kb.waitForTimeout(300);
  check('Keyboard Esc pauses', await kb.evaluate(() => window.__game.scene.getScene('Drive').paused));
  await kb.screenshot({ path: `${OUT}/pause.png` });
  await clickGame(kb, 240, 128); // 繼續兜風
  await kb.waitForTimeout(300);
  check('Pause → 繼續兜風 resumes', !(await kb.evaluate(() => window.__game.scene.getScene('Drive').paused)));
  await clickGame(kb, 460, 16); // on-screen pause button
  await kb.waitForTimeout(300);
  await clickGame(kb, 240, 162); // 回小屋
  await waitScene(kb, 'Title');
  check('Pause button → 回小屋 returns to the cottage', true);

  // ---- Touch, phone held landscape
  const phone = await newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await phone.goto(`${BASE}?test`);
  await waitScene(phone, 'Title');
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: `${OUT}/phone-title.png` });
  let p = await gamePoint(phone, 352, 140);
  await phone.touchscreen.tap(p.x, p.y);
  await waitScene(phone, 'Drive');
  await phone.waitForTimeout(2500);
  p = await gamePoint(phone, 446, 236); // 💧 button
  await phone.touchscreen.tap(p.x, p.y);
  await phone.waitForTimeout(200);
  check('Touch 💧 button drops a balloon', (await report(phone)).balloonsDropped === 1);
  await phone.screenshot({ path: `${OUT}/phone-drive.png` });
  await phone.setViewportSize({ width: 390, height: 844 });
  await phone.waitForTimeout(400);
  const rotateShown = await phone.evaluate(() => getComputedStyle(document.getElementById('rotate')).display !== 'none');
  check('Portrait phone shows “請把手機橫過來”', rotateShown);
  await phone.screenshot({ path: `${OUT}/phone-portrait.png` });

  // ---- Phone picnic with touch only: walk, jump onto the rock, lay mat, eat, photo
  {
    const ctx = phone.context();
    const pp = await ctx.newPage();
    pp.on('pageerror', (e) => errors.push(String(e)));
    await pp.goto(`${BASE}?test`);
    await waitScene(pp, 'Title');
    await pp.evaluate(() => window.__game.scene.getScene('Title').scene.start('Picnic', { strawberries: 2 }));
    await waitScene(pp, 'Picnic');
    await pp.waitForTimeout(500);
    const cdp = await ctx.newCDPSession(pp);
    const hold = async (gx, gy, ms) => {
      const q = await gamePoint(pp, gx, gy);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: q.x, y: q.y, id: 1 }] });
      await pp.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const tap = async (gx, gy) => { const q = await gamePoint(pp, gx, gy); await pp.touchscreen.tap(q.x, q.y); };
    const mumu = () => pp.evaluate(() => { const m = window.__game.scene.getScene('Picnic').mumu; return { x: m.x, onRock: m.onRock }; });
    await hold(84, 236, 8000); // ▶ to the rock
    await tap(446, 236); // 跳 (no direction held)
    await pp.waitForTimeout(1000);
    check('Phone: tapping 跳 beside the rock climbs onto it', (await mumu()).onRock);
    await hold(84, 236, 650); // ▶ to the spot on the rock
    await pp.waitForTimeout(200);
    const label = await pp.evaluate(() => { const c = window.__game.scene.getScene('Picnic').controls; return c.actionBtn.container.visible ? c.actionLabel.text : null; });
    check('Phone: action button shows 鋪墊 on the rock spot', label === '鋪墊', String(label));
    await pp.screenshot({ path: `${OUT}/phone-picnic.png` });
    await tap(398, 196);
    await pp.waitForFunction(() => window.__bubble.report.picnicPhase === 'ready', null, { timeout: 30000 });
    await tap(398, 196); // 開吃
    await pp.waitForFunction(() => window.__bubble.report.picnicPhase === 'done', null, { timeout: 30000 });
    await tap(398, 196); // 拍照
    await pp.waitForFunction(() => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photoSaved, null, { timeout: 30000 });
    const r = await report(pp);
    check('Phone: touch-only picnic ends in a saved photo on the rock', r.spot === 'rock' && r.photoStrawberries === 2, `${r.spot} ${r.photoStrawberries}`);
  }

  check('No page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (e) {
  check('Run completed', false, String(e));
  console.log('page errors:', errors.slice(0, 5));
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
