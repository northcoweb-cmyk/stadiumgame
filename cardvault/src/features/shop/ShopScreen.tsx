import { Lock, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Chips, PageHeader, Screen } from '@/components/common/ui';
import { PackArt } from '@/components/packs/PackArt';
import { PACKS } from '@/data/packs';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { featuredPack, packPrice } from '@/services/daily';
import { packCardCount } from '@/services/packGenerator';
import type { PackCategory } from '@/types';

type Filter = 'All' | PackCategory;
const FILTERS: Filter[] = ['All', 'Basketball', 'Football', 'Baseball', 'Hockey', 'Premium', 'Budget', 'Special'];
type Sort = 'featured' | 'price-asc' | 'price-desc';

export function ShopScreen() {
  const now = useNow(60_000);
  const level = useGame((s) => s.level);
  const balance = useGame((s) => s.balance);
  const [filter, setFilter] = useState<Filter>('All');
  const [sort, setSort] = useState<Sort>('featured');
  const featured = featuredPack(now);

  const packs = useMemo(() => {
    let list = PACKS.filter((p) => filter === 'All' || p.categories.includes(filter as PackCategory));
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'featured') list = [...list].sort((a, b) => (b.id === featured.id ? 1 : 0) - (a.id === featured.id ? 1 : 0) || a.unlockLevel - b.unlockLevel || a.price - b.price);
    return list;
  }, [filter, sort, featured.id]);

  return (
    <Screen>
      <PageHeader
        title="Pack Shop"
        subtitle={`${PACKS.length} products · virtual prices`}
        right={
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5">
            <Wallet size={14} className="text-gold" />
            <span className="num text-[13.5px] font-semibold text-white">{money(balance, { compact: true })}</span>
          </div>
        }
      />
      <Chips value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: f }))} />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[12.5px] text-ink-300">{packs.length} packs</span>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="rounded-lg border border-white/10 bg-ink-900 px-2 py-1 text-[13px] text-ink-100" aria-label="Sort packs">
          <option value="featured">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {packs.map((p) => {
          const locked = level < p.unlockLevel;
          const price = packPrice(p, now);
          const isFeatured = p.id === featured.id;
          return (
            <button key={p.id} onClick={() => navigate(`/shop/${p.id}`)} className={cn('panel relative flex flex-col p-3 text-left transition active:scale-[0.98]', isFeatured && 'border-gold/40')}>
              {isFeatured && <span className="badge absolute left-2.5 top-2.5 z-10 bg-gold text-ink-950">Featured</span>}
              <div className={cn('relative mx-auto w-[78%] py-1 drop-shadow-[0_12px_18px_rgba(0,0,0,0.6)]', locked && 'opacity-40 grayscale')}>
                <PackArt pack={p} />
              </div>
              {locked && (
                <div className="absolute inset-x-0 top-[34%] flex flex-col items-center">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-ink-900/90"><Lock size={17} className="text-ink-200" /></div>
                  <div className="mt-1.5 rounded-md bg-ink-900/90 px-2 py-0.5 text-[11px] font-semibold text-ink-100">Level {p.unlockLevel}</div>
                </div>
              )}
              <div className="mt-2.5 flex items-center gap-1.5">
                <span className="badge bg-white/[0.07] text-ink-200">{p.tier}</span>
                <span className="text-[11px] text-ink-400">{packCardCount(p)} cards</span>
              </div>
              <div className="mt-1.5 line-clamp-2 min-h-[36px] text-[13.5px] font-semibold leading-tight text-white">{p.name}</div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className={cn('num text-[16px] font-bold', price > balance ? 'text-ink-300' : 'text-gold-light')}>{money(price, { whole: price % 1 === 0 })}</span>
                {price !== p.price && <span className="num text-[11.5px] text-ink-400 line-through">{money(p.price, { whole: true })}</span>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-ink-400">
        Pack names reference real card products for authenticity. CARDVAULT is an unaffiliated simulator; prices are in-game currency only and odds are published on every pack.
      </p>
    </Screen>
  );
}
