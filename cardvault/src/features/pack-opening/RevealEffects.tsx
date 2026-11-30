import { motion } from 'framer-motion';
import { useMemo } from 'react';
import type { ParallelId } from '@/types';

export type RevealTier = 'base' | 'silver' | 'holo' | 'color' | 'gold' | 'auto' | 'mythic';

export function revealTier(p: ParallelId): RevealTier {
  if (p === 'oneofone') return 'mythic';
  if (p === 'auto' || p === 'patch') return 'auto';
  if (p === 'gold') return 'gold';
  if (p === 'silver') return 'silver';
  if (p === 'holo') return 'holo';
  if (p === 'base') return 'base';
  return 'color';
}

export const TIER_COLOR: Record<RevealTier, string> = {
  base: 'rgba(201,206,214,0.0)',
  silver: 'rgba(230,236,244,0.55)',
  holo: 'rgba(159,211,255,0.6)',
  color: 'rgba(178,140,255,0.55)',
  gold: 'rgba(230,200,120,0.8)',
  auto: 'rgba(241,222,163,0.85)',
  mythic: 'rgba(255,230,160,1)',
};

/** Charge-up time before the flip, building suspense for big hits. */
export const CHARGE_MS: Record<RevealTier, number> = { base: 0, silver: 0, holo: 0, color: 250, gold: 750, auto: 1100, mythic: 2300 };

function Particles({ color, count, spread }: { color: string; count: number; spread: number }) {
  const parts = useMemo(
    () => [...Array(count)].map((_, i) => ({ a: (i / count) * Math.PI * 2 + Math.random() * 0.4, d: spread * (0.6 + Math.random() * 0.6), s: 3 + Math.random() * 4, delay: Math.random() * 0.15 })),
    [count, spread],
  );
  return (
    <>
      {parts.map((p, i) => (
        <motion.span
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{ width: p.s, height: p.s, background: color, boxShadow: `0 0 10px ${color}` }}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: Math.cos(p.a) * p.d, y: Math.sin(p.a) * p.d, opacity: 0, scale: 0.3 }}
          transition={{ duration: 1.1, delay: p.delay, ease: 'easeOut' }}
        />
      ))}
    </>
  );
}

/** Burst effects that play behind the card right after it flips. */
export function RevealBurst({ tier, accent }: { tier: RevealTier; accent: string }) {
  if (tier === 'base') return null;
  const c = tier === 'color' ? accent : TIER_COLOR[tier];
  const big = tier === 'gold' || tier === 'auto' || tier === 'mythic';
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
      <motion.div
        className="absolute rounded-full"
        style={{ width: 260, height: 260, background: `radial-gradient(circle, ${c}, transparent 65%)` }}
        initial={{ scale: 0.3, opacity: 0.9 }}
        animate={{ scale: big ? 3.2 : 2, opacity: 0 }}
        transition={{ duration: big ? 1.4 : 0.9, ease: 'easeOut' }}
      />
      {big && <div className="rays absolute h-[720px] w-[720px] rounded-full opacity-70" style={{ maskImage: 'radial-gradient(circle, black 20%, transparent 65%)', WebkitMaskImage: 'radial-gradient(circle, black 20%, transparent 65%)' }} />}
      {(tier === 'holo' || tier === 'silver' || tier === 'color') && <Particles color={c} count={12} spread={150} />}
      {big && <Particles color={tier === 'auto' ? '#e9eefc' : '#f1dea3'} count={tier === 'mythic' ? 36 : 22} spread={tier === 'mythic' ? 260 : 200} />}
    </div>
  );
}
