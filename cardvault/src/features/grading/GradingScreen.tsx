import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Gem, Plus, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GradedSlab } from '@/components/cards/GradedSlab';
import { TradingCard } from '@/components/cards/TradingCard';
import { EmptyState, PageHeader, ProgressBar, Row, Screen, SectionTitle, Sheet } from '@/components/common/ui';
import { GAME_CONFIG } from '@/config/gameConfig';
import { cardInfo, parallelName } from '@/data/cards/catalog';
import { useGame, useNow } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { duration, money, shortDate } from '@/lib/format';
import { sfx } from '@/lib/sound';
import { gradingTier } from '@/services/grading';
import { cardValue, gemPotential } from '@/services/pricing';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import type { OwnedCard } from '@/types';

export function GradingScreen() {
  const now = useNow(1000);
  const grading = useGame((s) => s.grading);
  const cards = useGame((s) => s.cards);
  const listings = useGame((s) => s.market.listings);
  const [picker, setPicker] = useState(false);
  const [chosen, setChosen] = useState<OwnedCard | null>(null);
  const [tier, setTier] = useState('standard');
  const [reveal, setReveal] = useState<{ card: OwnedCard; before: number; after: number } | null>(null);

  const active = grading.filter((g) => !g.revealed).sort((a, b) => a.readyAt - b.readyAt);
  const graded = useMemo(() => cards.filter((c) => c.grade).sort((a, b) => (b.grade!.gradedAt ?? 0) - (a.grade!.gradedAt ?? 0)), [cards]);
  const eligible = useMemo(() => {
    const busy = new Set([...grading.filter((g) => !g.revealed).map((g) => g.cardUid), ...listings.filter((l) => l.sellerIsPlayer).map((l) => l.card.uid)]);
    return cards.filter((c) => !c.grade && !busy.has(c.uid)).sort((a, b) => cardValue(b, now) - cardValue(a, now));
  }, [cards, grading, listings, now]);
  const gems = graded.filter((c) => c.grade!.grade === 10).length;

  const doReveal = (subId: string) => {
    const r = game.revealGrade(subId);
    if (r) {
      setReveal(r);
    }
  };

  return (
    <Screen>
      <PageHeader title="Grading" subtitle="CardVault Grading · simulated service" back right={<button className="btn btn-sm btn-primary" onClick={() => setPicker(true)}><Plus size={15} /> Submit</button>} />
      <div className="grid grid-cols-3 gap-2.5">
        <div className="panel p-3"><div className="label">In progress</div><div className="num mt-1 text-[20px] font-bold text-white">{active.length}</div></div>
        <div className="panel p-3"><div className="label">Graded</div><div className="num mt-1 text-[20px] font-bold text-white">{graded.length}</div></div>
        <div className="panel p-3"><div className="label">Gem 10s</div><div className="num mt-1 text-[20px] font-bold text-gold-light">{gems}</div></div>
      </div>

      <SectionTitle title="Submissions" icon={Clock} />
      {active.length === 0 ? (
        <EmptyState icon={Gem} title="No cards at grading" body="Submit raw cards to receive a 1–10 grade. A Gem Mint 10 can multiply a card's value." action={<button className="btn btn-primary" onClick={() => setPicker(true)}>Submit a card</button>} />
      ) : (
        <div className="space-y-2.5">
          {active.map((g) => {
            const card = cards.find((c) => c.uid === g.cardUid);
            const info = card ? cardInfo(card.templateId) : null;
            const t = gradingTier(g.tierId);
            const total = g.readyAt - g.submittedAt;
            const left = Math.max(0, g.readyAt - now);
            const ready = left <= 0;
            return (
              <div key={g.id} className={cn('panel flex items-center gap-3 p-3', ready && 'border-gold/40')}>
                <div className="w-[44px] shrink-0">{card && <TradingCard card={card} detail={false} glow={false} />}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold text-white">{info?.player.name ?? 'Card'}</div>
                  <div className="truncate text-[12px] text-ink-300">{t.name} · {ready ? 'Back from grading' : `${duration(left / 1000)} left`}</div>
                  <ProgressBar value={1 - left / total} className="mt-2" gold={ready} />
                </div>
                <button className={cn('btn btn-sm', ready ? 'btn-primary' : 'btn-secondary')} disabled={!ready} onClick={() => doReveal(g.id)}>
                  {ready ? 'Reveal' : 'Waiting'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      <SectionTitle title="Graded Collection" icon={Sparkles} />
      {graded.length === 0 ? (
        <div className="panel p-4 text-[13px] text-ink-400">Your slabs will appear here.</div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {graded.map((c) => (
            <button key={c.uid} onClick={() => navigate(`/card/${c.uid}`)} className="text-left">
              <GradedSlab card={c} size="sm" />
              <div className="num mt-1 text-[12px] font-semibold text-gold-light">{money(cardValue(c, now))}</div>
              <div className="text-[11px] text-ink-400">{shortDate(c.grade!.gradedAt)}</div>
            </button>
          ))}
        </div>
      )}

      {/* Submission picker */}
      <Sheet open={picker} onClose={() => { setPicker(false); setChosen(null); }} title={chosen ? 'Choose service level' : 'Choose a card to grade'} tall footer={chosen ? (
        <button className="btn btn-primary w-full" disabled={getState().balance < gradingTier(tier).fee} onClick={() => { if (game.submitGrading(chosen.uid, tier)) { setPicker(false); setChosen(null); } }}>
          Submit · {money(gradingTier(tier).fee)}
        </button>
      ) : undefined}>
        {!chosen ? (
          eligible.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-ink-400">No ungraded cards available. Listed cards must be delisted before grading.</div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {eligible.slice(0, 120).map((c) => {
                const info = cardInfo(c.templateId)!;
                const gp = gemPotential(c.quality);
                return (
                  <button key={c.uid} className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setChosen(c)}>
                    <div className="w-[40px] shrink-0"><TradingCard card={c} detail={false} glow={false} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-white">{info.player.name}</div>
                      <div className="truncate text-[11.5px] text-ink-300">{info.set.brand} · {parallelName(info.set.id, c.parallel, info.player.id)}</div>
                    </div>
                    <div className="text-right">
                      <div className="num text-[13px] font-semibold text-white">{money(cardValue(c, now))}</div>
                      <div className={cn('text-[11px] font-semibold', gp === 'High' ? 'text-gain' : gp === 'Medium' ? 'text-gold-light' : 'text-ink-400')}>Gem: {gp}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div>
            <div className="flex items-center gap-3">
              <div className="w-[64px]"><TradingCard card={chosen} detail={false} /></div>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold text-white">{cardInfo(chosen.templateId)?.player.name}</div>
                <div className="text-[12.5px] text-ink-300">Gem potential: {gemPotential(chosen.quality)}</div>
                <button className="mt-1 text-[12.5px] text-gold" onClick={() => setChosen(null)}>Change card</button>
              </div>
            </div>
            <div className="mt-4 space-y-2.5">
              {GAME_CONFIG.grading.tiers.map((x) => (
                <button key={x.id} onClick={() => setTier(x.id)} className={cn('flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left', tier === x.id ? 'border-gold/60 bg-gold/10' : 'border-white/10 bg-white/[0.03]')}>
                  <div className="flex-1">
                    <div className="text-[14.5px] font-semibold text-white">{x.name}</div>
                    <div className="text-[12px] text-ink-300">{x.description}</div>
                  </div>
                  <div className="text-right">
                    <div className="num text-[14.5px] font-bold text-gold-light">{money(x.fee, { whole: true })}</div>
                    <div className="text-[11.5px] text-ink-400">{duration(x.seconds)}</div>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-3"><Row label="Current raw value">{money(cardValue(chosen, now))}</Row></div>
          </div>
        )}
      </Sheet>

      <AnimatePresence>{reveal && <GradeReveal data={reveal} onClose={() => setReveal(null)} />}</AnimatePresence>
    </Screen>
  );
}

function GradeReveal({ data, onClose }: { data: { card: OwnedCard; before: number; after: number }; onClose: () => void }) {
  const [stage, setStage] = useState<'box' | 'slab' | 'done'>('box');
  const g = data.card.grade!;
  const gem = g.grade === 10;
  const info = cardInfo(data.card.templateId);
  const open = () => {
    if (stage !== 'box') return;
    sfx.flip();
    setStage('slab');
    setTimeout(() => {
      setStage('done');
      if (gem) sfx.gold();
      else sfx.grade();
    }, 1600);
  };
  return (
    <motion.div className="fixed inset-0 z-[75] flex flex-col items-center justify-center overflow-hidden bg-black px-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={stage === 'box' ? open : undefined}>
      <div className="pointer-events-none absolute inset-0" style={{ background: gem && stage === 'done' ? 'radial-gradient(60% 40% at 50% 45%, rgba(200,169,97,.35), transparent 70%)' : 'radial-gradient(60% 40% at 50% 45%, rgba(201,206,214,.12), transparent 70%)' }} />
      {gem && stage === 'done' && <div className="rays pointer-events-none absolute h-[760px] w-[760px] rounded-full opacity-60" />}
      {stage === 'box' && (
        <motion.div className="flex flex-col items-center" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <motion.div className="flex h-44 w-36 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-b from-ink-700 to-ink-900 shadow-2xl" animate={{ rotate: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 1.2 }}>
            <div className="text-center">
              <div className="text-[28px] font-black tracking-wider text-silver-grad">CVG</div>
              <div className="label mt-1">Return shipment</div>
            </div>
          </motion.div>
          <div className="mt-8 text-[15px] font-semibold text-white">Your card is back</div>
          <div className="mt-1 text-[12.5px] text-ink-400">Tap to open the box</div>
        </motion.div>
      )}
      {stage !== 'box' && (
        <motion.div className="relative w-[66vw] max-w-[290px]" initial={{ y: 120, opacity: 0, rotateX: 40 }} animate={{ y: 0, opacity: 1, rotateX: 0 }} transition={{ type: 'spring', stiffness: 110, damping: 15 }}>
          <div className={stage === 'slab' ? 'blur-[1px]' : ''}>
            <GradedSlab card={data.card} size="md" animate />
          </div>
          {stage === 'slab' && (
            <motion.div className="absolute inset-x-0 top-0 flex h-[22%] items-center justify-center rounded-t-[0.9em] bg-ink-900/95" initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0.92, 1] }} transition={{ repeat: Infinity, duration: 0.6 }}>
              <span className="text-[13px] font-bold uppercase tracking-[0.3em] text-ink-200">Grading…</span>
            </motion.div>
          )}
        </motion.div>
      )}
      {stage === 'done' && (
        <motion.div className="mt-7 text-center" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className={cn('text-[44px] font-black leading-none', gem ? 'shimmer-gold' : 'text-white')}>CVG {g.grade}</div>
          <div className="label mt-1 text-gold-light">{g.label}</div>
          <div className="mt-3 text-[13px] text-ink-300">{info?.player.name}</div>
          <div className="mt-2 flex items-center justify-center gap-2 text-[14px]">
            <span className="num text-ink-400 line-through">{money(data.before)}</span>
            <span className="text-ink-400">→</span>
            <span className={cn('num font-bold', data.after >= data.before ? 'text-gain' : 'text-loss')}>{money(data.after)}</span>
          </div>
          <button className="btn btn-primary mt-6 w-[220px]" onClick={onClose}>Add to vault</button>
        </motion.div>
      )}
    </motion.div>
  );
}
