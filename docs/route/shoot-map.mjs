// Renders route-map.html to route-map.png. Run: node docs/route/shoot-map.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';

const html = fileURLToPath(new URL('./route-map.html', import.meta.url));
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(html).href);
await page.locator('.wrap').screenshot({ path: fileURLToPath(new URL('./route-map.png', import.meta.url)) });
await browser.close();
