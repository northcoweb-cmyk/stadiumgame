import { create } from 'zustand';
import { createRng, type Rng } from '@/lib/rng';
import type { GameState } from '@/types';
import { drainEvents } from '@/services/events';
import { createInitialState } from '@/services/state';
import { loadGame, saveGame } from '@/services/persistence';
import { pushGameEvents } from './uiStore';

interface GameStore {
  state: GameState;
  ready: boolean;
  loadWarning: string | null;
  /** Replace the whole state (import / reset). */
  replace: (s: GameState) => void;
}

const initial = (() => {
  if (typeof window === 'undefined') return { state: createInitialState(), warning: null as string | null };
  const res = loadGame();
  return { state: res.state ?? createInitialState(), warning: res.warning ?? null };
})();

export const useGameStore = create<GameStore>((set) => ({
  state: initial.state,
  ready: true,
  loadWarning: initial.warning,
  replace: (s) => {
    set({ state: s });
    scheduleSave(true);
  },
}));

const clone: <T>(v: T) => T =
  typeof structuredClone === 'function' ? (v) => structuredClone(v) : (v) => JSON.parse(JSON.stringify(v));

/**
 * Run a game action against a draft copy of the state. If the action throws,
 * nothing changes. On success the new state is committed and saved.
 */
export function act<T>(fn: (draft: GameState, rng: Rng, now: number) => T): T {
  const current = useGameStore.getState().state;
  const draft = clone(current);
  const rng = createRng(draft.rngState);
  const now = Date.now();
  let result: T;
  try {
    result = fn(draft, rng, now);
  } catch (e) {
    drainEvents(); // discard events from the failed action
    throw e;
  }
  draft.rngState = rng.state();
  draft.updatedAt = now;
  useGameStore.setState({ state: draft });
  pushGameEvents(drainEvents());
  scheduleSave();
  return result;
}

export const getState = () => useGameStore.getState().state;

// ── Persistence wiring ──
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function flushSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  saveGame(useGameStore.getState().state);
}

function scheduleSave(immediate = false) {
  if (typeof window === 'undefined') return;
  if (immediate) return flushSave();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 300);
}

if (typeof window !== 'undefined') {
  // iOS Safari / PWAs may be suspended without unload: save on every hide.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave();
  });
  window.addEventListener('pagehide', flushSave);
  window.addEventListener('beforeunload', flushSave);
}
