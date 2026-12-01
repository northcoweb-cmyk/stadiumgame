import { createContext, useContext } from 'react';

export type Tab = 'home' | 'boxes' | 'collection' | 'market' | 'vault';

export interface WatchTarget {
  watchId: string;
  uid?: string;
}

export interface UI {
  tab: Tab;
  go: (tab: Tab, sub?: string) => void;
  sub: string | null;
  clearSub: () => void;
  openWatch: (t: WatchTarget) => void;
  openBox: (boxId: string, count: number) => void;
  previewBox: (boxId: string) => void;
  startTrade: (uid?: string) => void;
  tradeSeed: string | null;
}

export const UIContext = createContext<UI | null>(null);

export function useUI(): UI {
  const v = useContext(UIContext);
  if (!v) throw new Error('UIContext missing');
  return v;
}
