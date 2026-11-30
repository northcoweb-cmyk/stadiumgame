import { motion } from 'framer-motion';
import { Package, Store, Zap } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState, PageHeader, Screen, SectionTitle } from '@/components/common/ui';
import { PackArt } from '@/components/packs/PackArt';
import { TradingCard } from '@/components/cards/TradingCard';
import { cardInfo } from '@/data/cards/catalog';
import { PACK_BY_ID } from '@/data/packs';
import { useGame } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { money } from '@/lib/format';
import { sfx } from '@/lib/sound';
import { cardValue } from '@/services/pricing';
import { game } from '@/store/actions';
import { useUi } from '@/store/uiStore';
import type { OwnedCard } from '@/types';
import { Sheet } from '@/components/common/ui';

export function RipScreen() {
  const packs = useGame((s) => s.packs);
  const startOpening = useUi((s) => s.startOpening);
  const askConfirm = useUi((s) => s.askConfirm);
  const [bulk, setBulk] = useState<{ cards: OwnedCard[]; total: number; count: number } | null>(null);

  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const p of packs) m.set(p.packId, [...(m.get(p.packId) ?? []), p.uid]);
    return [...m.entries()].map(([packId, uids]) => ({ pack: PACK_BY_ID[packId], uids })).filter((g) => g.pack);
  }, [packs]);

  const quickOpen = (uids: string[]) => {
    const cards: OwnedCard[] = [];
    let total = 0;
    for (const u of uids) {
      const r = game.openPack(u);
      if (r) {
        cards.push(...r.cards);
        total += r.totalValue;
      }
    }
    sfx.gold();
    setBulk({ cards: cards.sort((a, b) => cardValue(b) - cardValue(a)), total, count: uids.length });
  };

  return (
    <Screen>
      <PageHeader title="Rip Packs" subtitle={packs.length ? `${packs.length} unopened pack${packs.length > 1 ? 's' : ''}` : 'No unopened packs'} />
      {groups.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No packs to rip"
          body="Pick up packs in the shop. Every pack you buy waits here until you're ready to open it."
          action={
            <button className="btn btn-primary" onClick={() => navigate('/shop')}>
              <Store size={16} /> Visit the shop
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {groups.map(({ pack, uids }, i) => (
            <motion.div key={pack.id} className="panel-raised flex items-center gap-4 p-4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <button className="relative w-[78px] shrink-0 drop-shadow-xl" onClick={() => startOpening(uids[0])} aria-label={`Open ${pack.name}`}>
                <PackArt pack={pack} />
                {uids.length > 1 && <span className="num absolute -right-2 -top-2 rounded-full border-2 border-ink-850 bg-gold px-1.5 text-[12px] font-black text-ink-950">×{uids.length}</span>}
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold leading-tight text-white">{pack.name}</div>
                <div className="mt-0.5 text-[12.5px] text-ink-300">{pack.tier} · {pack.slots.reduce((a, s) => a + s.count, 0)} cards</div>
                <div className="mt-3 flex gap-2">
                  <button className="btn btn-primary btn-sm flex-1" onClick={() => startOpening(uids[0])}>
                    <Package size={15} /> Open
                  </button>
                  {uids.length > 1 && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => askConfirm({ title: `Quick open ${uids.length} packs?`, body: 'Skips the reveal animation and shows all pulls at once.', confirmLabel: 'Open all', onConfirm: () => quickOpen(uids) })}
                    >
                      <Zap size={14} /> All
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
      <SectionTitle title="Want more?" />
      <button onClick={() => navigate('/shop')} className="panel flex w-full items-center gap-3 p-4 text-left active:scale-[0.99]">
        <Store size={20} className="text-gold" />
        <span className="flex-1 text-[14px] text-ink-100">Browse {Object.keys(PACK_BY_ID).length} packs in the shop</span>
      </button>

      <Sheet open={!!bulk} onClose={() => setBulk(null)} title={bulk ? `${bulk.count} packs opened` : ''} footer={<button className="btn btn-primary w-full" onClick={() => setBulk(null)}>Done</button>}>
        {bulk && (
          <>
            <div className="mb-3 flex justify-between text-[14px]">
              <span className="text-ink-300">{bulk.cards.length} cards pulled</span>
              <span className="num font-bold text-gold-light">{money(bulk.total)}</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {bulk.cards.map((c) => (
                <button key={c.uid} onClick={() => { setBulk(null); navigate(`/card/${c.uid}`); }} className="text-left">
                  <TradingCard card={c} detail={false} />
                  <div className="mt-1 truncate text-[11px] font-semibold text-white">{cardInfo(c.templateId)?.player.name}</div>
                  <div className="num text-[11px] text-gold-light">{money(cardValue(c), { compact: true })}</div>
                </button>
              ))}
            </div>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
