# LUXE VAULT

A mobile-first luxury watch collecting game, built as an installable Progressive Web App and designed around the iPhone 15 (390 × 844 CSS px, portrait).

Buy mystery boxes, unseal real watch references, build a collection, trade with NPC collectors, follow a simulated market, display your best pieces in a private showroom and climb ten collector ranks.

All money in the game is fictional. Prices are researched estimates plus a simulation, never live data.

---

## Quick start

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the printed `Local:` URL. To play on your iPhone over Wi‑Fi, open the `Network:` URL (same Wi‑Fi network) in Safari.

### Production build

```bash
npm run build
npm run preview
```

`npm run build` type-checks the project, bundles it into `dist/` and generates `dist/sw.js` (the offline service worker that precaches the app and every bundled photograph).

### Tests

```bash
npm test            # unit + data integrity tests (Vitest)
npm run test:e2e    # optional: headless iPhone-15 smoke test (needs Playwright + a build)
```

The data tests check that:
- every watch has full identifying information and the rarity matches its value band;
- every box's odds sum to 100 %, reference real watches of the declared rarity, and that a 200,000-roll Monte Carlo simulation matches the displayed odds;
- each box's expected value sits below its price (a 5–25 % house edge);
- every bundled photo exists, is compressed and has author, licence and source recorded.

The game tests cover new game state, opening boxes, insufficient funds, selling, listings, NPC buyers, negotiation, trades, showroom upgrades and daily rewards.

---

## Installing on iPhone (Add to Home Screen)

Service workers need HTTPS, or `localhost` on the device itself, so the offline install works best from a hosted copy:

1. Run `npm run build`. Upload the `dist/` folder to any static HTTPS host. For example, drag `dist/` onto Netlify Drop (app.netlify.com/drop), or use GitHub Pages, Cloudflare Pages or Vercel. The build uses relative paths, so it works from any sub-folder.
2. On the iPhone, open the URL in **Safari**.
3. Tap **Share** → **Add to Home Screen** → **Add**.
4. Launch **Luxe Vault** from the home screen. It opens full screen with no Safari interface.
5. After the first successful load, the game and its photos are cached and it **works offline**.

For quick testing over Wi‑Fi you can open `npm run dev`'s Network URL in Safari and play right away. Over plain `http://` on a LAN address, iOS won't enable offline caching, but saving still works.

Progress is saved automatically to the device (`localStorage`, key `luxe-vault-save-v1`). It survives refreshes and app restarts. Removing the home-screen app or clearing Safari website data erases it.

---

## Project layout

```
LUXE-VAULT/
├─ index.html                 iOS/PWA meta tags, launch images
├─ sw-template.js             service worker template (precache list injected at build)
├─ vite.config.ts             Vite + plugin that generates dist/sw.js
├─ public/
│  ├─ manifest.webmanifest    PWA manifest (standalone, portrait, icons)
│  ├─ icons/                  app icons, apple-touch-icon, iPhone launch images
│  └─ watches/<brand>/        bundled photographs (.webp + .thumb.webp)
├─ src/
│  ├─ data/
│  │  ├─ watches.json         the watch catalog (specs, retail, reference values)
│  │  ├─ image-manifest.json  photo source, author, licence, verification per watch
│  │  ├─ economy.json         ALL tunables: boxes & drop rates, rarities, market, ranks,
│  │  │                       achievements, daily challenges, showroom levels
│  │  └─ npcs.json            NPC collectors (budgets, personalities, favourite brands)
│  ├─ lib/                    game logic (store, actions, market sim, box odds, progression)
│  ├─ components/             UI building blocks (sheet, charts, box art, watch image…)
│  └─ screens/                Home, Boxes, BoxOpening, Collection, WatchDetail, Market, Vault
├─ scripts/
│  ├─ commons_discover.py     searches Wikimedia Commons for candidate photos
│  ├─ commons_fetch.py        downloads the selected photos
│  ├─ process_images.py       crops/compresses photos to WebP and writes the manifest
│  ├─ make_icons.py           generates app icons and launch images
│  ├─ tune_boxes.py           optional helper to rebalance box odds (prints EV)
│  └─ e2e-smoke.mjs           Playwright smoke test at iPhone 15 size
├─ dist/                      prebuilt production app (upload this folder to any HTTPS host)
└─ tests/                     Vitest suites
```

## Tuning the economy

Everything is in `src/data/economy.json`:

- `boxes[].drops`: each tier has a `rarity`, a `chance` (in percent; the tiers of a box must sum to 100) and the list of watch ids in that tier. A watch's displayed probability is `chance ÷ number of watches in the tier`, which is exactly how the roll works (`src/lib/boxes.ts`). Run `npm test` after editing to confirm the odds and EV are still valid.
- `instantSellRate`: dealer buy-back rate (default 90 % of the simulated price).
- `market`: tick length, volatility per rarity, mean reversion, NPC listing count, sale probability model.
- `ranks`, `achievements`, `dailyChallenges`, `showroom`, `dailyAllowance`, `stipend`.

## Why some boxes contain inexpensive watches

The cheapest luxury watches cost thousands of dollars, but the Starter box costs $250. A box that always paid out a $3,000 watch would make the economy meaningless. So, as in case-opening games, the low tiers are filled with real, affordable "entry" pieces (Casio, Seiko, Orient, Citizen, Tissot, Hamilton…), and each box has a small chance at a genuine luxury reference. Every box's expected value sits a little below its price; see the odds sheet in the game.

## Prices

Each watch carries three separate numbers:

| Field | Meaning |
|---|---|
| `retailPrice` | Approximate manufacturer list price (USD) where known. `null` for discontinued or vintage references. |
| `marketValue` | Estimated real-world secondary-market reference value (USD), with `priceDate` and `priceConfidence`. |
| simulated price | The in-game price that moves every market tick. It random-walks around `marketValue` and never overwrites it. |

Reference values are approximate estimates from publicly reported pre-owned prices. They are not appraisals and not live.

## Photographs

**Status: 67 of 80 catalog references have a bundled, verified photograph** (50 reference-verified, 17 model-verified). The 13 without one show a labelled placeholder:

- Rolex Sky-Dweller (326934)
- Patek Philippe Nautilus (5711/1A-010)
- Patek Philippe Nautilus (5811/1G-001)
- Patek Philippe Aquanaut (5167A-001)
- Patek Philippe Aquanaut Travel Time (5164A-001)
- Audemars Piguet Royal Oak Selfwinding (15500ST)
- Audemars Piguet Royal Oak Selfwinding (15510ST)
- Omega Seamaster Aqua Terra (231.10.42.21.03.003)
- Cartier Ballon Bleu de Cartier (WSBB0025)
- Richard Mille RM 011 Felipe Massa (RM 011)
- Richard Mille RM 035 Rafael Nadal (RM 035)
- Richard Mille RM 055 Bubba Watson (RM 055)
- Hublot Big Bang (301.SX.1170.RX)


- All bundled photographs come from **Wikimedia Commons** under free licences (CC0, public domain, CC BY, CC BY-SA). Each one's author, licence and source page are recorded in `src/data/image-manifest.json` and shown in the game (watch page and **Vault → Profile → Photo credits**).
- Photos were resized and cropped to square WebP for the game. For CC BY-SA images, these adaptations are shared under the same licence.
- Each photo was checked by eye against its reference. Where the file title or description states the reference, the manifest says `verified-reference`. Where only the model is documented and the reference was identified visually, it says `verified-model`, with a note.
- Uploads that turned out to be replica adverts, homages, counterfeits, watermarked stock images, or "official" photos re-uploaded by third parties were **rejected**.
- If no trustworthy, freely licensed photo of a model could be found, the game shows a clearly labelled "Verified photograph not bundled" plate and the manifest marks it `missing`. It never shows a different watch in its place.

Brand and model names are used only to identify the real products. This fan-made game is not affiliated with or endorsed by any watch manufacturer.
