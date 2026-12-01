import { AnimatePresence, motion, type MotionStyle } from 'framer-motion';
import { Check, ChevronRight, Eye, FastForward, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BOX_BY_ID, ECONOMY, RARITIES, RARITY_INFO, WATCH_BY_ID, rarityIndex } from '../data/catalog';
import { BoxArt } from '../components/BoxArt';
import { WatchImage } from '../components/WatchImage';
import { RarityTag } from '../components/ui';
import { instantSellValue, openBoxes, quickSell, type Pull } from '../lib/actions';
import { money } from '../lib/format';
import { haptic } from '../lib/haptics';
import { sfx } from '../lib/sound';
import { getState, holdNotices, notify, useGame } from '../lib/store';
import type { WatchTarget } from '../lib/ui-context';

type Phase = 'intro' | 'charge' | 'burst' | 'reveal' | 'summary' | 'error';

interface Props {
  boxId: string;
  count: number;
  onClose: () => void;
  onInspect: (t: WatchTarget) => void;
}

const RGB: Record<string, string> = {
  common: '161,155,144',
  uncommon: '134,179,147',
  rare: '126,164,204',
  epic: '169,138,208',
  legendary: '217,171,85',
  grail: '215,100,111',
};

export function BoxOpening({ boxId, count, onClose, onInspect }: Props) {
  const box = BOX_BY_ID[boxId];
  const s = useGame();
  const fast = s.settings.fastOpen;
  const [pulls, setPulls] = useState<Pull[]>([]);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('intro');
  const [glow, setGlow] = useState(0);
  const [sold, setSold] = useState<Record<string, number>>({});
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const started = useRef(false);

  // Purchase happens exactly once, when the scene mounts.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    holdNotices(true);
    const r = openBoxes(boxId, count);
    if (!r.ok) {
      setError(r.error);
      setPhase('error');
      haptic('error');
      sfx.error();
      return;
    }
    sfx.purchase();
    setPulls(r.pulls);
  }, [boxId, count]);

  const pull = pulls[index];
  const tier = pull ? rarityIndex(pull.rarity) : 0;
  const big = tier >= 4;

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  useEffect(
    () => () => {
      clear();
      holdNotices(false);
    },
    [],
  );
  // Held achievement notices are released when the scene closes, so they never cover its controls.

  // Drive the sequence for the current pull.
  useEffect(() => {
    if (!pull) return;
    clear();
    const k = fast ? 0.45 : 1;
    setPhase('intro');
    setGlow(0);
    later(() => {
      setPhase('charge');
      haptic('tap');
    }, 650 * k);
    // Escalating light: steps up through the rarities and stops on the real one.
    const stepMs = (big ? 420 : 330) * k;
    for (let i = 1; i <= tier; i++) {
      later(
        () => {
          setGlow(i);
          sfx.tick();
          haptic(i >= 4 ? 'heavy' : 'select');
        },
        650 * k + 500 * k + i * stepMs,
      );
    }
    const burstAt = 650 * k + 500 * k + (tier + 1) * stepMs + (big ? 500 * k : 0);
    later(() => {
      setPhase('burst');
      sfx.unlock();
      haptic(big ? 'legendary' : 'heavy');
    }, burstAt);
    later(
      () => {
        setPhase('reveal');
        sfx.reveal(tier);
        haptic(big ? 'legendary' : 'success');
      },
      burstAt + (big ? 1300 : 650) * k,
    );
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, pulls.length]);

  const skip = () => {
    clear();
    if (pulls.length > 1) {
      setPhase('summary');
    } else {
      setGlow(tier);
      setPhase('reveal');
      sfx.reveal(tier);
    }
    haptic('select');
  };

  const next = () => {
    haptic('tap');
    if (index < pulls.length - 1) setIndex(index + 1);
    else if (pulls.length > 1) setPhase('summary');
    else onClose();
  };

  const sell = (p: Pull) => {
    const r = quickSell([p.uid]);
    if (r.ok) {
      setSold((m) => ({ ...m, [p.uid]: r.total }));
      sfx.coin();
      haptic('success');
    } else {
      notify('Could not sell', r.error, 'bad');
    }
  };

  const sellAllRemaining = () => {
    const owned = new Set(getState().owned.map((o) => o.uid));
    const uids = pulls.filter((p) => !sold[p.uid] && owned.has(p.uid)).map((p) => p.uid);
    if (!uids.length) return;
    const before = Object.fromEntries(uids.map((u) => [u, instantSellValue(getState(), pulls.find((p) => p.uid === u)!.watchId)]));
    const r = quickSell(uids);
    if (r.ok) {
      setSold((m) => ({ ...m, ...before }));
      sfx.coin();
      haptic('success');
      notify('Sold to dealer', `+${money(r.total)}`, 'good');
    }
  };

  const glowColor = RGB[RARITIES[glow]];
  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        a: (i / 28) * Math.PI * 2 + Math.random() * 0.3,
        d: 120 + Math.random() * 180,
        s: 2 + Math.random() * 4,
        delay: Math.random() * 0.25,
      })),
    [index],
  );

  const total = pulls.reduce((t, p) => t + p.value, 0);
  const w = pull ? WATCH_BY_ID[pull.watchId] : null;
  const isSold = pull ? sold[pull.uid] !== undefined : false;

  return (
    <motion.div className="opening" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }} data-testid="opening">
      <div className="opening-top">
        <div>
          <div className="eyebrow">{box.name} Box</div>
          {pulls.length > 1 && phase !== 'summary' && (
            <div className="tiny dim num">
              {index + 1} of {pulls.length}
            </div>
          )}
        </div>
        {phase === 'reveal' || phase === 'summary' || phase === 'error' ? (
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={skip} data-testid="skip">
            <FastForward size={16} /> Skip
          </button>
        )}
      </div>

      {phase === 'error' && (
        <div className="opening-stage" style={{ flexDirection: 'column', gap: 16, textAlign: 'center' }}>
          <div className="serif" style={{ fontSize: 26 }}>
            Unable to open
          </div>
          <p className="muted">{error}</p>
          <button className="btn btn-ghost" onClick={onClose}>
            Back
          </button>
        </div>
      )}

      {phase === 'summary' && (
        <Summary pulls={pulls} sold={sold} total={total} onInspect={onInspect} onSellAll={sellAllRemaining} onClose={onClose} />
      )}

      {pull && w && phase !== 'summary' && phase !== 'error' && (
        <>
          <div className="opening-stage">
            <div className="spot" />
            {/* Rarity light */}
            <motion.div
              style={{
                position: 'absolute',
                width: 420,
                height: 420,
                borderRadius: '50%',
                background: `radial-gradient(circle, rgba(${glowColor},.42) 0%, rgba(${glowColor},.12) 35%, transparent 65%)`,
                pointerEvents: 'none',
              }}
              animate={{
                scale: phase === 'burst' ? (big ? 2.6 : 1.9) : phase === 'reveal' ? 1.3 : phase === 'charge' ? 1 + glow * 0.06 : 0.7,
                opacity: phase === 'intro' ? 0.4 : phase === 'reveal' ? 0.85 : 1,
              }}
              transition={{ duration: phase === 'burst' ? 0.6 : 0.4, ease: 'easeOut' }}
            />
            {phase === 'reveal' && tier >= 2 && (
              <motion.div
                className="rays"
                style={{ '--ray': `rgba(${RGB[pull.rarity]},.18)` } as unknown as MotionStyle}
                initial={{ opacity: 0, rotate: 0 }}
                animate={{ opacity: 1, rotate: 360 }}
                transition={{ opacity: { duration: 0.8 }, rotate: { duration: big ? 40 : 60, repeat: Infinity, ease: 'linear' } }}
              />
            )}
            {(phase === 'burst' || phase === 'reveal') && big && (
              <div className="particles">
                {particles.map((p, i) => (
                  <motion.span
                    key={i}
                    className="particle"
                    style={{
                      left: '50%',
                      top: '50%',
                      width: p.s,
                      height: p.s,
                      background: pull.rarity === 'grail' ? '#f3c3c8' : 'var(--gold-hi)',
                      boxShadow: `0 0 10px rgba(${RGB[pull.rarity]},1)`,
                    }}
                    initial={{ x: 0, y: 0, opacity: 0 }}
                    animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: [0, 1, 0] }}
                    transition={{ duration: 1.8, delay: p.delay, ease: 'easeOut' }}
                  />
                ))}
              </div>
            )}

            <AnimatePresence mode="wait">
              {phase !== 'reveal' ? (
                <motion.button
                  key="box"
                  onClick={() => {
                    if (phase === 'charge') skip();
                  }}
                  initial={{ y: 60, opacity: 0, scale: 0.85 }}
                  animate={
                    phase === 'burst'
                      ? { scale: [1, 1.08, 0.6], opacity: [1, 1, 0], y: 0 }
                      : { y: 0, opacity: 1, scale: phase === 'charge' ? 1.12 : 1 }
                  }
                  exit={{ opacity: 0 }}
                  transition={{ duration: phase === 'burst' ? (big ? 1.1 : 0.6) : 0.6, ease: [0.22, 1, 0.36, 1] }}
                  style={{ position: 'relative', zIndex: 2 }}
                  aria-label="Open box"
                >
                  <BoxArt box={box} size={170} open={phase === 'burst'} shaking={phase === 'charge'} />
                </motion.button>
              ) : (
                <motion.div
                  key="reveal"
                  className="reveal-card"
                  initial={{ opacity: 0, scale: 0.7, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 160, damping: 18 }}
                >
                  <motion.div
                    style={{
                      borderRadius: 26,
                      boxShadow: `0 0 0 1px rgba(${RGB[pull.rarity]},.55), 0 0 60px -10px rgba(${RGB[pull.rarity]},.7)`,
                    }}
                  >
                    <WatchImage watchId={pull.watchId} className="reveal-photo" eager />
                  </motion.div>
                  <div className="reveal-meta">
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                      <RarityTag rarity={pull.rarity} />
                    </motion.div>
                    <motion.div
                      className="reveal-brand"
                      style={{ marginTop: 10 }}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      {w.brand}
                    </motion.div>
                    <motion.div
                      className="reveal-model"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      {w.model}
                    </motion.div>
                    <motion.div className="small muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}>
                      Ref. {w.reference}
                    </motion.div>
                    <motion.div
                      className="reveal-value"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.75 }}
                    >
                      {isSold ? <span className="pos">Sold · {money(sold[pull.uid])}</span> : money(pull.value)}
                    </motion.div>
                    <motion.div className="tiny dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }}>
                      Market reference value (simulated) · box cost {money(box.price)}
                    </motion.div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {phase === 'charge' && (
              <motion.div
                className="tap-hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.3, 1, 0.3] }}
                transition={{ repeat: Infinity, duration: 1.6 }}
              >
                Unsealing…
              </motion.div>
            )}
          </div>

          <motion.div
            className="opening-actions"
            initial={false}
            animate={{ opacity: phase === 'reveal' ? 1 : 0, y: phase === 'reveal' ? 0 : 20 }}
            style={{ pointerEvents: phase === 'reveal' ? 'auto' : 'none' }}
          >
            <button className="btn btn-ghost" onClick={() => onInspect({ uid: pull.uid, watchId: pull.watchId })} disabled={isSold}>
              <Eye size={18} /> Inspect
            </button>
            <button className="btn btn-ghost" onClick={() => sell(pull)} disabled={isSold} data-testid="reveal-sell">
              Sell {money(instantSellValue(getState(), pull.watchId), { compact: true })}
            </button>
            <button className="btn btn-gold" onClick={next} data-testid="reveal-keep">
              {isSold ? (index < pulls.length - 1 ? 'Next' : 'Done') : 'Keep'}
              {index < pulls.length - 1 ? <ChevronRight size={18} /> : <Check size={18} />}
            </button>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

function Summary({
  pulls,
  sold,
  total,
  onInspect,
  onSellAll,
  onClose,
}: {
  pulls: Pull[];
  sold: Record<string, number>;
  total: number;
  onInspect: (t: WatchTarget) => void;
  onSellAll: () => void;
  onClose: () => void;
}) {
  const unsold = pulls.filter((p) => sold[p.uid] === undefined);
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0, gap: 14 }}>
      <div style={{ textAlign: 'center', marginTop: 6 }}>
        <div className="serif" style={{ fontSize: 30 }}>
          {pulls.length} watches revealed
        </div>
        <div className="muted num">Total value {money(total)}</div>
      </div>
      <div className="summary-grid" style={{ flex: 1 }}>
        {pulls.map((p, i) => {
          const w = WATCH_BY_ID[p.watchId];
          return (
            <motion.button
              key={p.uid}
              className="wcard"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => sold[p.uid] === undefined && onInspect({ uid: p.uid, watchId: p.watchId })}
            >
              <div className="rarity-bar" style={{ background: `var(--r-${p.rarity})` }} />
              <WatchImage watchId={p.watchId} thumb />
              <div className="wcard-body">
                <div className="wcard-brand ellipsis">{w.brand}</div>
                <div className="small serif ellipsis" style={{ fontSize: 15 }}>
                  {w.model}
                </div>
                <span className={`rarity r-${p.rarity}`}>{RARITY_INFO[p.rarity].label}</span>
                <div className="small num" style={{ fontWeight: 650, marginTop: 2 }}>
                  {sold[p.uid] !== undefined ? (
                    <span className="pos">Sold {money(sold[p.uid], { compact: true })}</span>
                  ) : (
                    money(p.value, { compact: true })
                  )}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
      <div className="action-bar">
        <button className="btn btn-ghost" disabled={!unsold.length} onClick={onSellAll}>
          Sell all · {Math.round(ECONOMY.instantSellRate * 100)}%
        </button>
        <button className="btn btn-gold" onClick={onClose}>
          Keep all
        </button>
      </div>
    </div>
  );
}
