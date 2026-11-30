import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo, getTemplate } from '@/data/cards/catalog';
import { PARALLELS } from '@/data/cards/parallels';
import { hash01 } from '@/lib/rng';
import { round2 } from '@/lib/format';
import type { Condition, OwnedCard, ParallelId } from '@/types';

const PERIOD_MS = GAME_CONFIG.market.periodHours * 3_600_000;

export function marketPeriod(ts = Date.now()): number {
  return Math.floor(ts / PERIOD_MS);
}

/** Smooth deterministic noise in [-1, 1] for a key over integer periods. */
function smoothNoise(key: string, t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const a = hash01(`${key}:${i}`) * 2 - 1;
  const b = hash01(`${key}:${i + 1}`) * 2 - 1;
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}

/**
 * Market factor for a card template at a point in time. Values drift modestly
 * (bounded to ±fluctuation) so the economy stays meaningful.
 */
export function marketFactor(templateId: string, ts = Date.now()): number {
  const A = GAME_CONFIG.market.fluctuation;
  const t = ts / PERIOD_MS;
  // A slow ~2-week cycle plus gentle noise: daily moves stay in the low single digits.
  const phase = hash01(`phase:${templateId}`) * 56;
  const wave = Math.sin(((t + phase) / 56) * Math.PI * 2);
  const noise = smoothNoise(`n:${templateId}`, t / 6);
  const f = 1 + A * (0.55 * wave + 0.45 * noise);
  return Math.min(1 + A, Math.max(1 - A, f));
}

export function conditionFromQuality(q: number): Condition {
  if (q >= 82) return 'Near Mint';
  if (q >= 70) return 'Excellent';
  if (q >= 55) return 'Very Good';
  if (q >= 40) return 'Good';
  return 'Poor';
}

export function gemPotential(q: number): 'High' | 'Medium' | 'Low' {
  if (q >= 93) return 'High';
  if (q >= 86) return 'Medium';
  return 'Low';
}

/** Bonus for serials that are especially desirable to collectors. */
export function serialBonus(card: Pick<OwnedCard, 'serial' | 'templateId' | 'parallel'>): number {
  if (card.serial == null || card.parallel === 'oneofone') return 1;
  const info = cardInfo(card.templateId);
  if (info && String(card.serial) === info.player.number.replace(/^0+(?=\d)/, '')) return 1.5; // jersey match
  if (card.serial === 1) return 1.25;
  return 1;
}

export function baseParallelValue(templateId: string, parallel: ParallelId, ts = Date.now()): number {
  const t = getTemplate(templateId);
  if (!t) return 0;
  return t.baseValue * PARALLELS[parallel].multiplier * marketFactor(templateId, ts);
}

export function cardValue(card: Pick<OwnedCard, 'templateId' | 'parallel' | 'quality' | 'grade' | 'serial'>, ts = Date.now()): number {
  const base = baseParallelValue(card.templateId, card.parallel, ts);
  const mult = card.grade
    ? GAME_CONFIG.grading.gradeMultipliers[card.grade.grade] ?? 1
    : GAME_CONFIG.conditionMultipliers[conditionFromQuality(card.quality)];
  return round2(Math.max(0.25, base * mult * serialBonus(card)));
}

/** Simulated price history for a card (one point per market period). */
export function priceHistory(card: Pick<OwnedCard, 'templateId' | 'parallel' | 'quality' | 'grade' | 'serial'>, points = 28, ts = Date.now()): { ts: number; value: number }[] {
  const out: { ts: number; value: number }[] = [];
  for (let i = points - 1; i >= 0; i--) {
    const t = ts - i * PERIOD_MS;
    out.push({ ts: t, value: cardValue(card, t) });
  }
  return out;
}

/** Percentage change in a template's market factor over the given number of periods. */
export function trend(templateId: string, periods = 4, ts = Date.now()): number {
  const now = marketFactor(templateId, ts);
  const then = marketFactor(templateId, ts - periods * PERIOD_MS);
  return now / then - 1;
}

export function quickSellPrice(card: OwnedCard, ts = Date.now()): number {
  return round2(cardValue(card, ts) * GAME_CONFIG.quickSellRate);
}
