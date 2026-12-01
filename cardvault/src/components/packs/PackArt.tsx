import { memo, useId, useMemo } from 'react';
import { MakerMark, PackWordmark, BrandDefs } from '@/components/brand/Brand';
import { SET_BY_ID } from '@/data/sets';
import { PLAYER_BY_ID } from '@/data/players';
import { PLAYER_PHOTOS } from '@/data/players/photos';
import { leagueLogo, teamLogo } from '@/data/logos';
import { cn } from '@/lib/cn';
import { usePackImage } from '@/store/imageStore';
import { hashString } from '@/lib/rng';
import { chaseCards, packCardCount } from '@/services/packGenerator';
import type { PackDef, Sport } from '@/types';

const W = 200;
const H = 300;
const TEAR_Y = 38;

const SPORT_LABEL: Record<PackDef['sport'], string> = { NBA: 'BASKETBALL', NFL: 'FOOTBALL', MLB: 'BASEBALL', NHL: 'HOCKEY', MULTI: 'MULTI-SPORT' };
const TIER_LABEL: Record<PackDef['tier'], string> = { Budget: 'VALUE PACK', Standard: 'RETAIL PACK', Premium: 'PREMIUM PACK', Hobby: 'HOBBY PACK', Elite: 'ELITE PACK', Ultra: 'ULTRA PACK' };

/** Special releases have their own wordmark instead of a product line. */
const OVERRIDE: Record<string, string> = {
  'nba-rookie-chase': 'ROOKIE CHASE',
  'nfl-rookie-chase': 'ROOKIE CHASE',
  'mlb-rookie-chase': 'ROOKIE CHASE',
  'ultimate-mystery': 'MYSTERY',
  'legends-vault': 'LEGENDS',
  'rookie-rush': 'ROOKIE RUSH',
  'chrome-night': 'CHROME NIGHT',
};

/** A star from the pack's own chase list, varied per product so packs don't all share one face. */
function heroFor(pack: PackDef) {
  const seen = new Set<string>();
  const options = chaseCards(pack, 60).filter((t) => PLAYER_PHOTOS[t.playerId] && !seen.has(t.playerId) && seen.add(t.playerId));
  if (!options.length) return null;
  const t = options[hashString(pack.id) % Math.min(4, options.length)];
  const player = PLAYER_BY_ID[t.playerId];
  const ph = PLAYER_PHOTOS[t.playerId];
  return { photo: ph.file, cutout: ph.cutout, teamId: t.teamId ?? player.teamId, name: player.name };
}

function isLight(hex: string) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150;
}

/** Foil pack wrapper. `part` lets the opening sequence render the tear strip separately. */
function PackArtInner({ pack, className, part = 'whole' }: { pack: PackDef; className?: string; part?: 'whole' | 'top' | 'body' }) {
  const id = useId().replace(/:/g, '');
  const [c0, c1] = pack.colors;
  const set = SET_BY_ID[pack.setIds[0]];
  const design = set?.design ?? 'prizm';
  const override = OVERRIDE[pack.id];
  const hero = useMemo(() => heroFor(pack), [pack]);
  const sports: Sport[] = pack.sport === 'MULTI' ? (['NBA', 'NFL', 'MLB', 'NHL'] as Sport[]).filter((sp) => pack.setIds.some((sid) => SET_BY_ID[sid]?.sport === sp)) : [pack.sport];
  const year = override ? null : set?.year;
  const tier = /box/i.test(pack.name) ? 'HOBBY BOX' : TIER_LABEL[pack.tier];
  const premium = pack.tier === 'Elite' || pack.tier === 'Ultra';
  const bandText = isLight(c1) ? '#0b0c0f' : '#ffffff';

  // Zig-zag heat-sealed edges: top runs left→right, bottom right→left.
  let outline = 'M0,6';
  for (let x = 10; x <= W; x += 10) outline += ` L${x},${x % 20 === 0 ? 6 : 0}`;
  outline += ` L${W},${H - 6}`;
  for (let x = W - 10; x >= 0; x -= 10) outline += ` L${x},${x % 20 === 0 ? H - 6 : H}`;
  outline += ' Z';

  const view = part === 'top' ? `0 0 ${W} ${TEAR_Y + 6}` : part === 'body' ? `0 ${TEAR_Y} ${W} ${H - TEAR_Y}` : `0 0 ${W} ${H}`;
  const win = { x: 14, y: 48, w: W - 28, h: 112 };

  return (
    <svg viewBox={view} className={cn('block', className)} role="img" aria-label={`${pack.name} — ${tier}`}>
      <defs>
        <BrandDefs id={id} />
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={c0} />
          <stop offset="0.6" stopColor={c0} />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0.2" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.2" />
          <stop offset="0.52" stopColor="#fff" stopOpacity="0.04" />
          <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.45" stopColor={c0} stopOpacity="0" />
          <stop offset="1" stopColor={c0} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${id}-fade2`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c0} stopOpacity="0" />
          <stop offset="0.55" stopColor={c0} stopOpacity="0.85" />
          <stop offset="1" stopColor={c0} stopOpacity="1" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor={c1} stopOpacity="0.55" />
          <stop offset="1" stopColor={c1} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <path d={outline} />
        </clipPath>
        <clipPath id={`${id}-win`}>
          <rect x={win.x} y={win.y} width={win.w} height={win.h} rx="8" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${id}-clip)`}>
        <rect width={W} height={H} fill={`url(#${id}-bg)`} />
        {[...Array(9)].map((_, i) => (
          <line key={i} x1={i * 30 - 40} y1={H} x2={i * 30 + 60} y2={0} stroke="#fff" strokeOpacity="0.04" strokeWidth="10" />
        ))}

        {/* Hero: cut-out star rising out of a glow (boxed photo if no cut-out exists) */}
        {hero?.cutout ? (
          <>
            <ellipse cx={W / 2} cy="130" rx="92" ry="96" fill={`url(#${id}-glow)`} />
            <image href={hero.cutout} x="12" y="40" width="176" height="229" preserveAspectRatio="xMidYMin meet" />
            <rect x="0" y="150" width={W} height="120" fill={`url(#${id}-fade2)`} />
            {teamLogo(hero.teamId) && <image href={teamLogo(hero.teamId)} x={W - 46} y="46" width="30" height="30" preserveAspectRatio="xMidYMid meet" />}
          </>
        ) : (
          <>
            <rect x={win.x} y={win.y} width={win.w} height={win.h} rx="8" fill={`url(#${id}-glow)`} />
            <g clipPath={`url(#${id}-win)`}>
              {hero ? (
                <>
                  <image href={hero.photo} x={win.x} y={win.y} width={win.w} height={win.h + 40} preserveAspectRatio="xMidYMin slice" />
                  <rect x={win.x} y={win.y} width={win.w} height={win.h} fill={`url(#${id}-fade)`} />
                </>
              ) : (
                sports[0] && leagueLogo(sports[0]) && <image href={leagueLogo(sports[0])} x={W / 2 - 40} y={win.y + 22} width="80" height="80" preserveAspectRatio="xMidYMid meet" opacity="0.9" />
              )}
            </g>
            <rect x={win.x} y={win.y} width={win.w} height={win.h} rx="8" fill="none" stroke={premium ? `url(#${id}-goldtxt)` : c1} strokeWidth="1.5" strokeOpacity="0.85" />
            {hero && teamLogo(hero.teamId) && <image href={teamLogo(hero.teamId)} x={win.x + win.w - 34} y={win.y + 6} width="28" height="28" preserveAspectRatio="xMidYMid meet" />}
          </>
        )}

        {/* Product identity */}
        <PackWordmark design={design} id={id} cx={W / 2} y={208} override={override} />
        <text x={W / 2} y={225} textAnchor="middle" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="700" fontSize="8.5" letterSpacing="2.6" fill="#ffffff" opacity="0.82">
          {year ? `${year} · ${SPORT_LABEL[pack.sport]}` : SPORT_LABEL[pack.sport]}
        </text>
        <rect x="26" y="234" width="148" height="19" rx="9.5" fill={c1} opacity="0.95" />
        <text x={W / 2} y="247" textAnchor="middle" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="800" fontSize="8" letterSpacing="1.2" fill={bandText} {...(`${tier} · ${packCardCount(pack)} CARDS`.length > 20 ? { textLength: 132, lengthAdjust: 'spacingAndGlyphs' as const } : {})}>
          {tier} · {packCardCount(pack)} CARDS
        </text>
        {sports.map((sp, i) => {
          const logo = leagueLogo(sp);
          const size = sports.length > 1 ? 16 : 20;
          const total = sports.length * (size + 6) - 6;
          return logo ? <image key={sp} href={logo} x={W / 2 - total / 2 + i * (size + 6)} y={260} width={size} height={size} preserveAspectRatio="xMidYMid meet" /> : null;
        })}

        {/* Heat-sealed crimps */}
        <rect x="0" y="0" width={W} height={TEAR_Y} fill="#000" opacity="0.35" />
        {[...Array(20)].map((_, i) => (
          <rect key={i} x={i * 10 + 2} y="6" width="5" height="9" fill="#fff" opacity="0.07" />
        ))}
        <MakerMark design={design} cx={W / 2} y={25} maker={override ? 'cardvault' : undefined} />
        <line x1="6" y1={TEAR_Y} x2={W - 6} y2={TEAR_Y} stroke="#fff" strokeOpacity="0.35" strokeDasharray="3 3" />
        <rect x="0" y={H - 14} width={W} height="14" fill="#000" opacity="0.35" />
        {[...Array(20)].map((_, i) => (
          <rect key={`b${i}`} x={i * 10 + 2} y={H - 12} width="5" height="7" fill="#fff" opacity="0.07" />
        ))}
        <rect width={W} height={H} fill={`url(#${id}-sheen)`} />
      </g>
      <path d={outline} fill="none" stroke="#fff" strokeOpacity="0.18" />
    </svg>
  );
}

const PackArtSvg = memo(PackArtInner);

/**
 * Pack wrapper. Shows a real pack photo when one exists (added in-app or bundled
 * in src/assets/packs), otherwise the illustrated wrapper. `part` splits the
 * image at the tear line so real packs tear open too.
 */
export function PackArt({ pack, className, part = 'whole' }: { pack: PackDef; className?: string; part?: 'whole' | 'top' | 'body' }) {
  const real = usePackImage(pack.id);
  if (!real) return <PackArtSvg pack={pack} className={className} part={part} />;
  const ratio = part === 'top' ? `${W} / ${TEAR_Y + 6}` : part === 'body' ? `${W} / ${H - TEAR_Y}` : `${W} / ${H}`;
  return (
    <div
      role="img"
      aria-label={pack.name}
      className={cn('block', part === 'whole' && 'rounded-[6px]', className)}
      style={{
        aspectRatio: ratio,
        backgroundImage: `url("${real}")`,
        backgroundSize: '100% auto',
        backgroundPosition: part === 'body' ? 'center bottom' : 'center top',
        backgroundRepeat: 'no-repeat',
      }}
    />
  );
}
