import { motion } from 'framer-motion';
import { Lock, Plus, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CardView } from '@/components/cards/GradedSlab';
import { EmptyState, PageHeader, Screen, Sheet } from '@/components/common/ui';
import { TradingCard } from '@/components/cards/TradingCard';
import { cardInfo } from '@/data/cards/catalog';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { money } from '@/lib/format';
import { cardValue } from '@/services/pricing';
import { SHOWCASE_LEVEL } from '@/services/progression';
import { game } from '@/store/actions';

export function ShowcaseScreen() {
  const level = useGame((s) => s.level);
  const ids = useGame((s) => s.showcase);
  const cards = useGame((s) => s.cards);
  const username = useGame((s) => s.profile.username);
  const now = useNow(60_000);
  const [picker, setPicker] = useState(false);
  const shown = ids.map((u) => cards.find((c) => c.uid === u)).filter(Boolean) as typeof cards;
  const total = shown.reduce((a, c) => a + cardValue(c, now), 0);
  const candidates = useMemo(() => [...cards].filter((c) => !ids.includes(c.uid)).sort((a, b) => cardValue(b, now) - cardValue(a, now)).slice(0, 60), [cards, ids, now]);

  if (level < SHOWCASE_LEVEL) {
    return (
      <Screen>
        <PageHeader title="Showcase" back />
        <EmptyState icon={Lock} title={`Unlocks at level ${SHOWCASE_LEVEL}`} body="Build a personal display case for your nine favorite cards once you reach Hobby status." />
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader title="Showcase" subtitle={`${username}'s display case`} back right={<button className="btn btn-sm btn-secondary" onClick={() => setPicker(true)} disabled={ids.length >= 9}><Plus size={15} /> Add</button>} />
      <div className="relative overflow-hidden rounded-3xl border border-gold/25 p-4" style={{ background: 'radial-gradient(90% 60% at 50% 0%, rgba(200,169,97,.16), transparent 70%), linear-gradient(180deg,#14120d,#08080a)' }}>
        <div className="mb-3 flex items-center justify-between">
          <div className="label text-gold">The Vault Collection</div>
          <div className="num text-[13px] font-semibold text-gold-light">{money(total)}</div>
        </div>
        {shown.length === 0 ? (
          <div className="py-14 text-center text-[13.5px] text-ink-300">
            <Star className="mx-auto mb-3 text-gold" />
            Add up to nine cards to your showcase.
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {shown.map((c, i) => (
              <motion.div key={c.uid} className="relative" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <button className="block w-full" onClick={() => navigate(`/card/${c.uid}`)}>
                  <CardView card={c} size="sm" animate />
                </button>
                <button aria-label="Remove from showcase" className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 bg-ink-900" onClick={() => game.toggleShowcase(c.uid)}>
                  <X size={12} />
                </button>
                <div className="mt-1 truncate text-center text-[10.5px] text-ink-200">{cardInfo(c.templateId)?.player.name}</div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
      <Sheet open={picker} onClose={() => setPicker(false)} title="Add to showcase" tall>
        {candidates.length === 0 ? (
          <div className="py-10 text-center text-[13px] text-ink-400">No more cards to add.</div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {candidates.map((c) => (
              <button key={c.uid} className="text-left" onClick={() => { game.toggleShowcase(c.uid); if (ids.length + 1 >= 9) setPicker(false); }}>
                <TradingCard card={c} detail={false} />
                <div className="mt-1 truncate text-[11px] font-semibold text-white">{cardInfo(c.templateId)?.player.name}</div>
                <div className="num text-[11px] text-gold-light">{money(cardValue(c, now), { compact: true })}</div>
              </button>
            ))}
          </div>
        )}
      </Sheet>
    </Screen>
  );
}
