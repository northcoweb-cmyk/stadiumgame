import type { BoxDef, Rarity } from './types';

/**
 * Box drop logic. The exact same tables drive both the displayed odds and the
 * actual roll, so the percentages shown in the UI are the real probabilities:
 *   P(watch) = Σ over tiers containing it of tier.chance / tier.watches.length
 */
export function rollBox(box: BoxDef, rand: () => number): { watchId: string; rarity: Rarity } {
  const total = box.drops.reduce((s, t) => s + t.chance, 0);
  let r = rand() * total;
  let tier = box.drops[box.drops.length - 1];
  for (const t of box.drops) {
    if (r < t.chance) {
      tier = t;
      break;
    }
    r -= t.chance;
  }
  const idx = Math.min(tier.watches.length - 1, Math.floor(rand() * tier.watches.length));
  return { watchId: tier.watches[idx], rarity: tier.rarity };
}

export interface DropOdds {
  watchId: string;
  rarity: Rarity;
  probability: number; // percent
}

export function dropOdds(box: BoxDef): DropOdds[] {
  const total = box.drops.reduce((s, t) => s + t.chance, 0);
  const out: DropOdds[] = [];
  for (const t of box.drops) {
    for (const id of t.watches) {
      out.push({ watchId: id, rarity: t.rarity, probability: ((t.chance / total) * 100) / t.watches.length });
    }
  }
  return out;
}

export function tierOdds(box: BoxDef): { rarity: Rarity; probability: number; count: number }[] {
  const total = box.drops.reduce((s, t) => s + t.chance, 0);
  return box.drops.map((t) => ({ rarity: t.rarity, probability: (t.chance / total) * 100, count: t.watches.length }));
}

/** Expected value of one box given a price function (reference or simulated game price). */
export function expectedValue(box: BoxDef, priceOf: (watchId: string) => number): number {
  return dropOdds(box).reduce((s, d) => s + (d.probability / 100) * priceOf(d.watchId), 0);
}

export function bestPossible(box: BoxDef, priceOf: (watchId: string) => number): number {
  return Math.max(...dropOdds(box).map((d) => priceOf(d.watchId)));
}
