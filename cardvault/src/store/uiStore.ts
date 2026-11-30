import { create } from 'zustand';
import type { GameEvent } from '@/services/events';

export type ToastKind = 'success' | 'error' | 'info' | 'gold';

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  body?: string;
}

export interface ConfirmRequest {
  title: string;
  body?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}

interface UiStore {
  toasts: Toast[];
  confirm: ConfirmRequest | null;
  openingPackUid: string | null;
  moreOpen: boolean;
  toast: (kind: ToastKind, title: string, body?: string) => void;
  dismiss: (id: number) => void;
  askConfirm: (req: ConfirmRequest) => void;
  closeConfirm: () => void;
  startOpening: (uid: string) => void;
  stopOpening: () => void;
  setMoreOpen: (v: boolean) => void;
}

let nextId = 1;

export const useUi = create<UiStore>((set, get) => ({
  toasts: [],
  confirm: null,
  openingPackUid: null,
  moreOpen: false,
  toast: (kind, title, body) => {
    const id = nextId++;
    set({ toasts: [...get().toasts.slice(-3), { id, kind, title, body }] });
    setTimeout(() => get().dismiss(id), kind === 'error' ? 4200 : 3200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  askConfirm: (req) => set({ confirm: req }),
  closeConfirm: () => set({ confirm: null }),
  startOpening: (uid) => set({ openingPackUid: uid }),
  stopOpening: () => set({ openingPackUid: null }),
  setMoreOpen: (v) => set({ moreOpen: v }),
}));

export const toast = (kind: ToastKind, title: string, body?: string) => useUi.getState().toast(kind, title, body);

const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Convert game events into toasts. */
export function pushGameEvents(events: GameEvent[]) {
  for (const e of events) {
    switch (e.kind) {
      case 'level-up':
        toast('gold', `Level ${e.level} — ${e.title}`, `Level reward: ${money(e.cash)}`);
        break;
      case 'achievement':
        toast('gold', `Achievement: ${e.title}`, e.cash ? `Reward: ${money(e.cash)}` : undefined);
        break;
      case 'set-complete':
        toast('gold', 'Set complete!', e.name);
        break;
      case 'listing-sold':
        toast('success', 'Listing sold', `${e.text} · ${money(e.amount)} after fees`);
        break;
      case 'grade-ready':
        toast('info', 'Grading complete', `${e.count} card${e.count > 1 ? 's are' : ' is'} back from grading`);
        break;
      case 'trade-offer':
        toast('info', 'New trade offer', `${e.npcName} sent you an offer`);
        break;
      case 'info':
        toast('info', e.text);
        break;
    }
  }
}
