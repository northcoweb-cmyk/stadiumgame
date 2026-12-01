import { ECONOMY, WATCH_BY_ID, rarityIndex } from '../data/catalog';
import { hashString, mulberry32 } from './rng';
import { priceOf } from './market';
import type { GameState } from './types';

export interface RankDef {
  name: string;
  xp: number;
}
export const RANKS = ECONOMY.ranks as RankDef[];

export function rankFor(xp: number) {
  let i = 0;
  for (let k = 0; k < RANKS.length; k++) if (xp >= RANKS[k].xp) i = k;
  const cur = RANKS[i];
  const next = RANKS[i + 1] ?? null;
  const progress = next ? (xp - cur.xp) / (next.xp - cur.xp) : 1;
  return { index: i, rank: cur, next, progress: Math.max(0, Math.min(1, progress)) };
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  reward: number;
  xp: number;
}
export const ACHIEVEMENTS = ECONOMY.achievements as AchievementDef[];

export function collectionValue(s: GameState): number {
  return s.owned.reduce((sum, o) => sum + priceOf(s, o.watchId), 0);
}

/** Achievement conditions, evaluated against the current state. */
export const ACHIEVEMENT_CHECKS: Record<string, (s: GameState) => boolean> = {
  'first-watch': (s) => s.owned.length >= 1,
  'first-rolex': (s) => s.owned.some((o) => WATCH_BY_ID[o.watchId]?.brand === 'Rolex'),
  'five-watches': (s) => s.owned.length >= 5,
  'first-10k-watch': (s) => s.owned.some((o) => priceOf(s, o.watchId) >= 10_000),
  'collection-100k': (s) => collectionValue(s) >= 100_000,
  'five-brands': (s) => new Set(s.owned.map((o) => WATCH_BY_ID[o.watchId]?.brand)).size >= 5,
  'first-profitable-sale': (s) => s.stats.profitableSales >= 1,
  'first-legendary': (s) => s.owned.some((o) => rarityIndex(WATCH_BY_ID[o.watchId]?.rarity) >= 4) || s.stats.bestPullValue >= 60_000,
  'first-grail': (s) => s.owned.some((o) => WATCH_BY_ID[o.watchId]?.rarity === 'grail'),
  'first-trade': (s) => s.stats.tradesCompleted >= 1,
  'first-market-buy': (s) => s.stats.marketBuys >= 1,
  'first-upgrade': (s) => s.showroomLevel >= 2,
  'ten-boxes': (s) => s.stats.boxesOpened >= 10,
  'hundred-boxes': (s) => s.stats.boxesOpened >= 100,
  'first-patek': (s) => s.owned.some((o) => WATCH_BY_ID[o.watchId]?.brand === 'Patek Philippe'),
  'holy-trinity': (s) => {
    const b = new Set(s.owned.map((o) => WATCH_BY_ID[o.watchId]?.brand));
    return b.has('Patek Philippe') && b.has('Audemars Piguet') && b.has('Vacheron Constantin');
  },
  'full-showroom': (s) => s.display.length > 0 && s.display.every((d) => d !== null),
  'all-boxes': (s) => ECONOMY.boxes.every((b) => (s.stats.boxesByType[b.id] ?? 0) > 0),
  'million-collection': (s) => collectionValue(s) >= 1_000_000,
};

export interface ChallengeDef {
  id: string;
  title: string;
  target: number;
  counter: string;
  reward: number;
  xp: number;
}
export const CHALLENGES = ECONOMY.dailyChallenges as ChallengeDef[];

export function dailyChallengeIds(dateKey: string): string[] {
  const r = mulberry32(hashString('daily:' + dateKey));
  const ids = CHALLENGES.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, ECONOMY.dailyChallengeCount as number);
}

export function challengeProgress(s: GameState, id: string): number {
  const def = CHALLENGES.find((c) => c.id === id);
  if (!def) return 0;
  if (def.counter === 'state:displayed') return s.display.filter(Boolean).length;
  return s.daily.dayCounters[def.counter] ?? 0;
}

export interface ShowroomLevel {
  level: number;
  name: string;
  slots: number;
  cost: number;
  viewingRate: number;
  perWatchFee: number;
  description: string;
}
export const SHOWROOM = ECONOMY.showroom as ShowroomLevel[];

export function showroomFor(level: number): ShowroomLevel {
  return SHOWROOM[Math.max(0, Math.min(SHOWROOM.length - 1, level - 1))];
}
