import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo, parallelName, printRun } from '@/data/cards/catalog';
import { isAutograph } from '@/data/cards/parallels';
import { PACK_BY_ID } from '@/data/packs';
import { round2 } from '@/lib/format';
import { makeId } from '@/lib/id';
import type { Rng } from '@/lib/rng';
import type { GameState, OwnedCard } from '@/types';
import { cardLock, collectionValue, findCard, holdingsCost, removeCard } from './collection';
import { ensureDaily, packPrice } from './daily';
import { assignCostBasis, generatePack } from './packGenerator';
import { cardValue, quickSellPrice } from './pricing';
import { addXp, checkAchievements } from './progression';
import { addActivity, addTx, bumpCounter, canAfford } from './state';
import { settlePlayerSale } from './marketplace';

export function buyPacks(s: GameState, packId: string, qty: number, now = Date.now()): string[] {
  const pack = PACK_BY_ID[packId];
  if (!pack) throw new Error('Unknown pack.');
  if (s.level < pack.unlockLevel) throw new Error(`${pack.name} unlocks at level ${pack.unlockLevel}.`);
  const n = Math.max(1, Math.min(50, Math.floor(qty)));
  const unit = packPrice(pack, now);
  const total = round2(unit * n);
  if (!canAfford(s, total)) throw new Error(`Not enough balance. You need ${total.toFixed(2)}.`);
  addTx(s, 'pack-purchase', -total, `Bought ${n}× ${pack.name}`, pack.id, now);
  s.lifetime.packsBought += n;
  s.lifetime.totalSpentPacks = round2(s.lifetime.totalSpentPacks + total);
  s.lifetime.totalInvested = round2(s.lifetime.totalInvested + total);
  const uids: string[] = [];
  for (let i = 0; i < n; i++) {
    const uid = makeId('p');
    s.packs.push({ uid, packId, purchasedAt: now, pricePaid: unit });
    uids.push(uid);
  }
  addActivity(s, 'pack', `Bought ${n}× ${pack.name}`, total, now);
  return uids;
}

export interface OpenResult {
  packId: string;
  cards: OwnedCard[];
  totalValue: number;
  newDiscoveries: string[];
}

/** Open an unopened pack. Cards go straight into the collection so nothing is ever lost mid-reveal. */
export function openPack(s: GameState, packUid: string, rng: Rng, now = Date.now()): OpenResult {
  const idx = s.packs.findIndex((p) => p.uid === packUid);
  if (idx < 0) throw new Error('Pack not found.');
  const unopened = s.packs[idx];
  const pack = PACK_BY_ID[unopened.packId];
  if (!pack) throw new Error('Unknown pack.');
  ensureDaily(s, now);
  const raw = generatePack(pack, { rng, serials: s.serials, now, packUid });
  const cards = assignCostBasis(raw, unopened.pricePaid, (c) => cardValue(c, now));
  s.packs.splice(idx, 1);

  const newDiscoveries: string[] = [];
  let totalValue = 0;
  let xp = GAME_CONFIG.xp.openPack + Math.round(unopened.pricePaid * GAME_CONFIG.xp.perPackPriceDollar);
  for (const c of cards) {
    const info = cardInfo(c.templateId)!;
    const value = cardValue(c, now);
    totalValue += value;
    c.history.push({ ts: now, type: 'pulled', note: `Pulled from ${pack.name}`, amount: -c.cost });
    s.cards.push(c);
    s.lifetime.cardsPulled++;
    s.lifetime.cardsAcquired++;
    bumpCounter(s, `cards:${info.player.sport}`);
    if (!s.discovered.includes(c.templateId)) {
      s.discovered.push(c.templateId);
      newDiscoveries.push(c.templateId);
      xp += GAME_CONFIG.xp.newDiscovery;
    }
    if (info.template.rookie) {
      s.lifetime.rookiesPulled++;
      bumpCounter(s, 'rookies');
      xp += GAME_CONFIG.xp.rookieCard;
    }
    if (c.serial != null) {
      s.lifetime.numberedPulled++;
      bumpCounter(s, 'numbered');
      xp += GAME_CONFIG.xp.numberedCard;
    }
    if (isAutograph(c.parallel)) {
      s.lifetime.autosPulled++;
      xp += GAME_CONFIG.xp.hit;
    }
    if (c.parallel === 'oneofone') {
      s.lifetime.oneOfOnes++;
      xp += GAME_CONFIG.xp.oneOfOne;
    }
    s.lifetime.highestCardValue = Math.max(s.lifetime.highestCardValue, value);
    if (!s.lifetime.bestPull || value > s.lifetime.bestPull.value) {
      s.lifetime.bestPull = { templateId: c.templateId, parallel: c.parallel, value, ts: now };
    }
    const big = c.parallel === 'oneofone' || isAutograph(c.parallel) || c.parallel === 'gold' || value >= 500;
    if (big) {
      const run = printRun(info.set.id, c.parallel);
      const serialText = c.serial != null && run ? ` ${c.serial}/${run}` : '';
      addActivity(s, 'hit', `Pulled ${info.player.name} ${parallelName(info.set.id, c.parallel, info.player.id)}${c.parallel === 'oneofone' ? '' : serialText}`, value, now);
    } else if (info.template.rookie && value >= 40) {
      addActivity(s, 'rookie', `Pulled a ${info.player.name} rookie card`, value, now);
    }
  }
  totalValue = round2(totalValue);
  s.lifetime.packsOpened++;
  s.lifetime.packValueTotal = round2(s.lifetime.packValueTotal + totalValue);
  bumpCounter(s, 'packsOpened');
  addActivity(s, 'pack', `Opened ${pack.name}`, totalValue, now);
  addXp(s, xp, now);
  snapshot(s, now);
  checkAchievements(s, now);
  return { packId: pack.id, cards, totalValue, newDiscoveries };
}

export function quickSell(s: GameState, uids: string[], now = Date.now()): { sold: number; total: number; skipped: number } {
  let sold = 0;
  let total = 0;
  let skipped = 0;
  for (const uid of uids) {
    const card = findCard(s, uid);
    if (!card || cardLock(s, uid)) {
      skipped++;
      continue;
    }
    const price = quickSellPrice(card, now);
    removeCard(s, uid);
    total += settlePlayerSale(s, card, price, 0, 'quick-sell', now);
    sold++;
  }
  if (sold) {
    snapshot(s, now);
    checkAchievements(s, now);
  }
  return { sold, total: round2(total), skipped };
}

export function toggleFavorite(s: GameState, uid: string) {
  const c = findCard(s, uid);
  if (c) c.favorite = !c.favorite;
}

export function toggleProtected(s: GameState, uid: string) {
  const c = findCard(s, uid);
  if (c) c.protected = !c.protected;
}

export function toggleWishlist(s: GameState, templateId: string) {
  s.wishlist = s.wishlist.includes(templateId) ? s.wishlist.filter((t) => t !== templateId) : [...s.wishlist, templateId];
}

export function toggleShowcase(s: GameState, uid: string): boolean {
  if (s.showcase.includes(uid)) {
    s.showcase = s.showcase.filter((u) => u !== uid);
    return true;
  }
  if (s.showcase.length >= 9) return false;
  if (!findCard(s, uid)) return false;
  s.showcase = [...s.showcase, uid];
  return true;
}

/** Record a collection value snapshot for charts (throttled). */
export function snapshot(s: GameState, now = Date.now(), force = false) {
  const last = s.snapshots[s.snapshots.length - 1];
  const collection = collectionValue(s, now);
  s.lifetime.peakCollection = Math.max(s.lifetime.peakCollection, collection);
  const point = { ts: now, collection, balance: s.balance, invested: holdingsCost(s) };
  // One point per minute: within the same minute bucket, update the values but keep the bucket's timestamp.
  if (!force && last && now - last.ts < 60_000) {
    s.snapshots[s.snapshots.length - 1] = { ...point, ts: last.ts };
    return;
  }
  s.snapshots.push(point);
  if (s.snapshots.length > GAME_CONFIG.maxSnapshots) s.snapshots.splice(0, s.snapshots.length - GAME_CONFIG.maxSnapshots);
}
