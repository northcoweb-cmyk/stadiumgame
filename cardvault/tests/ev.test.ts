import { describe, it, expect } from 'vitest';
import { PACKS } from '@/data/packs';
import { expectedPackValue, generatePack } from '@/services/packGenerator';
import { createRng } from '@/lib/rng';
import { cardValue } from '@/services/pricing';
import { PARALLELS } from '@/data/cards/parallels';

const packEV = (packId: string) => expectedPackValue(PACKS.find((p) => p.id === packId)!, (p) => PARALLELS[p].multiplier);

describe('advertised value matches the generator', () => {
  it('simulated average pack value is close to the analytic expected value', () => {
    const now = 1_760_000_000_000;
    for (const id of ['optic-bk-pack', 'donruss-fb-value', 'yg-chase-pack']) {
      const pack = PACKS.find((p) => p.id === id)!;
      const rng = createRng(77);
      const serials = {};
      let total = 0;
      const N = 3000;
      for (let i = 0; i < N; i++) for (const c of generatePack(pack, { rng, serials, now })) total += cardValue(c, now);
      const sim = total / N;
      const ev = packEV(id);
      expect(Math.abs(sim / ev - 1), `${id}: sim ${sim.toFixed(2)} vs ev ${ev.toFixed(2)}`).toBeLessThan(0.2);
    }
  });
});

describe('pack expected value', () => {
  it('every pack returns 65–95% of its price on average (house edge, no free money)', () => {
    const rows = PACKS.map((p) => ({ id: p.id, price: p.price, ev: Math.round(packEV(p.id)), ratio: +(packEV(p.id) / p.price).toFixed(2) }));
    console.table(rows);
    for (const r of rows) {
      expect(r.ratio, r.id).toBeGreaterThan(0.65);
      expect(r.ratio, r.id).toBeLessThan(0.95);
    }
  });
});
