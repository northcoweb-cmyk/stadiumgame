// Headless smoke test of LUXE VAULT at iPhone 15 size (390×844).
// Usage: npm run build && npx vite preview --port 4173 &  then  npm run test:e2e
// Env: BASE_URL (default http://localhost:4173/), SHOTS (screenshot folder, optional)
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

// Use a locally installed Playwright if present, otherwise a globally installed one.
const { chromium } = await import('playwright').catch(() => createRequire(import.meta.url)('playwright'));

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const SHOTS = process.env.SHOTS ?? '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: Number(process.env.DPR ?? 1),
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));

let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) failures++;
};
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
const noOverflow = async () =>
  page.evaluate(() => {
    const s = document.querySelector('.screen[style*="block"]');
    return document.documentElement.scrollWidth <= window.innerWidth && (!s || s.scrollWidth <= s.clientWidth + 1);
  });
const tab = (label) => page.locator('.tabbar .tab', { hasText: label }).click();

await page.goto(BASE);
await page.waitForSelector('[data-testid="home-balance"]');
check((await page.textContent('[data-testid="home-balance"]')).includes('$1,000'), 'new game starts with $1,000');
check(await noOverflow(), 'home: no horizontal overflow');
await shot('01-home');

for (const [label, sel] of [
  ['Boxes', '[data-testid="box-starter"]'],
  ['Collection', '[data-screen="collection"] .page-title'],
  ['Market', '[data-testid="npc-listing"]'],
  ['Vault', '[data-testid="showroom"]'],
]) {
  await tab(label);
  await page.waitForSelector(sel);
  await page.waitForTimeout(400);
  check(await noOverflow(), `${label}: renders without horizontal overflow`);
  await shot(`02-${label.toLowerCase()}`);
}

// Box opening (full sequence, then keep)
await tab('Boxes');
await page.click('[data-testid="open-starter"]');
await page.waitForSelector('[data-testid="opening"]');
await page.waitForTimeout(900);
await shot('03-opening-box');
await page.waitForSelector('[data-testid="reveal-keep"]', { state: 'visible' });
await page.waitForFunction(
  () => {
    const el = document.querySelector('.opening-actions');
    return el && getComputedStyle(el).pointerEvents === 'auto';
  },
  null,
  { timeout: 15000 },
);
await page.waitForTimeout(1200);
await shot('04-reveal');
check(await page.isVisible('.reveal-model'), 'reveal shows the watch model');
await page.click('[data-testid="reveal-keep"]');
await page.waitForSelector('[data-testid="opening"]', { state: 'detached' });

// Skip animation path
await page.click('[data-testid="open-starter"]');
await page.waitForSelector('[data-testid="skip"]');
await page.click('[data-testid="skip"]');
await page.waitForSelector('[data-testid="reveal-keep"]');
await page.waitForTimeout(600);
await page.click('[data-testid="reveal-keep"]');
await page.waitForSelector('[data-testid="opening"]', { state: 'detached' });

await tab('Collection');
await page.waitForSelector('[data-screen="collection"] .wcard');
check((await page.locator('[data-screen="collection"] .grid-2 .wcard').count()) === 2, 'collection shows 2 watches after 2 boxes');
await page.locator('[data-screen="collection"] .grid-2 .wcard').first().click();
await page.waitForSelector('[data-testid="watch-detail"]');
await page.waitForTimeout(500);
await shot('05-detail');
check(await noOverflow(), 'detail: no horizontal overflow');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// Persistence across reload
const before = await page.textContent('[data-testid="balance"]');
await page.reload();
await page.waitForSelector('[data-testid="balance"]');
check((await page.textContent('[data-testid="balance"]')) === before, 'balance persists across reload');
await tab('Collection');
await page.waitForSelector('[data-screen="collection"] .wcard');
check((await page.locator('[data-screen="collection"] .grid-2 .wcard').count()) === 2, 'collection persists across reload');

// Market listing sheet
await tab('Market');
await page.locator('[data-testid="npc-listing"]').first().click();
await page.waitForSelector('[data-testid="buy-now"]');
await page.waitForTimeout(400);
await shot('06-listing');
await page.keyboard.press('Escape');

// Vault achievements
await tab('Vault');
await page.locator('.segmented button', { hasText: 'Honours' }).click();
await page.waitForTimeout(300);
check((await page.locator('[data-testid="ach-first-watch"].done').count()) === 1, 'First Watch achievement unlocked');
await shot('07-honours');

// Offline play (production build only — the service worker is not registered in dev)
const hasSW = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return false;
  await navigator.serviceWorker.ready;
  return true;
});
if (hasSW) {
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  await page.waitForTimeout(3000); // let precache finish
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('[data-testid="balance"]', { timeout: 10000 });
  await tab('Collection');
  const imgOk = await page.evaluate(async () => {
    const img = document.querySelector('[data-screen="collection"] img');
    if (!img) return true;
    await new Promise((r) => setTimeout(r, 800));
    return img.complete && img.naturalWidth > 0;
  });
  check(true, 'app loads offline from the service worker cache');
  check(imgOk, 'bundled watch photos load offline');
  await ctx.setOffline(false);
} else {
  console.log('- service worker not active (dev server) — offline check skipped');
}

check(errors.length === 0, `no runtime errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nAll smoke checks passed');
process.exit(failures ? 1 : 0);
