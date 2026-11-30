import { Heart, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, Screen, SectionTitle } from '@/components/common/ui';
import { ALL_TEMPLATES, cardInfo } from '@/data/cards/catalog';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { money } from '@/lib/format';
import { cardValue } from '@/services/pricing';
import { game } from '@/store/actions';

export function WishlistScreen() {
  const wishlist = useGame((s) => s.wishlist);
  const cards = useGame((s) => s.cards);
  const listings = useGame((s) => s.market.listings);
  const now = useNow(60_000);
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (t.length < 2) return [];
    return ALL_TEMPLATES.filter((x) => {
      const i = cardInfo(x.id)!;
      return `${i.player.name} ${i.set.name}`.toLowerCase().includes(t);
    }).slice(0, 30);
  }, [q]);

  return (
    <Screen>
      <PageHeader title="Wishlist" subtitle={`${wishlist.length} card${wishlist.length === 1 ? '' : 's'} you're chasing`} back />
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
        <input className="input pl-10" placeholder="Search the catalog to add cards…" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
      </div>
      {results.length > 0 && (
        <div className="panel mt-2 max-h-[320px] divide-y divide-white/[0.05] overflow-y-auto">
          {results.map((t) => {
            const i = cardInfo(t.id)!;
            const on = wishlist.includes(t.id);
            return (
              <div key={t.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="w-[34px] shrink-0"><TradingCard card={{ templateId: t.id, parallel: 'base', serial: null }} detail={false} glow={false} /></div>
                <button className="min-w-0 flex-1 text-left" onClick={() => navigate(`/template/${encodeURIComponent(t.id)}`)}>
                  <div className="truncate text-[13.5px] font-semibold text-white">{i.player.name}</div>
                  <div className="truncate text-[11.5px] text-ink-300">{i.set.name} #{t.number}</div>
                </button>
                <button aria-label={on ? 'Remove from wishlist' : 'Add to wishlist'} onClick={() => game.toggleWishlist(t.id)} className="p-2">
                  <Heart size={18} className={on ? 'fill-loss text-loss' : 'text-ink-300'} />
                </button>
              </div>
            );
          })}
        </div>
      )}
      <SectionTitle title="Your Wishlist" icon={Heart} />
      {wishlist.length === 0 ? (
        <EmptyState icon={Heart} title="Nothing here yet" body="Tap the heart on any catalog card or set checklist to track it here. You'll see when it shows up on the market." />
      ) : (
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
          {wishlist.map((id) => {
            const i = cardInfo(id);
            if (!i) return null;
            const own = cards.some((c) => c.templateId === id);
            const market = listings.filter((l) => !l.sellerIsPlayer && l.card.templateId === id).length;
            return (
              <button key={id} className="relative text-left" onClick={() => navigate(`/template/${encodeURIComponent(id)}`)}>
                <TradingCard card={{ templateId: id, parallel: 'base', serial: null }} detail={false} />
                {own && <span className="badge absolute left-1 top-1 bg-gain text-ink-950">Owned</span>}
                {market > 0 && <span className="badge absolute right-1 top-1 bg-gold text-ink-950">{market} listed</span>}
                <div className="mt-1 truncate text-[11.5px] font-semibold text-white">{i.player.name}</div>
                <div className="num text-[11px] text-ink-300">from {money(cardValue({ templateId: id, parallel: 'base', serial: null, quality: 90, grade: null }, now), { compact: true })}</div>
              </button>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
