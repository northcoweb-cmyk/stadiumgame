# Sightline — see your seat before you buy

A mobile-first ticket marketplace built around the original **3D venue ticketing
component** (`venue-ticketing.tsx`). Real upcoming events in the DC / Maryland /
Northern Virginia region, venue-specific 3D seat maps, individual seat
selection, view-from-seat previews, all-in pricing, a demo checkout, and
digital (demo) tickets — all running locally with **no API keys, accounts,
backend or paid services**.

> **Demonstration marketplace.** Event listings are real and sourced. Ticket
> inventory, prices, other buyers and checkout are **simulated**. No payment is
> taken, and tickets issued here are marked **DEMO / NOT VALID FOR ENTRY**.
> 3D venue models are **approximations**, not architectural replicas.

---

## Quick start

Requires Node.js 18.18+ (tested on Node 22).

```bash
npm install
```

```bash
npm run dev
```

Open the URL Vite prints (default http://localhost:5173).

```bash
npm run build
```

```bash
npm run preview
```

`npm run build` type-checks (`tsc -b`) and writes a static site to `dist/`.

### Tests

```bash
npm test
```

Runs 39 unit tests (Vitest): geometry builds for every venue/configuration,
pricing math, holds, limits, expiry, duplicate-seat prevention, transactional
checkout and search.

```bash
npm run preview & npm run test:e2e
```

Runs the Playwright end-to-end smoke test (needs Playwright + Chromium
installed: `npx playwright install chromium`). It walks the full flow on an
iPhone 15 viewport — search, filters, event page, 3D seat map, best available,
seat view, section compare, cart, checkout validation, purchase, ticket PDF,
persistence after reload — then renders every venue type and checks for
console errors. Screenshots land in `test-results/`.

---

## Opening it on an iPhone

**Same Wi-Fi (quickest):**

```bash
npm run dev -- --host
```

Vite prints a `Network:` URL such as `http://192.168.1.20:5173`. Open it in
Safari on the iPhone.

**Hosted (recommended — enables "Add to Home Screen" as an app):** the build is
a fully static site using hash routing, so it works on any static host or
sub-folder with no server configuration:

- **Netlify Drop:** run `npm run build`, then drag the `dist/` folder onto https://app.netlify.com/drop.
- **Vercel / Cloudflare Pages:** build command `npm run build`, output directory `dist`.
- **GitHub Pages:** publish the contents of `dist/` (relative asset paths are already configured).

Then in Safari tap **Share → Add to Home Screen**. The PWA manifest, icons and
service worker give it a full-screen, offline-capable app shell. The layout
supports the 390/393 px iPhone 15 viewport, safe-area insets (notch / home
indicator) and touch gestures on the 3D map (one finger orbit, pinch zoom,
two-finger pan, tap a section to fly in, tap a seat to select).

---

## What works

| Area | Details |
|---|---|
| **Home** | Featured event, "coming up", trending, recommended (from your views/favorites), concerts, sports, comedy & theater, popular venues, recently viewed, global search. |
| **Explore** | Categories (Concerts, NFL, NBA, NHL, MLB, College Football, College Basketball, Soccer, Wrestling, UFC, Comedy, Theater, Festivals, Other), filters for date (presets + custom range), city, venue, starting price, availability; sort; grid/list; honest empty states. |
| **Search** | Autocomplete across events, performers/teams, venues (incl. former names like "Verizon Center"), and cities; keyboard navigation; results page. |
| **Event pages** | Performer/teams, category, date, time (or "Time TBA" when unverified), venue + address, licensed photo or typographic poster, description, live 3D overview, price-level table with availability, all-in example price, sources + verification status + last-checked date, official info and official ticket links, favorite/share, sticky mobile buy bar. |
| **3D seat map** | The original canvas renderer and camera (orbit / zoom / pan / fly-to-section / 2D top view / reset), every seat individually selectable, tier filters, quantity + **Best available**, hold timer, seat tooltip (section/row/seat/price/all-in/status), legend (Available, VIP, Premium, Selected, Held, Unavailable), section jump menu (accessible alternative), keyboard orbit/zoom, simulated demand (toggle in Account), GA zones (tap to add an admission). |
| **View from seat** | Full-screen first-person render from the seat's eye position toward the playing surface or stage; drag to look around, pinch/scroll zoom; distance (ft), elevation, facing, position; step to row in front/behind, seat left/right, or between your selected seats; select/remove from the viewer. Labelled **"3D seating visualization — not a photograph"**. General venue photos are shown separately and labelled as **not** from that seat. |
| **Compare sections** | Up to three sections side by side: seat-view render from a representative seat, price, distance, seats left. |
| **Cart & checkout** | Holds per event (10 min, shared expiry so adding seats doesn't extend it), remove seats, change seats, itemised fees (service %, facility per ticket, order fee) and estimated tax shown **before** confirming, demo checkout with name validation and explicit demo acknowledgement — no card fields. |
| **Digital tickets** | Order confirmation, My Tickets (upcoming/past), ticket detail, **Download PDF** (jsPDF), **Save to device** (PNG via Web Share or download). Each ticket shows event, date, venue, section, row, seat, price, order number, ticket ID and status, with a decorative QR-*style* pattern that is deliberately not a valid code and is stamped DEMO / NOT VALID. |
| **Account** | Display name, email, home city, preferences, order history, favorite events & venues, clear-all-data. Everything persists in `localStorage`. |
| **PWA** | Manifest, icons, apple-touch-icon, service worker (offline app shell + cached assets). |

---

## Venues & 3D models

All geometry is built at runtime by the **original engine**, refactored into
`src/engine/` and extended. Venue data lives separately in
`src/data/venues.json` (generated by `scripts/gen-venues.mjs`).

| Layout type | Used for | What's modelled |
|---|---|---|
| `football` | Northwest Stadium, M&T Bank Stadium, MetLife Stadium | 120 × 53⅓ yd field, end zones, yard lines & hash marks, numbers, goalposts, benches; lower bowl, club ring with suite glass band, upper deck, press box, end-zone video boards. |
| `arena` · `hockey` | Capital One Arena (Capitals) | Original ice build: NHL rink markings, boards, glass, goals; glass seats, club level, upper level, center-hung board. |
| `arena` · `basketball` | Capital One Arena (Wizards, Georgetown), EagleBank Arena | Hardwood court with paint, 3-point lines, circles, hoops/backboards; courtside floor rows, scorer's table. |
| `arena` · `concert` | Capital One Arena, CFG Bank Arena, EagleBank Arena | End stage, LED screens, PA hangs, lighting truss, mix position, GA pit, reserved floor blocks with VIP rows, horseshoe bowl. |
| `arena` · `wrestling` | Capital One Arena (WWE) | Original wrestling build: ring, ropes, posts, ramp, stage, ringside & floor seating. |
| `arena` · `hall` | The Anthem | GA floor + two tiers of balconies around an end stage. |
| `baseball` | Nationals Park | 90 ft diamond, infield skin, mound, bases, foul lines & poles, warning track, outfield wall, batter's eye, dugouts, scoreboard; field level wrapping foul pole to foul pole, club level with suites, upper deck, outfield reserved. |
| `theater` | The National Theatre, Warner Theatre, DAR Constitution Hall | Proscenium stage, orchestra pit, boxes; curved orchestra, mezzanine and balcony fans. |
| `amphitheater` | Merriweather Post Pavilion, Jiffy Lube Live | Stage house, covered pavilion fan (roof as outline), sloped GA lawn. |

Each venue record contains: ID, official name, former names, address, city,
state, country, category, approximate capacity (marked unverified), seating
configurations, section scheme, seat numbering convention, reference seating
plan link, 3D model configuration, model accuracy flag (`approximation`) and
sources. **Seat counts are a scaled representation** (≈2k–16k modelled seats
per venue) chosen for smooth rendering on phones; section numbering follows each
venue's published level scheme but boundaries are simplified.

Adding a venue: add an entry in `scripts/gen-venues.mjs` with one or more
`layouts` (`{ type, cfg }`), run `node scripts/gen-venues.mjs`. Adding a new
venue *type*: create a builder in `src/engine/layouts/` and register it in
`src/engine/build.ts`.

---

## Event data

`src/data/events.json` (generated by `scripts/gen-events.mjs`) holds **42 real
events** from Dec 1, 2026 to Jul 22, 2027: Capitals, Wizards, Georgetown,
Commanders, Ravens, Army–Navy, Nationals Opening Day, WWE, Pentatonix,
Trans-Siberian Orchestra, Gracie Abrams, Def Leppard & Goo Goo Dolls, Fantasia
& Anthony Hamilton, Riley Green, Trixie Mattel NYE, Wild 'N Out, Jeff Dunham,
Morgan Jay, Hamilton, Dancing with the Stars Live, and one clearly-labelled
unconfirmed listing. Every event carries: verified name, performers, date,
start time (or `null` → "Time TBA" when no source gave one), venue, category,
official information URL, official ticket source URL, source list, verification
status (`official` / `press` / `listed`) and `checkedOn` date. See
**DATA_SOURCES.md** for the full table.

How it was verified, and limits: events were checked on **2026-12-01** using
web search results that quote the official team/league/venue/promoter pages or
press coverage. Direct page fetches were blocked by the build environment's
network policy, so the verification relied on those indexed excerpts. Where
sources disagreed (e.g. Capitals vs. Blue Jackets listed at 7 PM and 8 PM) the
conflict is noted on the event. Categories with no verifiable events (UFC,
soccer, festivals) are intentionally empty rather than padded with guesses.
Schedules change; re-verify before relying on a date.

---

## Inventory, pricing & checkout (simulated)

- **Inventory** (`src/services/inventory.ts`): every modelled seat is a ticket
  record — `ticketId` (`<eventId>::<section>-<row>-<seat>`), event, venue,
  section, row, seat, category, price, currency, status
  (`available`/`held`/`sold`), inventory source, last verification timestamp.
  A deterministic per-event baseline marks some seats sold or held by other
  buyers; holds and purchases are persisted per event in `localStorage`.
- **Transactional checkout**: all mutations go through a single lock (Web Locks
  API across tabs, in-page queue fallback) and re-read storage before writing.
  A purchase validates every seat (exists, not sold, held by you, hold not
  expired, positive price, no duplicates, ≤ 8 per event) and that the
  recomputed total matches what you saw — then commits all seats or none.
  The same seat can never be sold twice.
- **Pricing** (`src/services/pricing.ts`, integer cents): per-seat price from
  configurable tiers (VIP, premium, club, floor, GA, standard) × event demand
  scale × front-row premium × row decay. Service fee 15 % per ticket, facility
  fee $3.00 per ticket, order fee $3.50, estimated tax at configurable demo
  rates by venue state. **These are demonstration prices, not real face
  values.**
- **Future integration**: `InventoryProvider` in `inventory.ts` is the seam for
  an authorised ticket supplier. The UI only consumes status arrays, prices and
  hold/purchase results, so a real provider can replace the local one without
  touching the 3D component.

---

## Images

Photos are from **Wikimedia Commons** under CC BY / CC BY-SA / CC0 / public
domain licenses, credited in-app (About → Photo credits) and in
**IMAGE_ATTRIBUTION.md**. Event cards only use a performer photo for that
performer, or a photo of the actual venue; captions flag photos from a
different occasion (e.g. the 2024 Army–Navy Game). No AI-generated images are
used. Where no verified photo is bundled, a typographic poster is shown.

Limitation: Wikimedia rate-limited the build environment, so only some of the
selected photos could be downloaded. The full list of chosen files (venues,
performers, games) is in `scripts/fetch-images.mjs`; run
`node scripts/fetch-images.mjs` with internet access to download the rest,
then `npm run docs` to refresh the attribution file. The app picks them up
automatically.

---

## Project structure

```
TICKET-MARKETPLACE/
├─ components.json            shadcn config (aliases: @/components, @/components/ui, @/lib/utils)
├─ src/
│  ├─ components/ui/venue-ticketing.tsx       ← improved original 3D component
│  ├─ components/ui/venue-ticketing.demo.tsx  minimal usage example
│  ├─ components/site/        header/nav, cards, search, seat viewer, compare, tickets, QR-style pattern
│  ├─ engine/core.ts          geometry core (original rounded-rect bowl + generic paths, seats, GA)
│  ├─ engine/renderer.ts      original camera + canvas renderer (+ status, GA, LOD, seat view)
│  ├─ engine/layouts/         football, arena (hockey/basketball/concert/wrestling/hall), baseball, theater/amphitheater
│  ├─ engine/build.ts         venue model factory + cache
│  ├─ data/                   events.json, venues.json, images.json
│  ├─ services/               catalog (event & venue DB, search), inventory, pricing, store (cart/account/orders), ticketExport
│  └─ pages/                  Home, Explore, Event, Seats, Cart, Checkout, Order, Tickets, Account, Search, Venues, About
├─ public/                    images, icons, manifest, service worker
├─ tests/                     Vitest unit tests
├─ e2e/smoke.cjs              Playwright end-to-end smoke test
└─ scripts/                   data generators, image fetcher, docs generator, icon renderer
```

### Why `components/ui`?

The project follows the shadcn/ui convention (`components.json`): reusable,
app-agnostic UI primitives live in `src/components/ui`, so the shadcn CLI
(`npx shadcn@latest add …`) and copy-paste components resolve the same
`@/components/ui` and `@/lib/utils` (`cn`) imports. App-specific composites live
in `src/components/site`.

Stack: React 18, TypeScript, Vite 5, Tailwind CSS 3, Framer Motion, Lucide
icons, jsPDF, the custom canvas 3D renderer (no WebGL/three.js dependency).

---

## What was tested

- `npm install`, `npm run dev`, `npm run build` (succeeds, type-checked), `npm test` (39/39 pass).
- End-to-end smoke test on an emulated iPhone 15 (Chromium): all checks pass with
  no console errors, no horizontal overflow on key pages; desktop 1440 px pass.
- Every venue configuration was rendered and visually reviewed.

Not tested (not connected): real ticket inventory, real payments, ticket
validity/entry scanning, and real-device Safari (only Chromium emulation).

## Known limitations

- 3D models are approximations; seat counts are scaled; sight-line previews
  don't model rails, overhang shadows or obstructions precisely.
- Canvas 2D rendering of the largest stadiums is heavier on older phones; the
  map drops to a lighter level of detail while you orbit and restores full
  detail when you stop.
- Data is a snapshot from 2026-12-01; past events hide automatically.
- Data stays on one device (no sync); clearing browser data removes tickets.
