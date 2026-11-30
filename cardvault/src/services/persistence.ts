import { TEMPLATE_BY_ID } from '@/data/cards/catalog';
import { PARALLELS } from '@/data/cards/parallels';
import type { GameState, OwnedCard } from '@/types';
import { DEFAULT_SETTINGS, EMPTY_LIFETIME, SAVE_VERSION, createInitialState } from './state';

// ───────────────────────────────────────────────────────────────
// Save system: versioned schema, validation, migration, automatic backup,
// export/import. A valid save is never overwritten with defaults.
// ───────────────────────────────────────────────────────────────

export const SAVE_KEY = 'cardvault.save';
export const BACKUP_KEY = 'cardvault.save.backup';
const CORRUPT_PREFIX = 'cardvault.save.corrupt.';

interface Envelope {
  app: 'cardvault';
  version: number;
  savedAt: number;
  data: GameState;
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>;

const memory = new Map<string, string>();
const memoryStorage: Storage = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};

let storageOk: boolean | null = null;
export function getStorage(): Storage {
  if (storageOk === null) {
    try {
      const k = '__cv_test__';
      globalThis.localStorage.setItem(k, '1');
      globalThis.localStorage.removeItem(k);
      storageOk = true;
    } catch {
      storageOk = false;
    }
  }
  return storageOk ? globalThis.localStorage : memoryStorage;
}

export function storageAvailable() {
  getStorage();
  return storageOk === true;
}

// ── Migrations ──
// Each entry upgrades a save from version N to N+1.
const MIGRATIONS: Record<number, (d: any) => any> = {
  // v1 → v2: added lifetime stats, orphans and showcase.
  1: (d) => ({
    ...d,
    lifetime: { ...EMPTY_LIFETIME, ...(d.lifetime ?? {}) },
    orphans: d.orphans ?? [],
    showcase: d.showcase ?? [],
    version: 2,
  }),
};

export function migrate(data: any): any {
  let d = data;
  let v = typeof d?.version === 'number' ? d.version : 1;
  while (v < SAVE_VERSION) {
    const fn = MIGRATIONS[v];
    if (!fn) throw new Error(`No migration from save version ${v}`);
    d = fn(d);
    v = d.version ?? v + 1;
  }
  return d;
}

const isObj = (x: unknown): x is Record<string, any> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const arr = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);

function validCard(c: any): c is OwnedCard {
  return isObj(c) && typeof c.uid === 'string' && typeof c.templateId === 'string' && typeof c.parallel === 'string' && c.parallel in PARALLELS;
}

function repairCard(c: OwnedCard): OwnedCard {
  return {
    ...c,
    serial: typeof c.serial === 'number' ? c.serial : null,
    quality: num(c.quality, 85),
    grade: isObj(c.grade) && typeof c.grade.grade === 'number' ? c.grade : null,
    acquiredAt: num(c.acquiredAt, Date.now()),
    cost: num(c.cost, 0),
    source: c.source ?? 'pack',
    favorite: !!c.favorite,
    protected: !!c.protected,
    history: arr(c.history),
  };
}

/**
 * Validate a save object and repair missing fields with safe defaults.
 * Throws if the data is not recognisably a CARDVAULT save.
 */
export function validate(raw: any): GameState {
  if (!isObj(raw)) throw new Error('Save data is not an object.');
  if (!isObj(raw.profile) || typeof raw.balance !== 'number' || !Array.isArray(raw.cards)) {
    throw new Error('Save data is missing core fields.');
  }
  const base = createInitialState(num(raw.createdAt, Date.now()));
  const cards: OwnedCard[] = [];
  const orphans: OwnedCard[] = arr<OwnedCard>(raw.orphans).filter(validCard);
  const seen = new Set<string>();
  for (const c of arr<any>(raw.cards)) {
    if (!validCard(c) || seen.has(c.uid)) continue;
    seen.add(c.uid);
    if (TEMPLATE_BY_ID[c.templateId]) cards.push(repairCard(c));
    else orphans.push(c);
  }
  const s: GameState = {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    profile: { username: String(raw.profile.username ?? '').slice(0, 24), onboarded: !!raw.profile.onboarded },
    balance: num(raw.balance, base.balance),
    xp: num(raw.xp, 0),
    level: Math.max(1, num(raw.level, 1)),
    cards,
    orphans,
    packs: arr<any>(raw.packs).filter((p) => isObj(p) && typeof p.uid === 'string' && typeof p.packId === 'string'),
    ledger: arr(raw.ledger),
    activity: arr(raw.activity),
    market: {
      listings: arr<any>(raw.market?.listings).filter((l) => isObj(l) && validCard(l.card) && TEMPLATE_BY_ID[l.card.templateId]),
      sales: arr(raw.market?.sales),
      lastTick: num(raw.market?.lastTick, 0),
      lastRefresh: num(raw.market?.lastRefresh, 0),
    },
    grading: arr<any>(raw.grading).filter((g) => isObj(g) && typeof g.cardUid === 'string' && isObj(g.result)),
    npcs: arr<any>(raw.npcs).filter((n) => isObj(n) && typeof n.id === 'string').map((n) => ({ ...n, cards: arr<any>(n.cards).filter((c) => validCard(c) && TEMPLATE_BY_ID[c.templateId]) })),
    tradeOffers: arr(raw.tradeOffers),
    trades: arr(raw.trades),
    achievements: isObj(raw.achievements) ? raw.achievements : {},
    setRewardsClaimed: arr<string>(raw.setRewardsClaimed),
    discovered: arr<string>(raw.discovered),
    serials: isObj(raw.serials) ? raw.serials : {},
    wishlist: arr<string>(raw.wishlist),
    showcase: arr<string>(raw.showcase).filter((u) => seen.has(u)),
    daily: {
      lastClaimDay: typeof raw.daily?.lastClaimDay === 'number' ? raw.daily.lastClaimDay : null,
      streak: num(raw.daily?.streak, 0),
      challengeDay: num(raw.daily?.challengeDay, -1),
      challenges: arr(raw.daily?.challenges),
      counters: isObj(raw.daily?.counters) ? raw.daily.counters : {},
    },
    lifetime: { ...EMPTY_LIFETIME, ...(isObj(raw.lifetime) ? raw.lifetime : {}) },
    snapshots: arr(raw.snapshots),
    settings: { ...DEFAULT_SETTINGS, ...(isObj(raw.settings) ? raw.settings : {}) },
    rngState: num(raw.rngState, base.rngState),
  };
  return s;
}

function parseEnvelope(text: string | null): GameState | null {
  if (!text) return null;
  const parsed = JSON.parse(text);
  const data = isObj(parsed) && parsed.app === 'cardvault' && isObj(parsed.data) ? parsed.data : parsed;
  return validate(migrate(data));
}

export interface LoadResult {
  state: GameState | null;
  source: 'main' | 'backup' | 'none';
  warning?: string;
}

export function loadGame(): LoadResult {
  const st = getStorage();
  const main = st.getItem(SAVE_KEY);
  try {
    const s = parseEnvelope(main);
    if (s) return { state: s, source: 'main' };
  } catch (e) {
    // Keep the corrupt data aside rather than destroying it.
    try {
      if (main) st.setItem(CORRUPT_PREFIX + Date.now(), main);
    } catch {
      /* storage full — ignore */
    }
    try {
      const b = parseEnvelope(st.getItem(BACKUP_KEY));
      if (b) return { state: b, source: 'backup', warning: 'Your latest save could not be read, so the most recent backup was restored.' };
    } catch {
      /* fall through */
    }
    return { state: null, source: 'none', warning: `Save data could not be read (${(e as Error).message}). A copy was kept aside.` };
  }
  try {
    const b = parseEnvelope(st.getItem(BACKUP_KEY));
    if (b) return { state: b, source: 'backup', warning: 'Restored your progress from the automatic backup.' };
  } catch {
    /* ignore */
  }
  return { state: null, source: 'none' };
}

let lastBackup = 0;

export function saveGame(state: GameState, now = Date.now()): boolean {
  const st = getStorage();
  const env: Envelope = { app: 'cardvault', version: SAVE_VERSION, savedAt: now, data: { ...state, updatedAt: now } };
  const text = JSON.stringify(env);
  try {
    // Rotate the previous good save into the backup slot every couple of minutes.
    if (now - lastBackup > 120_000) {
      const prev = st.getItem(SAVE_KEY);
      if (prev) st.setItem(BACKUP_KEY, prev);
      lastBackup = now;
    }
    st.setItem(SAVE_KEY, text);
    return true;
  } catch {
    // Storage full: trim history-heavy data and try once more.
    try {
      const slim = { ...env, data: { ...env.data, ledger: env.data.ledger.slice(-800), activity: env.data.activity.slice(0, 40), snapshots: env.data.snapshots.slice(-80), market: { ...env.data.market, sales: env.data.market.sales.slice(0, 40) } } };
      st.removeItem(BACKUP_KEY);
      st.setItem(SAVE_KEY, JSON.stringify(slim));
      return true;
    } catch {
      return false;
    }
  }
}

export function exportSave(state: GameState): string {
  const env: Envelope = { app: 'cardvault', version: SAVE_VERSION, savedAt: Date.now(), data: state };
  return JSON.stringify(env);
}

export function importSave(text: string): GameState {
  let parsed: any;
  try {
    parsed = JSON.parse(text.trim());
  } catch {
    throw new Error('That is not valid save data (could not parse JSON).');
  }
  const data = isObj(parsed) && parsed.app === 'cardvault' && isObj(parsed.data) ? parsed.data : parsed;
  const s = validate(migrate(data));
  return { ...s, profile: { ...s.profile, onboarded: true } };
}

export function clearSave() {
  const st = getStorage();
  const main = st.getItem(SAVE_KEY);
  // Keep one last safety copy in case the reset was a mistake.
  if (main) {
    try {
      st.setItem(BACKUP_KEY + '.pre-reset', main);
    } catch {
      /* ignore */
    }
  }
  st.removeItem(SAVE_KEY);
  st.removeItem(BACKUP_KEY);
}

export function requestPersistentStorage() {
  try {
    void navigator.storage?.persist?.();
  } catch {
    /* not supported */
  }
}
