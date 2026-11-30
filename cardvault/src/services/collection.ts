import { cardInfo } from '@/data/cards/catalog';
import { PARALLELS } from '@/data/cards/parallels';
import { round2 } from '@/lib/format';
import type { GameState, OwnedCard, Sport } from '@/types';
import { cardValue } from './pricing';

export function collectionValue(s: GameState, now = Date.now()): number {
  let v = 0;
  for (const c of s.cards) v += cardValue(c, now);
  return round2(v);
}

/** Cost basis of cards currently held. */
export function holdingsCost(s: GameState): number {
  return round2(s.cards.reduce((sum, c) => sum + c.cost, 0));
}

export function findCard(s: GameState, uid: string): OwnedCard | undefined {
  return s.cards.find((c) => c.uid === uid);
}

export function isListed(s: GameState, uid: string): boolean {
  return s.market.listings.some((l) => l.sellerIsPlayer && l.card.uid === uid);
}

export function isInGrading(s: GameState, uid: string): boolean {
  return s.grading.some((g) => g.cardUid === uid && !g.revealed);
}

export type CardLock = 'listed' | 'grading' | 'protected' | null;

/** Why a card can't leave the collection right now (sell/trade). */
export function cardLock(s: GameState, uid: string): CardLock {
  if (isInGrading(s, uid)) return 'grading';
  if (isListed(s, uid)) return 'listed';
  const c = findCard(s, uid);
  if (c?.protected) return 'protected';
  return null;
}

export function removeCard(s: GameState, uid: string): OwnedCard | undefined {
  const idx = s.cards.findIndex((c) => c.uid === uid);
  if (idx < 0) return undefined;
  const [card] = s.cards.splice(idx, 1);
  s.showcase = s.showcase.filter((u) => u !== uid);
  return card;
}

export function cardTitle(c: Pick<OwnedCard, 'templateId' | 'parallel'>): string {
  const info = cardInfo(c.templateId);
  if (!info) return 'Unknown card';
  return `${info.set.year} ${info.set.brand} ${info.player.name}`;
}

export function cardSport(c: Pick<OwnedCard, 'templateId'>): Sport | null {
  return cardInfo(c.templateId)?.player.sport ?? null;
}

/** Copies of the same template + parallel (ungraded) owned more than once. */
export function duplicateGroups(s: GameState): OwnedCard[][] {
  const groups = new Map<string, OwnedCard[]>();
  for (const c of s.cards) {
    const k = `${c.templateId}|${c.parallel}`;
    const arr = groups.get(k) ?? [];
    arr.push(c);
    groups.set(k, arr);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

export function rarityOf(c: Pick<OwnedCard, 'parallel'>) {
  return PARALLELS[c.parallel].rarity;
}
