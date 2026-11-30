import { GAME_CONFIG } from '@/config/gameConfig';
import { ACHIEVEMENTS } from '@/data/achievements';
import { ALL_SETS, TEMPLATES_BY_SET } from '@/data/cards/catalog';
import type { GameState } from '@/types';
import { addActivity, addTx, emit } from './state';
import { collectionValue } from './collection';

const { levels } = GAME_CONFIG;

export function xpToNext(level: number): number {
  return Math.round(levels.base * Math.pow(level, levels.exponent));
}

/** Cumulative XP needed to reach a given level. */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(l);
  return total;
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (level < levels.max && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const start = xpForLevel(level);
  const next = level >= levels.max ? start : xpForLevel(level + 1);
  const span = Math.max(1, next - start);
  return { level, into: xp - start, span, pct: level >= levels.max ? 1 : (xp - start) / span };
}

export function levelTitle(level: number): string {
  let title: string = levels.titles[0].title;
  for (const t of levels.titles) if (level >= t.level) title = t.title;
  return title;
}

/** Things that unlock as the collector levels up (shown on the profile). */
export const LEVEL_UNLOCKS: { level: number; text: string }[] = [
  { level: 2, text: 'Premium packs: Select, Optic Football, Bowman Chrome, Rookie Chase packs' },
  { level: 3, text: 'Hobby packs: Prizm Basketball & Select Football, Rookie Rush special' },
  { level: 3, text: 'Collection Showcase display' },
  { level: 4, text: 'Topps Finest Hobby packs' },
  { level: 5, text: 'Legends Vault special release' },
  { level: 6, text: 'Ultimate Mystery Pack' },
  { level: 8, text: 'Premium Basketball Hobby Box' },
  { level: 10, text: 'Elite packs: National Treasures & The Cup, Vault Exclusive marketplace listings' },
  { level: 20, text: 'Ultra premium: Flawless Vault Pack' },
];

export const SHOWCASE_LEVEL = 3;

export function addXp(s: GameState, amount: number, now = Date.now()) {
  if (amount <= 0) return;
  s.xp = Math.round(s.xp + amount);
  const newLevel = levelFromXp(s.xp);
  while (s.level < newLevel) {
    s.level++;
    const cash = levels.cashPerLevel * s.level;
    addTx(s, 'level-reward', cash, `Level ${s.level} reward`, undefined, now);
    addActivity(s, 'level', `Reached level ${s.level} — ${levelTitle(s.level)}`, cash, now);
    emit({ kind: 'level-up', level: s.level, title: levelTitle(s.level), cash });
  }
}

// ── Sets ──

export function setProgress(s: GameState, setId: string) {
  const templates = TEMPLATES_BY_SET[setId] ?? [];
  const owned = new Set(s.cards.map((c) => c.templateId));
  const have = templates.filter((t) => owned.has(t.id));
  return {
    total: templates.length,
    owned: have.length,
    missing: templates.filter((t) => !owned.has(t.id)),
    pct: templates.length ? have.length / templates.length : 0,
    complete: templates.length > 0 && have.length === templates.length,
  };
}

/** Sets are "completed" once their reward is claimed (completion is permanent). */
export function completedSetCount(s: GameState): number {
  return s.setRewardsClaimed.length;
}

export function claimSetReward(s: GameState, setId: string, now = Date.now()): boolean {
  const set = ALL_SETS.find((x) => x.id === setId);
  if (!set || s.setRewardsClaimed.includes(setId)) return false;
  if (!setProgress(s, setId).complete) return false;
  s.setRewardsClaimed.push(setId);
  addTx(s, 'set-reward', set.rewardCash, `Set completed: ${set.name}`, setId, now);
  addActivity(s, 'set', `Completed ${set.name}`, set.rewardCash, now);
  addXp(s, set.rewardXp + GAME_CONFIG.xp.setComplete, now);
  emit({ kind: 'set-complete', setId, name: set.name });
  return true;
}

// ── Achievements ──

export function achievementCtx(s: GameState, now = Date.now()) {
  return { collectionValue: collectionValue(s, now), completedSets: completedSetCount(s) };
}

export function checkAchievements(s: GameState, now = Date.now()) {
  const ctx = achievementCtx(s, now);
  s.lifetime.peakCollection = Math.max(s.lifetime.peakCollection, ctx.collectionValue);
  for (const a of ACHIEVEMENTS) {
    if (s.achievements[a.id]) continue;
    if (a.progress(s, ctx) >= a.target) {
      s.achievements[a.id] = now;
      if (a.rewardCash > 0) addTx(s, 'achievement-reward', a.rewardCash, `Achievement: ${a.title}`, a.id, now);
      addActivity(s, 'achievement', `Achievement unlocked: ${a.title}`, a.rewardCash, now);
      emit({ kind: 'achievement', id: a.id, title: a.title, cash: a.rewardCash });
      addXp(s, GAME_CONFIG.xp.achievement, now);
    }
  }
}
