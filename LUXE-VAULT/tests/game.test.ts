import { beforeEach, describe, expect, it } from 'vitest';
import { BOXES, ECONOMY, NPCS, WATCH_BY_ID } from '../src/data/catalog';
import {
  autoArrange,
  buyListing,
  claimAllowance,
  listWatch,
  negotiate,
  openBoxes,
  proposeTrade,
  quickSell,
  setDisplay,
  unlist,
  upgradeShowroom,
} from '../src/lib/actions';
import { advanceMarket, priceOf } from '../src/lib/market';
import { mulberry32 } from '../src/lib/rng';
import { getState, newGame, replaceState } from '../src/lib/store';

beforeEach(() => replaceState(newGame()));

describe('new game', () => {
  it('starts with $1,000 and an empty collection', () => {
    const s = getState();
    expect(s.balance).toBe(1000);
    expect(s.owned).toHaveLength(0);
    expect(s.npcListings.length).toBe(ECONOMY.market.npcListingCount);
    expect(s.daily.challenges.length).toBe(ECONOMY.dailyChallengeCount);
  });
});

describe('boxes', () => {
  it('opening deducts the price and adds a watch', () => {
    const r = openBoxes('starter', 1);
    expect(r.ok).toBe(true);
    const s = getState();
    expect(s.balance).toBeGreaterThanOrEqual(750); // may include achievement payout
    expect(s.owned).toHaveLength(1);
    expect(s.stats.boxesOpened).toBe(1);
    expect(s.achievements['first-watch']).toBeTruthy();
  });

  it('cannot open a box you cannot afford (no negative balance)', () => {
    const r = openBoxes('billionaire', 1);
    expect(r.ok).toBe(false);
    expect(getState().balance).toBe(1000);
    const r2 = openBoxes('starter', 5);
    expect(r2.ok).toBe(false);
    expect(getState().balance).toBe(1000);
  });

  it('multi-open yields the requested number of watches', () => {
    replaceState({ ...getState(), balance: 10_000 });
    const r = openBoxes('classic', 4);
    expect(r.ok && r.pulls.length).toBe(4);
    expect(getState().owned).toHaveLength(4);
  });
});

describe('selling and listings', () => {
  it('sells owned watches at the instant rate, and refuses unowned ones', () => {
    openBoxes('starter', 1);
    const o = getState().owned[0];
    const before = getState().balance;
    const expected = Math.round(priceOf(getState(), o.watchId) * ECONOMY.instantSellRate);
    const r = quickSell([o.uid]);
    expect(r.ok).toBe(true);
    expect(getState().balance).toBeGreaterThanOrEqual(before + expected);
    expect(quickSell([o.uid]).ok).toBe(false);
    expect(quickSell(['nope']).ok).toBe(false);
  });

  it('lists and unlists, and listed watches cannot be traded or displayed', () => {
    openBoxes('starter', 1);
    const o = getState().owned[0];
    expect(listWatch(o.uid, 999).ok).toBe(true);
    expect(listWatch(o.uid, 999).ok).toBe(false);
    expect(setDisplay(0, o.uid).ok).toBe(false);
    expect(proposeTrade(NPCS[0].id, [o.uid], [getState().npcCollections[NPCS[0].id][0]], 0).ok).toBe(false);
    expect(unlist(o.uid).ok).toBe(true);
    expect(getState().listings).toHaveLength(0);
  });

  it('NPC buyers eventually purchase a fairly priced listing', () => {
    openBoxes('starter', 1);
    const o = getState().owned[0];
    listWatch(o.uid, Math.round(priceOf(getState(), o.watchId) * 0.95));
    const res = advanceMarket(getState(), 60, mulberry32(7), Date.now());
    expect(res.soldListings.length).toBe(1);
  });
});

describe('market', () => {
  it('buying a listing requires sufficient balance', () => {
    const s = getState();
    const pricey = s.npcListings.find((l) => l.price > s.balance);
    if (pricey) expect(buyListing(pricey.id).ok).toBe(false);
    replaceState({ ...getState(), balance: 5_000_000 });
    const l = getState().npcListings[0];
    const r = buyListing(l.id);
    expect(r.ok).toBe(true);
    expect(getState().balance).toBeLessThanOrEqual(5_000_000 - l.price + 100_000);
    expect(getState().npcListings.find((x) => x.id === l.id)).toBeUndefined();
  });

  it('negotiation accepts offers at or above the seller floor and rejects low-balls', () => {
    replaceState({ ...getState(), balance: 5_000_000 });
    const l = getState().npcListings[0];
    const low = negotiate(l.id, Math.round(l.price * 0.3));
    expect(low.ok && low.outcome).not.toBe('accepted');
    const fair = negotiate(getState().npcListings.find((x) => x.id === l.id)?.id ?? '', l.price);
    if (getState().npcListings.length && fair.ok) expect(fair.outcome).toBe('accepted');
  });

  it('prices move but stay within configured bounds of the real-world reference', () => {
    const res = advanceMarket(getState(), 500, mulberry32(42), Date.now());
    for (const [id, hist] of Object.entries(res.prices)) {
      const ref = WATCH_BY_ID[id].marketValue;
      for (const p of hist) {
        expect(p / ref).toBeGreaterThanOrEqual(ECONOMY.market.minMultiplier - 0.001);
        expect(p / ref).toBeLessThanOrEqual(ECONOMY.market.maxMultiplier + 0.001);
      }
    }
  });
});

describe('trading', () => {
  it('rejects trades with watches you do not own and accepts generous ones', () => {
    const npc = NPCS.find((n) => n.personality === 'generous')!;
    const theirs = getState().npcCollections[npc.id][0];
    expect(proposeTrade(npc.id, ['fake-uid'], [theirs], 0).ok).toBe(false);
    // Cash-only overpay is accepted.
    const value = priceOf(getState(), theirs);
    replaceState({ ...getState(), balance: value * 2 });
    const r = proposeTrade(npc.id, [], [theirs], Math.round(value * 1.3));
    expect(r.ok && r.accepted).toBe(true);
    expect(getState().owned.some((o) => o.watchId === theirs)).toBe(true);
    expect(getState().stats.tradesCompleted).toBe(1);
  });
});

describe('showroom & rewards', () => {
  it('upgrades only with enough money and adds display slots', () => {
    expect(upgradeShowroom().ok).toBe(false);
    replaceState({ ...getState(), balance: 1_000_000 });
    const slots = getState().display.length;
    expect(upgradeShowroom().ok).toBe(true);
    expect(getState().display.length).toBeGreaterThan(slots);
  });

  it('auto-arrange displays the most valuable watches', () => {
    replaceState({ ...getState(), balance: 100_000 });
    openBoxes('luxury', 5);
    autoArrange();
    const s = getState();
    const shown = s.display.filter(Boolean).map((u) => s.owned.find((o) => o.uid === u)!);
    const top = [...s.owned].sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId)).slice(0, s.display.length);
    expect(shown.map((o) => o.uid).sort()).toEqual(top.map((o) => o.uid).sort());
  });

  it('daily allowance can be claimed once per day', () => {
    expect(claimAllowance().ok).toBe(true);
    expect(claimAllowance().ok).toBe(false);
  });

  it('every box can be opened when affordable', () => {
    for (const b of BOXES) {
      replaceState({ ...getState(), balance: b.price });
      const r = openBoxes(b.id, 1);
      expect(r.ok, b.id).toBe(true);
      expect(getState().balance).toBeGreaterThanOrEqual(0);
    }
  });
});
