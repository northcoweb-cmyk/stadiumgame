import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo } from '@/data/cards/catalog';
import { makeId } from '@/lib/id';
import type { Rng } from '@/lib/rng';
import type { GameState, GradeInfo, GradingSubmission } from '@/types';
import { addActivity, addTx, bumpCounter, emit } from './state';
import { cardLock, findCard } from './collection';
import { addXp, checkAchievements } from './progression';
import { cardValue } from './pricing';

const G = GAME_CONFIG.grading;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const half = (v: number) => Math.round(v * 2) / 2;

/**
 * Simulated grade. A card's hidden quality score drives the expected grade;
 * Gaussian noise keeps every submission suspenseful.
 *  quality 95 → ~42% Gem Mint 10, quality 90 → ~19%, quality 85 → ~6%.
 */
export function rollGrade(quality: number, rng: Rng, now = Date.now()): GradeInfo {
  const score = quality / 10 + 0.35 + rng.gaussian() * 0.75;
  const grade = clamp(Math.floor(score), 1, 10);
  const sub = () => clamp(half(grade + 0.25 + rng.gaussian() * 0.45), Math.max(1, grade - 1), 10);
  const subgrades = { centering: sub(), corners: sub(), edges: sub(), surface: sub() };
  // The lowest subgrade caps the overall grade, mirroring real-world grading.
  const low = Math.min(subgrades.centering, subgrades.corners, subgrades.edges, subgrades.surface);
  if (low < grade) {
    const k = (Object.keys(subgrades) as (keyof typeof subgrades)[]).find((key) => subgrades[key] === low)!;
    subgrades[k] = grade;
  }
  return {
    company: G.company,
    grade,
    label: G.gradeLabels[grade] ?? '',
    // Clearly simulated certification identifier — never a real-world cert number.
    certId: `${G.company}-SIM-${makeId('', rng, 8).slice(1)}`,
    gradedAt: now,
    subgrades,
  };
}

export function gradingTier(id: string) {
  return G.tiers.find((t) => t.id === id) ?? G.tiers[1];
}

export function canSubmit(s: GameState, uid: string): { ok: boolean; reason?: string } {
  const c = findCard(s, uid);
  if (!c) return { ok: false, reason: 'Card not found' };
  if (c.grade) return { ok: false, reason: 'Already graded' };
  const lock = cardLock(s, uid);
  if (lock === 'grading') return { ok: false, reason: 'Already submitted' };
  if (lock === 'listed') return { ok: false, reason: 'Remove the listing first' };
  return { ok: true };
}

export function submitForGrading(s: GameState, uid: string, tierId: string, rng: Rng, now = Date.now()): GradingSubmission {
  const check = canSubmit(s, uid);
  if (!check.ok) throw new Error(check.reason);
  const card = findCard(s, uid)!;
  const tier = gradingTier(tierId);
  const info = cardInfo(card.templateId);
  addTx(s, 'grading-fee', -tier.fee, `${tier.name} grading: ${info?.player.name ?? 'card'}`, uid, now);
  s.lifetime.totalSpentGrading += tier.fee;
  // Grading fees become part of the card's cost basis.
  card.cost = Math.round((card.cost + tier.fee) * 100) / 100;
  const sub: GradingSubmission = {
    id: makeId('g', rng),
    cardUid: uid,
    tierId: tier.id,
    submittedAt: now,
    readyAt: now + tier.seconds * 1000,
    fee: tier.fee,
    result: rollGrade(card.quality, rng, now + tier.seconds * 1000),
    revealed: false,
  };
  s.grading.push(sub);
  card.history.push({ ts: now, type: 'graded', note: `Submitted to ${G.companyName} (${tier.name})`, amount: -tier.fee });
  bumpCounter(s, 'graded');
  addXp(s, GAME_CONFIG.xp.gradeCard, now);
  return sub;
}

export function readySubmissions(s: GameState, now = Date.now()) {
  return s.grading.filter((g) => !g.revealed && g.readyAt <= now);
}

/** Apply a returned grade to the card. Returns the graded card. */
export function revealGrade(s: GameState, subId: string, now = Date.now()) {
  const sub = s.grading.find((g) => g.id === subId);
  if (!sub || sub.revealed || sub.readyAt > now) return null;
  const card = findCard(s, sub.cardUid);
  sub.revealed = true;
  if (!card) return null;
  const before = cardValue(card, now);
  card.grade = { ...sub.result, gradedAt: now };
  const after = cardValue(card, now);
  const info = cardInfo(card.templateId);
  card.history.push({ ts: now, type: 'graded', note: `Graded ${G.company} ${card.grade.grade} ${card.grade.label}` });
  s.lifetime.cardsGraded++;
  if (card.grade.grade === 10) {
    s.lifetime.gem10s++;
    addXp(s, GAME_CONFIG.xp.gem10, now);
  }
  addActivity(s, 'grade', `${info?.player.name ?? 'Card'} graded ${G.company} ${card.grade.grade}`, after, now);
  s.lifetime.highestCardValue = Math.max(s.lifetime.highestCardValue, after);
  checkAchievements(s, now);
  return { card, before, after };
}

export function notifyReadyGrades(s: GameState, now = Date.now(), lastCheck = 0) {
  const fresh = s.grading.filter((g) => !g.revealed && g.readyAt <= now && g.readyAt > lastCheck);
  if (fresh.length) emit({ kind: 'grade-ready', count: fresh.length });
}
