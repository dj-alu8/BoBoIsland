// Plays chapter 2 end to end in a browser and takes the screenshots: the HSR window, the 北市大 gate, the meeting
// at 北科, the side-by-side photos. Needs the dev server: npx vite --port 5180   then   node docs/route/taipei/shoot-ch2.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:5180/';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const speed = Number(process.env.SPEED ?? 2);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
const rep = () => page.evaluate(() => window.__bubble.report);
const until = (fn, arg, ms = 120000) => page.waitForFunction(fn, arg, { timeout: ms, polling: 50 });
const shot = (name) => page.screenshot({ path: `${OUT}${name}.png` });
// game coords (480×270) → page coords
const press = async (x, y) => {
  const box = await page.locator('canvas').boundingBox();
  await page.mouse.click(box.x + (x / 480) * box.width, box.y + (y / 270) * box.height);
};

await page.goto(`${BASE}?test&autopilot=plain&speed=${speed}`);
await page.evaluate(() => localStorage.clear());
await page.reload();
await until(() => window.__bubble?.report?.scene === 'Title');
// a chapter-1 photo to carry north (the photo page composes and saves it as at the end of chapter 1)
await page.evaluate(() => window.__game.scene.getScene('Title').scene.start('Photo', { trip: { fromRoadside: 1, fromCrates: 3, cookies: 3 }, spot: 'tree' }));
await until(() => window.__bubble.report.scene === 'Photo' && window.__bubble.report.photoSaved);
await page.waitForTimeout(900);
await shot('0-chapter1-photo-page');
await press(372, 116); // 下一章・北科見
await until(() => window.__bubble.report.scene === 'Train');
await until(() => window.__bubble.report.trainBeat === 'window', null, 30000);
await page.waitForTimeout(300);
await shot('1-hsr-window');
await until(() => window.__bubble.report.trainBeat === 'arrival', null, 30000);
await page.waitForTimeout(400);
await shot('1b-hsr-arrival');
await until(() => window.__bubble.report.trainBeat === 'card', null, 30000);
await page.waitForTimeout(500);
await shot('1c-card');
await until(() => window.__bubble.report.scene === 'Intro2', null, 30000);
await until(() => window.__bubble.report.introBeat === 'message', null, 30000);
await page.waitForTimeout(500);
await shot('2-utaipei-gate-message');
await until(() => window.__bubble.report.introBeat === 'board', null, 30000);
await page.waitForTimeout(2200 / speed);
await shot('2b-utaipei-board');
await until(() => window.__bubble.report.scene === 'Drive', null, 30000);
await page.waitForTimeout(1500);
await shot('3-drive-start');
for (const [name, cond] of [
  ['3b-drive-president', (c) => c.y < 50 * 16 && c.x < 20 * 16],
  ['3c-drive-jingfu', (c) => c.x > 38 * 16 && c.y > 44 * 16],
  ['3d-drive-ey', (c) => c.y < 14 * 16 && c.x > 44 * 16],
]) {
  await page.waitForFunction((src) => (0, eval)(src)(window.__bubble.report.car), cond.toString(), { timeout: 120000, polling: 50 });
  await shot(name);
}
await until(() => window.__bubble.report.park?.state === 'parked', null, 120000);
await page.waitForTimeout(450);
await shot('4-parked-ntut');
await until(() => window.__bubble.report.scene === 'Meet2', null, 30000);
for (const beat of ['wave', 'ask', 'point', 'peek', 'ready']) {
  await until((b) => window.__bubble.report.meet2Beat === b, beat, 40000);
  await page.waitForTimeout(beat === 'peek' ? 900 / speed : 250);
  await shot(`5-meet-${beat}`);
}
await page.keyboard.press('e');
await until(() => window.__bubble.report.scene === 'Photo' && window.__bubble.report.pairShown, null, 30000);
await page.waitForTimeout(800);
await shot('6-pair');
await press(240, 250);
await page.waitForTimeout(800);
await shot('6b-photo-page');
console.log(JSON.stringify(await rep(), (k, v) => (['car'].includes(k) ? undefined : v)));
await browser.close();
