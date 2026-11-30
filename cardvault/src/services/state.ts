import { GAME_CONFIG } from '@/config/gameConfig';
import { round2 } from '@/lib/format';
import { makeId } from '@/lib/id';
import { newSeed } from '@/lib/rng';
import type { ActivityItem, GameState, Lifetime, Settings, Transaction, TxType } from '@/types';
import { emit } from './events';

export const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  haptics: true,
  reducedMotion: false,
  confirmSells: true,
  autoRevealBase: false,
};

export const EMPTY_LIFETIME: Lifetime = {
  packsOpened: 0,
  packsBought: 0,
  cardsPulled: 0,
  totalInvested: 0,
  totalSpentPacks: 0,
  totalSpentMarket: 0,
  totalSpentGrading: 0,
  totalSold: 0,
  realizedProfit: 0,
  lifetimeEarnings: 0,
  cardsSold: 0,
  cardsGraded: 0,
  gem10s: 0,
  tradesCompleted: 0,
  oneOfOnes: 0,
  rookiesPulled: 0,
  numberedPulled: 0,
  autosPulled: 0,
  cardsAcquired: 0,
  cardsBought: 0,
  highestCardValue: 0,
  peakCollection: 0,
  bestPull: null,
  packValueTotal: 0,
};

export function createInitialState(now = Date.now(), username = ''): GameState {
  const balance = GAME_CONFIG.startingBalance;
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    profile: { username, onboarded: false },
    balance,
    xp: 0,
    level: 1,
    cards: [],
    packs: [],
    ledger: [
      { id: makeId('tx'), ts: now, type: 'starting-balance', amount: balance, balanceAfter: balance, description: 'Starting balance' },
    ],
    activity: [],
    market: { listings: [], sales: [], lastTick: 0, lastRefresh: 0 },
    grading: [],
    npcs: [],
    tradeOffers: [],
    trades: [],
    achievements: {},
    setRewardsClaimed: [],
    discovered: [],
    serials: {},
    wishlist: [],
    showcase: [],
    daily: { lastClaimDay: null, streak: 0, challengeDay: -1, challenges: [], counters: {} },
    lifetime: { ...EMPTY_LIFETIME },
    snapshots: [],
    settings: { ...DEFAULT_SETTINGS },
    rngState: newSeed(),
    orphans: [],
  };
}

export class InsufficientFundsError extends Error {
  constructor(public needed: number, public available: number) {
    super(`Insufficient funds: need ${needed.toFixed(2)}, have ${available.toFixed(2)}`);
  }
}

export function canAfford(s: GameState, amount: number): boolean {
  return GAME_CONFIG.allowNegativeBalance || round2(s.balance) + 1e-9 >= round2(amount);
}

/** Record a transaction and apply it to the balance. Negative = money out. */
export function addTx(s: GameState, type: TxType, amount: number, description: string, ref?: string, now = Date.now()): Transaction {
  const amt = round2(amount);
  if (amt < 0 && !canAfford(s, -amt)) throw new InsufficientFundsError(-amt, s.balance);
  s.balance = round2(s.balance + amt);
  const tx: Transaction = { id: makeId('tx'), ts: now, type, amount: amt, balanceAfter: s.balance, description, ref };
  s.ledger.push(tx);
  if (s.ledger.length > GAME_CONFIG.maxLedger) s.ledger.splice(0, s.ledger.length - GAME_CONFIG.maxLedger);
  if (amt > 0 && type !== 'starting-balance') s.lifetime.lifetimeEarnings = round2(s.lifetime.lifetimeEarnings + amt);
  return tx;
}

export function addActivity(s: GameState, icon: ActivityItem['icon'], text: string, value?: number, now = Date.now()) {
  s.activity.unshift({ id: makeId('a'), ts: now, icon, text, value });
  if (s.activity.length > GAME_CONFIG.maxActivity) s.activity.length = GAME_CONFIG.maxActivity;
}

export function bumpCounter(s: GameState, key: string, by = 1) {
  s.daily.counters[key] = (s.daily.counters[key] ?? 0) + by;
}

export { emit };
