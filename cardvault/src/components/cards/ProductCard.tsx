import type { ReactNode } from 'react';
import { BRAND_LOGOS, teamLogo } from '@/data/logos';
import type { CardInfo } from '@/data/cards/catalog';
import { parallelName, printRun } from '@/data/cards/catalog';
import type { PlayerPhoto } from '@/data/players/photos';
import { hash01 } from '@/lib/rng';
import type { ParallelId, SetDesign, Team } from '@/types';

// ───────────────────────────────────────────────────────────────
// Product-specific card designs built around a player cut-out, modelled on the
// layout language of each real product line (prism backgrounds, die-cut frames,
// luxury gold frames, vintage borders...). Original illustrations — not scans.
// ───────────────────────────────────────────────────────────────

const W = 250;
const H = 350;
const IN = { x: 8, y: 8, w: 234, h: 334 };
const COND = "'Avenir Next Condensed', 'Oswald', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif";
const SANS = "-apple-system, 'Helvetica Neue', Arial, sans-serif";
const HEAVY = "'Arial Black', 'Helvetica Neue', Arial, sans-serif";
const SERIF = "'Didot', 'Bodoni 72', Georgia, 'Times New Roman', serif";
const SCRIPT = "Georgia, 'Times New Roman', serif";

type Grad3 = [string, string, string];

/** Parallel colour treatment: border gradient, pattern colour and whether a rainbow refractor shows. */
function look(p: ParallelId, baseBorder: Grad3, basePattern: string) {
  switch (p) {
    case 'silver':
      return { border: ['#ffffff', '#9aa3ad', '#e9edf2'] as Grad3, pattern: '#dfe5ec', rainbow: 0.32, accent: '#e9edf2' };
    case 'holo':
      return { border: ['#f4fbff', '#9fb2c9', '#fbeeff'] as Grad3, pattern: '#dfe5ec', rainbow: 0.55, accent: '#bfe3ff' };
    case 'red':
      return { border: ['#ff8a7f', '#9e1c16', '#e2453b'] as Grad3, pattern: '#ff4a3d', rainbow: 0, accent: '#ff5a4f' };
    case 'purple':
      return { border: ['#d2b3ff', '#4f2390', '#9a6be0'] as Grad3, pattern: '#a66bff', rainbow: 0, accent: '#b48cff' };
    case 'green':
      return { border: ['#8ef0b4', '#1b6a3c', '#4fbf7a'] as Grad3, pattern: '#3fd27a', rainbow: 0, accent: '#5fe08f' };
    case 'black':
      return { border: ['#4a4f58', '#050506', '#2a2e35'] as Grad3, pattern: '#9aa0aa', rainbow: 0, accent: '#c9ced6' };
    case 'gold':
    case 'patch':
      return { border: ['#f7e7b4', '#8d7036', '#e0c27a'] as Grad3, pattern: '#e6c46f', rainbow: 0, accent: '#e6cf8f' };
    case 'oneofone':
      return { border: ['#2a2418', '#000000', '#1a160e'] as Grad3, pattern: '#f1dea3', rainbow: 0.15, accent: '#f1dea3' };
    case 'auto':
      return { border: baseBorder, pattern: basePattern, rainbow: 0.12, accent: '#e9eefc' };
    default:
      return { border: baseBorder, pattern: basePattern, rainbow: 0, accent: '' };
  }
}

const DEFAULTS: Record<SetDesign, { border: Grad3; pattern: string }> = {
  prizm: { border: ['#e9edf2', '#8f96a1', '#d5dae1'], pattern: '#ffffff' },
  select: { border: ['#dfe4ea', '#7d8590', '#c5cbd3'], pattern: '#ffffff' },
  optic: { border: ['#eef1f5', '#a3aab4', '#e2e6eb'], pattern: '#ffffff' },
  donruss: { border: ['#f4f3ee', '#d8d6ce', '#efeee8'], pattern: '#ffffff' },
  treasures: { border: ['#3b2a14', '#120c05', '#2e2110'], pattern: '#c8a961' },
  flawless: { border: ['#1c1c1c', '#030303', '#141414'], pattern: '#e6cf8f' },
  chrome: { border: ['#f6f8fa', '#c3c9d1', '#eef1f4'], pattern: '#ffffff' },
  bowman: { border: ['#f6f8fa', '#c3c9d1', '#eef1f4'], pattern: '#ffffff' },
  heritage: { border: ['#f1e7cf', '#d9cba8', '#efe4ca'], pattern: '#ffffff' },
  finest: { border: ['#2b3038', '#0a0c0f', '#22262d'], pattern: '#9fd3ff' },
  younguns: { border: ['#f6f8fa', '#cfd5dc', '#eef1f4'], pattern: '#ffffff' },
  upperdeck: { border: ['#f6f8fa', '#cfd5dc', '#eef1f4'], pattern: '#ffffff' },
  cup: { border: ['#1a1a1a', '#020202', '#121212'], pattern: '#c8a961' },
};

function fit(text: string, size: number, k: number, max: number) {
  return text.length * size * k > max ? { textLength: max, lengthAdjust: 'spacingAndGlyphs' as const } : {};
}

/** Deterministic prism shards radiating from a focal point (Prizm / Select / Optic backgrounds). */
function Shards({ seed, color, cx = 125, cy = 150, count = 28, min = 0.04, max = 0.16 }: { seed: string; color: string; cx?: number; cy?: number; count?: number; min?: number; max?: number }) {
  const pts: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const a0 = (i / count) * Math.PI * 2;
    const a1 = ((i + 0.55) / count) * Math.PI * 2;
    const r = 420;
    const o = min + hash01(`${seed}:${i}`) * (max - min);
    pts.push(
      <polygon key={i} points={`${cx},${cy} ${cx + Math.cos(a0) * r},${cy + Math.sin(a0) * r} ${cx + Math.cos(a1) * r},${cy + Math.sin(a1) * r}`} fill={color} opacity={o} />,
    );
  }
  return <g>{pts}</g>;
}

function Halftone({ id, color, opacity = 0.18 }: { id: string; color: string; opacity?: number }) {
  return (
    <>
      <pattern id={`${id}-dots`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <circle cx="3.5" cy="3.5" r="1.4" fill={color} />
      </pattern>
      <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${id}-dots)`} opacity={opacity} />
    </>
  );
}

function Player({ href, cut, design, onError, shadow }: { href: string; cut: boolean; design: SetDesign; onError: () => void; shadow: string }) {
  if (!cut) {
    return <image href={href} x={IN.x} y={IN.y} width={IN.w} height={IN.h} preserveAspectRatio="xMidYMin slice" onError={onError} />;
  }
  const box =
    design === 'treasures' || design === 'flawless' || design === 'cup'
      ? { x: 20, y: 46, w: 210, h: 273 }
      : design === 'select'
        ? { x: 14, y: 30, w: 222, h: 288 }
        : { x: 4, y: 22, w: 242, h: 314 };
  return (
    <image
      href={href}
      x={box.x}
      y={box.y}
      width={box.w}
      height={box.h}
      preserveAspectRatio="xMidYMin meet"
      onError={onError}
      style={shadow ? { filter: shadow } : undefined}
    />
  );
}

function TeamLogoImg({ team, x, y, size }: { team: Team; x: number; y: number; size: number }) {
  const src = teamLogo(team.id);
  if (!src) {
    return (
      <text x={x + size / 2} y={y + size / 2 + 4} textAnchor="middle" fontFamily={HEAVY} fontSize={size * 0.32} fill="#fff">
        {team.abbr}
      </text>
    );
  }
  return <image href={src} x={x} y={y} width={size} height={size} preserveAspectRatio="xMidYMid meet" />;
}

export interface ProductCardProps {
  info: CardInfo;
  parallel: ParallelId;
  serial: number | null;
  photo: PlayerPhoto;
  detail: boolean;
  rid: string;
  onError: () => void;
}

const CUTOUT_DESIGNS: SetDesign[] = ['prizm', 'select', 'optic', 'donruss', 'treasures', 'flawless', 'finest', 'cup'];

export function ProductCardArt({ info, parallel, serial, photo, detail, rid, onError }: ProductCardProps) {
  const { player, team, set, template } = info;
  const design = set.design;
  const d = DEFAULTS[design];
  const L = look(parallel, d.border, d.pattern);
  const useCut = !!photo.cutout && CUTOUT_DESIGNS.includes(design);
  const href = useCut ? photo.cutout! : photo.file;
  const run = printRun(set.id, parallel);
  const pName = parallelName(set.id, parallel, player.id);
  const name = player.name.toUpperCase();
  const last = player.name.split(' ').slice(-1)[0].toUpperCase();
  const first = player.name.split(' ').slice(0, -1).join(' ').toUpperCase();
  const isAuto = parallel === 'auto' || parallel === 'patch';
  const mythic = parallel === 'oneofone';
  const lux = design === 'treasures' || design === 'flawless' || design === 'cup';
  const gold = `url(#${rid}-g)`;
  const chrome = `url(#${rid}-c)`;
  const shadow = useCut && detail ? `drop-shadow(0 6px 10px rgba(0,0,0,0.55))` : '';
  const accent = L.accent || team.secondary;

  return (
    <svg className="tc-art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${set.name} ${player.name} ${pName}`}>
      <defs>
        <linearGradient id={`${rid}-b`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={L.border[0]} />
          <stop offset="0.5" stopColor={L.border[1]} />
          <stop offset="1" stopColor={L.border[2]} />
        </linearGradient>
        <linearGradient id={`${rid}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8e9b8" />
          <stop offset="0.5" stopColor="#c8a961" />
          <stop offset="1" stopColor="#8d7036" />
        </linearGradient>
        <linearGradient id={`${rid}-c`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.48" stopColor="#d9dee6" />
          <stop offset="0.52" stopColor="#8c939e" />
          <stop offset="1" stopColor="#f1f3f6" />
        </linearGradient>
        <radialGradient id={`${rid}-spot`} cx="50%" cy="38%" r="68%">
          <stop offset="0" stopColor={team.primary} stopOpacity="0.95" />
          <stop offset="1" stopColor="#050608" stopOpacity="1" />
        </radialGradient>
        <linearGradient id={`${rid}-rb`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4fa0" />
          <stop offset="0.25" stopColor="#ffd34f" />
          <stop offset="0.5" stopColor="#4fffc1" />
          <stop offset="0.75" stopColor="#4fa3ff" />
          <stop offset="1" stopColor="#c04fff" />
        </linearGradient>
        <linearGradient id={`${rid}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.9" />
        </linearGradient>
        <clipPath id={`${rid}-in`}>
          <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} rx="7" />
        </clipPath>
        <pattern id={`${rid}-mesh`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill={team.primary} />
          <circle cx="2" cy="2" r="0.9" fill="#000" opacity="0.35" />
        </pattern>
      </defs>

      {/* Border */}
      <rect width={W} height={H} rx="12" fill={`url(#${rid}-b)`} />
      {mythic && <rect x="3.5" y="3.5" width={W - 7} height={H - 7} rx="10" fill="none" stroke={gold} strokeWidth="2" />}

      <g clipPath={`url(#${rid}-in)`}>
        {/* ── Backgrounds ── */}
        {(design === 'prizm' || design === 'select' || design === 'optic' || design === 'finest' || design === 'donruss') && (
          <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-spot)`} />
        )}
        {design === 'prizm' && (
          <>
            <Shards seed={`${template.id}p`} color={L.pattern} cy={130} count={30} min={parallel === 'base' ? 0.03 : 0.12} max={parallel === 'base' ? 0.11 : 0.42} />
            {L.rainbow > 0 && <Shards seed={`${template.id}r`} color={`url(#${rid}-rb)`} cy={130} count={30} min={0.05} max={L.rainbow} />}
          </>
        )}
        {design === 'select' && (
          <>
            {[...Array(11)].map((_, i) => (
              <path key={i} d={`M${IN.x} ${70 + i * 15} Q125 ${58 + i * 15} ${IN.x + IN.w} ${70 + i * 15}`} stroke={L.pattern} strokeOpacity={parallel === 'base' ? 0.1 : 0.35} strokeWidth="1.6" fill="none" />
            ))}
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.6} />}
          </>
        )}
        {design === 'optic' && (
          <>
            <Halftone id={rid} color={parallel === 'base' ? '#ffffff' : L.pattern} opacity={parallel === 'base' ? 0.12 : 0.35} />
            {[...Array(6)].map((_, i) => (
              <rect key={i} x="-40" y={40 + i * 46} width="360" height="10" fill={parallel === 'base' ? '#fff' : L.pattern} opacity={0.05} transform={`rotate(-18 125 175)`} />
            ))}
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.55} />}
          </>
        )}
        {design === 'donruss' && <Halftone id={rid} color={team.secondary} opacity={0.22} />}
        {design === 'finest' && (
          <>
            {[...Array(9)].map((_, i) => (
              <circle key={i} cx="125" cy="140" r={24 + i * 26} fill="none" stroke={L.pattern} strokeOpacity={0.08 + (i % 2) * 0.07} strokeWidth="5" />
            ))}
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.5} />}
          </>
        )}
        {lux && (
          <>
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={design === 'treasures' ? '#16110a' : '#060606'} />
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-spot)`} opacity="0.45" />
            {[...Array(24)].map((_, i) => (
              <rect key={i} x={IN.x + i * 10} y={IN.y} width="1" height={IN.h} fill={L.pattern} opacity={design === 'treasures' ? 0.07 : 0.04} />
            ))}
            {design === 'cup' && <path d="M95,70 h60 v10 q0,28 -18,36 v10 h10 v10 h-44 v-10 h10 v-10 q-18,-8 -18,-36 z" fill={L.pattern} opacity="0.12" />}
            {design === 'flawless' && <polygon points="125,16 141,32 125,48 109,32" fill={`url(#${rid}-rb)`} stroke="#f1dea3" strokeWidth="1.4" opacity="0.95" />}
          </>
        )}

        {/* ── Player ── */}
        <Player href={href} cut={useCut} design={design} onError={onError} shadow={shadow} />

        {/* ── Design overlays & nameplates ── */}
        {design === 'prizm' && (
          <>
            <polygon points={`${IN.x},284 ${IN.x + IN.w},266 ${IN.x + IN.w},${IN.y + IN.h} ${IN.x},${IN.y + IN.h}`} fill="#06070a" opacity="0.88" />
            <polygon points={`${IN.x},284 ${IN.x + IN.w},266 ${IN.x + IN.w},270 ${IN.x},288`} fill={parallel === 'base' ? team.secondary : accent} />
            <polygon points="32,290 52,301 52,323 32,334 12,323 12,301" fill="#0b0c10" stroke={parallel === 'base' ? chrome : accent} strokeWidth="2" />
            <TeamLogoImg team={team} x={17} y={297} size={30} />
            <text x="62" y="314" fontFamily={COND} fontWeight={800} fontStyle="italic" fontSize="21" fill="#fff" letterSpacing="0.4" {...fit(name, 21, 0.68, 170)}>{name}</text>
            <text x="62" y="329" fontFamily={SANS} fontWeight={700} fontSize="8" fill="#fff" opacity="0.7" letterSpacing="1.6">{`${team.name.toUpperCase()} · ${player.position}`}</text>
            <text x="18" y="34" fontFamily={HEAVY} fontWeight={900} fontStyle="italic" fontSize="17" fill={chrome} stroke="#000" strokeOpacity="0.4" strokeWidth="0.6" style={{ paintOrder: 'stroke' }}>PRIZM</text>
          </>
        )}

        {design === 'select' && (
          <>
            <path d="M14,24 H98 L125,12 L152,24 H236 V300 H152 L125,312 L98,300 H14 Z" fill="none" stroke={parallel === 'base' ? chrome : `url(#${rid}-b)`} strokeWidth="5" />
            <rect x={IN.x} y="304" width={IN.w} height="40" fill="#05060a" opacity="0.9" />
            <TeamLogoImg team={team} x={18} y={309} size={28} />
            <text x="125" y="327" textAnchor="middle" fontFamily={COND} fontWeight={800} fontSize="19" fill="#fff" letterSpacing="0.6" {...fit(name, 19, 0.68, 150)}>{name}</text>
            <text x="125" y="339" textAnchor="middle" fontFamily={SANS} fontWeight={700} fontSize="6.5" letterSpacing="2.6" fill={accent || '#c9ced6'}>CONCOURSE · {player.position}</text>
            <text x="22" y="44" fontFamily={HEAVY} fontWeight={900} fontSize="14" fill={chrome} letterSpacing="1.2">SELECT</text>
          </>
        )}

        {design === 'optic' && (
          <>
            <path d={`M${IN.x},278 H150 L168,262 H${IN.x + IN.w} V${IN.y + IN.h} H${IN.x} Z`} fill={team.primary} />
            <path d={`M${IN.x},278 H150 L168,262 H${IN.x + IN.w} V${IN.y + IN.h} H${IN.x} Z`} fill="#000" opacity="0.45" />
            <path d={`M${IN.x},278 H150 L168,262 H${IN.x + IN.w}`} fill="none" stroke={parallel === 'base' ? team.secondary : accent} strokeWidth="3" />
            <text x="18" y="300" fontFamily={SANS} fontWeight={700} fontSize="9" fill="#fff" opacity="0.85" letterSpacing="2">{first}</text>
            <text x="17" y="324" fontFamily={COND} fontWeight={800} fontStyle="italic" fontSize="26" fill="#fff" {...fit(last, 26, 0.68, 168)}>{last}</text>
            <text x="18" y="337" fontFamily={SANS} fontWeight={700} fontSize="7" fill="#fff" opacity="0.65" letterSpacing="1.8">{`${team.city.toUpperCase()} ${team.name.toUpperCase()} · ${player.position}`}</text>
            <TeamLogoImg team={team} x={194} y={286} size={42} />
            <text x="17" y="28" fontFamily={SCRIPT} fontStyle="italic" fontWeight={700} fontSize="11" fill="#fff">Donruss</text>
            <text x="17" y="44" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="16" fill={chrome}>OPTIC</text>
          </>
        )}

        {design === 'donruss' && (
          <>
            <rect x="15" y="15" width="220" height="320" rx="5" fill="none" stroke={team.primary} strokeWidth="7" />
            <rect x="15" y="282" width="220" height="53" fill={team.primary} />
            <rect x="15" y="282" width="220" height="3" fill={team.secondary} />
            <text x="26" y="306" fontFamily={COND} fontWeight={800} fontSize="21" fill="#fff" {...fit(name, 21, 0.68, 160)}>{name}</text>
            <text x="26" y="322" fontFamily={SANS} fontWeight={700} fontSize="7.5" letterSpacing="1.6" fill="#fff" opacity="0.8">{`${team.name.toUpperCase()} · ${player.position}`}</text>
            <TeamLogoImg team={team} x={192} y={287} size={38} />
            <text x="24" y="42" fontFamily={SCRIPT} fontStyle="italic" fontWeight={700} fontSize="22" fill="#d6463f" stroke="#fff" strokeWidth="2.5" style={{ paintOrder: 'stroke' }}>Donruss</text>
          </>
        )}

        {lux && (
          <>
            <rect x="14" y="14" width="222" height="322" rx="4" fill="none" stroke={gold} strokeWidth="1.6" />
            <rect x="19" y="19" width="212" height="312" rx="3" fill="none" stroke={gold} strokeWidth="0.6" opacity="0.7" />
            <rect x="19" y="292" width="212" height="39" fill="#000" opacity="0.6" />
            <text x="134" y="314" textAnchor="middle" fontFamily={SERIF} fontWeight={700} fontSize="17" letterSpacing="1.5" fill={gold} {...fit(name, 17, 0.66, 150)}>{name}</text>
            <text x="134" y="326" textAnchor="middle" fontFamily={SANS} fontWeight={600} fontSize="6.5" letterSpacing="2.2" fill="#e6cf8f" opacity="0.8" {...fit(`${design === 'flawless' ? 'FLAWLESS · ' : ''}${team.city} ${team.name}`, 6.5, 0.85, 150)}>{`${design === 'flawless' ? 'FLAWLESS · ' : ''}${team.city.toUpperCase()} ${team.name.toUpperCase()}`}</text>
            <TeamLogoImg team={team} x={24} y={297} size={26} />
            <text x={design === 'cup' ? 125 : 118} y="35" textAnchor="middle" fontFamily={SERIF} fontWeight={700} fontSize="9" letterSpacing="1.8" fill={gold}>
              {design === 'treasures' ? 'NATIONAL TREASURES' : design === 'cup' ? 'THE CUP' : ''}
            </text>
            {design === 'cup' && BRAND_LOGOS.upperdeck && (
              <g>
                <rect x="22" y="22" width="34" height="18" rx="3" fill="#f4f1ea" />
                <image href={BRAND_LOGOS.upperdeck} x="24" y="23" width="30" height="16" preserveAspectRatio="xMidYMid meet" />
              </g>
            )}
          </>
        )}

        {design === 'finest' && (
          <>
            <rect x={IN.x} y="286" width={IN.w} height="56" fill="#06080b" opacity="0.85" />
            <rect x={IN.x} y="286" width={IN.w} height="2.5" fill={chrome} />
            <text x="18" y="312" fontFamily={COND} fontWeight={800} fontSize="21" fill="#fff" {...fit(name, 21, 0.68, 168)}>{name}</text>
            <text x="18" y="326" fontFamily={SANS} fontWeight={700} fontSize="7.5" letterSpacing="1.8" fill={accent || '#9fd3ff'}>{`${team.name.toUpperCase()} · ${player.position}`}</text>
            <TeamLogoImg team={team} x={196} y={292} size={38} />
            {BRAND_LOGOS.topps && <image href={BRAND_LOGOS.topps} x="16" y="16" width="34" height="16" preserveAspectRatio="xMidYMid meet" />}
            <text x="54" y="29" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="12" fill={chrome} letterSpacing="1">FINEST</text>
          </>
        )}

        {design === 'chrome' && (
          <>
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-fade)`} />
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.45} />}
            <polygon points={`${IN.x},300 ${IN.x + IN.w},282 ${IN.x + IN.w},${IN.y + IN.h} ${IN.x},${IN.y + IN.h}`} fill={team.primary} />
            <polygon points={`${IN.x},300 ${IN.x + IN.w},282 ${IN.x + IN.w},287 ${IN.x},305`} fill={parallel === 'base' ? team.secondary : accent} />
            <text x="18" y="324" fontFamily={COND} fontWeight={800} fontSize="20" fill="#fff" {...fit(name, 20, 0.68, 168)}>{name}</text>
            <text x="18" y="336" fontFamily={SANS} fontWeight={700} fontSize="7" letterSpacing="1.8" fill="#fff" opacity="0.8">{`${team.name.toUpperCase()} · ${player.position}`}</text>
            <TeamLogoImg team={team} x={196} y={296} size={36} />
            <rect x="14" y="14" width="64" height="20" rx="4" fill="#000" opacity="0.55" />
            {BRAND_LOGOS.topps && <image href={BRAND_LOGOS.topps} x="17" y="16" width="34" height="16" preserveAspectRatio="xMidYMid meet" />}
            <text x="52" y="28" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="7.5" fill={chrome}>CHROME</text>
          </>
        )}

        {design === 'bowman' && (
          <>
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-fade)`} />
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.45} />}
            <rect x="206" y={IN.y} width="36" height={IN.h} fill={team.primary} opacity="0.92" />
            <rect x="204" y={IN.y} width="2.5" height={IN.h} fill={parallel === 'base' ? team.secondary : accent} />
            <text transform="translate(229 330) rotate(-90)" fontFamily={HEAVY} fontWeight={900} fontSize="13" letterSpacing="3" fill="#fff">BOWMAN</text>
            <text transform="translate(229 230) rotate(-90)" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="13" letterSpacing="2" fill={chrome}>CHROME</text>
            <TeamLogoImg team={team} x={209} y={16} size={30} />
            <text x="18" y="314" fontFamily={COND} fontWeight={800} fontSize="21" fill="#fff" {...fit(name, 21, 0.68, 176)}>{name}</text>
            <text x="18" y="328" fontFamily={SANS} fontWeight={700} fontSize="7.5" letterSpacing="1.8" fill="#fff" opacity="0.8">{`${team.name.toUpperCase()} · ${player.position}`}</text>
            {template.rookie && (
              <g>
                <rect x="16" y="16" width="62" height="18" rx="3" fill="#c8102e" />
                <text x="47" y="29" textAnchor="middle" fontFamily={HEAVY} fontWeight={900} fontSize="8.5" letterSpacing="0.8" fill="#fff">1ST BOWMAN</text>
              </g>
            )}
          </>
        )}

        {design === 'heritage' && (
          <>
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill="#efe5cc" />
            <rect x="16" y="56" width="218" height="228" fill={team.primary} />
            <rect x="16" y="170" width="218" height="114" fill={team.secondary} />
            <image href={href} x="22" y="62" width="206" height="216" preserveAspectRatio="xMidYMin slice" onError={onError} style={{ filter: 'saturate(0.85) contrast(1.04) sepia(0.12)' }} />
            <rect x="22" y="62" width="206" height="216" fill="none" stroke="#fff" strokeWidth="2" />
            <text x="125" y="46" textAnchor="middle" fontFamily={HEAVY} fontWeight={900} fontSize="28" letterSpacing="1" fill={team.primary} stroke={team.secondary} strokeWidth="1.6" style={{ paintOrder: 'stroke' }} {...fit(team.name.toUpperCase(), 28, 0.72, 200)}>
              {team.name.toUpperCase()}
            </text>
            <circle cx="40" cy="282" r="20" fill={team.secondary} stroke="#efe5cc" strokeWidth="3" />
            <text x="40" y="287" textAnchor="middle" fontFamily={HEAVY} fontWeight={900} fontSize={player.position.length > 2 ? 9 : 13} fill="#fff">{player.position}</text>
            <text x="66" y="310" fontFamily={HEAVY} fontWeight={900} fontSize="15" fill="#1d1d1d" {...fit(name, 15, 0.72, 160)}>{name}</text>
            <text x="66" y="324" fontFamily={SANS} fontWeight={700} fontSize="7" letterSpacing="1.6" fill="#5a4b2e">{`${team.city.toUpperCase()} · #${template.number}`}</text>
            <TeamLogoImg team={team} x={200} y={298} size={30} />
            {BRAND_LOGOS.topps && <image href={BRAND_LOGOS.topps} x="196" y="66" width="28" height="14" preserveAspectRatio="xMidYMid meet" />}
          </>
        )}

        {(design === 'younguns' || design === 'upperdeck') && (
          <>
            <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-fade)`} />
            {L.rainbow > 0 && <rect x={IN.x} y={IN.y} width={IN.w} height={IN.h} fill={`url(#${rid}-rb)`} opacity={L.rainbow * 0.45} />}
            {BRAND_LOGOS.upperdeck && (
              <g>
                <rect x="16" y="16" width="34" height="18" rx="3" fill="#f4f1ea" />
                <image href={BRAND_LOGOS.upperdeck} x="18" y="17" width="30" height="16" preserveAspectRatio="xMidYMid meet" />
              </g>
            )}
            <rect x="208" y="16" width="24" height="16" rx="2" fill={`url(#${rid}-rb)`} opacity="0.8" stroke="#fff" strokeOpacity="0.6" strokeWidth="0.6" />
            {design === 'younguns' ? (
              <>
                <text x="18" y="282" fontFamily={SANS} fontWeight={800} fontSize="10" letterSpacing="1.4" fill="#fff">{name}</text>
                <text x="16" y="306" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="25" fill={chrome} stroke="#000" strokeOpacity="0.5" strokeWidth="0.8" style={{ paintOrder: 'stroke' }}>YOUNG</text>
                <text x="16" y="330" fontFamily={HEAVY} fontStyle="italic" fontWeight={900} fontSize="25" fill={chrome} stroke="#000" strokeOpacity="0.5" strokeWidth="0.8" style={{ paintOrder: 'stroke' }}>GUNS</text>
                <rect x="16" y="334" width="104" height="3" fill={parallel === 'base' ? team.secondary : accent} />
                <TeamLogoImg team={team} x={192} y={290} size={42} />
              </>
            ) : (
              <>
                <rect x={IN.x} y="300" width={IN.w} height="42" fill={team.primary} opacity="0.95" />
                <rect x={IN.x} y="300" width={IN.w} height="2.5" fill={parallel === 'base' ? team.secondary : accent} />
                <text x="18" y="322" fontFamily={COND} fontWeight={800} fontSize="19" fill="#fff" {...fit(name, 19, 0.68, 160)}>{name}</text>
                <text x="18" y="335" fontFamily={SANS} fontWeight={700} fontSize="7" letterSpacing="1.8" fill="#fff" opacity="0.8">{`${team.name.toUpperCase()} · ${player.position}`}</text>
                <TeamLogoImg team={team} x={198} y={303} size={36} />
              </>
            )}
          </>
        )}

        {/* Patch window */}
        {parallel === 'patch' && (
          <g>
            <rect x="172" y="176" width="56" height="44" rx="6" fill={`url(#${rid}-mesh)`} stroke={gold} strokeWidth="2.5" />
            <rect x="172" y="194" width="56" height="7" fill={team.secondary} opacity="0.9" />
            <rect x="176" y="180" width="48" height="36" rx="3.5" fill="none" stroke="#fff" strokeOpacity="0.55" strokeDasharray="2 2" />
          </g>
        )}

        {/* On-card autograph */}
        {isAuto && (
          <g>
            <rect x="34" y="236" width="182" height="40" rx="7" fill="#fbfaf6" opacity="0.94" stroke={lux ? gold : accent || '#fff'} strokeWidth="1.4" />
            <g transform="rotate(-4 125 257)">
              <text x="125" y="264" textAnchor="middle" fontFamily="'Snell Roundhand', 'Brush Script MT', 'Segoe Script', cursive" fontStyle="italic" fontSize="27" fill="#14286b">{player.name}</text>
            </g>
            <text x="210" y="272" textAnchor="end" fontFamily={SANS} fontWeight={800} fontSize="5" letterSpacing="1.2" fill="#777">{player.cutAuto ? 'CUT SIGNATURE' : 'CERTIFIED AUTOGRAPH'}</text>
          </g>
        )}
      </g>

      {/* Rookie logo */}
      {template.rookie && design !== 'bowman' && (
        <g transform="translate(207,16)">
          {design === 'optic' || design === 'donruss' ? (
            <>
              <circle cx="13" cy="13" r="13" fill="#c8102e" stroke="#fff" strokeWidth="2" />
              <text x="13" y="11.5" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">RATED</text>
              <text x="13" y="19" textAnchor="middle" fontSize="5.6" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">ROOKIE</text>
            </>
          ) : design === 'younguns' ? null : (
            <>
              <path d="M1,0 h24 v17 l-12,8 l-12,-8 z" fill={lux ? gold : chrome} stroke="#000" strokeOpacity="0.4" />
              <text x="13" y="14" textAnchor="middle" fontSize="10" fontWeight="900" fill="#141006" fontFamily="Arial, sans-serif">RC</text>
            </>
          )}
        </g>
      )}

      {/* Serial number */}
      {serial != null && run != null && (
        <g transform={`translate(${W - 15},${lux ? 58 : template.rookie && design !== 'bowman' && design !== 'younguns' ? 60 : 38})`}>
          <rect x={mythic ? -48 : -44} y="-13" width={mythic ? 48 : 44} height="18" rx="4" fill={mythic ? gold : '#000'} opacity={mythic ? 1 : 0.72} stroke={mythic ? 'none' : '#e6cf8f'} strokeOpacity="0.7" />
          <text x={mythic ? -24 : -22} y="0.5" textAnchor="middle" fontFamily="'SF Mono', Menlo, monospace" fontWeight={800} fontSize="10" fill={mythic ? '#140f04' : '#f1dea3'}>
            {mythic ? '1 OF 1' : `${serial}/${run}`}
          </text>
        </g>
      )}

      {/* Parallel name on the border */}
      {parallel !== 'base' && detail && (
        <text x={W - 14} y={H - 2.5} textAnchor="end" fontFamily={SANS} fontWeight={800} fontSize="5.5" letterSpacing="1.2" fill={['silver', 'holo', 'gold', 'patch'].includes(parallel) || (parallel === 'auto' && !lux) ? '#1a1a1a' : '#f1dea3'} opacity="0.75">
          {pName.toUpperCase()}
        </text>
      )}
      {parallel === 'base' && detail && (
        <text x={W - 14} y={H - 2.5} textAnchor="end" fontFamily={SANS} fontWeight={800} fontSize="5.5" letterSpacing="1.2" fill={lux || design === 'finest' ? '#c8a961' : '#555'} opacity="0.7">
          {`${set.year} · #${template.number}`}
        </text>
      )}
    </svg>
  );
}
