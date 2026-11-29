// Phone-landscape recording of the city arrival: from the last bend (end of 忠義路) until the Picnic scene shows.
// Needs the dev server: npx vite --port 5180   then   node docs/route/record-arrival.mjs
// Writes docs/route/shots/arrival-phone.webm and prints what the kart did each step of the way.
import { chromium } from 'playwright';
import { mkdirSync, renameSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE ?? 'http://localhost:5180/';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url));
const TMP = OUT + '_video/';
mkdirSync(TMP, { recursive: true });
const size = { width: 844, height: 390 };
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, recordVideo: { dir: TMP, size } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));

// touch controls on, the kart starts just before the last bend; nobody steers (autopilot keeps to the road)
await page.goto(`${BASE}?test&touch=1&autopilot=plain&startAt=12,52`);
await page.waitForFunction(() => window.__bubble?.report?.scene === 'Title', null, { timeout: 30000 });
await page.evaluate(() => { localStorage.setItem('bubble-isle.tutorialDone', 'true'); window.__game.scene.getScene('Title').scene.start('Drive', { layout: 'city' }); });
const log = [];
const t0 = Date.now();
let last = '';
while (Date.now() - t0 < 30000) {
  const r = await page.evaluate(() => {
    const r = window.__bubble.report;
    const d = window.__game.scene.getScene('Drive');
    const bubble = d?.bubble?.container?.visible ? d.bubble.text?.text : null;
    return { scene: r.scene, park: r.park?.state ?? '-', x: r.car?.x, y: r.car?.y, h: r.car?.heading, v: r.car?.speed, line: r.park?.lineAt != null };
  });
  const ms = Date.now() - t0;
  const key = `${r.scene} ${r.park} ${r.line}`;
  if (r.scene === 'Drive' && (r.park === 'parking' || key !== last)) log.push(`${String(ms).padStart(5)} ms  ${r.park.padEnd(7)} x=${r.x?.toFixed(0)} y=${r.y?.toFixed(1)} heading=${r.h?.toFixed(3)} speed=${r.v?.toFixed(1)}${r.line ? '  ← 摸摸：南商到了～' : ''}`);
  else if (key !== last) log.push(`${String(ms).padStart(5)} ms  scene ${r.scene}`);
  last = key;
  if (r.scene === 'Picnic') break;
  await page.waitForTimeout(r.park === 'parking' ? 60 : 200);
}
await page.waitForTimeout(1800); // the Picnic scene in view for a moment
await page.screenshot({ path: `${OUT}arrival-picnic.png` });
await ctx.close();
await browser.close();
const vid = readdirSync(TMP).find((f) => f.endsWith('.webm'));
renameSync(TMP + vid, OUT + 'arrival-phone.webm');
rmSync(TMP, { recursive: true, force: true });
console.log(log.join('\n'));
