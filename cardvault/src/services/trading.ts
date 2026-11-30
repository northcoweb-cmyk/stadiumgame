import { GAME_CONFIG } from '@/config/gameConfig';
import { ALL_TEMPLATES, cardInfo } from '@/data/cards/catalog';
import { PARALLEL_ORDER, isAutograph } from '@/data/cards/parallels';
import { NPC_BY_ID, NPC_COLLECTORS } from '@/data/npcs';
import { round2 } from '@/lib/format';
import { makeId } from '@/lib/id';
import type { Rng } from '@/lib/rng';
import type { GameState, NpcCollector, NpcState, OwnedCard, ParallelId, TradeOffer } from '@/types';
import { cardLock, findCard, removeCard } from './collection';
import { rollGrade } from './grading';
import { mintCard } from './packGenerator';
import { cardValue } from './pricing';
import { addXp, checkAchievements } from './progression';
import { addActivity, addTx, bumpCounter, canAfford, emit } from './state';

const NPC_ODDS: Partial<Record<ParallelId, number>> = {
  base: 30, silver: 16, holo: 14, red: 12, purple: 9, green: 7, black: 5, gold: 2.5, auto: 4, patch: 1.2, oneofone: 0.3,
};

function npcCard(def: NpcCollector, s: GameState, rng: Rng, now: number): OwnedCard | null {
  const pool = ALL_TEMPLATES.filter((t) => {
    const info = cardInfo(t.id);
    return info && def.sports.includes(info.player.sport);
  });
  const favs = pool.filter((t) => def.favoritePlayers.includes(t.playerId));
  const entries = PARALLEL_ORDER.filter((p) => NPC_ODDS[p]).map((p) => ({ p, w: NPC_ODDS[p]! }));
  for (let i = 0; i < 6; i++) {
    const t = favs.length && rng.chance(0.4) ? rng.pick(favs) : rng.pick(pool);
    const parallel = rng.weighted(entries, (e) => e.w).p;
    const card = mintCard(t, parallel, { rng, serials: s.serials, now }, 'trade', 0, Math.round((60 + rng.next() * 40) * 10) / 10);
    if (!card) continue;
    if (rng.chance(0.25)) card.grade = rollGrade(card.quality, rng, now - rng.int(5, 400) * 86_400_000);
    return card;
  }
  return null;
}

export function ensureNpcs(s: GameState, rng: Rng, now = Date.now()) {
  for (const def of NPC_COLLECTORS) {
    let st = s.npcs.find((n) => n.id === def.id);
    if (!st) {
      st = { id: def.id, cash: def.cash, cards: [], mood: 1, lastRefresh: now };
      s.npcs.push(st);
    }
    let guard = 0;
    while (st.cards.length < def.collectionSize && guard++ < 40) {
      const c = npcCard(def, s, rng, now);
      if (c) st.cards.push(c);
    }
  }
}

/** NPCs slowly restock and recover cash over time (called from market ticks). */
export function refreshNpcs(s: GameState, rng: Rng, now = Date.now()) {
  for (const st of s.npcs) {
    const def = NPC_BY_ID[st.id];
    if (!def) continue;
    if (now - st.lastRefresh < 20 * 60_000) continue;
    st.lastRefresh = now;
    st.cash = round2(Math.min(def.cash * 1.5, st.cash + def.cash * 0.1));
    if (st.cards.length < def.collectionSize + 4 && rng.chance(0.6)) {
      const c = npcCard(def, s, rng, now);
      if (c) st.cards.push(c);
    }
  }
}

/** What an NPC thinks a card is worth to them. */
export function npcValuation(def: NpcCollector, npc: NpcState | undefined, card: OwnedCard, receiving: boolean, now = Date.now()): number {
  const info = cardInfo(card.templateId);
  let v = cardValue(card, now);
  if (!info) return v;
  const { player, template } = info;
  const fav = def.favoritePlayers.includes(player.id);
  if (receiving) {
    v *= def.sports.includes(player.sport) ? 1.08 : 0.8;
    if (fav) v *= 1.3;
    if (template.rookie && (def.personality === 'Investor' || def.personality === 'Prospector')) v *= 1.15;
    if (player.legend && def.personality === 'Nostalgic') v *= 1.25;
    if (card.serial != null && def.personality === 'Investor') v *= 1.08;
    if (isAutograph(card.parallel) && def.personality === 'Superfan') v *= 1.1;
    if (npc?.cards.some((c) => c.templateId === card.templateId && c.parallel === card.parallel)) v *= 0.85; // duplicate
    if (def.personality === 'Shark') v *= 0.92;
  } else {
    if (fav) v *= 1.35; // attachment to their PC players
    if (def.personality === 'Prospector' && !template.rookie) v *= 0.9; // happy to move veterans
  }
  return round2(v);
}

export interface TradeProposal {
  npcId: string;
  playerUids: string[];
  npcUids: string[];
  playerCash: number;
  npcCash: number;
}

export interface TradeEvaluation {
  ok: boolean;
  accept: boolean;
  reason: string;
  /** Market value the player gives / receives. */
  marketGive: number;
  marketGet: number;
  /** NPC's perceived value of what they receive vs. what they give (incl. greed). */
  npcGets: number;
  npcWants: number;
  ratio: number;
}

export function evaluateTrade(s: GameState, p: TradeProposal, now = Date.now()): TradeEvaluation {
  const def = NPC_BY_ID[p.npcId];
  const npc = s.npcs.find((n) => n.id === p.npcId);
  const fail = (reason: string): TradeEvaluation => ({ ok: false, accept: false, reason, marketGive: 0, marketGet: 0, npcGets: 0, npcWants: 0, ratio: 0 });
  if (!def || !npc) return fail('Collector not found.');
  if (p.playerUids.length === 0 && p.npcUids.length === 0) return fail('Add cards to the trade.');
  if (p.playerCash < 0 || p.npcCash < 0) return fail('Cash amounts must be positive.');
  if (p.playerCash > 0 && p.npcCash > 0) return fail('Only one side can add cash.');
  const playerCards: OwnedCard[] = [];
  for (const uid of p.playerUids) {
    const c = findCard(s, uid);
    if (!c) return fail('One of your cards is no longer in your collection.');
    const lock = cardLock(s, uid);
    if (lock) return fail(lock === 'protected' ? 'A protected card is in the offer. Unprotect it first.' : `A card in the offer is ${lock === 'listed' ? 'listed on the market' : 'out for grading'}.`);
    playerCards.push(c);
  }
  const npcCards: OwnedCard[] = [];
  for (const uid of p.npcUids) {
    const c = npc.cards.find((x) => x.uid === uid);
    if (!c) return fail(`${def.name} no longer has one of those cards.`);
    npcCards.push(c);
  }
  if (p.playerCash > 0 && !canAfford(s, p.playerCash)) return fail('You do not have enough cash for this offer.');
  if (p.npcCash > npc.cash) return fail(`${def.name} only has $${npc.cash.toFixed(0)} available for trades.`);

  const marketGive = round2(playerCards.reduce((a, c) => a + cardValue(c, now), 0) + p.playerCash);
  const marketGet = round2(npcCards.reduce((a, c) => a + cardValue(c, now), 0) + p.npcCash);
  const npcGets = round2(playerCards.reduce((a, c) => a + npcValuation(def, npc, c, true, now), 0) + p.playerCash);
  const npcWants = round2((npcCards.reduce((a, c) => a + npcValuation(def, npc, c, false, now), 0) + p.npcCash) * def.greed);
  const ratio = npcWants > 0 ? npcGets / npcWants : npcGets > 0 ? 9 : 0;
  const accept = ratio >= 1;
  let reason: string;
  if (accept) reason = ratio > 1.25 ? `${def.name} jumps at this offer.` : `${def.name} is happy with this deal.`;
  else if (ratio > 0.9) reason = `${def.name} says it's close — add a little more.`;
  else if (ratio > 0.7) reason = `${def.name} wants noticeably more value.`;
  else reason = `${def.name} isn't interested at this price.`;
  return { ok: true, accept, reason, marketGive, marketGet, npcGets, npcWants, ratio };
}

/** Execute a trade atomically. Cards move between collections; nothing is duplicated or lost. */
export function executeTrade(s: GameState, p: TradeProposal, now = Date.now(), force = false) {
  const ev = evaluateTrade(s, p, now);
  if (!ev.ok) throw new Error(ev.reason);
  if (!ev.accept && !force) throw new Error(ev.reason);
  const def = NPC_BY_ID[p.npcId];
  const npc = s.npcs.find((n) => n.id === p.npcId)!;

  const given = p.playerUids.map((uid) => findCard(s, uid)!);
  const received = p.npcUids.map((uid) => npc.cards.find((c) => c.uid === uid)!);
  const givenCost = round2(given.reduce((a, c) => a + c.cost, 0));

  // Cash
  if (p.playerCash > 0) {
    addTx(s, 'trade-cash', -p.playerCash, `Cash to ${def.name} (NPC trade)`, undefined, now);
    npc.cash = round2(npc.cash + p.playerCash);
  }
  if (p.npcCash > 0) {
    addTx(s, 'trade-cash', p.npcCash, `Cash from ${def.name} (NPC trade)`, undefined, now);
    npc.cash = round2(npc.cash - p.npcCash);
  }

  // Cost basis carries over: what you put in becomes the basis of what you receive.
  const basis = round2(givenCost + p.playerCash - p.npcCash);
  const recValues = received.map((c) => cardValue(c, now));
  const recTotal = recValues.reduce((a, b) => a + b, 0) || 1;
  if (received.length === 0 || basis < 0) {
    s.lifetime.realizedProfit = round2(s.lifetime.realizedProfit - basis);
  }
  if (p.playerCash > 0) {
    s.lifetime.totalInvested = round2(s.lifetime.totalInvested + p.playerCash);
  }

  for (const c of given) {
    removeCard(s, c.uid);
    npc.cards.push({ ...c, favorite: false, protected: false, history: [...c.history, { ts: now, type: 'traded-in', note: `Traded to ${def.name}` }] });
  }
  npc.cards = npc.cards.filter((c) => !p.npcUids.includes(c.uid));
  received.forEach((c, i) => {
    const cost = basis > 0 ? round2((basis * recValues[i]) / recTotal) : 0;
    const mine: OwnedCard = {
      ...c,
      uid: makeId('c', undefined, 12),
      cost,
      acquiredAt: now,
      source: 'trade',
      sourceRef: def.id,
      favorite: false,
      protected: false,
      history: [...c.history, { ts: now, type: 'traded-in', note: `Received in trade from ${def.name} (NPC)` }],
    };
    s.cards.push(mine);
    s.lifetime.cardsAcquired++;
    if (!s.discovered.includes(mine.templateId)) s.discovered.push(mine.templateId);
    s.lifetime.highestCardValue = Math.max(s.lifetime.highestCardValue, recValues[i]);
  });

  s.trades.unshift({
    id: makeId('t'),
    ts: now,
    npcId: def.id,
    gave: given.map((c) => ({ templateId: c.templateId, parallel: c.parallel, value: cardValue(c, now) })),
    received: received.map((c, i) => ({ templateId: c.templateId, parallel: c.parallel, value: recValues[i] })),
    cashGiven: p.playerCash,
    cashReceived: p.npcCash,
  });
  if (s.trades.length > 200) s.trades.length = 200;
  s.tradeOffers = s.tradeOffers.filter((o) => !o.playerCardUids.some((u) => p.playerUids.includes(u)) && !(o.npcId === def.id && o.npcCards.some((c) => p.npcUids.includes(c.uid))));
  s.lifetime.tradesCompleted++;
  bumpCounter(s, 'traded');
  addXp(s, GAME_CONFIG.xp.trade, now);
  addActivity(s, 'trade', `Traded with ${def.name}: ${given.length} out, ${received.length} in`, ev.marketGet, now);
  checkAchievements(s, now);
  return ev;
}

// ── NPC-initiated offers ──

export function generateOffer(s: GameState, rng: Rng, now = Date.now()): TradeOffer | null {
  if (s.cards.length === 0) return null;
  const def = rng.pick(NPC_COLLECTORS);
  const npc = s.npcs.find((n) => n.id === def.id);
  if (!npc || npc.cards.length === 0) return null;
  const tradable = s.cards.filter((c) => !cardLock(s, c.uid) && cardValue(c, now) >= 5);
  const liked = tradable.filter((c) => {
    const info = cardInfo(c.templateId);
    return info && def.sports.includes(info.player.sport);
  });
  if (liked.length === 0) return null;
  const want = rng.pick(liked);
  const wantValue = cardValue(want, now);
  const roll = rng.next();
  const kind: TradeOffer['kind'] = roll < 0.3 ? 'favorable' : roll < 0.75 ? 'fair' : 'unfavorable';
  const targetRatio = kind === 'favorable' ? 1.15 + rng.next() * 0.2 : kind === 'fair' ? 0.95 + rng.next() * 0.1 : 0.7 + rng.next() * 0.15;
  const target = wantValue * targetRatio;
  // Pick the NPC card closest to target value (not exceeding by too much), then balance with cash.
  const candidates = npc.cards.map((c) => ({ c, v: cardValue(c, now) })).filter((x) => x.v <= target * 1.1).sort((a, b) => b.v - a.v);
  const pickCard = candidates[0];
  const npcCards = pickCard ? [pickCard.c] : [];
  const cardTotal = pickCard ? pickCard.v : 0;
  let npcCash = round2(Math.max(0, target - cardTotal));
  if (npcCash > npc.cash) npcCash = round2(npc.cash);
  if (npcCards.length === 0 && npcCash < 5) return null;
  const offer: TradeOffer = {
    id: makeId('o', rng),
    npcId: def.id,
    createdAt: now,
    expiresAt: now + 2 * 3600_000,
    npcCards: npcCards.map((c) => ({ ...c })),
    playerCardUids: [want.uid],
    npcCash,
    playerCash: 0,
    kind,
  };
  s.tradeOffers.unshift(offer);
  if (s.tradeOffers.length > 6) s.tradeOffers.length = 6;
  emit({ kind: 'trade-offer', npcName: def.name });
  return offer;
}

export function pruneOffers(s: GameState, now = Date.now()) {
  s.tradeOffers = s.tradeOffers.filter((o) => {
    if (o.expiresAt <= now) return false;
    const npc = s.npcs.find((n) => n.id === o.npcId);
    if (!npc) return false;
    if (!o.npcCards.every((c) => npc.cards.some((x) => x.uid === c.uid))) return false;
    return o.playerCardUids.every((u) => findCard(s, u) && !cardLock(s, u));
  });
}

export function acceptOffer(s: GameState, offerId: string, now = Date.now()) {
  pruneOffers(s, now);
  const o = s.tradeOffers.find((x) => x.id === offerId);
  if (!o) throw new Error('This offer has expired.');
  const res = executeTrade(s, { npcId: o.npcId, playerUids: o.playerCardUids, npcUids: o.npcCards.map((c) => c.uid), playerCash: o.playerCash, npcCash: o.npcCash }, now, true);
  s.tradeOffers = s.tradeOffers.filter((x) => x.id !== offerId);
  return res;
}

export function declineOffer(s: GameState, offerId: string) {
  s.tradeOffers = s.tradeOffers.filter((x) => x.id !== offerId);
}
