# CARDVAULT

A premium sports card collecting simulator built as an installable Progressive Web App.
Rip packs, chase one-of-ones, grade your best pulls, trade with NPC collectors and build a vault worth bragging about.
It runs on your iPhone like a native game and works offline.

Everything runs in the browser: no server, database, API key or subscription is needed.

> All currency, packs, NPC collectors, marketplace activity and grades are simulated. Card designs are illustrative.
> Player photos are freely licensed images from Wikimedia Commons. Team, league and brand logos are trademarks of their owners,
> used for identification only (see **Credits** below). CARDVAULT is not
> affiliated with or endorsed by any league, players association, card manufacturer or grading company.

---

## Features

- **Pack Shop**: 25 packs across Basketball, Football, Baseball, Hockey, Premium, Budget and Special releases. Every pack shows its exact odds, chase cards and estimated average value. One special release is featured (10% off) each week.
- **Pack opening**: a full-screen rip. You tear the wrapper, cards come out one at a time, and big hits build suspense first. Reveals scale with rarity: holo flash, golden light burst for gold parallels, a charged reveal for autographs, and a cinematic sequence for 1/1s. Every card can be inspected, kept or quick-sold.
- **Card catalog**: 159 cards across 18 real product lines (Prizm, Select, Optic, Donruss, National Treasures, Flawless, Topps Chrome, Bowman Chrome, Heritage, Finest, Young Guns, Upper Deck Series 1, The Cup), with 11 parallels per card: Base, Silver, Holo, Red, Purple, Green, Black, Gold, Autograph, Patch Auto and One of One. Serial numbers never exceed their print run.
- **Collection Vault**: grid and list views, search, sorting, and filters for sport, team, manufacturer, year, set, rarity, rookies, graded/raw and value range. Duplicate detection with bulk quick-sell, favorites, and protection from accidental selling.
- **Card detail**: interactive tilt and foil, value, cost basis, P/L, a 7-day price history chart, condition, grading, and the card's acquisition history.
- **Marketplace**: simulated NPC sellers and buyers. Featured, trending, newest and "Vault Exclusive" listings (level 10+). List your own cards at any price; buyers act on market ticks.
- **Grading**: CardVault Grading (simulated) with Economy, Standard and Express tiers, slab reveal animation, subgrades and clearly simulated cert IDs (`CVG-SIM-…`).
- **Trading**: 7 NPC collectors with distinct personalities, sports, favorite players, budgets and haggling styles. Build multi-card and cash offers with a live interest meter, and receive incoming offers.
- **Progression**: XP, 50 levels with titles, unlocks and level rewards; 26 achievements; set checklists with completion rewards; daily login streaks and 3 daily challenges.
- **Statistics**: collection value and cost basis charts, spending history, value by sport, best pull, most collected player and an acquisition timeline. A full transaction ledger records every dollar.
- **Showcase and wishlist**: a nine-card personal display case and a wishlist that flags cards when they appear on the market.
- **Saves**: automatic versioned saves with validation, migration, rolling backup, export/import and a two-step reset.
- **PWA**: installs to the iPhone home screen, runs full-screen, works offline, has launch screens for current iPhones, and offers optional sound effects with a mute switch.

---

## 1. Install dependencies

Requires **Node.js 18+** (20 or 22 recommended).

```bash
cd cardvault
```

```bash
npm install
```

## 2. Run locally

```bash
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). To try it on your phone, run `npm run dev -- --host` and open the "Network" URL on your iPhone (same Wi-Fi).

## 3. Build for production

```bash
npm run build
```

The deployable site is written to `dist/`. Preview the production build (including the service worker) with:

```bash
npm run preview
```

### Tests

```bash
npm test
```

The 34 unit tests cover the economy, odds accuracy (a Monte Carlo check against the advertised values), serial limits, grading, trades, progression and saves.

The end-to-end play-through drives the real app at iPhone 15 Pro size with Playwright. Start `npm run preview` first, then run:

```bash
node tests/e2e/play-through.mjs
```

## 4. Deploy with GitHub + Vercel

1. Push this repository to GitHub.
2. Go to https://vercel.com, click **Add New… → Project** and import the repository.
3. **Root Directory:** set it to `cardvault` (the folder that contains `package.json`). If CARDVAULT is the root of its own repository, leave the default.
4. Framework preset: **Vite** (auto-detected). Build command `npm run build`, output directory `dist` (already set in `vercel.json`).
5. Click **Deploy**. Every later push to your main branch redeploys automatically.

No environment variables are required.

## 5. Add it to your iPhone home screen

1. Open your Vercel URL in **Safari** on the iPhone.
2. Tap the **Share** button (square with an arrow).
3. Tap **Add to Home Screen**, then **Add**.
4. Launch **CardVault** from the home screen. It opens full-screen with its own icon and launch screen, and after the first load it works offline.

Progress saved in the home-screen app is separate from progress in a Safari tab. Use backup/restore to move a vault between them.

## 6. Reset game progress

In the app, go to **Home → menu (grid icon) → Settings → Reset game**. You'll be asked to confirm twice. A safety copy of the old save is kept in browser storage under `cardvault.save.backup.pre-reset`.

## 7. Back up and restore a save

- **Back up:** Settings → **Download backup file** (saves a `.json` file to Files or iCloud Drive) or **Copy save to clipboard** (paste it into Notes).
- **Restore:** Settings → **Restore from backup**, then pick the file or paste the save text. You can also restore from the welcome screen (**Restore a saved vault**) on a fresh install.

Saves are stored in `localStorage` (`cardvault.save`). The game also keeps an automatic rolling backup (`cardvault.save.backup`). If the main save is ever unreadable, it restores the backup and keeps the damaged copy aside rather than deleting it.

## 8. Add more cards, sets and packs

All game data lives in `src/data/`:

| File | What it holds |
| --- | --- |
| `src/data/players/teams.ts` | Teams (name, abbreviation, colors) |
| `src/data/players/index.ts` | Players (sport, team, position, jersey number, legend flag) |
| `src/data/sets/index.ts` | Sets (brand, year, design, parallel names, print runs, rewards) and each set's checklist |
| `src/data/packs/index.ts` | Packs (price, sets, slots, odds, unlock level, colors) |
| `src/data/achievements.ts`, `src/data/challenges.ts`, `src/data/npcs.ts` | Achievements, daily challenges, NPC collectors |

**Add a card:** add a row to a set's checklist in `src/data/sets/index.ts`:

```ts
['playerId', 'cardNumber', isRookie, baseValue, optionalTeamId, 'optional description'],
```

**Add a player:** add them to `src/data/players/index.ts` (and their team to `teams.ts` if it's new).

**Add a set:** add an entry to `SETS` (pick one of the existing `design` styles) and a matching checklist in `CHECKLISTS`.

**Add a pack:** add an entry to `PACKS` in `src/data/packs/index.ts`. A pack is a list of slots; each slot has a card count and an odds table:

```ts
{
  id: 'my-pack', name: 'My Hobby Pack', brand: 'Prizm', sport: 'NBA', tier: 'Hobby',
  categories: ['Basketball'], price: 750, setIds: ['prizm-bk-24'], unlockLevel: 3,
  colors: ['#0c0d10', '#c9ced6', '#d6463f'], description: '…',
  slots: [
    slot(7, 'Base & Parallels', ODDS.hobby),
    slot(1, 'Numbered', ODDS.numberedHit),
    slot(1, 'Hit', ODDS.premiumHit),
  ],
}
```

**Real card & pack photos:** to show the actual cards and packs, use images you own or have rights to (for example, photos of your own cards):

- **In the app:** open any card (or a pack in the shop) and tap **Add real card photo** / **Add real pack photo**. On iPhone this opens the camera or photo library. The photo is cropped to card (5:7) or pack (2:3) shape and saved on that device (IndexedDB). Manage them in Settings → Real Card & Pack Photos.
- **Built into the app for everyone:** drop files into `src/assets/cards/` named `<setId>_<cardNumber>.jpg` (all parallels) or `<setId>_<cardNumber>_<parallel>.jpg` (one parallel), e.g. `prizm-bk-24_1_silver.jpg`, and into `src/assets/packs/` named `<packId>.png`, e.g. `prizm-bk-hobby.png`. Rebuild and they're bundled and cached for offline play.

A real image always wins over the illustrated design; graded slabs, foil shine and the pack-tear animation still work on top of it.

**Card images:** every card always renders, with these layers of fallback (after real photos):
1. Optional `image` URL on a card (checklist row). Use only images you own or are licensed to use.
2. A bundled player photo (`public/images/players/<playerId>.jpg`, listed in `src/data/players/photos.json`).
3. The official team logo (then illustrated jersey art if no logo exists).

To refresh or add player photos from Wikimedia Commons (freely licensed only; attribution is recorded automatically):

```bash
pip install pillow
```

```bash
python3 scripts/fetch-player-photos.py
```

Cards are built around a cut-out of the player (background removed), like real modern cards. After adding or refreshing photos, regenerate the cut-outs:

```bash
pip install "rembg[cpu]"
```

```bash
python3 scripts/make-cutouts.py
```

Team, league and brand logos are bundled in `public/images/logos` (map: `src/data/logos.json`). To refresh them:

```bash
python3 scripts/fetch-logos.py
```

Add new players to the `PLAYERS` map at the top of the photo script first. Pass player ids to refetch specific players, for example `python3 scripts/fetch-player-photos.py lebron doncic`.

## 9. Adjust odds and the economy

- **Economy:** `src/config/gameConfig.ts` holds every tunable number: starting balance, quick-sell rate, marketplace fee and buyer premium, market tick speed and price fluctuation, NPC listing prices, grading fees and turnaround times, grade value multipliers, XP rewards, level curve and rewards, daily rewards, and whether balances may go negative.
- **Card values:** the `baseValue` in each checklist row (raw, Near Mint, base parallel). Parallel multipliers and default print runs are in `src/data/cards/parallels.ts`.
- **Pack odds:** the shared odds tables (`ODDS.retail`, `ODDS.standard`, `ODDS.hobby`, `ODDS.numberedHit`, `ODDS.premiumHit`, `ODDS.autoHit`, `ODDS.luxury`, `ODDS.rookieChase`) and each pack's slots in `src/data/packs/index.ts`. Weights are relative; the shop computes the displayed percentages from these same tables, so advertised odds always match the generator.

After changing odds or values, run `npm test`. The economy test checks that every pack returns 65–95% of its price on average, so packs stay exciting without printing free money.

---

## Project structure

```
cardvault/
  public/            manifest.json, icons/, images/ (launch screens, player photos)
  scripts/           generate-icons.mjs, fetch-player-photos.py
  src/
    components/      cards/ (card art, foil, slabs), common/, navigation/, modals/, packs/
    config/          gameConfig.ts (economy)
    data/            cards/, packs/, players/, sets/, achievements, challenges, npcs
    features/        one folder per screen (dashboard, shop, pack-opening, collection, marketplace, grading, trading, sets, progression, stats, settings, onboarding)
    hooks/           useGame, useRoute (hash router)
    lib/             seeded RNG, formatting, sound, time
    services/        game logic: pack generator, pricing, marketplace, grading, trading, progression, daily, persistence
    store/           zustand store, UI store, action API
    styles/          Tailwind + foil effects
    types/
  tests/             unit tests (vitest) and e2e/ play-through (Playwright)
  vercel.json, vite.config.ts, tailwind.config.js
```

## Credits

Team and league logos come from ESPN's public logo CDN; the Topps and Upper Deck logos come from Wikimedia Commons (public-domain text logos). Panini and Bowman product names are rendered as wordmarks. All logos and product names are trademarks of their respective owners and are used here for identification in a non-commercial fan game.

Player photos are from Wikimedia Commons under CC BY, CC BY-SA, CC0 or public-domain terms. Each photo's author, license and source link are listed in the app (**Settings → Credits**) and in `src/data/players/photos.json`. The photos were cropped and resized for the card frames. Using real players' likenesses and league/team/brand logos in a public or commercial product may raise right-of-publicity and trademark issues; this project is intended as a personal, non-commercial fan game.
