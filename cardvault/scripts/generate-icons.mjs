// Renders the PWA icons and iPhone launch images from public/icons/favicon.svg.
// Usage: node scripts/generate-icons.mjs   (requires Playwright + Chromium)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(root, 'public/icons/favicon.svg'), 'utf8');
const b64 = Buffer.from(svg).toString('base64');

const icons = [
  { file: 'public/icons/apple-touch-icon.png', size: 180, pad: 0, bg: '#07080a', radius: 0 },
  { file: 'public/icons/icon-192.png', size: 192, pad: 0, bg: 'transparent', radius: 0 },
  { file: 'public/icons/icon-512.png', size: 512, pad: 0, bg: 'transparent', radius: 0 },
  { file: 'public/icons/maskable-512.png', size: 512, pad: 0.12, bg: '#0f1115', radius: 0 },
];
const splashes = [
  { file: 'public/images/splash-1179x2556.png', w: 1179, h: 2556 },
  { file: 'public/images/splash-1290x2796.png', w: 1290, h: 2796 },
  { file: 'public/images/splash-1170x2532.png', w: 1170, h: 2532 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const i of icons) {
  await page.setViewportSize({ width: i.size, height: i.size });
  const inner = Math.round(i.size * (1 - i.pad * 2));
  // Apple applies its own mask, so the apple icon is rendered full-bleed (square corners).
  const img = i.file.includes('apple') || i.file.includes('maskable')
    ? `<div style="width:${inner}px;height:${inner}px;overflow:hidden;border-radius:${i.file.includes('maskable') ? 18 : 0}%"><img src="data:image/svg+xml;base64,${b64}" style="width:${inner * 1.28}px;height:${inner * 1.28}px;margin:-${inner * 0.14}px"/></div>`
    : `<img src="data:image/svg+xml;base64,${b64}" style="width:${inner}px;height:${inner}px"/>`;
  await page.setContent(`<html><body style="margin:0;width:${i.size}px;height:${i.size}px;display:flex;align-items:center;justify-content:center;background:${i.bg}">${img}</body></html>`);
  await page.screenshot({ path: join(root, i.file), omitBackground: i.bg === 'transparent' });
  console.log('wrote', i.file);
}
for (const s of splashes) {
  await page.setViewportSize({ width: s.w, height: s.h });
  const logo = Math.round(s.w * 0.22);
  await page.setContent(`<html><body style="margin:0;width:${s.w}px;height:${s.h}px;background:radial-gradient(80% 40% at 50% 38%, #1b1e24 0%, #07080a 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:-apple-system,Helvetica,Arial,sans-serif">
    <img src="data:image/svg+xml;base64,${b64}" style="width:${logo}px;height:${logo}px"/>
    <div style="margin-top:${Math.round(s.w * 0.06)}px;font-weight:900;letter-spacing:${Math.round(s.w * 0.012)}px;font-size:${Math.round(s.w * 0.07)}px;background:linear-gradient(180deg,#fff,#c9ced6 60%,#8f96a1);-webkit-background-clip:text;color:transparent">CARDVAULT</div>
    <div style="margin-top:${Math.round(s.w * 0.02)}px;color:#8a909b;font-weight:600;letter-spacing:${Math.round(s.w * 0.006)}px;font-size:${Math.round(s.w * 0.026)}px">PREMIUM CARD COLLECTING</div>
  </body></html>`);
  await page.screenshot({ path: join(root, s.file) });
  console.log('wrote', s.file);
}
await browser.close();
