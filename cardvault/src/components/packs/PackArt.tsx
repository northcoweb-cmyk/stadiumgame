import { memo, useId } from 'react';
import { cn } from '@/lib/cn';
import type { PackDef } from '@/types';
import { packCardCount } from '@/services/packGenerator';

const SPORT_LABEL: Record<PackDef['sport'], string> = { NBA: 'BASKETBALL', NFL: 'FOOTBALL', MLB: 'BASEBALL', NHL: 'HOCKEY', MULTI: 'MULTI-SPORT' };

/** Foil pack wrapper artwork. `part` lets the opening sequence render the tear strip separately. */
function PackArtInner({ pack, className, part = 'whole' }: { pack: PackDef; className?: string; part?: 'whole' | 'top' | 'body' }) {
  const id = useId().replace(/:/g, '');
  const [c0, c1, c2] = pack.colors;
  const W = 200;
  const H = 300;
  // Zig-zag heat-sealed edges: top runs left→right, bottom right→left.
  let outline = 'M0,6';
  for (let x = 10; x <= W; x += 10) outline += ` L${x},${x % 20 === 0 ? 6 : 0}`;
  outline += ` L${W},${H - 6}`;
  for (let x = W - 10; x >= 0; x -= 10) outline += ` L${x},${x % 20 === 0 ? H - 6 : H}`;
  outline += ' Z';
  const tearY = 38;
  const view = part === 'top' ? `0 0 ${W} ${tearY + 6}` : part === 'body' ? `0 ${tearY} ${W} ${H - tearY}` : `0 0 ${W} ${H}`;
  const premium = pack.tier === 'Elite' || pack.tier === 'Ultra';
  return (
    <svg viewBox={view} className={cn('block', className)} role="img" aria-label={pack.name}>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c0} />
          <stop offset="0.55" stopColor={c0} />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-acc`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c2} />
          <stop offset="1" stopColor={c1} />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e6b0" />
          <stop offset="0.55" stopColor="#c8a961" />
          <stop offset="1" stopColor="#8d7036" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={outline} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width={W} height={H} fill={`url(#${id}-bg)`} />
        {[...Array(8)].map((_, i) => (
          <polygon key={i} points={`${i * 30 - 20},${H} ${i * 30 + 20},${H} ${100 + (i - 4) * 6},70`} fill={c1} opacity={0.08 + (i % 2) * 0.05} />
        ))}
        <circle cx="100" cy="150" r="70" fill={c1} opacity="0.16" />
        <circle cx="100" cy="150" r="54" fill="none" stroke={c2} strokeOpacity="0.35" strokeWidth="1.5" />
        {/* crimp seals */}
        <rect x="0" y="0" width={W} height={tearY} fill="#000" opacity="0.28" />
        <rect x="0" y={H - 30} width={W} height="30" fill="#000" opacity="0.28" />
        {[...Array(20)].map((_, i) => (
          <rect key={i} x={i * 10 + 2} y="10" width="5" height={tearY - 18} fill="#fff" opacity="0.08" />
        ))}
        <line x1="0" y1={tearY} x2={W} y2={tearY} stroke="#fff" strokeOpacity="0.35" strokeDasharray="3 3" />
        {/* branding */}
        <text x="100" y="98" textAnchor="middle" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize={pack.brand.length > 14 ? 15 : 19} fill={premium ? `url(#${id}-gold)` : '#fff'} letterSpacing="2">
          {pack.brand.toUpperCase()}
        </text>
        <text x="100" y="156" textAnchor="middle" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize="34" fill={`url(#${id}-acc)`}>
          {packCardCount(pack)}
        </text>
        <text x="100" y="172" textAnchor="middle" fontFamily="-apple-system, Arial, sans-serif" fontWeight="700" fontSize="8" fill="#fff" opacity="0.75" letterSpacing="2.5">
          CARDS
        </text>
        <rect x="40" y="206" width="120" height="20" rx="10" fill="#000" opacity="0.45" />
        <text x="100" y="220" textAnchor="middle" fontFamily="-apple-system, Arial, sans-serif" fontWeight="800" fontSize="8.5" fill={c2} letterSpacing="2">
          {pack.tier.toUpperCase()} · {SPORT_LABEL[pack.sport]}
        </text>
        <text x="100" y="250" textAnchor="middle" fontFamily="-apple-system, Arial, sans-serif" fontWeight="600" fontSize="7" fill="#fff" opacity="0.5" letterSpacing="1.5">
          CARDVAULT · VIRTUAL PACK
        </text>
        <rect width={W} height={H} fill={`url(#${id}-foil)`} />
      </g>
      <path d={outline} fill="none" stroke="#fff" strokeOpacity="0.18" />
    </svg>
  );
}

export const PackArt = memo(PackArtInner);
