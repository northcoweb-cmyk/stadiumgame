import { Archive, Check, Heart, Layers, Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BRANDS, RARITIES, RARITY_INFO, WATCH_BY_ID, rarityIndex } from '../data/catalog';
import { TopBar } from '../components/TopBar';
import { WatchCard } from '../components/WatchCard';
import { EmptyState, Sheet } from '../components/ui';
import { instantSellValue, quickSell } from '../lib/actions';
import { money } from '../lib/format';
import { haptic } from '../lib/haptics';
import { changeOf, priceOf } from '../lib/market';
import { collectionValue } from '../lib/progression';
import { sfx } from '../lib/sound';
import { notify, useGame } from '../lib/store';
import { useUI } from '../lib/ui-context';
import type { Rarity } from '../lib/types';

type Sort = 'value-desc' | 'value-asc' | 'recent' | 'rarity' | 'brand' | 'change';

export function Collection() {
  const s = useGame();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const [rarity, setRarity] = useState<Rarity | null>(null);
  const [favOnly, setFavOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('value-desc');
  const [grouped, setGrouped] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const listed = useMemo(() => new Set(s.listings.map((l) => l.uid)), [s.listings]);
  const displayed = useMemo(() => new Set(s.display.filter(Boolean) as string[]), [s.display]);
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const o of s.owned) m[o.watchId] = (m[o.watchId] ?? 0) + 1;
    return m;
  }, [s.owned]);
  const ownedBrands = BRANDS.filter((b) => s.owned.some((o) => WATCH_BY_ID[o.watchId].brand === b));

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = s.owned.filter((o) => {
      const w = WATCH_BY_ID[o.watchId];
      if (brand && w.brand !== brand) return false;
      if (rarity && w.rarity !== rarity) return false;
      if (favOnly && !o.favorite) return false;
      if (needle && !`${w.brand} ${w.model} ${w.reference} ${w.nickname ?? ''} ${w.dial}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    if (grouped) {
      const seen = new Set<string>();
      list = list.filter((o) => (seen.has(o.watchId) ? false : (seen.add(o.watchId), true)));
    }
    const val = (id: string) => priceOf(s, id);
    const sorters: Record<Sort, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      'value-desc': (a, b) => val(b.watchId) - val(a.watchId),
      'value-asc': (a, b) => val(a.watchId) - val(b.watchId),
      recent: (a, b) => b.acquiredAt - a.acquiredAt,
      rarity: (a, b) =>
        rarityIndex(WATCH_BY_ID[b.watchId].rarity) - rarityIndex(WATCH_BY_ID[a.watchId].rarity) || val(b.watchId) - val(a.watchId),
      brand: (a, b) => WATCH_BY_ID[a.watchId].brand.localeCompare(WATCH_BY_ID[b.watchId].brand) || val(b.watchId) - val(a.watchId),
      change: (a, b) => changeOf(s, b.watchId) - changeOf(s, a.watchId),
    };
    return list.sort(sorters[sort]);
  }, [s, q, brand, rarity, favOnly, sort, grouped]);

  const activeFilters = (brand ? 1 : 0) + (rarity ? 1 : 0) + (favOnly ? 1 : 0) + (grouped ? 1 : 0);
  const selValue = Array.from(selected).reduce((t, u) => {
    const o = s.owned.find((x) => x.uid === u);
    return t + (o ? instantSellValue(s, o.watchId) : 0);
  }, 0);

  return (
    <>
      <TopBar />
      <div className="row between" style={{ alignItems: 'flex-end' }}>
        <div>
          <h1 className="page-title">Collection</h1>
          <p className="page-sub" style={{ marginBottom: 14 }}>
            {s.owned.length} watches · {money(collectionValue(s))}
          </p>
        </div>
        {s.owned.length > 0 && (
          <button
            className="link-btn"
            style={{ marginBottom: 10 }}
            onClick={() => {
              setSelecting(!selecting);
              setSelected(new Set());
            }}
          >
            {selecting ? 'Done' : 'Select'}
          </button>
        )}
      </div>

      {s.owned.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Archive size={30} />} title="No watches yet">
            <p className="small" style={{ margin: '0 0 16px' }}>
              Open a mystery box or buy from another collector on the market.
            </p>
            <button className="btn btn-gold" onClick={() => ui.go('boxes')}>
              Open a box
            </button>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="row" style={{ gap: 10 }}>
            <label className="field grow">
              <Search size={18} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search brand, model, reference"
                aria-label="Search collection"
                enterKeyHint="search"
              />
              {q && (
                <button onClick={() => setQ('')} aria-label="Clear search">
                  <X size={16} />
                </button>
              )}
            </label>
            <button
              className="icon-btn"
              style={{ width: 48, height: 48, borderRadius: 14, position: 'relative' }}
              onClick={() => setFiltersOpen(true)}
              aria-label="Filters and sorting"
            >
              <SlidersHorizontal size={19} />
              {activeFilters > 0 && <span className="tab-dot" style={{ top: 4, right: 4, background: 'var(--gold)' }} />}
            </button>
          </div>

          <div className="chips" style={{ marginTop: 12 }}>
            <button className={`chip ${favOnly ? 'on' : ''}`} onClick={() => setFavOnly(!favOnly)}>
              <Heart size={13} fill={favOnly ? 'currentColor' : 'none'} /> Favorites
            </button>
            <button className={`chip ${!brand ? 'on' : ''}`} onClick={() => setBrand(null)}>
              All brands
            </button>
            {ownedBrands.map((b) => (
              <button key={b} className={`chip ${brand === b ? 'on' : ''}`} onClick={() => setBrand(brand === b ? null : b)}>
                {b}
              </button>
            ))}
          </div>

          <div className="grid-2" style={{ marginTop: 14 }}>
            {items.map((o) => {
              const isSel = selected.has(o.uid);
              return (
                <div key={o.uid} style={{ position: 'relative', minWidth: 0 }}>
                  <WatchCard
                    watchId={o.watchId}
                    value={priceOf(s, o.watchId)}
                    change={changeOf(s, o.watchId)}
                    favorite={o.favorite}
                    listed={listed.has(o.uid)}
                    displayed={displayed.has(o.uid)}
                    count={counts[o.watchId]}
                    onClick={() => {
                      if (selecting) {
                        if (listed.has(o.uid)) return notify('Listed on the market', 'Remove the listing before selling.', 'info');
                        const n = new Set(selected);
                        if (isSel) n.delete(o.uid);
                        else n.add(o.uid);
                        setSelected(n);
                      } else ui.openWatch({ uid: o.uid, watchId: o.watchId });
                    }}
                  />
                  {selecting && (
                    <span
                      className="pick-check"
                      style={{
                        top: 10,
                        right: 10,
                        pointerEvents: 'none',
                        background: isSel ? 'var(--gold)' : undefined,
                        borderColor: isSel ? 'var(--gold)' : undefined,
                      }}
                    >
                      {isSel && <Check size={15} />}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {items.length === 0 && (
            <EmptyState icon={<Search size={26} />} title="No matches">
              <p className="small">Try a different search or filter.</p>
            </EmptyState>
          )}
        </>
      )}

      {selecting && selected.size > 0 && (
        <div
          style={{
            position: 'fixed',
            left: 12,
            right: 12,
            bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 22px)',
            zIndex: 45,
          }}
        >
          <button
            className="btn btn-gold btn-block"
            onClick={() => {
              const r = quickSell(Array.from(selected));
              if (r.ok) {
                sfx.coin();
                haptic('success');
                notify(`Sold ${selected.size} watch${selected.size > 1 ? 'es' : ''}`, `+${money(r.total)}`, 'good');
                setSelected(new Set());
                setSelecting(false);
              } else notify('Could not sell', r.error, 'bad');
            }}
          >
            Sell {selected.size} to dealer · {money(selValue)}
          </button>
        </div>
      )}

      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Sort & filter">
        <div className="eyebrow" style={{ margin: '6px 0 10px' }}>
          Sort by
        </div>
        <div className="chips" style={{ flexWrap: 'wrap', margin: 0, padding: 0 }}>
          {(
            [
              ['value-desc', 'Highest value'],
              ['value-asc', 'Lowest value'],
              ['recent', 'Recently acquired'],
              ['rarity', 'Rarity'],
              ['brand', 'Brand A–Z'],
              ['change', 'Market movers'],
            ] as [Sort, string][]
          ).map(([k, l]) => (
            <button key={k} className={`chip ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>
              {l}
            </button>
          ))}
        </div>
        <div className="eyebrow" style={{ margin: '22px 0 10px' }}>
          Rarity
        </div>
        <div className="chips" style={{ flexWrap: 'wrap', margin: 0, padding: 0 }}>
          <button className={`chip ${!rarity ? 'on' : ''}`} onClick={() => setRarity(null)}>
            All
          </button>
          {RARITIES.map((r) => (
            <button key={r} className={`chip ${rarity === r ? 'on' : ''}`} onClick={() => setRarity(rarity === r ? null : r)}>
              <span className={`r-${r}`} style={{ color: rarity === r ? undefined : `var(--r-${r})` }}>
                ●
              </span>
              {RARITY_INFO[r].label}
            </button>
          ))}
        </div>
        <div className="setting" style={{ marginTop: 18 }}>
          <div className="row">
            <Layers size={18} className="gold" />
            <div>
              <div>Group duplicate copies</div>
              <div className="tiny dim">Show one card per reference</div>
            </div>
          </div>
          <button
            className={`toggle ${grouped ? 'on' : ''}`}
            role="switch"
            aria-checked={grouped}
            aria-label="Group duplicates"
            onClick={() => setGrouped(!grouped)}
          />
        </div>
        <div className="row" style={{ gap: 10, marginTop: 20 }}>
          <button
            className="btn btn-ghost grow"
            onClick={() => {
              setBrand(null);
              setRarity(null);
              setFavOnly(false);
              setGrouped(false);
              setSort('value-desc');
            }}
          >
            Reset
          </button>
          <button className="btn btn-gold grow" onClick={() => setFiltersOpen(false)}>
            Show {items.length}
          </button>
        </div>
      </Sheet>
    </>
  );
}
