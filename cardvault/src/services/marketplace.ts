import { GAME_CONFIG } from '@/config/gameConfig';
import { ALL_TEMPLATES, cardInfo } from '@/data/cards/catalog';
import { PARALLEL_ORDER } from '@/data/cards/parallels';
import { MARKET_NPC_NAMES } from '@/data/npcs';
import { round2 } from '@/lib/format';
import { makeId } from '@/lib/id';
import type { Rng } from '@/lib/rng';
import type { GameState, MarketListing, OwnedCard, ParallelId } from '@/types';
import { cardLock, findCard, removeCard } from './collection';
import { rollGrade } from './grading';
import { mintCard } from './packGenerator';
import { cardValue } from './pricing';
import { addXp, checkAchievements } from './progression';
import { addActivity, addTx, bumpCounter, canAfford, emit } from './state';

const M = GAME_CONFIG.market;

const MARKET_ODDS: Partial<Record<ParallelId, number>> = {
  base: 34, silver: 16, holo: 13, red: 11, purple: 8, green: 6, black: 4.5, gold: 2.2, auto: 4, patch: 1, oneofone: 0.25,
};
const EXCLUSIVE_ODDS: Partial<Record<ParallelId, number>> = { green: 18, black: 18, gold: 22, auto: 22, patch: 15, oneofone: 5 };

function npcListing(s: GameState, rng: Rng, now: number, exclusive = false): MarketListing | null {
  const odds = exclusive ? EXCLUSIVE_ODDS : MARKET_ODDS;
  const entries = PARALLEL_ORDER.filter((p) => odds[p]).map((p) => ({ p, w: odds[p]! }));
  for (let attempt = 0; attempt < 8; attempt++) {
    const parallel = rng.weighted(entries, (e) => e.w).p;
    const template = rng.pick(ALL_TEMPLATES);
    const quality = Math.round((52 + rng.next() * 48) * 10) / 10;
    const card = mintCard(template, parallel, { rng, serials: s.serials, now }, 'market', 0, quality);
    if (!card) continue;
    if (rng.chance(exclusive ? 0.7 : 0.28)) card.grade = rollGrade(card.quality, rng, now - rng.int(1, 300) * 86_400_000);
    const value = cardValue(card, now);
    const price = round2(Math.max(1, value * (M.npcPriceMin + rng.next() * (M.npcPriceMax - M.npcPriceMin))));
    return {
      id: makeId('l', rng),
      card,
      seller: rng.pick(MARKET_NPC_NAMES),
      sellerIsPlayer: false,
      price,
      listedAt: now - rng.int(0, 6 * 3600) * 1000,
      exclusive,
    };
  }
  return null;
}

function npcCount(s: GameState) {
  return s.market.listings.filter((l) => !l.sellerIsPlayer && !l.exclusive).length;
}
function exclusiveCount(s: GameState) {
  return s.market.listings.filter((l) => l.exclusive).length;
}

/** Top up the NPC listing board. */
export function fillMarket(s: GameState, rng: Rng, now = Date.now()) {
  let guard = 0;
  while (npcCount(s) < M.npcListingCount && guard++ < 200) {
    const l = npcListing(s, rng, now);
    if (l) s.market.listings.push(l);
  }
  if (s.level >= M.exclusiveLevel) {
    guard = 0;
    while (exclusiveCount(s) < M.exclusiveListingCount && guard++ < 50) {
      const l = npcListing(s, rng, now, true);
      if (l) s.market.listings.push(l);
    }
  }
  if (!s.market.lastRefresh) s.market.lastRefresh = now;
}

/** Probability a player listing sells during one market tick. */
export function sellChance(price: number, value: number): number {
  if (value <= 0) return 0;
  const r = price / value;
  if (r <= 0.85) return 0.75;
  if (r <= 0.95) return 0.55;
  if (r <= 1.02) return 0.35;
  if (r <= 1.1) return 0.2;
  if (r <= 1.25) return 0.08;
  if (r <= 1.5) return 0.025;
  return 0;
}

function recordSale(s: GameState, card: OwnedCard, price: number, buyer: string, seller: string, now: number, rng?: Rng) {
  s.market.sales.unshift({
    id: makeId('s', rng),
    ts: now,
    templateId: card.templateId,
    parallel: card.parallel,
    grade: card.grade?.grade ?? null,
    price,
    buyer,
    seller,
  });
  if (s.market.sales.length > GAME_CONFIG.maxMarketSales) s.market.sales.length = GAME_CONFIG.maxMarketSales;
}

/** Complete the sale of a player's card (listing or quick sell): pays out, records profit. */
export function settlePlayerSale(s: GameState, card: OwnedCard, gross: number, fee: number, kind: 'market-sale' | 'quick-sell', now: number) {
  const info = cardInfo(card.templateId);
  const name = info?.player.name ?? 'card';
  addTx(s, kind, gross, `${kind === 'quick-sell' ? 'Quick sold' : 'Sold'}: ${name}`, card.uid, now);
  if (fee > 0) addTx(s, 'market-fee', -Math.min(fee, s.balance), `Marketplace fee: ${name}`, card.uid, now);
  const net = round2(gross - fee);
  s.lifetime.totalSold = round2(s.lifetime.totalSold + net);
  s.lifetime.realizedProfit = round2(s.lifetime.realizedProfit + net - card.cost);
  s.lifetime.cardsSold++;
  bumpCounter(s, 'sold');
  addXp(s, GAME_CONFIG.xp.sellCard, now);
  addActivity(s, 'sell', `Sold ${name}`, net, now);
  return net;
}

/** One simulated market tick. */
export function tickOnce(s: GameState, rng: Rng, now: number) {
  // NPC listings get bought by other (simulated) collectors and replaced.
  const npc = s.market.listings.filter((l) => !l.sellerIsPlayer);
  for (const l of npc) {
    if (rng.chance(M.churnPerTick)) {
      s.market.listings = s.market.listings.filter((x) => x.id !== l.id);
      recordSale(s, l.card, l.price, rng.pick(MARKET_NPC_NAMES), l.seller, now, rng);
    }
  }
  // Player listings may sell to simulated buyers.
  for (const l of s.market.listings.filter((x) => x.sellerIsPlayer)) {
    const card = findCard(s, l.card.uid);
    if (!card) {
      s.market.listings = s.market.listings.filter((x) => x.id !== l.id);
      continue;
    }
    const value = cardValue(card, now);
    if (rng.chance(sellChance(l.price, value))) {
      const buyer = rng.pick(MARKET_NPC_NAMES);
      s.market.listings = s.market.listings.filter((x) => x.id !== l.id);
      removeCard(s, card.uid);
      const fee = round2(l.price * GAME_CONFIG.marketplaceFee);
      const net = settlePlayerSale(s, card, l.price, fee, 'market-sale', now);
      recordSale(s, card, l.price, buyer, 'You', now, rng);
      emit({ kind: 'listing-sold', text: `${cardInfo(card.templateId)?.player.name ?? 'Card'} sold to ${buyer} (NPC)`, amount: net });
    }
  }
  fillMarket(s, rng, now);
}

/** Catch up on market ticks since the last one (bounded). */
export function runMarket(s: GameState, rng: Rng, now = Date.now()) {
  if (!s.market.lastTick) {
    s.market.lastTick = now;
    fillMarket(s, rng, now);
    return;
  }
  const interval = M.tickSeconds * 1000;
  const due = Math.floor((now - s.market.lastTick) / interval);
  if (due <= 0) return;
  const n = Math.min(due, M.maxCatchUpTicks);
  for (let i = 0; i < n; i++) tickOnce(s, rng, now);
  s.market.lastTick = now;
  checkAchievements(s, now);
}

export function buyerTotal(price: number) {
  const premium = round2(price * GAME_CONFIG.buyerPremium);
  return { premium, total: round2(price + premium) };
}

export function buyListing(s: GameState, listingId: string, rng: Rng, now = Date.now()): OwnedCard {
  const l = s.market.listings.find((x) => x.id === listingId);
  if (!l) throw new Error('This listing is no longer available.');
  if (l.sellerIsPlayer) throw new Error('You cannot buy your own listing.');
  if (l.exclusive && s.level < M.exclusiveLevel) throw new Error(`Vault Exclusive listings unlock at level ${M.exclusiveLevel}.`);
  const { total } = buyerTotal(l.price);
  if (!canAfford(s, total)) throw new Error('Not enough balance for this purchase.');
  const info = cardInfo(l.card.templateId);
  addTx(s, 'market-buy', -total, `Bought ${info?.player.name ?? 'card'} from ${l.seller} (NPC)`, l.id, now);
  const card: OwnedCard = {
    ...l.card,
    uid: makeId('c', rng, 12),
    cost: total,
    acquiredAt: now,
    source: 'market',
    sourceRef: l.id,
    favorite: false,
    protected: false,
    history: [{ ts: now, type: 'bought', note: `Bought from ${l.seller} (NPC seller)`, amount: -total }],
  };
  s.cards.push(card);
  s.market.listings = s.market.listings.filter((x) => x.id !== l.id);
  recordSale(s, card, l.price, 'You', l.seller, now, rng);
  s.lifetime.totalSpentMarket = round2(s.lifetime.totalSpentMarket + total);
  s.lifetime.totalInvested = round2(s.lifetime.totalInvested + total);
  s.lifetime.cardsBought++;
  s.lifetime.cardsAcquired++;
  if (!s.discovered.includes(card.templateId)) s.discovered.push(card.templateId);
  s.lifetime.highestCardValue = Math.max(s.lifetime.highestCardValue, cardValue(card, now));
  bumpCounter(s, 'bought');
  if (info) bumpCounter(s, `cards:${info.player.sport}`);
  addXp(s, GAME_CONFIG.xp.buyCard, now);
  addActivity(s, 'buy', `Bought ${info?.player.name ?? 'card'} ${info?.set.brand ?? ''}`, total, now);
  fillMarket(s, rng, now);
  checkAchievements(s, now);
  return card;
}

export function listCard(s: GameState, uid: string, price: number, rng: Rng, now = Date.now()): MarketListing {
  const card = findCard(s, uid);
  if (!card) throw new Error('Card not found.');
  const lock = cardLock(s, uid);
  if (lock === 'listed') throw new Error('This card is already listed.');
  if (lock === 'grading') throw new Error('This card is out for grading.');
  if (lock === 'protected') throw new Error('This card is protected. Unprotect it to sell.');
  const p = round2(price);
  if (!(p >= 1)) throw new Error('Asking price must be at least $1.00.');
  if (p > 10_000_000) throw new Error('Asking price is too high.');
  const listing: MarketListing = { id: makeId('l', rng), card: { ...card }, seller: s.profile.username || 'You', sellerIsPlayer: true, price: p, listedAt: now };
  s.market.listings.push(listing);
  card.history.push({ ts: now, type: 'listed', note: `Listed for $${p.toFixed(2)}`, amount: p });
  bumpCounter(s, 'listed');
  return listing;
}

export function delist(s: GameState, listingId: string, now = Date.now()) {
  const l = s.market.listings.find((x) => x.id === listingId && x.sellerIsPlayer);
  if (!l) return false;
  s.market.listings = s.market.listings.filter((x) => x.id !== listingId);
  const card = findCard(s, l.card.uid);
  card?.history.push({ ts: now, type: 'delisted', note: 'Listing removed' });
  return true;
}

export function updateListingPrice(s: GameState, listingId: string, price: number) {
  const l = s.market.listings.find((x) => x.id === listingId && x.sellerIsPlayer);
  const p = round2(price);
  if (!l || !(p >= 1)) return false;
  l.price = p;
  return true;
}
