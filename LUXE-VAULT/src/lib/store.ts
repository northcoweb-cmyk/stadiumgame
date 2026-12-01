import { useSyncExternalStore } from 'react';
import { ECONOMY } from '../data/catalog';
import { advanceMarket, initialPrices, makeNpcListing } from './market';
import { ACHIEVEMENTS, ACHIEVEMENT_CHECKS, dailyChallengeIds, showroomFor } from './progression';
import { hashString, mulberry32, uid } from './rng';
import { todayKey } from './format';
import type { ActivityItem, GameState } from './types';
import { NPCS, WATCHES } from '../data/catalog';

export const SAVE_KEY = 'luxe-vault-save-v1';
export const SAVE_VERSION = 1;

/* ----------------------------- notifications ----------------------------- */

export interface Notice {
  id: string;
  title: string;
  body?: string;
  tone: 'gold' | 'good' | 'bad' | 'info';
}
type NoticeListener = (n: Notice) => void;
const noticeListeners = new Set<NoticeListener>();
export function onNotice(fn: NoticeListener) {
  noticeListeners.add(fn);
  return () => noticeListeners.delete(fn);
}
let held: Notice[] | null = null;
export function notify(title: string, body?: string, tone: Notice['tone'] = 'info') {
  const n = { id: uid('n'), title, body, tone };
  if (held) held.push(n);
  else noticeListeners.forEach((l) => l(n));
}
/** Hold notifications (e.g. achievements) so they don't spoil a box reveal; release later. */
const clearListeners = new Set<() => void>();
export function onClearNotices(fn: () => void) {
  clearListeners.add(fn);
  return () => clearListeners.delete(fn);
}
export function holdNotices(on: boolean) {
  if (on) {
    held = held ?? [];
    // Hide toasts that are still on screen so they never cover the opening scene's controls.
    clearListeners.forEach((l) => l());
    return;
  }
  const q = held ?? [];
  held = null;
  // Several unlocks at once are merged into a single, calmer notification.
  const ach = q.filter((n) => n.tone === 'gold');
  const rest = q.filter((n) => n.tone !== 'gold');
  const merged: Notice[] =
    ach.length > 1
      ? [
          {
            id: uid('n'),
            title: `${ach.length} achievements unlocked`,
            body: ach.map((n) => (n.body ?? '').split(' · ')[0]).join(' · '),
            tone: 'gold',
          },
        ]
      : ach;
  [...merged, ...rest].forEach((n, i) => setTimeout(() => noticeListeners.forEach((l) => l(n)), 400 + i * 300));
}

/* ------------------------------ state setup ------------------------------ */

function seededCollections(seed: number): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const npc of NPCS) {
    const r = mulberry32(seed ^ hashString(npc.id));
    const pool = WATCHES.filter((w) => w.marketValue <= npc.budget * 0.6);
    const fav = pool.filter((w) => npc.favoriteBrands.includes(w.brand));
    const picks = new Set<string>();
    let guard = 0;
    while (picks.size < 5 && guard++ < 100) {
      const src = fav.length && r() < 0.65 ? fav : pool;
      picks.add(src[Math.floor(r() * src.length)].id);
    }
    out[npc.id] = Array.from(picks);
  }
  return out;
}

export function newGame(now = Date.now()): GameState {
  const seed = (now ^ 0x5f3759df) >>> 0;
  const s: GameState = {
    version: SAVE_VERSION,
    createdAt: now,
    playerName: 'Collector',
    balance: ECONOMY.startingBalance,
    xp: 0,
    owned: [],
    listings: [],
    npcListings: [],
    npcCollections: seededCollections(seed),
    prices: initialPrices(seed),
    marketTick: 0,
    lastTickAt: now,
    showroomLevel: 1,
    display: Array(showroomFor(1).slots).fill(null),
    lastViewingClaim: now,
    achievements: {},
    daily: { date: '', challenges: [], dayCounters: {} },
    stats: {
      boxesOpened: 0,
      boxesByType: {},
      spentOnBoxes: 0,
      salesCount: 0,
      profitableSales: 0,
      tradesCompleted: 0,
      marketBuys: 0,
      bestPullValue: 0,
      bestPullId: null,
      totalSalesValue: 0,
    },
    activity: [],
    settings: { sound: true, haptics: true, fastOpen: false },
    lastAllowance: '',
    lastStipend: 0,
  };
  const r = mulberry32(seed);
  for (let i = 0; i < ECONOMY.market.npcListingCount; i++) s.npcListings.push(makeNpcListing(s, r, now));
  return ensureDaily(s);
}

export function ensureDaily(s: GameState): GameState {
  const key = todayKey();
  if (s.daily.date === key) return s;
  return {
    ...s,
    daily: {
      date: key,
      challenges: dailyChallengeIds(key).map((id) => ({ id, progress: 0, claimed: false })),
      dayCounters: {},
    },
  };
}

function migrate(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as GameState;
  if (typeof s.balance !== 'number' || !Array.isArray(s.owned)) return null;
  const fresh = newGame(s.createdAt || Date.now());
  // Fill any fields added in later versions; drop watches no longer in the catalog.
  const merged: GameState = {
    ...fresh,
    ...s,
    stats: { ...fresh.stats, ...s.stats },
    settings: { ...fresh.settings, ...s.settings },
    daily: s.daily && s.daily.dayCounters ? s.daily : fresh.daily,
    prices: { ...fresh.prices, ...s.prices },
  };
  const valid = new Set(WATCHES.map((w) => w.id));
  merged.owned = merged.owned.filter((o) => valid.has(o.watchId));
  merged.npcListings = merged.npcListings.filter((l) => valid.has(l.watchId));
  const ownedIds = new Set(merged.owned.map((o) => o.uid));
  merged.listings = merged.listings.filter((l) => ownedIds.has(l.uid));
  merged.display = merged.display.map((d) => (d && ownedIds.has(d) ? d : null));
  for (const npc of NPCS) if (!merged.npcCollections[npc.id]) merged.npcCollections[npc.id] = fresh.npcCollections[npc.id];
  merged.version = SAVE_VERSION;
  return merged;
}

function load(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const m = migrate(JSON.parse(raw));
      if (m) return ensureDaily(m);
    }
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return newGame();
}

/* ------------------------------- the store ------------------------------- */

let state: GameState = typeof localStorage !== 'undefined' ? load() : newGame();
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function getState(): GameState {
  return state;
}

export function saveNow() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable */
  }
}

function scheduleSave() {
  if (typeof localStorage === 'undefined') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 250);
}

export function addActivity(s: GameState, item: Omit<ActivityItem, 'id' | 'at'>): GameState {
  const a: ActivityItem = { id: uid('a'), at: Date.now(), ...item };
  return { ...s, activity: [a, ...s.activity].slice(0, 60) };
}

export function bump(s: GameState, counter: string, by = 1): GameState {
  const c = { ...s.daily.dayCounters, [counter]: (s.daily.dayCounters[counter] ?? 0) + by };
  return { ...s, daily: { ...s.daily, dayCounters: c } };
}

/** Post-processing after every change: achievements unlock and pay out. */
function postProcess(s: GameState): GameState {
  let next = s;
  for (const a of ACHIEVEMENTS) {
    if (next.achievements[a.id]) continue;
    const check = ACHIEVEMENT_CHECKS[a.id];
    if (check && check(next)) {
      next = {
        ...next,
        achievements: { ...next.achievements, [a.id]: Date.now() },
        balance: next.balance + a.reward,
        xp: next.xp + a.xp,
      };
      next = addActivity(next, { kind: 'reward', text: `Achievement · ${a.title}`, amount: a.reward });
      notify(`Achievement unlocked`, `${a.title} · +$${a.reward.toLocaleString('en-US')} · +${a.xp} XP`, 'gold');
    }
  }
  return next;
}

export function commit(next: GameState) {
  if (next.balance < 0) throw new Error('Invariant violated: negative balance');
  state = postProcess(ensureDaily(next));
  scheduleSave();
  listeners.forEach((l) => l());
}

export function replaceState(next: GameState) {
  state = next;
  saveNow();
  listeners.forEach((l) => l());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useGame(): GameState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/* ----------------------------- market clock ------------------------------ */

const TICK_MS = ECONOMY.market.tickSeconds * 1000;

/** Advance the simulated market for elapsed real time (capped for long absences). */
export function runMarketClock(now = Date.now()) {
  const s = state;
  const due = Math.floor((now - s.lastTickAt) / TICK_MS);
  if (due <= 0) return;
  const n = Math.min(due, ECONOMY.market.maxCatchUpTicks);
  const r = mulberry32((now ^ (s.marketTick * 7919)) >>> 0);
  const res = advanceMarket(s, n, r, now);
  let next: GameState = {
    ...s,
    prices: res.prices,
    npcListings: res.npcListings,
    marketTick: res.tick,
    lastTickAt: s.lastTickAt + due * TICK_MS,
  };
  for (const ev of res.soldListings) {
    const owned = next.owned.find((o) => o.uid === ev.uid);
    if (!owned) continue;
    next = {
      ...next,
      owned: next.owned.filter((o) => o.uid !== ev.uid),
      listings: next.listings.filter((l) => l.uid !== ev.uid),
      display: next.display.map((d) => (d === ev.uid ? null : d)),
      balance: next.balance + ev.price,
      xp: next.xp + 10 + Math.max(0, Math.round((ev.price - owned.cost) / 200)),
      stats: {
        ...next.stats,
        salesCount: next.stats.salesCount + 1,
        profitableSales: next.stats.profitableSales + (ev.price > owned.cost ? 1 : 0),
        totalSalesValue: next.stats.totalSalesValue + ev.price,
      },
    };
    next = bump(next, 'sell');
    if (ev.price > owned.cost) next = bump(next, 'profit');
    next = addActivity(next, { kind: 'sale', text: `${ev.buyer} bought your listing`, amount: ev.price });
    notify('Listing sold', `${ev.buyer} paid $${ev.price.toLocaleString('en-US')}`, 'good');
  }
  commit(next);
}

/* ------------------------- persistence lifecycle ------------------------- */

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
    else runMarketClock();
  });
  // Ask the browser to keep our storage (reduces eviction risk on iOS).
  try {
    void navigator.storage?.persist?.();
  } catch {
    /* not supported */
  }
}

// Persist a brand-new game immediately so it survives an early app close.
try {
  if (typeof localStorage !== 'undefined' && !localStorage.getItem(SAVE_KEY)) saveNow();
} catch {
  /* storage unavailable */
}
