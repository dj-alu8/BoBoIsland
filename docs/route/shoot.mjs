// Screenshots of the real-route city drive + a straight-through timing at normal speed.
// Needs the dev server: npx vite --port 5180   then   node docs/route/shoot.mjs [--time]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:5180/';
const OUT = new URL('./shots/', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
const rep = () => page.evaluate(() => window.__bubble.report);

async function drive(query) {
  await page.goto(`${BASE}?test&${query}`);
  await page.waitForFunction(() => window.__bubble?.report?.scene === 'Title', null, { timeout: 30000 });
  await page.evaluate(() => window.__game.scene.getScene('Title').scene.start('Drive', { layout: 'city' }));
  await page.waitForFunction(() => window.__bubble.report.scene === 'Drive');
}
const car = () => page.evaluate(() => { const c = window.__game.scene.getScene('Drive').car; return { x: c.x / 16, y: c.y / 16 }; });
async function until(fn, ms = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (fn(await car())) return; await page.waitForTimeout(50); }
  throw new Error('timeout');
}

if (process.argv.includes('--time')) {
  // normal speed, nobody touches anything: the kart cruises the road from 南一中 to 南商
  await drive('autopilot=plain');
  await page.waitForFunction(() => window.__bubble.report.driveFinished, null, { timeout: 120000 });
  const r = await rep();
  console.log(JSON.stringify({ driveTime: r.driveTime }));
} else {
  await drive('');
  await page.waitForTimeout(650);
  await page.screenshot({ path: `${OUT}1-start-tnfsh-gate.png` });
  await drive('autopilot=plain&startAt=33,20');
  await until((c) => c.x < 23 && c.y < 26);
  await page.screenshot({ path: `${OUT}2-roundabout.png` });
  await drive('autopilot=plain&startAt=12,30');
  await until((c) => c.y > 38);
  await page.screenshot({ path: `${OUT}2b-hayashi.png` });
  await drive('autopilot=plain&startAt=13,54');
  await page.waitForFunction(() => window.__bubble.report.driveFinished, null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}3-arrive-tncvs.png` });
}
await browser.close();
