import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import type { GameState } from '@/types';
import { collectionValue, holdingsCost } from '@/services/collection';
import { marketPeriod } from '@/services/pricing';

export function useGame<T>(selector: (s: GameState) => T): T {
  return useGameStore((st) => selector(st.state));
}

/** Re-render every `ms` milliseconds (for timers and market drift). */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Portfolio numbers (recomputed when cards change or the market period moves). */
export function usePortfolio() {
  const cards = useGame((s) => s.cards);
  const balance = useGame((s) => s.balance);
  const lifetime = useGame((s) => s.lifetime);
  const now = useNow(60_000);
  const period = marketPeriod(now);
  return useMemo(() => {
    const fake = { cards } as GameState;
    const value = collectionValue(fake, now);
    const cost = holdingsCost(fake);
    return {
      balance,
      value,
      cost,
      unrealized: value - cost,
      realized: lifetime.realizedProfit,
      totalPL: value - cost + lifetime.realizedProfit,
      netWorth: balance + value,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, balance, lifetime, period]);
}
