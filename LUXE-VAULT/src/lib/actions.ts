import { BOX_BY_ID, ECONOMY, NPC_BY_ID, RARITY_INFO, WATCH_BY_ID, rarityIndex } from '../data/catalog';
import { rollBox } from './boxes';
import { priceOf, sellerFloor } from './market';
import { CHALLENGES, SHOWROOM, rankFor, showroomFor } from './progression';
import { secureRandom, uid } from './rng';
import { addActivity, bump, commit, getState, newGame, replaceState } from './store';
import { todayKey } from './format';
import type { GameState, OwnedWatch, Rarity, Settings } from './types';

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

const SELL_RATE: number = ECONOMY.instantSellRate;

function serial(): string {
  return (
    'LV-' +
    Math.floor(secureRandom() * 0xfffff)
      .toString(16)
      .toUpperCase()
      .padStart(5, '0')
  );
}

function removeOwned(s: GameState, uids: string[]): GameState {
  const set = new Set(uids);
  return {
    ...s,
    owned: s.owned.filter((o) => !set.has(o.uid)),
    listings: s.listings.filter((l) => !set.has(l.uid)),
    display: s.display.map((d) => (d && set.has(d) ? null : d)),
  };
}

export function instantSellValue(s: GameState, watchId: string): number {
  return Math.round(priceOf(s, watchId) * SELL_RATE);
}

/* --------------------------------- boxes --------------------------------- */

export interface Pull {
  uid: string;
  watchId: string;
  rarity: Rarity;
  value: number;
}

export function openBoxes(boxId: string, count = 1): Result<{ pulls: Pull[] }> {
  const s = getState();
  const box = BOX_BY_ID[boxId];
  if (!box) return fail('Unknown box.');
  if (!Number.isInteger(count) || count < 1 || count > 10) return fail('Invalid quantity.');
  const cost = box.price * count;
  if (s.balance < cost) return fail(`You need ${'$' + cost.toLocaleString('en-US')} to open ${count > 1 ? `${count} boxes` : 'this box'}.`);

  let next: GameState = { ...s, balance: s.balance - cost };
  const pulls: Pull[] = [];
  const newOwned: OwnedWatch[] = [];
  // XP grows sub-linearly with box price so big spenders don't skip every rank.
  let xp = Math.round((Math.pow(box.price, 0.75) / 4) * count);
  for (let i = 0; i < count; i++) {
    const { watchId, rarity } = rollBox(box, secureRandom);
    const value = priceOf(s, watchId);
    const o: OwnedWatch = {
      uid: uid('w'),
      watchId,
      acquiredAt: Date.now() + i,
      cost: box.price,
      source: 'box',
      favorite: false,
      serial: serial(),
    };
    newOwned.push(o);
    pulls.push({ uid: o.uid, watchId, rarity, value });
    xp += RARITY_INFO[rarity].xp;
  }
  const best = pulls.reduce((a, b) => (b.value > a.value ? b : a), pulls[0]);
  next = {
    ...next,
    owned: [...newOwned.reverse(), ...next.owned],
    xp: next.xp + xp,
    stats: {
      ...next.stats,
      boxesOpened: next.stats.boxesOpened + count,
      boxesByType: { ...next.stats.boxesByType, [box.id]: (next.stats.boxesByType[box.id] ?? 0) + count },
      spentOnBoxes: next.stats.spentOnBoxes + cost,
      bestPullValue: Math.max(next.stats.bestPullValue, best.value),
      bestPullId: best.value > next.stats.bestPullValue ? best.watchId : next.stats.bestPullId,
    },
  };
  next = bump(next, 'open', count);
  if (box.price >= 2500) next = bump(next, 'open-luxury', count);
  const rareCount = pulls.filter((p) => rarityIndex(p.rarity) >= 2).length;
  if (rareCount) next = bump(next, 'pull-rare', rareCount);
  for (const p of pulls) {
    const w = WATCH_BY_ID[p.watchId];
    next = addActivity(next, { kind: 'box', text: `${box.name} box · ${w.brand} ${w.model}`, amount: p.value });
  }
  commit(next);
  return { ok: true, pulls };
}

/* ------------------------------ collection ------------------------------- */

export function quickSell(uids: string[]): Result<{ total: number }> {
  const s = getState();
  const items = uids.map((u) => s.owned.find((o) => o.uid === u));
  if (!uids.length || items.some((o) => !o)) return fail("You don't own that watch.");
  let total = 0;
  let profitable = 0;
  for (const o of items as OwnedWatch[]) {
    const v = instantSellValue(s, o.watchId);
    total += v;
    if (v > o.cost) profitable++;
  }
  let next = removeOwned(s, uids);
  next = {
    ...next,
    balance: next.balance + total,
    xp: next.xp + 5 * uids.length,
    stats: {
      ...next.stats,
      salesCount: next.stats.salesCount + uids.length,
      profitableSales: next.stats.profitableSales + profitable,
      totalSalesValue: next.stats.totalSalesValue + total,
    },
  };
  next = bump(next, 'sell', uids.length);
  if (profitable) next = bump(next, 'profit', profitable);
  const label = uids.length === 1 ? `${WATCH_BY_ID[(items[0] as OwnedWatch).watchId].model}` : `${uids.length} watches`;
  next = addActivity(next, { kind: 'sale', text: `Sold ${label} to the dealer`, amount: total });
  commit(next);
  return { ok: true, total };
}

export function toggleFavorite(u: string) {
  const s = getState();
  commit({ ...s, owned: s.owned.map((o) => (o.uid === u ? { ...o, favorite: !o.favorite } : o)) });
}

/* -------------------------------- market --------------------------------- */

export function listWatch(u: string, price: number): Result {
  const s = getState();
  const o = s.owned.find((x) => x.uid === u);
  if (!o) return fail("You don't own that watch.");
  if (s.listings.some((l) => l.uid === u)) return fail('That watch is already listed.');
  if (!Number.isFinite(price) || price < 1 || price > 50_000_000) return fail('Enter a valid asking price.');
  if (s.listings.length >= ECONOMY.market.maxPlayerListings) return fail('You have reached the listing limit.');
  let next: GameState = {
    ...s,
    listings: [...s.listings, { uid: u, price: Math.round(price), listedAt: Date.now() }],
    display: s.display.map((d) => (d === u ? null : d)),
  };
  next = bump(next, 'list');
  next = addActivity(next, { kind: 'market', text: `Listed ${WATCH_BY_ID[o.watchId].model}`, amount: Math.round(price) });
  commit(next);
  return { ok: true };
}

export function unlist(u: string): Result {
  const s = getState();
  if (!s.listings.some((l) => l.uid === u)) return fail('Listing not found.');
  commit({ ...s, listings: s.listings.filter((l) => l.uid !== u) });
  return { ok: true };
}

function buyAt(listingId: string, price: number, negotiated: boolean): Result<{ uid: string }> {
  const s = getState();
  const l = s.npcListings.find((x) => x.id === listingId);
  if (!l) return fail('This listing is no longer available.');
  if (s.balance < price) return fail('Insufficient balance for this purchase.');
  const o: OwnedWatch = {
    uid: uid('w'),
    watchId: l.watchId,
    acquiredAt: Date.now(),
    cost: price,
    source: 'market',
    favorite: false,
    serial: serial(),
  };
  let next: GameState = {
    ...s,
    balance: s.balance - price,
    owned: [o, ...s.owned],
    npcListings: s.npcListings.filter((x) => x.id !== listingId),
    xp: s.xp + 15,
    stats: { ...s.stats, marketBuys: s.stats.marketBuys + 1 },
  };
  next = bump(next, 'buy');
  if (negotiated && price < l.price) next = bump(next, 'deal');
  const npc = NPC_BY_ID[l.npcId];
  next = addActivity(next, { kind: 'buy', text: `Bought ${WATCH_BY_ID[l.watchId].model} from ${npc.name}`, amount: -price });
  commit(next);
  return { ok: true, uid: o.uid };
}

export function buyListing(listingId: string): Result<{ uid: string }> {
  const l = getState().npcListings.find((x) => x.id === listingId);
  if (!l) return fail('This listing is no longer available.');
  return buyAt(listingId, l.price, false);
}

export function acceptCounter(listingId: string): Result<{ uid: string }> {
  const l = getState().npcListings.find((x) => x.id === listingId);
  if (!l || !l.counter) return fail('No counter-offer on the table.');
  return buyAt(listingId, l.counter, true);
}

export type NegotiationOutcome =
  | { outcome: 'accepted'; price: number; uid: string }
  | { outcome: 'countered'; counter: number; message: string }
  | { outcome: 'rejected'; message: string }
  | { outcome: 'walked'; message: string };

export function negotiate(listingId: string, offer: number): Result<NegotiationOutcome> {
  const s = getState();
  const l = s.npcListings.find((x) => x.id === listingId);
  if (!l) return fail('This listing is no longer available.');
  if (!Number.isFinite(offer) || offer <= 0) return fail('Enter a valid offer.');
  if (offer > s.balance) return fail("You can't offer more than your balance.");
  const npc = NPC_BY_ID[l.npcId];
  const floor = sellerFloor(s, l);
  if (offer >= floor) {
    const price = Math.min(Math.round(offer), l.price);
    const r = buyAt(listingId, price, true);
    if (!r.ok) return r;
    return { ok: true, outcome: 'accepted', price, uid: r.uid };
  }
  const patience = l.patience - 1;
  if (patience <= 0) {
    commit({ ...getState(), npcListings: s.npcListings.filter((x) => x.id !== listingId) });
    return { ok: true, outcome: 'walked', message: `${npc.name} has withdrawn the listing.` };
  }
  const lines: Record<string, [string, string]> = {
    shrewd: ['I know exactly what this is worth.', 'That is not a serious offer.'],
    generous: ['Meet me a little closer and it is yours.', "I'd like to help, but I can't go that low."],
    impulsive: ['Ha — tempting. How about this?', 'No. Next.'],
    purist: ['This piece deserves a fair price.', 'Respectfully, no.'],
    hype: ['Everyone wants this one right now.', 'Do you know what these are trading for?'],
    patient: ['I am in no hurry. Here is my number.', 'I can wait for the right buyer.'],
  };
  if (offer >= floor * 0.86) {
    const counter = Math.max(floor, Math.round((floor + l.price) / 2 / 10) * 10);
    const upd = s.npcListings.map((x) => (x.id === listingId ? { ...x, patience, counter: Math.min(counter, x.price) } : x));
    commit({ ...s, npcListings: upd });
    return { ok: true, outcome: 'countered', counter: Math.min(counter, l.price), message: lines[npc.personality][0] };
  }
  commit({ ...s, npcListings: s.npcListings.map((x) => (x.id === listingId ? { ...x, patience } : x)) });
  return { ok: true, outcome: 'rejected', message: lines[npc.personality][1] };
}

/* -------------------------------- trading -------------------------------- */

export interface TradeEvaluation {
  giveValue: number;
  getValue: number;
  npcValuation: number;
  npcRequirement: number;
  difference: number; // positive = you receive more market value
  accepted: boolean;
  interest: number; // 0..1.5
  reason?: string;
}

export function evaluateTrade(npcId: string, giveUids: string[], getIds: string[], cash: number): TradeEvaluation | null {
  const s = getState();
  const npc = NPC_BY_ID[npcId];
  if (!npc) return null;
  const give = giveUids.map((u) => s.owned.find((o) => o.uid === u)).filter(Boolean) as OwnedWatch[];
  const giveValue = give.reduce((t, o) => t + priceOf(s, o.watchId), 0);
  const getValue = getIds.reduce((t, id) => t + priceOf(s, id), 0);
  const demand: Record<string, number> = { shrewd: 1.1, generous: 0.96, impulsive: 1.0, purist: 1.03, hype: 1.05, patient: 1.04 };
  let npcValuation = cash;
  for (const o of give) {
    const w = WATCH_BY_ID[o.watchId];
    let v = priceOf(s, o.watchId);
    if (npc.favoriteBrands.includes(w.brand)) v *= 1.1;
    if (npc.personality === 'hype' && rarityIndex(w.rarity) >= 4) v *= 1.08;
    npcValuation += v;
  }
  const npcRequirement = getValue * demand[npc.personality] * npc.willingness;
  let reason: string | undefined;
  let accepted = npcValuation >= npcRequirement && (give.length > 0 || cash > 0) && getIds.length > 0;
  if (npc.personality === 'purist' && give.some((o) => !npc.favoriteBrands.includes(WATCH_BY_ID[o.watchId].brand))) {
    accepted = false;
    reason = `${npc.name.split(' ')[0]} only collects ${npc.favoriteBrands.join(' & ')}.`;
  }
  if (cash < 0 && -cash > npc.budget) {
    accepted = false;
    reason = `${npc.name.split(' ')[0]} can't pay that much cash.`;
  }
  return {
    giveValue: giveValue + Math.max(0, cash),
    getValue: getValue + Math.max(0, -cash),
    npcValuation,
    npcRequirement,
    difference: getValue + Math.max(0, -cash) - (giveValue + Math.max(0, cash)),
    accepted,
    interest: npcRequirement > 0 ? Math.min(1.5, Math.max(0, npcValuation / npcRequirement)) : 0,
    reason,
  };
}

export function proposeTrade(
  npcId: string,
  giveUids: string[],
  getIds: string[],
  cash: number,
): Result<{ accepted: boolean; message: string }> {
  const s = getState();
  const npc = NPC_BY_ID[npcId];
  if (!npc) return fail('Unknown collector.');
  if (!getIds.length) return fail('Choose at least one of their watches.');
  if (!giveUids.length && cash <= 0) return fail('Offer a watch or cash in return.');
  if (new Set(giveUids).size !== giveUids.length) return fail('Duplicate watch in offer.');
  for (const u of giveUids) {
    if (!s.owned.some((o) => o.uid === u)) return fail("You can't trade a watch you don't own.");
    if (s.listings.some((l) => l.uid === u)) return fail('Remove the market listing before trading that watch.');
  }
  const coll = [...(s.npcCollections[npcId] ?? [])];
  for (const id of getIds) {
    const i = coll.indexOf(id);
    if (i < 0) return fail(`${npc.name} no longer has that watch.`);
    coll.splice(i, 1);
  }
  if (!Number.isFinite(cash)) return fail('Invalid cash amount.');
  if (cash > s.balance) return fail('Insufficient balance for the cash portion.');
  const ev = evaluateTrade(npcId, giveUids, getIds, cash)!;
  if (!ev.accepted) {
    return {
      ok: true,
      accepted: false,
      message: ev.reason ?? (ev.interest > 0.9 ? 'Close — sweeten it a little.' : 'Not interested at those terms.'),
    };
  }
  const giveIds = giveUids.map((u) => s.owned.find((o) => o.uid === u)!.watchId);
  let next = removeOwned(s, giveUids);
  const received: OwnedWatch[] = getIds.map((id) => ({
    uid: uid('w'),
    watchId: id,
    acquiredAt: Date.now(),
    cost: priceOf(s, id),
    source: 'trade',
    favorite: false,
    serial: serial(),
  }));
  next = {
    ...next,
    balance: next.balance - cash,
    owned: [...received, ...next.owned],
    npcCollections: { ...next.npcCollections, [npcId]: [...coll, ...giveIds] },
    xp: next.xp + 40,
    stats: { ...next.stats, tradesCompleted: next.stats.tradesCompleted + 1 },
  };
  next = bump(next, 'trade');
  next = addActivity(next, {
    kind: 'trade',
    text: `Traded with ${npc.name} for ${getIds.map((id) => WATCH_BY_ID[id].model).join(', ')}`,
  });
  commit(next);
  return { ok: true, accepted: true, message: 'Deal. A pleasure doing business.' };
}

/* ------------------------------- showroom -------------------------------- */

export function upgradeShowroom(): Result<{ level: number }> {
  const s = getState();
  if (s.showroomLevel >= SHOWROOM.length) return fail('Your showroom is fully upgraded.');
  const nextLevel = showroomFor(s.showroomLevel + 1);
  if (s.balance < nextLevel.cost) return fail(`Upgrade requires $${nextLevel.cost.toLocaleString('en-US')}.`);
  const display = [...s.display];
  while (display.length < nextLevel.slots) display.push(null);
  let next: GameState = {
    ...s,
    balance: s.balance - nextLevel.cost,
    showroomLevel: nextLevel.level,
    display,
    xp: s.xp + Math.round(nextLevel.cost / 100),
  };
  next = addActivity(next, { kind: 'upgrade', text: `Showroom upgraded · ${nextLevel.name}`, amount: -nextLevel.cost });
  commit(next);
  return { ok: true, level: nextLevel.level };
}

export function setDisplay(slot: number, u: string | null): Result {
  const s = getState();
  if (slot < 0 || slot >= s.display.length) return fail('Invalid display slot.');
  if (u && !s.owned.some((o) => o.uid === u)) return fail("You don't own that watch.");
  if (u && s.listings.some((l) => l.uid === u)) return fail('Listed watches cannot be displayed.');
  const display = s.display.map((d) => (d === u ? null : d));
  display[slot] = u;
  commit({ ...s, display });
  return { ok: true };
}

export function autoArrange(): Result<{ count: number }> {
  const s = getState();
  const listed = new Set(s.listings.map((l) => l.uid));
  const best = s.owned
    .filter((o) => !listed.has(o.uid))
    .sort((a, b) => priceOf(s, b.watchId) - priceOf(s, a.watchId))
    .slice(0, s.display.length)
    .map((o) => o.uid);
  const display = s.display.map((_, i) => best[i] ?? null);
  commit({ ...s, display });
  return { ok: true, count: best.length };
}

export function viewingFeesAvailable(s: GameState, now = Date.now()): number {
  const lvl = showroomFor(s.showroomLevel);
  const hours = Math.min(ECONOMY.viewingCapHours, (now - s.lastViewingClaim) / 3_600_000);
  const displayed = s.display.filter(Boolean) as string[];
  const value = displayed.reduce((t, u) => {
    const o = s.owned.find((x) => x.uid === u);
    return t + (o ? priceOf(s, o.watchId) : 0);
  }, 0);
  return Math.floor(hours * (value * lvl.viewingRate + displayed.length * lvl.perWatchFee));
}

export function claimViewing(): Result<{ amount: number }> {
  const s = getState();
  const amount = viewingFeesAvailable(s);
  if (amount < 1) return fail('No viewing fees to collect yet — display watches and check back later.');
  let next: GameState = { ...s, balance: s.balance + amount, lastViewingClaim: Date.now(), xp: s.xp + 5 };
  next = bump(next, 'viewing');
  next = addActivity(next, { kind: 'reward', text: 'Private viewing fees collected', amount });
  commit(next);
  return { ok: true, amount };
}

/* ---------------------------- daily & rewards ---------------------------- */

export function claimChallenge(id: string, progress: number): Result<{ reward: number }> {
  const s = getState();
  const def = CHALLENGES.find((c) => c.id === id);
  const st = s.daily.challenges.find((c) => c.id === id);
  if (!def || !st) return fail('Challenge not found.');
  if (st.claimed) return fail('Already claimed.');
  if (progress < def.target) return fail('Challenge not complete yet.');
  let next: GameState = {
    ...s,
    balance: s.balance + def.reward,
    xp: s.xp + def.xp,
    daily: { ...s.daily, challenges: s.daily.challenges.map((c) => (c.id === id ? { ...c, claimed: true } : c)) },
  };
  next = addActivity(next, { kind: 'reward', text: `Daily challenge · ${def.title}`, amount: def.reward });
  commit(next);
  return { ok: true, reward: def.reward };
}

export function allowanceAmount(s: GameState): number {
  return ECONOMY.dailyAllowance.base + ECONOMY.dailyAllowance.perRank * rankFor(s.xp).index;
}

export function claimAllowance(): Result<{ amount: number }> {
  const s = getState();
  const key = todayKey();
  if (s.lastAllowance === key) return fail('Already collected today.');
  const amount = allowanceAmount(s);
  let next: GameState = { ...s, balance: s.balance + amount, lastAllowance: key };
  next = addActivity(next, { kind: 'reward', text: 'Daily collector allowance', amount });
  commit(next);
  return { ok: true, amount };
}

/** Safety net so the game can never soft-lock: if you're broke with nothing to sell, you get a stipend. */
export function stipendAvailable(s: GameState, now = Date.now()): boolean {
  const cheapest = Math.min(...ECONOMY.boxes.map((b) => b.price));
  return (
    s.balance < cheapest &&
    s.owned.length === 0 &&
    s.listings.length === 0 &&
    now - s.lastStipend > ECONOMY.stipend.cooldownMinutes * 60_000
  );
}

export function claimStipend(): Result<{ amount: number }> {
  const s = getState();
  if (!stipendAvailable(s)) return fail('Stipend not available.');
  const amount: number = ECONOMY.stipend.amount;
  let next: GameState = { ...s, balance: s.balance + amount, lastStipend: Date.now() };
  next = addActivity(next, { kind: 'reward', text: 'Collector stipend', amount });
  commit(next);
  return { ok: true, amount };
}

/* -------------------------------- settings ------------------------------- */

export function updateSettings(patch: Partial<Settings>) {
  const s = getState();
  commit({ ...s, settings: { ...s.settings, ...patch } });
}

export function renamePlayer(name: string) {
  const s = getState();
  const clean = name.trim().slice(0, 24);
  if (clean) commit({ ...s, playerName: clean });
}

export function resetGame() {
  replaceState(newGame());
}
