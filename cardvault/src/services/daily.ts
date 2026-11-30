import { GAME_CONFIG } from '@/config/gameConfig';
import { CHALLENGES, CHALLENGE_BY_ID } from '@/data/challenges';
import { PACK_BY_ID, SPECIAL_PACK_IDS } from '@/data/packs';
import { createRng } from '@/lib/rng';
import { dayIndex, weekIndex } from '@/lib/time';
import type { GameState, PackDef } from '@/types';
import { addXp } from './progression';
import { addActivity, addTx } from './state';

/** Reset counters and roll today's challenges if the day changed. */
export function ensureDaily(s: GameState, now = Date.now()) {
  const today = dayIndex(now);
  if (s.daily.challengeDay === today && s.daily.challenges.length) return;
  const rng = createRng(today * 7919 + 17);
  const pool = [...CHALLENGES];
  const picks: string[] = [];
  const usedCounters = new Set<string>();
  while (picks.length < GAME_CONFIG.daily.challengesPerDay && pool.length) {
    const idx = Math.floor(rng.next() * pool.length);
    const [c] = pool.splice(idx, 1);
    if (usedCounters.has(c.counter)) continue;
    usedCounters.add(c.counter);
    picks.push(c.id);
  }
  s.daily.challengeDay = today;
  s.daily.counters = {};
  s.daily.challenges = picks.map((id) => ({ id, progress: 0, claimed: false }));
}

export function challengeProgress(s: GameState, id: string): number {
  const def = CHALLENGE_BY_ID[id];
  if (!def) return 0;
  return Math.min(def.target, s.daily.counters[def.counter] ?? 0);
}

export function claimChallenge(s: GameState, id: string, now = Date.now()): boolean {
  ensureDaily(s, now);
  const st = s.daily.challenges.find((c) => c.id === id);
  const def = CHALLENGE_BY_ID[id];
  if (!st || !def || st.claimed) return false;
  if (challengeProgress(s, id) < def.target) return false;
  st.claimed = true;
  st.progress = def.target;
  addTx(s, 'challenge-reward', def.rewardCash, `Daily challenge: ${def.title}`, id, now);
  addActivity(s, 'reward', `Challenge complete: ${def.title}`, def.rewardCash, now);
  addXp(s, GAME_CONFIG.xp.challenge, now);
  return true;
}

export function dailyRewardStatus(s: GameState, now = Date.now()) {
  const today = dayIndex(now);
  const claimedToday = s.daily.lastClaimDay === today;
  const continuing = s.daily.lastClaimDay === today - 1;
  const nextStreak = claimedToday ? s.daily.streak : continuing ? s.daily.streak + 1 : 1;
  const rewards = GAME_CONFIG.daily.rewards;
  const amount = rewards[Math.min(nextStreak, rewards.length) - 1];
  return { claimedToday, nextStreak, amount, streak: s.daily.streak };
}

export function claimDailyReward(s: GameState, now = Date.now()): number {
  const st = dailyRewardStatus(s, now);
  if (st.claimedToday) return 0;
  s.daily.lastClaimDay = dayIndex(now);
  s.daily.streak = st.nextStreak;
  addTx(s, 'daily-reward', st.amount, `Daily login reward (day ${st.nextStreak})`, undefined, now);
  addActivity(s, 'reward', `Daily reward collected — ${st.nextStreak}-day streak`, st.amount, now);
  return st.amount;
}

/** The special release featured this week (discounted). */
export function featuredPack(now = Date.now()): PackDef {
  const id = SPECIAL_PACK_IDS[weekIndex(now) % SPECIAL_PACK_IDS.length];
  return PACK_BY_ID[id];
}

export function packPrice(pack: PackDef, now = Date.now()): number {
  if (featuredPack(now).id === pack.id) return Math.round(pack.price * (1 - GAME_CONFIG.featuredDiscount) * 100) / 100;
  return pack.price;
}
