import { describe, it, expect } from 'vitest';
import { ALL_TEMPLATES } from '@/data/cards/catalog';
import { trend } from '@/services/pricing';

describe('market fluctuation', () => {
  it('keeps 24h moves modest', () => {
    const now = 1_760_000_000_000;
    let worst = 0;
    let total = 0;
    let n = 0;
    for (const t of ALL_TEMPLATES) {
      for (let d = 0; d < 30; d++) {
        const m = Math.abs(trend(t.id, 4, now + d * 86_400_000));
        worst = Math.max(worst, m);
        total += m;
        n++;
      }
    }
    console.log(`avg 24h move ${(total / n * 100).toFixed(2)}%, worst ${(worst * 100).toFixed(2)}%`);
    expect(total / n).toBeLessThan(0.04);
    expect(worst).toBeLessThan(0.12);
  });
});
