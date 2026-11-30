import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Coins, Eye, Package, RotateCcw, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CardBack } from '@/components/cards/CardBack';
import { TradingCard } from '@/components/cards/TradingCard';
import { PackArt } from '@/components/packs/PackArt';
import { cardInfo, parallelName, printRun } from '@/data/cards/catalog';
import { PARALLELS, RARITY_META } from '@/data/cards/parallels';
import { PACK_BY_ID } from '@/data/packs';
import { GAME_CONFIG } from '@/config/gameConfig';
import { useGame } from '@/hooks/useGame';
import { navigate } from '@/hooks/useRoute';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { haptic, sfx, unlockAudio } from '@/lib/sound';
import type { OpenResult } from '@/services/actions';
import { packPrice } from '@/services/daily';
import { conditionFromQuality, cardValue, quickSellPrice } from '@/services/pricing';
import { game } from '@/store/actions';
import { getState } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import type { OwnedCard } from '@/types';
import { CHARGE_MS, RevealBurst, revealTier, TIER_COLOR } from './RevealEffects';

type Phase = 'intro' | 'tear' | 'reveal' | 'summary';

/** One easing curve for every motion in the rip (smooth ease-out). */
const EASE = [0.22, 1, 0.36, 1] as const;

const TIER_SOUND = {
  base: sfx.flip,
  silver: () => { sfx.flip(); sfx.silver(); },
  holo: () => { sfx.flip(); sfx.holo(); },
  color: () => { sfx.flip(); sfx.silver(); },
  gold: () => { sfx.flip(); sfx.gold(); },
  auto: () => { sfx.flip(); sfx.auto(); },
  mythic: () => { sfx.flip(); sfx.mythic(); },
};

export function PackOpening({ packUid }: { packUid: string }) {
  const stop = useUi((s) => s.stopOpening);
  const startOpening = useUi((s) => s.startOpening);
  const reduced = useGame((s) => s.settings.reducedMotion);
  const confirmSells = useGame((s) => s.settings.confirmSells);
  const askConfirm = useUi((s) => s.askConfirm);
  const [packId] = useState(() => getState().packs.find((p) => p.uid === packUid)?.packId ?? '');
  const pack = PACK_BY_ID[packId];
  const [phase, setPhase] = useState<Phase>('intro');
  const [result, setResult] = useState<OpenResult | null>(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [charging, setCharging] = useState(false);
  const [sold, setSold] = useState<Record<string, number>>({});
  const [inspect, setInspect] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const busy = useRef(false);
  const now = useMemo(() => Date.now(), [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hits at the back of the pack, like a real rip.
  const order = useMemo(() => (result ? [...result.cards].sort((a, b) => cardValue(a, now) - cardValue(b, now)) : []), [result]); // eslint-disable-line react-hooks/exhaustive-deps
  const card = order[idx];
  const tier = card ? revealTier(card.parallel) : 'base';

  useEffect(() => {
    if (!pack) stop();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [pack, stop]);

  if (!pack) return null;

  const tear = () => {
    if (phase !== 'intro' || busy.current) return;
    busy.current = true;
    unlockAudio();
    const r = game.openPack(packUid);
    if (!r) {
      stop();
      return;
    }
    sfx.tear();
    haptic(20);
    setResult(r);
    setPhase('tear');
    setTimeout(() => {
      setPhase('reveal');
      busy.current = false;
    }, reduced ? 350 : 1050);
  };

  const flip = () => {
    if (!card || flipped || charging || busy.current) return;
    const charge = CHARGE_MS[tier] * (reduced ? 0.3 : 1);
    const go = () => {
      setCharging(false);
      setFlipped(true);
      TIER_SOUND[tier]();
      haptic(tier === 'base' ? 8 : 30);
    };
    if (charge > 0) {
      setCharging(true);
      haptic(15);
      setTimeout(go, charge);
    } else go();
  };

  const next = () => {
    if (!flipped) return flip();
    setInspect(false);
    if (idx + 1 >= order.length) {
      setPhase('summary');
      return;
    }
    setFlipped(false);
    setIdx(idx + 1);
  };

  const sellNow = (c: OwnedCard) => {
    const doSell = () => {
      const r = game.quickSell([c.uid]);
      if (r && r.sold) {
        setSold((s) => ({ ...s, [c.uid]: r.total }));
        if (phase === 'reveal') next();
      }
    };
    const v = cardValue(c, Date.now());
    if (confirmSells && v >= 250) {
      askConfirm({ title: 'Quick sell this card?', body: `Instant sale for ${money(quickSellPrice(c))} (${Math.round(GAME_CONFIG.quickSellRate * 100)}% of market value).`, confirmLabel: 'Sell', onConfirm: doSell });
    } else doSell();
  };

  const skip = () => {
    setFlipped(true);
    setPhase('summary');
  };

  const nextSame = getState().packs.find((p) => p.packId === packId && p.uid !== packUid);
  const canBuyAnother = getState().balance >= packPrice(pack, Date.now());

  return (
    <motion.div className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-label="Pack opening">
      {/* Ambient light */}
      <div className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(70% 45% at 50% 42%, ${pack.colors[1]}33, transparent 70%), radial-gradient(120% 80% at 50% 120%, #1b1e24, #000 60%)` }} />
      <AnimatePresence>
        {charging && tier === 'mythic' && <motion.div className="pointer-events-none absolute inset-0 z-[5] bg-black" initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: EASE }} />}
      </AnimatePresence>
      <AnimatePresence>
        {flipped && phase === 'reveal' && (tier === 'mythic' || tier === 'auto') && (
          <motion.div key={`flash-${idx}`} className="pointer-events-none absolute inset-0 z-[6] bg-white" initial={{ opacity: tier === 'mythic' ? 0.7 : 0.3 }} animate={{ opacity: 0 }} transition={{ duration: tier === 'mythic' ? 1.1 : 0.55, ease: EASE }} />
        )}
      </AnimatePresence>

      {/* Top bar */}
      <div className="relative z-10 flex items-center gap-3 px-4 pt-safe">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-white">{pack.name}</div>
          <div className="text-[12px] text-ink-300">{phase === 'summary' ? 'Pack results' : phase === 'reveal' ? `Card ${idx + 1} of ${order.length}` : `${pack.slots.reduce((a, s) => a + s.count, 0)} cards inside`}</div>
        </div>
        {phase === 'reveal' && (
          <button className="btn btn-sm btn-secondary" onClick={skip}>
            Skip to results
          </button>
        )}
        {(phase === 'intro' || phase === 'summary') && (
          <button aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 active:scale-90" onClick={stop}>
            <X size={20} />
          </button>
        )}
      </div>

      {phase === 'reveal' && (
        <div className="relative z-10 mt-3 flex justify-center gap-1 px-6">
          {order.map((c, i) => (
            <span key={c.uid} className="h-1 flex-1 rounded-full transition-colors duration-500" style={{ maxWidth: 28, background: i < idx || (i === idx && flipped) ? (c.parallel === 'base' ? '#8a909b' : PARALLELS[c.parallel].accent) : 'rgba(255,255,255,0.12)' }} />
          ))}
        </div>
      )}

      {/* Stage */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6">
        {/* Intro & tear */}
        {(phase === 'intro' || phase === 'tear') && (
          <button className="relative flex w-full flex-col items-center" onClick={tear} aria-label="Tap to open pack">
            <motion.div
              className="relative w-[60vw] max-w-[250px]"
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={phase === 'intro' ? { opacity: 1, y: [0, -8, 0], scale: 1 } : { opacity: 1, y: 0, scale: 1 }}
              transition={phase === 'intro' ? { y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }, default: { duration: 0.5, ease: EASE } } : { duration: 0.2, ease: EASE }}
            >
              <div className="drop-shadow-[0_28px_36px_rgba(0,0,0,0.85)]">
                <motion.div
                  animate={phase === 'tear' ? { x: 70, y: -110, rotate: -16, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }}
                  transition={{ duration: reduced ? 0.15 : 0.55, ease: EASE }}
                  style={{ transformOrigin: '0% 100%' }}
                >
                  <PackArt pack={pack} part="top" className="w-full" />
                </motion.div>
                <motion.div
                  animate={phase === 'tear' ? { y: 150, opacity: 0 } : { y: 0, opacity: 1 }}
                  transition={{ duration: reduced ? 0.2 : 0.55, delay: reduced ? 0 : 0.35, ease: [0.55, 0, 0.75, 0.2] }}
                  className="-mt-[1px]"
                >
                  <PackArt pack={pack} part="body" className="w-full" />
                </motion.div>
              </div>
              {phase === 'tear' && (
                <motion.div
                  className="absolute left-[7%] top-[13%] w-[86%]"
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: -18, opacity: 1 }}
                  transition={{ delay: reduced ? 0 : 0.25, duration: reduced ? 0.2 : 0.6, ease: EASE }}
                >
                  <CardBack />
                </motion.div>
              )}
            </motion.div>
            {phase === 'intro' && (
              <motion.div className="mt-10 flex flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3, duration: 0.4 }}>
                <div className="text-[15px] font-semibold tracking-wide text-white">Tap to tear open</div>
                <div className="mt-1 text-[12px] text-ink-400">{pack.slots.reduce((a, x) => a + x.count, 0)} cards · {pack.tier}</div>
              </motion.div>
            )}
          </button>
        )}

        {/* Card reveal */}
        {phase === 'reveal' && card && (
          <div className="flex w-full flex-col items-center">
            <div className="relative flex w-full justify-center" style={{ perspective: 1400 }}>
              {flipped && <RevealBurst key={`burst-${idx}`} tier={tier} accent={PARALLELS[card.parallel].accent} />}
              {/* Remaining stack */}
              {order.slice(idx + 1, idx + 3).map((c, i) => (
                <div
                  key={c.uid}
                  className="absolute w-[64vw] max-w-[280px] transition-transform duration-300"
                  style={{ transform: `translateY(${(i + 1) * 7}px) scale(${1 - (i + 1) * 0.035})`, opacity: 0.55 - i * 0.2, zIndex: -1 - i }}
                >
                  <CardBack />
                </div>
              ))}
              {/* Charge-up glow for big hits */}
              <AnimatePresence>
                {charging && (
                  <motion.div
                    className="pointer-events-none absolute left-1/2 top-1/2 h-[120%] w-[90vw] max-w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ background: `radial-gradient(closest-side, ${TIER_COLOR[tier]}, transparent)` }}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: [0.35, 0.9, 0.35], scale: [0.9, 1.05, 0.9] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
              </AnimatePresence>
              <AnimatePresence initial={false} mode="popLayout">
                <motion.button
                  key={card.uid}
                  onClick={next}
                  className="relative w-[64vw] max-w-[280px]"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={{ y: 7, scale: 0.965, opacity: 0.9, rotateY: 0 }}
                  animate={{
                    y: 0,
                    opacity: 1,
                    rotateY: flipped ? 180 : 0,
                    scale: charging ? (tier === 'mythic' ? 1.05 : 1.03) : flipped && tier !== 'base' ? 1.02 : 1,
                  }}
                  exit={{ x: '-125%', rotate: -9, opacity: 0, transition: { duration: reduced ? 0.15 : 0.38, ease: [0.4, 0, 1, 1] } }}
                  transition={{
                    rotateY: { duration: reduced ? 0.2 : tier === 'mythic' ? 0.85 : 0.6, ease: EASE },
                    scale: { duration: charging ? CHARGE_MS[tier] / 1000 : 0.4, ease: EASE },
                    default: { duration: 0.35, ease: EASE },
                  }}
                  aria-label={flipped ? 'Next card' : 'Reveal card'}
                >
                  <div style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                    <CardBack />
                  </div>
                  <div className="absolute inset-0" style={{ transform: 'rotateY(180deg)', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                    <TradingCard card={card} animate={tier !== 'base'} />
                  </div>
                </motion.button>
              </AnimatePresence>
              <AnimatePresence>
                {charging && tier !== 'color' && (
                  <motion.div className="pointer-events-none absolute -top-11 left-0 right-0 text-center" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                    <span className={cn('text-[12.5px] font-bold uppercase tracking-[0.32em]', tier === 'mythic' ? 'shimmer-gold' : 'text-gold-light')}>
                      {tier === 'mythic' ? 'Something special' : tier === 'auto' ? 'Big hit' : 'Hit'}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Info */}
            <div className="mt-7 h-[176px] w-full max-w-[360px]">
              <AnimatePresence mode="wait">
                {flipped ? (
                  <motion.div key={`info-${idx}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ delay: reduced ? 0 : 0.3, duration: 0.35, ease: EASE }}>
                    <CardInfoBlock card={card} />
                    <div className="mt-4 flex gap-2">
                      <button className="btn btn-secondary btn-sm flex-1 gap-1.5 whitespace-nowrap px-2" onClick={() => setInspect(true)}>
                        <Eye size={15} /> Inspect
                      </button>
                      <button className="btn btn-secondary btn-sm flex-[1.3] gap-1.5 whitespace-nowrap px-2" onClick={() => sellNow(card)} disabled={!!sold[card.uid]}>
                        <Coins size={15} /> Sell <span className="num">{money(quickSellPrice(card), { compact: true })}</span>
                      </button>
                      <button className="btn btn-primary btn-sm flex-1 gap-1.5 whitespace-nowrap px-2" onClick={next}>
                        <Check size={15} /> Keep
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="hint" className="pt-6 text-center text-[13px] text-ink-400" initial={{ opacity: 0 }} animate={{ opacity: charging ? 0 : 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
                    Tap the card to reveal
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {phase === 'summary' && result && (
          <Summary
            result={result}
            order={order}
            sold={sold}
            selected={selected}
            setSelected={setSelected}
            pricePaid={result.cards.reduce((a, c) => a + c.cost, 0)}
            onSell={(uids) => {
              const r = game.quickSell(uids);
              if (r && r.sold) {
                const state = getState();
                const left = new Set(state.cards.map((c) => c.uid));
                const next: Record<string, number> = { ...sold };
                for (const u of uids) if (!left.has(u)) next[u] = quickSellPrice(order.find((c) => c.uid === u)!);
                setSold(next);
                setSelected([]);
              }
            }}
          />
        )}
      </div>

      {phase === 'summary' && (
        <div className="relative z-10 flex gap-2.5 px-4 pb-safe pt-2">
          <button className="btn btn-secondary flex-1" onClick={() => { stop(); navigate('/collection'); }}>
            View vault
          </button>
          {nextSame ? (
            <button className="btn btn-primary flex-1" onClick={() => { stop(); setTimeout(() => startOpening(nextSame.uid), 60); }}>
              <Package size={16} /> Open next
            </button>
          ) : (
            <button
              className="btn btn-primary flex-1"
              disabled={!canBuyAnother || getState().level < pack.unlockLevel}
              onClick={() => {
                const uids = game.buyPacks(pack.id, 1);
                if (uids) {
                  stop();
                  setTimeout(() => startOpening(uids[0]), 60);
                }
              }}
            >
              <RotateCcw size={16} /> Rip another · {money(packPrice(pack, Date.now()), { whole: true })}
            </button>
          )}
        </div>
      )}

      {/* Inspect overlay */}
      <AnimatePresence>
        {inspect && card && (
          <motion.div className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-black/95 px-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setInspect(false)}>
            <motion.div className="w-full max-w-[340px]" initial={{ scale: 0.85 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()}>
              <TradingCard card={card} interactive />
            </motion.div>
            <div className="mt-6 text-center text-[12.5px] text-ink-400">Drag across the card to tilt it in the light · tap outside to close</div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function CardInfoBlock({ card }: { card: OwnedCard }) {
  const info = cardInfo(card.templateId);
  if (!info) return null;
  const par = PARALLELS[card.parallel];
  const run = printRun(info.set.id, card.parallel);
  const rm = RARITY_META[par.rarity];
  return (
    <div className="text-center">
      <div className="flex items-center justify-center gap-1.5">
        <span className="badge" style={{ background: `${rm.color}22`, color: rm.color }}>{rm.label}</span>
        {info.template.rookie && <span className="badge bg-loss/20 text-[#ffb3b3]">Rookie</span>}
        {card.serial != null && run != null && <span className="badge bg-gold/15 text-gold-light">{card.parallel === 'oneofone' ? '1 of 1' : `${card.serial}/${run}`}</span>}
      </div>
      <div className="mt-2 text-[21px] font-bold leading-tight text-white">{info.player.name}</div>
      <div className="mt-0.5 text-[12.5px] text-ink-300">
        {info.set.name} · #{info.template.number}
      </div>
      <div className="mt-0.5 text-[12.5px]" style={{ color: par.accent === '#9aa0aa' ? '#b7bcc5' : par.accent }}>
        {parallelName(info.set.id, card.parallel, info.player.id)} · {info.player.sport} · {conditionFromQuality(card.quality)}
      </div>
      <div className="num mt-1.5 text-[20px] font-bold text-gold-light">{money(cardValue(card))}</div>
    </div>
  );
}

function Summary({ result, order, sold, selected, setSelected, onSell, pricePaid }: {
  result: OpenResult; order: OwnedCard[]; sold: Record<string, number>; selected: string[]; setSelected: (v: string[]) => void; onSell: (uids: string[]) => void; pricePaid: number;
}) {
  const total = order.reduce((a, c) => a + cardValue(c), 0);
  const best = order[order.length - 1];
  const pl = total - pricePaid;
  const selectable = order.filter((c) => !sold[c.uid]);
  const selValue = selected.reduce((a, u) => a + quickSellPrice(order.find((c) => c.uid === u)!), 0);
  const toggle = (u: string) => setSelected(selected.includes(u) ? selected.filter((x) => x !== u) : [...selected, u]);
  const bestInfo = best ? cardInfo(best.templateId) : null;
  return (
    <motion.div className="flex h-full w-full max-w-[520px] flex-col overflow-y-auto py-3" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
      <div className="panel-raised p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="label">Pack value</div>
            <div className="num text-[28px] font-bold text-white">{money(total)}</div>
          </div>
          <div className="text-right">
            <div className="label">vs. price paid</div>
            <div className={cn('num text-[17px] font-bold', pl >= 0 ? 'text-gain' : 'text-loss')}>{money(pl, { sign: true })}</div>
          </div>
        </div>
        {bestInfo && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-gold/10 px-3 py-2 text-[12.5px] text-gold-light">
            <Sparkles size={14} /> Best pull: {bestInfo.player.name} {parallelName(bestInfo.set.id, best.parallel, bestInfo.player.id)} · {money(cardValue(best))}
          </div>
        )}
        {result.newDiscoveries.length > 0 && <div className="mt-2 text-[12px] text-ink-300">{result.newDiscoveries.length} new card{result.newDiscoveries.length > 1 ? 's' : ''} discovered for your checklist.</div>}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        {[...order].reverse().map((c) => {
          const info = cardInfo(c.templateId);
          const isSold = !!sold[c.uid];
          const isSel = selected.includes(c.uid);
          return (
            <button key={c.uid} disabled={isSold} onClick={() => toggle(c.uid)} className={cn('relative text-left transition', isSel && 'scale-[0.96]')}>
              <div className={cn('rounded-[8px] ring-2 transition', isSel ? 'ring-gold' : 'ring-transparent', isSold && 'opacity-30 grayscale')}>
                <TradingCard card={c} detail={false} />
              </div>
              {isSold && <span className="badge absolute left-1/2 top-[38%] -translate-x-1/2 bg-ink-900 text-ink-100">Sold</span>}
              {isSel && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-ink-950"><Check size={13} strokeWidth={3} /></span>}
              <div className="mt-1 truncate text-[11px] font-semibold text-white">{info?.player.name}</div>
              <div className="num text-[11px] text-gold-light">{money(cardValue(c), { compact: true })}</div>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-secondary btn-sm flex-1" onClick={() => setSelected(selected.length === selectable.length ? [] : selectable.filter((c) => c.parallel === 'base').map((c) => c.uid))}>
          {selected.length ? 'Clear selection' : 'Select base cards'}
        </button>
        <button className="btn btn-sm flex-1 border border-gold/40 bg-gold/15 text-gold-light" disabled={!selected.length} onClick={() => onSell(selected)}>
          Quick sell {selected.length || ''} {selected.length ? `· ${money(selValue, { compact: true })}` : ''} <ChevronRight size={14} />
        </button>
      </div>
      <p className="mt-2 text-center text-[11px] text-ink-400">Unsold cards are already in your collection.</p>
    </motion.div>
  );
}
