import { ECONOMY, WATCHES, WATCH_BY_ID, NPCS } from '../data/catalog';
import { hashString, mulberry32 } from './rng';
import type { GameState, NpcListing, Rarity } from './types';

/**
 * Simulated in-game market. Each watch has a game price that random-walks
 * around its real-world reference value (mean-reverting), nudged by a smooth
 * per-brand "sentiment" curve. The real-world reference value in the catalog
 * is never modified — only the simulated game price moves.
 */
const M = ECONOMY.market;
export const HISTORY_LEN: number = M.historyLength;

const VOL: Record<Rarity, number> = M.volatility as Record<Rarity, number>;

/** Smooth deterministic noise in [-1, 1] for a brand at a tick (value noise). */
export function brandSentiment(brand: string, tick: number): number {
  const span = M.sentimentSpan as number;
  const k = Math.floor(tick / span);
  const f = (tick % span) / span;
  const a = mulberry32(hashString(brand + ':' + k))() * 2 - 1;
  const b = mulberry32(hashString(brand + ':' + (k + 1)))() * 2 - 1;
  const t = f * f * (3 - 2 * f);
  return a + (b - a) * t;
}

function gauss(r: () => number): number {
  const u = Math.max(1e-9, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function step(watchId: string, prev: number, tick: number, r: () => number): number {
  const w = WATCH_BY_ID[watchId];
  const ref = w.marketValue;
  const m = prev / ref;
  const drift = (M.meanReversion as number) * (1 - m) + (M.sentimentStrength as number) * brandSentiment(w.brand, tick);
  const next = m * (1 + drift + VOL[w.rarity] * gauss(r));
  const clamped = Math.min(M.maxMultiplier as number, Math.max(M.minMultiplier as number, next));
  return Math.max(1, Math.round(ref * clamped));
}

/** Deterministic pre-game history so price charts are populated from the first launch. */
export function initialPrices(seed: number): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const w of WATCHES) {
    const r = mulberry32(seed ^ hashString(w.id));
    let p = Math.round(w.marketValue * (0.94 + r() * 0.08));
    const hist = [p];
    for (let t = -HISTORY_LEN + 1; t <= 0; t++) {
      p = step(w.id, p, t + 1000, r);
      hist.push(p);
    }
    out[w.id] = hist.slice(-HISTORY_LEN);
  }
  return out;
}

export function priceOf(state: GameState, watchId: string): number {
  const h = state.prices[watchId];
  return h && h.length ? h[h.length - 1] : (WATCH_BY_ID[watchId]?.marketValue ?? 0);
}

export function changeOf(state: GameState, watchId: string, lookback = 20): number {
  const h = state.prices[watchId];
  if (!h || h.length < 2) return 0;
  const a = h[Math.max(0, h.length - 1 - lookback)];
  const b = h[h.length - 1];
  return ((b - a) / a) * 100;
}

const LISTING_WEIGHTS: Record<Rarity, number> = M.listingRarityWeights as Record<Rarity, number>;

export function makeNpcListing(state: GameState, r: () => number, now: number): NpcListing {
  // Weighted rarity, then a watch of that rarity; NPC chosen with brand preference.
  const entries = Object.entries(LISTING_WEIGHTS) as [Rarity, number][];
  const tot = entries.reduce((s, [, v]) => s + v, 0);
  let x = r() * tot;
  let rarity: Rarity = 'common';
  for (const [k, v] of entries) {
    if (x < v) {
      rarity = k;
      break;
    }
    x -= v;
  }
  const pool = WATCHES.filter((w) => w.rarity === rarity);
  const w = pool[Math.floor(r() * pool.length)];
  const fans = NPCS.filter((n) => n.favoriteBrands.includes(w.brand));
  const npc = fans.length && r() < 0.7 ? fans[Math.floor(r() * fans.length)] : NPCS[Math.floor(r() * NPCS.length)];
  const markup: Record<string, [number, number]> = {
    shrewd: [1.06, 1.2],
    generous: [0.9, 1.02],
    impulsive: [0.88, 1.18],
    purist: [1.02, 1.12],
    hype: [1.08, 1.25],
    patient: [0.98, 1.08],
  };
  const [lo, hi] = markup[npc.personality];
  const price = Math.round((priceOf(state, w.id) * (lo + r() * (hi - lo))) / 10) * 10;
  return {
    id: 'L' + Math.floor(r() * 1e9).toString(36) + now.toString(36).slice(-3),
    watchId: w.id,
    npcId: npc.id,
    price,
    listedAt: now,
    patience: npc.personality === 'patient' ? 4 : npc.personality === 'shrewd' ? 2 : 3,
  };
}

/** Floor price an NPC seller will accept for one of their listings. */
export function sellerFloor(state: GameState, l: NpcListing): number {
  const npc = NPCS.find((n) => n.id === l.npcId)!;
  const factor: Record<string, number> = {
    shrewd: 1.03,
    generous: 0.88,
    impulsive: 0.92,
    purist: 1.0,
    hype: 1.04,
    patient: 0.95,
  };
  const floor = priceOf(state, l.watchId) * factor[npc.personality];
  return Math.min(l.price, Math.round(floor / 10) * 10);
}

export interface MarketEvent {
  kind: 'sold';
  uid: string;
  watchId: string;
  price: number;
  buyer: string;
}

/**
 * Advance the market by n ticks. Returns the new state pieces plus any player
 * listings that sold to NPC buyers during those ticks.
 */
export function advanceMarket(
  state: GameState,
  n: number,
  r: () => number,
  now: number,
): { prices: Record<string, number[]>; npcListings: NpcListing[]; soldListings: MarketEvent[]; tick: number } {
  const prices: Record<string, number[]> = { ...state.prices };
  let npcListings = [...state.npcListings];
  const sold: MarketEvent[] = [];
  let listings = [...state.listings];
  let tick = state.marketTick;
  const temp: GameState = { ...state, prices };

  for (let i = 0; i < n; i++) {
    tick++;
    for (const w of WATCHES) {
      const h = prices[w.id] ?? [w.marketValue];
      const next = step(w.id, h[h.length - 1], tick, r);
      const nh = h.length >= HISTORY_LEN ? h.slice(1) : h.slice();
      nh.push(next);
      prices[w.id] = nh;
    }
    // Expire old NPC listings, then refill.
    const maxAge = (M.listingLifetimeTicks as number) * (M.tickSeconds as number) * 1000;
    npcListings = npcListings.filter((l) => now - l.listedAt < maxAge || r() < 0.5);
    while (npcListings.length < (M.npcListingCount as number)) npcListings.push(makeNpcListing(temp, r, now));
    if (r() < 0.25 && npcListings.length) {
      // Occasionally another collector buys a listing before you do.
      npcListings.splice(Math.floor(r() * npcListings.length), 1);
      npcListings.push(makeNpcListing(temp, r, now));
    }

    // NPC buyers consider player listings.
    const remaining = [];
    for (const l of listings) {
      const owned = state.owned.find((o) => o.uid === l.uid);
      if (!owned) continue;
      const w = WATCH_BY_ID[owned.watchId];
      const value = priceOf(temp, owned.watchId);
      const ratio = l.price / value;
      const buyers = NPCS.filter((b) => b.budget >= l.price);
      if (!buyers.length) {
        remaining.push(l);
        continue;
      }
      const fan = buyers.some((b) => b.favoriteBrands.includes(w.brand));
      let p = (M.baseSaleChance as number) * Math.exp(-(M.priceSensitivity as number) * (ratio - 1));
      if (fan) p *= 1.35;
      p = Math.min(0.85, p);
      if (r() < p) {
        const fans = buyers.filter((b) => b.favoriteBrands.includes(w.brand));
        const buyer = (fans.length ? fans : buyers)[Math.floor(r() * (fans.length ? fans.length : buyers.length))];
        sold.push({ kind: 'sold', uid: l.uid, watchId: owned.watchId, price: l.price, buyer: buyer.name });
      } else remaining.push(l);
    }
    listings = remaining;
  }
  return { prices, npcListings, soldListings: sold, tick };
}

/** Collection-wide index: sum of game prices relative to reference, for the trends chart. */
export function brandIndex(state: GameState, brand: string | null): number[] {
  const ws = brand ? WATCHES.filter((w) => w.brand === brand) : WATCHES;
  const len = Math.min(...ws.map((w) => state.prices[w.id]?.length ?? 0));
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    let s = 0;
    let ref = 0;
    for (const w of ws) {
      const h = state.prices[w.id];
      s += h[h.length - len + i];
      ref += w.marketValue;
    }
    out.push((s / ref) * 100);
  }
  return out;
}
