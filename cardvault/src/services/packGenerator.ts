import { PARALLEL_ORDER } from '@/data/cards/parallels';
import { TEMPLATES_BY_SET, getTemplate, printRun } from '@/data/cards/catalog';
import { PLAYER_BY_ID } from '@/data/players';
import { makeId } from '@/lib/id';
import type { Rng } from '@/lib/rng';
import type { CardTemplate, OwnedCard, PackDef, PackSlot, ParallelId } from '@/types';

export type SerialRegistry = Record<string, number[]>;

export const serialKey = (templateId: string, parallel: ParallelId) => `${templateId}|${parallel}`;

/** Card pool for a pack slot. */
export function slotPool(pack: PackDef, slot: PackSlot): CardTemplate[] {
  let pool = pack.setIds.flatMap((id) => TEMPLATES_BY_SET[id] ?? []);
  if (slot.rookieOnly) pool = pool.filter((t) => t.rookie);
  if (pack.legendsOnly) pool = pool.filter((t) => PLAYER_BY_ID[t.playerId]?.legend);
  return pool;
}

/** Chance weight for picking a given template: higher-value cards are scarcer. */
export function templateWeight(t: CardTemplate): number {
  return 1 / Math.pow(Math.max(1, t.baseValue), 0.8);
}

/** Normalised odds (0..1) for a slot, exactly as used by the generator. */
export function slotOdds(slot: PackSlot): { parallel: ParallelId; p: number }[] {
  const entries = PARALLEL_ORDER.filter((p) => (slot.odds[p] ?? 0) > 0).map((p) => ({ parallel: p, w: slot.odds[p] as number }));
  const total = entries.reduce((s, e) => s + e.w, 0);
  return entries.map((e) => ({ parallel: e.parallel, p: e.w / total }));
}

/** Probability that a pack contains at least one card of the given parallel. */
export function packOddsAtLeastOne(pack: PackDef, parallel: ParallelId): number {
  let none = 1;
  for (const slot of pack.slots) {
    const p = slotOdds(slot).find((o) => o.parallel === parallel)?.p ?? 0;
    none *= Math.pow(1 - p, slot.count);
  }
  return 1 - none;
}

export function packCardCount(pack: PackDef): number {
  return pack.slots.reduce((s, x) => s + x.count, 0);
}

export function rollQuality(rng: Rng): number {
  // Pack-fresh cards are mostly Near Mint, with a tail of lower-quality copies.
  const r = rng.next();
  return Math.round((100 - 44 * Math.pow(r, 4)) * 10) / 10;
}

function pickSerial(rng: Rng, run: number, issued: number[]): number | null {
  if (issued.length >= run) return null;
  if (run === 1) return 1;
  const taken = new Set(issued);
  // Dense registries: pick from the remaining list. Sparse: rejection sample.
  if (issued.length > run * 0.5) {
    const free: number[] = [];
    for (let i = 1; i <= run; i++) if (!taken.has(i)) free.push(i);
    return rng.pick(free);
  }
  for (let i = 0; i < 50; i++) {
    const n = rng.int(1, run);
    if (!taken.has(n)) return n;
  }
  for (let i = 1; i <= run; i++) if (!taken.has(i)) return i;
  return null;
}

export interface GenerateContext {
  rng: Rng;
  serials: SerialRegistry;
  now: number;
  packUid?: string;
}

/**
 * Mint a single card of a given template/parallel, respecting serial limits.
 * Returns null if every serial for that parallel has already been issued.
 */
export function mintCard(template: CardTemplate, parallel: ParallelId, ctx: GenerateContext, source: OwnedCard['source'], cost = 0, quality?: number): OwnedCard | null {
  const run = printRun(template.setId, parallel);
  let serial: number | null = null;
  if (run != null) {
    const key = serialKey(template.id, parallel);
    const issued = ctx.serials[key] ?? [];
    serial = pickSerial(ctx.rng, run, issued);
    if (serial == null) return null;
    ctx.serials[key] = [...issued, serial];
  }
  return {
    uid: makeId('c', ctx.rng, 12),
    templateId: template.id,
    parallel,
    serial,
    quality: quality ?? rollQuality(ctx.rng),
    grade: null,
    acquiredAt: ctx.now,
    cost,
    source,
    sourceRef: ctx.packUid,
    favorite: false,
    protected: false,
    history: [],
  };
}

/**
 * Generate the contents of a pack using weighted random selection.
 * - Each slot rolls a parallel from its own odds table.
 * - A template is drawn from the slot's pool (weighted toward lower-value cards).
 * - Serial-numbered parallels never exceed their print run; if a parallel is
 *   exhausted for a template, another template is tried, then the parallel is
 *   stepped down one tier.
 * - The cost basis of the pack is split across the cards by value share.
 */
export function generatePack(pack: PackDef, ctx: GenerateContext): OwnedCard[] {
  const cards: OwnedCard[] = [];
  for (const slot of pack.slots) {
    const pool = slotPool(pack, slot);
    if (pool.length === 0) continue;
    const odds = slotOdds(slot);
    for (let i = 0; i < slot.count; i++) {
      let parallel = ctx.rng.weighted(odds, (o) => o.p).parallel;
      let card: OwnedCard | null = null;
      for (let step = 0; step < PARALLEL_ORDER.length && !card; step++) {
        for (let attempt = 0; attempt < 12 && !card; attempt++) {
          const t = ctx.rng.weighted(pool, templateWeight);
          card = mintCard(t, parallel, ctx, 'pack');
        }
        if (!card) {
          const idx = PARALLEL_ORDER.indexOf(parallel);
          parallel = PARALLEL_ORDER[Math.max(0, idx - 1)];
        }
      }
      if (card) cards.push(card);
    }
  }
  return cards;
}

/** Distribute a pack's price across its cards as their cost basis. */
export function assignCostBasis(cards: OwnedCard[], pricePaid: number, valueOf: (c: OwnedCard) => number): OwnedCard[] {
  const values = cards.map(valueOf);
  const total = values.reduce((s, v) => s + v, 0) || 1;
  let assigned = 0;
  return cards.map((c, i) => {
    const share = i === cards.length - 1 ? Math.round((pricePaid - assigned) * 100) / 100 : Math.round(((pricePaid * values[i]) / total) * 100) / 100;
    assigned += share;
    return { ...c, cost: share };
  });
}

export function templateFor(card: OwnedCard) {
  return getTemplate(card.templateId);
}

/**
 * Expected (average) market value of a pack, computed analytically from the
 * same odds and pool weights the generator uses. Shown in the shop for transparency.
 */
export function expectedPackValue(pack: PackDef, multiplier: (p: ParallelId) => number): number {
  let ev = 0;
  for (const slot of pack.slots) {
    const pool = slotPool(pack, slot);
    if (!pool.length) continue;
    const tw = pool.reduce((s, t) => s + templateWeight(t), 0);
    const avgBase = pool.reduce((s, t) => s + templateWeight(t) * t.baseValue, 0) / tw;
    const avgMult = slotOdds(slot).reduce((s, o) => s + o.p * multiplier(o.parallel), 0);
    ev += slot.count * avgBase * avgMult * 0.97;
  }
  return Math.round(ev * 100) / 100;
}

/** Highest-value possible cards in a pack (for the "chase cards" list). */
export function chaseCards(pack: PackDef, n = 6): CardTemplate[] {
  const pool = new Map<string, CardTemplate>();
  for (const slot of pack.slots) for (const t of slotPool(pack, slot)) pool.set(t.id, t);
  return [...pool.values()].sort((a, b) => b.baseValue - a.baseValue).slice(0, n);
}
