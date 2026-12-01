// End-to-end smoke test (Playwright, Chromium). Usage: node e2e/smoke.cjs [baseUrl] [shotDir]
const { chromium, devices } = require("playwright");
const base = process.argv[2] || "http://localhost:4173/";
const out = process.argv[3] || "test-results";
const fs = require("fs");
fs.mkdirSync(out, { recursive: true });
const errors = [];
const ok = (c, m) => { if (!c) { errors.push("ASSERT: " + m); console.log("✗", m); } else console.log("✓", m); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices["iPhone 15"] });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });
  const noOverflow = async (name) => {
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1] + 1, `${name}: no horizontal overflow (${w[0]} <= ${w[1]})`);
  };

  await p.goto(base);
  await p.waitForSelector('[data-testid="featured-event"]');
  await shot("01-home");
  await noOverflow("home");
  ok(await p.locator('[data-testid="bottom-nav"]').isVisible(), "bottom nav visible on mobile");

  // search autocomplete
  await p.goto(base + "#/search");
  await p.fill('[data-testid="search-input"]:visible', "capit");
  await p.waitForSelector('[data-testid="search-suggestions"]');
  ok((await p.locator('[data-testid="search-suggestions"] [role="option"]').count()) > 0, "autocomplete suggestions");
  await shot("02-search");
  await p.fill('[data-testid="search-input"]:visible', "zzzzqq");
  ok(await p.getByText("No matches").isVisible(), "search empty state");

  // explore + filters
  await p.goto(base + "#/explore?cat=nhl");
  await p.waitForSelector('[data-testid="results"]');
  const nhl = await p.locator('[data-testid="event-card"]').count();
  ok(nhl >= 5, `NHL filter shows ${nhl} events`);
  await noOverflow("explore");
  await shot("03-explore");
  await p.goto(base + "#/explore?cat=ufc");
  ok(await p.locator('[data-testid="empty-state"]').isVisible(), "UFC empty state");
  await p.goto(base + "#/explore?city=Baltimore%2C%20MD");
  await p.waitForSelector('[data-testid="results"]');
  ok((await p.locator('[data-testid="event-card"]').count()) >= 3, "city filter Baltimore");

  // event page
  await p.goto(base + "#/event/capitals-vs-oilers-2026-12-28");
  await p.waitForSelector('[data-testid="event-title"]');
  await p.waitForTimeout(600);
  await shot("04-event");
  await noOverflow("event");
  ok(await p.locator('[data-testid="tier-table"]').isVisible(), "tier table present");

  // seats
  await p.goto(base + "#/event/capitals-vs-oilers-2026-12-28/seats");
  await p.waitForSelector('[data-testid="seatmap-canvas"]');
  await p.waitForTimeout(1800);
  await shot("05-seats");
  await noOverflow("seats");
  // tap a section in the middle of the canvas then tap again for seat
  const box = await p.locator('[data-testid="seatmap-canvas"]').boundingBox();
  await p.locator('[data-testid="best-available"]').scrollIntoViewIfNeeded();
  await p.click('[data-testid="best-available"]');
  await p.waitForTimeout(1500);
  const selCount = await p.locator('[data-testid="selected-list"] > div').count();
  ok(selCount === 2, `best available selected ${selCount} seats`);
  ok(await p.locator('[data-testid="hold-timer"]').isVisible(), "hold timer visible");
  const mapTotal = await p.textContent('[data-testid="map-total"]');
  ok(/\$\d/.test(mapTotal || ""), "map total shows " + mapTotal);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  await shot("06-seats-selected");
  // seat viewer
  await p.click('[data-testid="seat-preview"]');
  await p.waitForSelector('[data-testid="seat-viewer"]');
  await p.waitForTimeout(500);
  await shot("07-seat-view");
  await p.click('[aria-label="Close seat view"]');
  // compare
  await p.click("text=Compare sections >> nth=-1");
  await p.waitForSelector('[data-testid="section-compare"]');
  await p.waitForTimeout(400);
  await shot("08-compare");
  await p.click('[aria-label="Close compare"]');
  // tap canvas to exercise hit testing
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await p.waitForTimeout(300);

  await p.locator('[data-testid="add-to-cart"]').scrollIntoViewIfNeeded();
  await p.click('[data-testid="add-to-cart"]');
  await p.waitForSelector('[data-testid="cart-line"]');
  ok((await p.textContent('[data-testid="cart-count"]')) === "2", "cart badge shows 2");
  await shot("09-cart");
  await noOverflow("cart");
  await p.click('[data-testid="go-checkout"]');
  await p.waitForSelector('[data-testid="demo-banner"]');
  // validation: no name
  await p.fill('[data-testid="co-name"]', "");
  await p.click('[data-testid="place-order"]');
  ok(await p.locator('[data-testid="checkout-error"]').isVisible(), "checkout validates name");
  await p.fill('[data-testid="co-name"]', "Test Buyer");
  await p.check('[data-testid="co-agree"]');
  await shot("10-checkout");
  await p.click('[data-testid="place-order"]');
  await p.waitForSelector('[data-testid="order-confirmed"]');
  await p.waitForTimeout(400);
  await shot("11-confirmation");
  ok((await p.locator('[data-testid="digital-ticket"]').count()) === 2, "2 digital tickets issued");

  // persistence across reload + My Tickets
  await p.goto(base + "#/tickets");
  await p.reload();
  await p.waitForSelector('[data-testid="digital-ticket"]');
  ok((await p.locator('[data-testid="digital-ticket"]').count()) === 2, "tickets persist after reload");
  await shot("12-tickets");
  await p.locator('[data-testid="digital-ticket"]').first().click();
  await p.waitForSelector('[data-testid="ticket-pdf"]');
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click('[data-testid="ticket-pdf"]')]);
  ok((await dl.suggestedFilename()).endsWith(".pdf"), "PDF download " + (await dl.suggestedFilename()));
  await shot("13-ticket");

  // sold seats cannot be re-bought: the 2 purchased seats are now status sold
  const sold = await p.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("sightline.inv.v1.capitals-vs-oilers"));
    return k ? Object.values(JSON.parse(localStorage.getItem(k)).sold).filter((v) => v > 0).length : 0;
  });
  ok(sold === 2, "inventory records 2 purchased seats");

  // account
  await p.goto(base + "#/account");
  await p.waitForSelector('[data-testid="order-history"]');
  ok((await p.textContent('[data-testid="account-name"]')).includes("Test Buyer"), "display name set from checkout");
  await shot("14-account");

  // other venue types render
  for (const [id, n] of [["commanders-vs-texans-2026-12-13", "15-football"], ["nationals-vs-phillies-2027-03-25", "16-baseball"], ["gracie-abrams-2027-03-04", "17-concert"], ["hamilton-national-theatre-2026-12-16", "18-theater"], ["riley-green-2027-07-22", "19-amphi"], ["wwe-raw-smackdown-2026-12-21", "20-wrestling"], ["trixie-mattel-nye-2026-12-31", "21-hall"], ["wizards-vs-knicks-2026-12-18", "22-basketball"]]) {
    await p.goto(base + `#/event/${id}/seats`);
    await p.waitForSelector('[data-testid="seatmap-canvas"]');
    await p.waitForTimeout(1700);
    await p.screenshot({ path: `${out}/${n}.png` });
  }
  // desktop pass
  const d = await b.newPage({ viewport: { width: 1440, height: 900 } });
  d.on("pageerror", (e) => errors.push("desktop pageerror: " + e.message));
  await d.goto(base);
  await d.waitForTimeout(800);
  await d.screenshot({ path: `${out}/30-desktop-home.png` });
  await d.goto(base + "#/event/commanders-vs-texans-2026-12-13/seats");
  await d.waitForTimeout(2200);
  // perf: time a frame redraw by orbiting
  const cv = await d.locator('[data-testid="seatmap-canvas"]').boundingBox();
  const t0 = Date.now();
  await d.mouse.move(cv.x + 300, cv.y + 300);
  await d.mouse.down();
  for (let i = 0; i < 20; i++) await d.mouse.move(cv.x + 300 + i * 8, cv.y + 300);
  await d.mouse.up();
  console.log("orbit drag 20 steps ms:", Date.now() - t0);
  await d.screenshot({ path: `${out}/31-desktop-seats.png` });
  await d.goto(base + "#/event/gracie-abrams-2027-03-04");
  await d.waitForTimeout(800);
  await d.screenshot({ path: `${out}/32-desktop-event.png`, fullPage: true });

  await b.close();
  console.log(errors.length ? "\nERRORS:\n" + errors.join("\n") : "\nNo errors.");
  process.exit(errors.length ? 1 : 0);
})();
