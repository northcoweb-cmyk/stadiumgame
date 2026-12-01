// Real card / pack images.
// Two sources, in priority order:
//   1. Photos the player adds in the app (stored on-device in IndexedDB).
//   2. Image files bundled with the app in src/assets/cards and src/assets/packs.
// When a real image exists it replaces the illustrated design.
import type { ParallelId } from '@/types';

// ── Bundled images (build time) ──
// Cards:  src/assets/cards/<setId>_<cardNumber>[_<parallel>].<jpg|png|webp>
//         e.g. prizm-bk-24_1.jpg  or  prizm-bk-24_1_silver.jpg
// Packs:  src/assets/packs/<packId>.<jpg|png|webp>   e.g. prizm-bk-hobby.png
const cardFiles = import.meta.glob('../assets/cards/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const packFiles = import.meta.glob('../assets/packs/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const base = (path: string) => path.split('/').pop()!.replace(/\.[^.]+$/, '').toLowerCase();

const BUNDLED_CARDS: Record<string, string> = {};
for (const [path, url] of Object.entries(cardFiles)) BUNDLED_CARDS[base(path)] = url;
const BUNDLED_PACKS: Record<string, string> = {};
for (const [path, url] of Object.entries(packFiles)) BUNDLED_PACKS[base(path)] = url;

export const cardKey = (templateId: string, parallel?: ParallelId) => `card:${templateId}${parallel ? `|${parallel}` : ''}`;
export const packKey = (packId: string) => `pack:${packId}`;

function bundledCard(templateId: string, parallel: ParallelId): string | undefined {
  const [setId, num] = templateId.split(':');
  const stem = `${setId}_${num}`.toLowerCase();
  return BUNDLED_CARDS[`${stem}_${parallel}`] ?? BUNDLED_CARDS[stem];
}

/** Resolve the best real image for a card: user photo (exact parallel → any parallel), then bundled file. */
export function resolveCardImage(user: Record<string, string>, templateId: string, parallel: ParallelId): string | undefined {
  return user[cardKey(templateId, parallel)] ?? user[cardKey(templateId)] ?? bundledCard(templateId, parallel);
}

export function resolvePackImage(user: Record<string, string>, packId: string): string | undefined {
  return user[packKey(packId)] ?? BUNDLED_PACKS[packId.toLowerCase()];
}

export const bundledCounts = () => ({ cards: Object.keys(BUNDLED_CARDS).length, packs: Object.keys(BUNDLED_PACKS).length });

// ── On-device storage (IndexedDB) ──
const DB = 'cardvault-images';
const STORE = 'images';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadUserImages(): Promise<Record<string, string>> {
  try {
    const db = await open();
    return await new Promise((resolve) => {
      const out: Record<string, string> = {};
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const cur = req.result;
        if (cur) {
          out[String(cur.key)] = String(cur.value);
          cur.continue();
        } else resolve(out);
      };
      req.onerror = () => resolve(out);
    });
  } catch {
    return {};
  }
}

export async function saveUserImage(key: string, dataUrl: string | null): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    if (dataUrl) tx.objectStore(STORE).put(dataUrl, key);
    else tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Turn a photo from the camera / photo library into a card- or pack-shaped JPEG.
 * Center-crops to the target aspect (card 5:7, pack 2:3) and downsizes for storage.
 */
export async function prepareImage(file: File, kind: 'card' | 'pack'): Promise<string> {
  const aspect = kind === 'card' ? 5 / 7 : 2 / 3;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('That file could not be read as an image.'));
      i.src = url;
    });
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (sw / sh > aspect) sw = sh * aspect;
    else sh = sw / aspect;
    const sx = (img.naturalWidth - sw) / 2;
    const sy = (img.naturalHeight - sh) / 2;
    const outH = Math.min(1120, Math.round(sh));
    const outW = Math.round(outH * aspect);
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}
