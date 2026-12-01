import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOXES, ECONOMY, IMAGE_RECORDS, NPCS, RARITIES, WATCHES, WATCH_BY_ID } from '../src/data/catalog';
import { dropOdds, expectedValue, rollBox, tierOdds } from '../src/lib/boxes';
import { mulberry32 } from '../src/lib/rng';

const PUBLIC = join(__dirname, '..', 'public');

describe('watch catalog', () => {
  it('has at least 50 real references with unique ids', () => {
    expect(WATCHES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(WATCHES.map((w) => w.id)).size).toBe(WATCHES.length);
  });

  it('every watch has complete identifying information', () => {
    for (const w of WATCHES) {
      for (const k of [
        'brand',
        'model',
        'reference',
        'caseMaterial',
        'dial',
        'movement',
        'caseSize',
        'priceDate',
        'description',
      ] as const) {
        expect(w[k], `${w.id}.${k}`).toBeTruthy();
      }
      expect(w.marketValue, w.id).toBeGreaterThan(0);
      expect(['high', 'medium', 'low']).toContain(w.priceConfidence);
      expect(RARITIES).toContain(w.rarity);
    }
  });

  it('rarity follows the configured value bands', () => {
    const bands = ECONOMY.rarityBands as unknown as Record<string, [number, number]>;
    for (const w of WATCHES) {
      const [lo, hi] = bands[w.rarity];
      expect(w.marketValue >= lo && w.marketValue < hi, `${w.id} ${w.marketValue} not in ${w.rarity}`).toBe(true);
    }
  });

  it('covers the required brands', () => {
    const brands = new Set(WATCHES.map((w) => w.brand));
    for (const b of [
      'Rolex',
      'Patek Philippe',
      'Audemars Piguet',
      'Omega',
      'Cartier',
      'Richard Mille',
      'Tudor',
      'Breitling',
      'IWC',
      'Vacheron Constantin',
      'Grand Seiko',
      'TAG Heuer',
      'Panerai',
      'Hublot',
      'Zenith',
      'Jaeger-LeCoultre',
    ]) {
      expect(brands.has(b), b).toBe(true);
    }
  });
});

describe('image manifest', () => {
  it('has one record per watch', () => {
    for (const w of WATCHES) expect(IMAGE_RECORDS.filter((r) => r.watchId === w.id).length, w.id).toBe(1);
  });

  it('bundled images exist on disk, are compressed and fully attributed', () => {
    for (const r of IMAGE_RECORDS) {
      if (r.verification === 'missing') {
        expect(r.file, r.watchId).toBeNull();
        continue;
      }
      expect(r.file, r.watchId).toBeTruthy();
      const p = join(PUBLIC, r.file!);
      expect(existsSync(p), p).toBe(true);
      expect(existsSync(p.replace(/\.webp$/, '.thumb.webp')), 'thumb ' + p).toBe(true);
      expect(statSync(p).size, p).toBeLessThan(200_000);
      expect(r.license, r.watchId).toBeTruthy();
      expect(r.author, r.watchId).toBeTruthy();
      expect(r.sourceUrl, r.watchId).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it('at least 50 watches have a verified photograph', () => {
    expect(IMAGE_RECORDS.filter((r) => r.verification !== 'missing').length).toBeGreaterThanOrEqual(50);
  });
});

describe('mystery boxes', () => {
  it('has the eight configured boxes at the specified prices', () => {
    expect(BOXES.map((b) => [b.name, b.price])).toEqual([
      ['Starter', 250],
      ['Classic', 750],
      ['Luxury', 2500],
      ['Premium', 7500],
      ['Elite', 15000],
      ['Royal', 35000],
      ['Grail', 75000],
      ['Billionaire', 150000],
    ]);
  });

  it('drop tables reference real watches of the declared rarity and sum to 100%', () => {
    for (const b of BOXES) {
      const sum = b.drops.reduce((s, t) => s + t.chance, 0);
      expect(Math.abs(sum - 100), b.id).toBeLessThan(1e-9);
      for (const t of b.drops) {
        expect(t.watches.length, `${b.id}/${t.rarity}`).toBeGreaterThan(0);
        for (const id of t.watches) {
          expect(WATCH_BY_ID[id], `${b.id} -> ${id}`).toBeDefined();
          expect(WATCH_BY_ID[id].rarity, `${b.id} -> ${id}`).toBe(t.rarity);
        }
      }
      const odds = dropOdds(b).reduce((s, d) => s + d.probability, 0);
      expect(Math.abs(odds - 100)).toBeLessThan(1e-6);
    }
  });

  it('expected value stays below box price (house edge between 5% and 25%)', () => {
    for (const b of BOXES) {
      const ev = expectedValue(b, (id) => WATCH_BY_ID[id].marketValue);
      const ratio = ev / b.price;
      expect(ratio, `${b.id} EV ratio ${ratio.toFixed(3)}`).toBeGreaterThan(0.75);
      expect(ratio, `${b.id} EV ratio ${ratio.toFixed(3)}`).toBeLessThan(0.95);
    }
  });

  it('actual drop frequencies match the displayed odds (Monte Carlo)', () => {
    const N = 200_000;
    for (const b of BOXES) {
      const r = mulberry32(1234 + b.price);
      const counts: Record<string, number> = {};
      for (let i = 0; i < N; i++) {
        const { rarity } = rollBox(b, r);
        counts[rarity] = (counts[rarity] ?? 0) + 1;
      }
      for (const t of tierOdds(b)) {
        const observed = ((counts[t.rarity] ?? 0) / N) * 100;
        const sd = Math.sqrt(((t.probability / 100) * (1 - t.probability / 100)) / N) * 100;
        expect(Math.abs(observed - t.probability), `${b.id}/${t.rarity}: ${observed} vs ${t.probability}`).toBeLessThan(5 * sd + 0.02);
      }
    }
  });
});

describe('npcs', () => {
  it('have budgets, personalities and favorite brands that exist in the catalog', () => {
    const brands = new Set(WATCHES.map((w) => w.brand));
    expect(NPCS.length).toBeGreaterThanOrEqual(8);
    for (const n of NPCS) {
      expect(n.budget).toBeGreaterThan(0);
      for (const b of n.favoriteBrands) expect(brands.has(b), `${n.id}: ${b}`).toBe(true);
    }
  });
});
