// End-to-end play-through of CARDVAULT on an iPhone 15 Pro sized viewport.
// Usage: npm run build && npx vite preview --port 4173 &  then  node tests/e2e/play-through.mjs
// Requires Playwright + Chromium.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.env.BASE_URL ?? 'http://localhost:4173';
const SHOTS = process.env.SHOTS_DIR ?? 'tests/e2e/screenshots';
const SCALE = Number(process.env.SCALE ?? 1);
mkdirSync(SHOTS, { recursive: true });

const results = [];
const errors = [];
const pass = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 393, height: 852 },
  deviceScaleFactor: SCALE,
  isMobile: true,
  hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
});
const page = await context.newPage();
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`console: ${m.text()}`);
});

const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('cardvault.save') || 'null')?.data ?? null);
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
const wait = (ms) => page.waitForTimeout(ms);
const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const go = async (hash) => {
  await page.evaluate((h) => (window.location.hash = h), hash);
  await wait(450);
};
const flush = () => page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
/** Edit the stored save while the app is unloaded (the app saves on exit, so edits must happen while it's closed). */
const editSave = async (fn, then = '/') => {
  await page.goto('about:blank');
  const p2 = await context.newPage();
  await p2.goto(BASE + '/manifest.json');
  await p2.evaluate(`(() => { const env = JSON.parse(localStorage.getItem('cardvault.save')); (${fn.toString()})(env); localStorage.setItem('cardvault.save', JSON.stringify(env)); })()`);
  await p2.close();
  await page.goto(BASE + then);
};
const editSaveRaw = async (text) => {
  await page.goto('about:blank');
  const p2 = await context.newPage();
  await p2.goto(BASE + '/manifest.json');
  await p2.evaluate((t) => localStorage.setItem('cardvault.save', t), text);
  await p2.close();
  await page.goto(BASE + '/');
};

// ── 1. Onboarding ──
await page.goto(BASE + '/');
await page.waitForSelector('text=CARDVAULT');
await wait(800);
await shot('01-welcome');
await page.click('text=Enter the Vault');
await page.click('text=Continue');
await page.fill('#username', 'QA Collector');
await shot('02-profile');
await page.click('button:has-text("Start Collecting")');
await page.waitForSelector('text=Available balance');
await wait(600);
await flush();
let s = await save();
pass('Onboarding creates profile', s?.profile?.username === 'QA Collector' && s?.profile?.onboarded === true);
pass('Starting balance is $10,000', s?.balance === 10000, `balance=${s?.balance}`);
pass('Home shows $10,000.00', await page.isVisible('text=$10,000.00'));
pass('Empty collection & 0 packs', s.cards.length === 0 && s.lifetime.packsOpened === 0);
pass('Marketplace seeded with NPC listings', s.market.listings.length >= 20, `${s.market.listings.length} listings`);
await shot('03-home');

// ── 2. Daily reward ──
await page.click('button:has-text("Claim") >> nth=0');
await wait(300);
await flush();
s = await save();
pass('Daily reward claimed', s.balance === 10300 && s.daily.streak === 1, `balance=${s.balance}`);

// ── 3. Shop & purchase ──
await page.click('nav >> text=Shop');
await wait(500);
pass('Shop lists ≥15 packs', (await page.locator('main button:has-text("cards")').count()) >= 15);
await shot('04-shop');
await go('#/shop/optic-bk-pack');
await shot('05-pack-detail');
pass('Pack odds displayed', await page.isVisible('text=Pack Odds'));
const before = (await save()).balance;
await page.click('button[aria-label="Increase"]');
await page.click('button:has-text("$250.00")');
await wait(500);
await flush();
s = await save();
pass('Buying 2 packs deducts exactly $250', Math.abs(before - s.balance - 250) < 0.001, `${before} → ${s.balance}`);
pass('2 unopened packs in inventory', s.packs.length === 2);
pass('Ledger recorded purchase', s.ledger.some((t) => t.type === 'pack-purchase' && t.amount === -250));

// ── 4. Pack opening ──
await page.waitForSelector('text=Rip Packs');
await shot('06-rip');
await page.click('main button:has-text("Open") >> nth=0');
await page.waitForSelector('text=Tap to tear open');
await wait(400);
await shot('07-pack-intro');
await page.click('[aria-label="Tap to open pack"]');
await wait(1500);
await shot('08-pack-torn');
let revealed = 0;
for (let i = 0; i < 12; i++) {
  if (await page.isVisible('text=Pack value')) break;
  const reveal = page.locator('[aria-label="Reveal card"]');
  if (await reveal.count()) {
    await reveal.click();
    await wait(2600);
    revealed++;
    if (revealed === 1) await shot('09-card-revealed');
  }
  const keep = page.locator('button:has-text("Keep")');
  if (await keep.count()) await keep.click();
  await wait(350);
}
await page.waitForSelector('text=Pack value', { timeout: 10000 });
await shot('10-pack-summary');
await flush();
s = await save();
pass('Pack opened: 5 cards added to collection', s.cards.length === 5, `cards=${s.cards.length}`);
pass('Revealed every card one at a time', revealed === 5, `revealed=${revealed}`);
pass('Pack removed from inventory', s.packs.length === 1);
pass('Unique card ownership IDs', new Set(s.cards.map((c) => c.uid)).size === s.cards.length);
pass('XP awarded', s.xp > 0, `xp=${s.xp}`);
pass('First Pack achievement unlocked', !!s.achievements['first-pack']);
await page.click('[aria-label="Close"]');
await wait(400);

// Open the second pack with Skip to results
await page.click('main button:has-text("Open") >> nth=0');
await page.click('[aria-label="Tap to open pack"]');
await wait(1500);
await page.click('text=Skip to results');
await page.waitForSelector('text=Pack value');
await page.click('[aria-label="Close"]');
await wait(300);
s = await save();
pass('Skip to results still adds all cards', s.cards.length === 10, `cards=${s.cards.length}`);

// ── 5. Collection & card detail ──
await page.click('nav >> text=Collection');
await wait(500);
await shot('11-collection');
await page.fill('input[type="search"]', 'zzzz-nobody');
await wait(200);
pass('Search filter shows empty state', await page.isVisible('text=No cards match'));
await page.fill('input[type="search"]', '');
await page.click('[aria-label="Toggle view"]');
await wait(250);
await shot('12-collection-list');
await page.click('[aria-label="Toggle view"]');
s = await save();
const firstUid = s.cards[0].uid;
await go(`#/card/${firstUid}`);
await shot('13-card-detail');
pass('Card detail shows value & details', (await page.isVisible('text=Estimated market value')) && (await page.isVisible('text=Card Details')));
await page.click('[aria-label="Favorite"]');
await page.click('[aria-label="Protect from selling"]');
await wait(200);
await flush();
s = await save();
const fc = s.cards.find((c) => c.uid === firstUid);
pass('Favorite & protect toggles persist', fc.favorite && fc.protected);
await page.click('[aria-label="Unprotect"]');
await wait(150);

// Quick sell
const balBeforeSell = (await save()).balance;
await page.click('main button:has-text("Sell $")');
await wait(300);
if (await page.isVisible('text=Quick sell?')) await page.click('button:has-text("Sell now")');
await wait(500);
await flush();
s = await save();
pass('Quick sell removes card and pays out', !s.cards.some((c) => c.uid === firstUid) && s.balance > balBeforeSell, `${balBeforeSell} → ${s.balance}`);
pass('Sale recorded in ledger', s.ledger.some((t) => t.type === 'quick-sell'));

// ── 6. Marketplace buy ──
await page.click('nav >> text=Market');
await wait(600);
await shot('14-market');
s = await save();
const cheapest = s.market.listings.filter((l) => !l.sellerIsPlayer && !l.exclusive).sort((a, b) => a.price - b.price)[0];
await go(`#/market?l=${cheapest.id}`);
await page.evaluate(() => window.location.reload());
await page.waitForSelector('text=Buy now');
await shot('15-listing-sheet');
const cardsBefore = s.cards.length;
const balBeforeBuy = s.balance;
await page.click('button:has-text("Buy now")');
await page.click('[role="alertdialog"] button:has-text("Buy")');
await wait(600);
await flush();
s = await save();
pass('Marketplace purchase adds card', s.cards.length === cardsBefore + 1);
const buyTx = s.ledger.find((t) => t.type === 'market-buy');
pass('Marketplace purchase deducts price + 3% premium', !!buyTx && Math.abs(-buyTx.amount - Math.round(cheapest.price * 1.03 * 100) / 100) < 0.011, `paid ${-buyTx?.amount} for listing ${cheapest.price}`);
void balBeforeBuy;
pass('Listing removed after purchase', !s.market.listings.some((l) => l.id === cheapest.id));

// List a card
const toList = s.cards.find((c) => !c.protected);
await go(`#/card/${toList.uid}`);
await page.click('main button:has-text("List")');
await page.waitForSelector('text=Asking price');
await page.click('button:has-text("+25%")');
await page.click('button:has-text("List card")');
await wait(500);
await flush();
s = await save();
pass('Card listed on marketplace', s.market.listings.some((l) => l.sellerIsPlayer && l.card.uid === toList.uid));
await go('#/market');
await page.click('[role="tab"]:has-text("My listings")');
await wait(300);
await shot('16-my-listings');
const stillListed = (await save()).market.listings.some((l) => l.sellerIsPlayer);
if (stillListed) {
  await page.click('main button:has-text("Remove")');
  await wait(300);
  await flush();
  s = await save();
  pass('Listing can be removed', !s.market.listings.some((l) => l.sellerIsPlayer));
} else {
  s = await save();
  pass('Listing sold to a simulated buyer before removal', s.ledger.some((t) => t.type === 'market-sale'));
}

// ── 7. Grading ──
const toGrade = s.cards.find((c) => !c.grade);
await go(`#/card/${toGrade.uid}`);
await page.click('main button:has-text("Grade")');
await page.waitForSelector('text=Submit for grading');
await page.click('button:has-text("Express")');
await page.click('button:has-text("Submit · $150.00")');
await wait(600);
await flush();
s = await save();
pass('Grading submission created & fee charged', s.grading.length === 1 && s.ledger.some((t) => t.type === 'grading-fee' && t.amount === -150));
await shot('17-grading-pending');
// Fast-forward the processing period
await editSave((env) => { env.data.grading[0].readyAt = Date.now() - 1000; }, '/#/grading');
await page.waitForSelector('text=Grading');
await wait(800);
await page.click('main button:has-text("Reveal")');
await page.waitForSelector('text=Tap to open the box');
await page.click('text=Tap to open the box');
await wait(2400);
await shot('18-grade-reveal');
await page.click('button:has-text("Add to vault")');
await wait(400);
await flush();
s = await save();
const graded = s.cards.find((c) => c.uid === toGrade.uid);
pass('Grade applied to the original card', graded?.grade?.grade >= 1 && graded.grade.certId.startsWith('CVG-SIM-'), `grade=${graded?.grade?.grade}`);
await go(`#/card/${toGrade.uid}`);
await shot('19-graded-card');

// ── 8. Trading ──
await go('#/trading');
await shot('20-trading');
await go('#/trading/fair');
await wait(400);
s = await save();
const npc = s.npcs.find((n) => n.id === 'fair');
const npcCheap = [...npc.cards].sort((a, b) => a.templateId.localeCompare(b.templateId))[0];
// Select the NPC's first card in the grid and offer generous cash
await page.locator('[data-testid="npc-collection"] button').first().click();
await page.fill('input[placeholder="$0"] >> nth=0', '5000');
await wait(300);
await shot('21-trade-builder');
const accept = await page.isVisible('text=Will accept');
const tradesBefore = s.trades.length;
const totalBefore = s.cards.length + npc.cards.length;
await page.click('button:has-text("Propose trade")');
await page.click('[role="alertdialog"] button:has-text("Send offer")');
await wait(600);
await flush();
s = await save();
const npcAfter = s.npcs.find((n) => n.id === 'fair');
pass('NPC evaluation shown before trade', accept);
pass('Trade completed and recorded', s.trades.length === tradesBefore + 1);
pass('Trade conserved cards (no dupes/loss)', s.cards.length + npcAfter.cards.length === totalBefore, `${totalBefore} → ${s.cards.length + npcAfter.cards.length}`);
void npcCheap;

// ── 9. Every screen renders without overflow ──
const routes = ['#/home', '#/shop', '#/shop/flawless-vault', '#/rip', '#/collection', '#/market', '#/grading', '#/trading', '#/trading/shark', '#/sets', '#/sets/prizm-bk-24', '#/achievements', '#/profile', '#/stats', '#/ledger', '#/settings', '#/showcase', '#/wishlist', `#/template/${encodeURIComponent('optic-bk-23:201')}`, '#/card/does-not-exist', '#/nonsense'];
for (const r of routes) {
  await go(r);
  await wait(250);
  const ov = await overflow();
  const blank = await page.evaluate(() => document.querySelector('main')?.innerText.trim().length ?? 0);
  pass(`Route ${r} renders, no horizontal overflow`, ov <= 0 && blank > 0, `overflow=${ov}px`);
}
await go('#/stats');
await shot('22-stats');
await go('#/sets/prizm-bk-24');
await shot('23-set-detail');
await go('#/achievements');
await shot('24-achievements');
await go('#/settings');
await shot('25-settings');
await go('#/home');
await page.click('[aria-label="More"]');
await wait(500);
await shot('26-more-menu');
await page.mouse.click(196, 40);
await wait(400);

// ── 10. Persistence across reload ──
await flush();
const pre = await save();
await page.reload();
await page.waitForSelector('text=Available balance');
const post = await save();
pass('Progress persists after reload', pre.cards.length === post.cards.length && pre.balance === post.balance && post.profile.username === 'QA Collector');

// ── 11. Premium pull showcase (grant funds via save edit) ──
await editSave((env) => { env.data.balance = 250000; env.data.xp = 999999; env.data.level = 50; }, '/#/home');
await page.waitForSelector('text=Available balance');
await go('#/shop/flawless-vault');
await page.click('button:has-text("Rip 1 now")');
await page.waitForSelector('text=Tap to tear open');
await page.click('[aria-label="Tap to open pack"]');
await wait(1400);
for (let i = 0; i < 3; i++) {
  await page.click('[aria-label="Reveal card"]');
  await wait(2800);
  if (i === 2) await shot('27-premium-hit');
  const keep = page.locator('button:has-text("Keep")');
  if (await keep.count()) await keep.click();
  await wait(300);
}
await page.waitForSelector('text=Pack value');
await shot('28-premium-summary');
await page.click('[aria-label="Close"]');
await flush();
s = await save();
pass('Elite pack contains a guaranteed autograph', s.cards.some((c) => ['auto', 'patch', 'oneofone'].includes(c.parallel) && c.templateId.startsWith('flawless')));

// ── 11b. Real card & pack photos ──
{
  s = await save();
  const target = s.cards[0];
  await go(`#/card/${target.uid}`);
  await page.setInputFiles('main input[type="file"]', 'public/images/players/lebron.jpg');
  await page.waitForSelector('text=Real photo added', { timeout: 10000 });
  await wait(400);
  const shown = await page.evaluate(() => [...document.querySelectorAll('main .tc img')].some((i) => i.getAttribute('src')?.startsWith('data:image/jpeg')));
  pass('Real card photo replaces the illustrated card', shown);
  await shot('29-real-card-photo');
  await go('#/shop/optic-bk-pack');
  await page.setInputFiles('main input[type="file"]', 'public/images/splash-1179x2556.png');
  await page.waitForSelector('text=Real photo added', { timeout: 10000 });
  await wait(300);
  const packShown = await page.evaluate(() => [...document.querySelectorAll('main [role="img"]')].some((d) => (d.getAttribute('style') || '').includes('data:image/jpeg')));
  pass('Real pack photo replaces the illustrated wrapper', packShown);
  await page.reload();
  await page.waitForSelector('text=Pack Odds');
  await wait(800);
  const persisted = await page.evaluate(() => [...document.querySelectorAll('main [role="img"]')].some((d) => (d.getAttribute('style') || '').includes('data:image/jpeg')));
  pass('Real photos persist after reload (IndexedDB)', persisted);
  await page.click('button:has-text("Rip 1 now")');
  await page.waitForSelector('text=Tap to tear open');
  await page.click('[aria-label="Tap to open pack"]');
  await wait(1400);
  await page.click('text=Skip to results');
  await page.waitForSelector('text=Pack value');
  pass('Real pack photo still tears open', true);
  await page.click('[aria-label="Close"]');
  await wait(300);
}

// ── 12. Corrupt / unknown data does not crash ──
await editSave((env) => { env.data.cards.push({ uid: 'ghost', templateId: 'retired-set:999', parallel: 'base', serial: null, quality: 90 }); }, '/#/home');
await page.waitForSelector('text=Available balance');
await go('#/collection');
pass('Unknown card in save is quarantined, app still renders', (await page.isVisible('text=Collection Vault')) && !(await page.isVisible('text=Something went wrong')));
await editSaveRaw('{not json');
await wait(800);
const recovered = await page.evaluate(() => document.body.innerText.includes('Available balance') || document.body.innerText.includes('CARDVAULT'));
pass('Corrupt save falls back to backup or fresh start without crashing', recovered);

// ── 13. Manifest & service worker ──
const manifest = await (await page.request.get(BASE + '/manifest.json')).json();
pass('Manifest valid', manifest.display === 'standalone' && manifest.icons.some((i) => i.sizes === '512x512') && manifest.start_url === '/');
for (const icon of manifest.icons) {
  const r = await page.request.get(BASE + icon.src);
  pass(`Icon ${icon.src} served`, r.ok() && r.headers()['content-type'].includes('png'));
}
const swReady = await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return false;
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
  return !!reg;
});
pass('Service worker registered', swReady);
await wait(1500);
await context.setOffline(true);
await page.reload();
await wait(1200);
const offlineOk = await page.evaluate(() => document.body.innerText.includes('CARDVAULT') || document.body.innerText.includes('Available balance'));
pass('App loads offline from the service worker cache', offlineOk);
await context.setOffline(false);

// ── Summary ──
const relevantErrors = errors.filter((e) => !e.includes('net::ERR_INTERNET_DISCONNECTED') && !e.includes('Failed to load resource'));
pass('No runtime errors in console', relevantErrors.length === 0, relevantErrors.slice(0, 5).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
