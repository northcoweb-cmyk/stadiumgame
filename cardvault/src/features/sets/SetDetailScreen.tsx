import { motion } from 'framer-motion';
import { Gift, Heart, Layers, Package } from 'lucide-react';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, ProgressBar, Screen, SectionTitle } from '@/components/common/ui';
import { SET_BY_ID } from '@/data/sets';
import { TEMPLATES_BY_SET, cardInfo } from '@/data/cards/catalog';
import { PACKS } from '@/data/packs';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { cardValue } from '@/services/pricing';
import { game } from '@/store/actions';

export function SetDetailScreen({ setId }: { setId: string }) {
  const set = SET_BY_ID[setId];
  const now = useNow(60_000);
  const cards = useGame((s) => s.cards);
  const claimed = useGame((s) => s.setRewardsClaimed.includes(setId));
  const wishlist = useGame((s) => s.wishlist);
  if (!set) {
    return (
      <Screen>
        <PageHeader title="Set" back backTo="/sets" />
        <EmptyState icon={Layers} title="Set not found" />
      </Screen>
    );
  }
  const list = TEMPLATES_BY_SET[setId];
  const owned = new Map<string, number>();
  for (const c of cards) if (list.some((t) => t.id === c.templateId)) owned.set(c.templateId, (owned.get(c.templateId) ?? 0) + 1);
  const have = list.filter((t) => owned.has(t.id)).length;
  const done = have === list.length;
  const packs = PACKS.filter((p) => p.setIds.includes(setId));

  return (
    <Screen>
      <PageHeader title={set.name} subtitle={`${set.manufacturer} · ${set.sport}`} back backTo="/sets" />
      <div className={cn('panel-raised p-4', done && 'border-gold/40')}>
        <p className="text-[13.5px] leading-relaxed text-ink-200">{set.description}</p>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <div className="label">Completion</div>
            <div className="num text-[26px] font-bold text-white">{have}<span className="text-[16px] text-ink-400">/{list.length}</span></div>
          </div>
          <div className="text-right">
            <div className="label">Missing</div>
            <div className="num text-[18px] font-semibold text-ink-100">{list.length - have}</div>
          </div>
        </div>
        <ProgressBar value={have / list.length} className="mt-2" gold={done} />
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
          <Gift size={20} className={done ? 'text-gold-light' : 'text-ink-300'} />
          <div className="flex-1 text-[13px]">
            <div className="font-semibold text-white">Completion reward</div>
            <div className="text-ink-300">{money(set.rewardCash, { whole: true })} + {set.rewardXp} XP</div>
          </div>
          <button className="btn btn-primary btn-sm" disabled={!done || claimed} onClick={() => game.claimSet(setId)}>
            {claimed ? 'Claimed' : done ? 'Claim' : 'Locked'}
          </button>
        </div>
        <p className="mt-2 text-[11px] text-ink-400">Any parallel of a card counts toward the checklist.</p>
      </div>

      <SectionTitle title="Checklist" icon={Layers} />
      <div className="grid grid-cols-3 gap-x-2.5 gap-y-4">
        {list.map((t, i) => {
          const info = cardInfo(t.id)!;
          const n = owned.get(t.id) ?? 0;
          const best = cards.filter((c) => c.templateId === t.id).sort((a, b) => cardValue(b, now) - cardValue(a, now))[0];
          const wish = wishlist.includes(t.id);
          return (
            <motion.div key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.02, 0.3) }} className="relative">
              <button className="block w-full text-left" onClick={() => navigate(best ? `/card/${best.uid}` : `/template/${encodeURIComponent(t.id)}`)}>
                <div className={cn(!n && 'opacity-35 grayscale')}>
                  <TradingCard card={best ?? { templateId: t.id, parallel: 'base', serial: null }} detail={false} glow={!!n} />
                </div>
                {n > 1 && <span className="badge absolute left-1 top-1 bg-black/80 text-white">×{n}</span>}
                <div className="mt-1 truncate text-[11.5px] font-semibold text-white">{info.player.name}</div>
                <div className="text-[10.5px] text-ink-400">#{t.number}{t.rookie ? ' · RC' : ''}</div>
              </button>
              {!n && (
                <button aria-label="Wishlist" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70" onClick={() => game.toggleWishlist(t.id)}>
                  <Heart size={12} className={wish ? 'fill-loss text-loss' : 'text-ink-200'} />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {packs.length > 0 && (
        <>
          <SectionTitle title="Packs with this set" icon={Package} />
          <div className="panel divide-y divide-white/[0.05]">
            {packs.map((p) => (
              <button key={p.id} className="flex w-full items-center justify-between px-4 py-3 text-left text-[13.5px]" onClick={() => navigate(`/shop/${p.id}`)}>
                <span className="text-ink-100">{p.name}</span>
                <span className="num font-semibold text-gold-light">{money(p.price, { whole: true })}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </Screen>
  );
}
