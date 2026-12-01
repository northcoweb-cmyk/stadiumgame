import watchesJson from './watches.json';
import manifestJson from './image-manifest.json';
import economyJson from './economy.json';
import npcsJson from './npcs.json';
import type { BoxDef, ImageRecord, Npc, Rarity, Watch } from '../lib/types';

export const WATCHES = watchesJson.watches as Watch[];
export const WATCH_BY_ID: Record<string, Watch> = Object.fromEntries(WATCHES.map((w) => [w.id, w]));
export const PRICE_SOURCE_NOTE = watchesJson.meta.priceNote as string;

export const IMAGE_RECORDS = manifestJson.images as ImageRecord[];
export const IMAGE_BY_ID: Record<string, ImageRecord> = Object.fromEntries(IMAGE_RECORDS.map((r) => [r.watchId, r]));

/** Path of a verified photograph for this watch, or null if none is bundled. */
export function imageFor(watchId: string): ImageRecord | null {
  const r = IMAGE_BY_ID[watchId];
  if (!r || !r.file || r.verification === 'missing') return null;
  return r;
}

export const ECONOMY = economyJson;
export const BOXES = economyJson.boxes as BoxDef[];
export const BOX_BY_ID: Record<string, BoxDef> = Object.fromEntries(BOXES.map((b) => [b.id, b]));
export const NPCS = npcsJson.npcs as Npc[];
export const NPC_BY_ID: Record<string, Npc> = Object.fromEntries(NPCS.map((n) => [n.id, n]));

export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'grail'];
export const RARITY_INFO = economyJson.rarities as Record<Rarity, { label: string; color: string; xp: number }>;
export const rarityIndex = (r: Rarity) => RARITIES.indexOf(r);

export const BRANDS = Array.from(new Set(WATCHES.map((w) => w.brand))).sort();
