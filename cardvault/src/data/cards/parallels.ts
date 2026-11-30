import type { ParallelDef, ParallelId, RarityTier } from '@/types';

// Global parallel ladder. Individual sets rename parallels and may override print runs.
export const PARALLELS: Record<ParallelId, ParallelDef> = {
  base: { id: 'base', label: 'Base', rarity: 'common', multiplier: 1, printRun: null, accent: '#9aa0aa' },
  silver: { id: 'silver', label: 'Silver', rarity: 'uncommon', multiplier: 4, printRun: null, accent: '#d9dee6' },
  holo: { id: 'holo', label: 'Holo', rarity: 'uncommon', multiplier: 6, printRun: null, accent: '#9fd3ff' },
  red: { id: 'red', label: 'Red', rarity: 'rare', multiplier: 10, printRun: 199, accent: '#d6463f' },
  purple: { id: 'purple', label: 'Purple', rarity: 'rare', multiplier: 16, printRun: 99, accent: '#8f5bd6' },
  green: { id: 'green', label: 'Green', rarity: 'epic', multiplier: 24, printRun: 49, accent: '#3fae6a' },
  black: { id: 'black', label: 'Black', rarity: 'epic', multiplier: 40, printRun: 25, accent: '#4a4f58' },
  gold: { id: 'gold', label: 'Gold', rarity: 'legendary', multiplier: 90, printRun: 10, accent: '#d4b25e' },
  auto: { id: 'auto', label: 'Autograph', rarity: 'legendary', multiplier: 45, printRun: 99, accent: '#e8e2cf' },
  patch: { id: 'patch', label: 'Patch Auto', rarity: 'legendary', multiplier: 120, printRun: 25, accent: '#c8a961' },
  oneofone: { id: 'oneofone', label: 'One of One', rarity: 'mythic', multiplier: 400, printRun: 1, accent: '#f1dea3' },
};

export const PARALLEL_ORDER: ParallelId[] = ['base', 'silver', 'holo', 'red', 'purple', 'green', 'black', 'gold', 'auto', 'patch', 'oneofone'];

export const RARITY_ORDER: RarityTier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export const RARITY_META: Record<RarityTier, { label: string; color: string }> = {
  common: { label: 'Common', color: '#8a909b' },
  uncommon: { label: 'Uncommon', color: '#c9ced6' },
  rare: { label: 'Rare', color: '#7fb4ff' },
  epic: { label: 'Epic', color: '#b28cff' },
  legendary: { label: 'Legendary', color: '#d4b25e' },
  mythic: { label: 'Mythic', color: '#f1dea3' },
};

export const isHit = (p: ParallelId) => p === 'auto' || p === 'patch' || p === 'oneofone' || p === 'gold';
export const isAutograph = (p: ParallelId) => p === 'auto' || p === 'patch';
