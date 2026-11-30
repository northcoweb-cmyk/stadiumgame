import type { ParallelId, Player, SetDesign, Team } from '@/types';
import { PARALLELS } from '@/data/cards/parallels';
import { teamLogo } from '@/data/logos';

// Photo-based card layouts. Each set family frames the player photo differently,
// the way real products do: full-bleed chromium, bordered Topps Chrome, gold-framed
// luxury sets, a vintage cream frame for Heritage, and a die-cut window for Select.

const W = 250;

type Layout = 'bleed' | 'inset' | 'diecut';
const LAYOUT: Record<SetDesign, Layout> = {
  prizm: 'bleed', optic: 'bleed', younguns: 'bleed', upperdeck: 'bleed', select: 'diecut',
  chrome: 'inset', bowman: 'inset', finest: 'inset', donruss: 'inset', treasures: 'inset', flawless: 'inset', cup: 'inset', heritage: 'inset',
};

const BLEED = { x: 9, y: 9, w: 232, h: 276 };
const INSET = { x: 19, y: 19, w: 212, h: 248 };
const DIECUT_PATH = 'M9,9 H241 V214 L204,262 H46 L9,214 Z';

function borderFor(design: SetDesign, team: Team): { stroke: string; width: number; inner?: string } | null {
  switch (design) {
    case 'chrome':
    case 'bowman':
    case 'finest':
      return { stroke: '#f2f4f7', width: 3, inner: '#9aa1ab' };
    case 'donruss':
      return { stroke: team.secondary, width: 3.5, inner: '#ffffff' };
    case 'treasures':
    case 'cup':
    case 'flawless':
      return { stroke: 'url(#GOLD)', width: 2.5, inner: '#c8a961' };
    case 'heritage':
      return { stroke: '#2a2a2a', width: 1.2 };
    default:
      return null;
  }
}

export interface PhotoArtProps {
  rid: string;
  href: string;
  design: SetDesign;
  team: Team;
  player: Player;
  parallel: ParallelId;
  onError: () => void;
}

/** The photo window plus all overlays. Rendered inside the card's clipped art area. */
export function PhotoWindow({ rid, href, design, team, player, parallel, onError }: PhotoArtProps) {
  const layout = LAYOUT[design];
  const box = layout === 'inset' ? INSET : BLEED;
  const clipId = `${rid}-photo`;
  const accent = PARALLELS[parallel].accent;
  const isColor = ['red', 'purple', 'green', 'black'].includes(parallel);
  const isGold = parallel === 'gold' || parallel === 'patch' || parallel === 'oneofone';
  const isSilver = parallel === 'silver' || parallel === 'holo' || parallel === 'auto';
  const border = borderFor(design, team);
  const goldRef = `url(#${rid}-gold)`;
  const vignette = parallel === 'black' || parallel === 'oneofone' ? '#000000' : isGold ? '#c8a961' : accent;

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          {layout === 'diecut' ? <path d={DIECUT_PATH} /> : <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={layout === 'inset' ? 3 : 0} />}
        </clipPath>
        <linearGradient id={`${rid}-ptop`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.55" />
          <stop offset="0.22" stopColor="#000" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${rid}-pbot`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.5" stopColor={team.primary} stopOpacity="0" />
          <stop offset="0.86" stopColor={team.primary} stopOpacity="0.55" />
          <stop offset="1" stopColor={team.primary} stopOpacity="0.92" />
        </linearGradient>
        <radialGradient id={`${rid}-pvig`} cx="50%" cy="42%" r="72%">
          <stop offset="0.55" stopColor={vignette} stopOpacity="0" />
          <stop offset="1" stopColor={vignette} stopOpacity={parallel === 'base' ? 0 : isColor || isGold ? 0.7 : 0.35} />
        </radialGradient>
        <linearGradient id={`${rid}-holo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4fa0" stopOpacity="0.22" />
          <stop offset="0.33" stopColor="#ffd34f" stopOpacity="0.16" />
          <stop offset="0.66" stopColor="#4fffc1" stopOpacity="0.16" />
          <stop offset="1" stopColor="#4fa3ff" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Backing color so letterboxing never shows a hole */}
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={team.primary} clipPath={`url(#${clipId})`} />

      <g clipPath={`url(#${clipId})`}>
        <image
          href={href}
          x={box.x}
          y={box.y}
          width={box.w}
          height={box.h}
          preserveAspectRatio="xMidYMin slice"
          onError={onError}
          style={design === 'heritage' ? { filter: 'saturate(0.8) contrast(1.05)' } : undefined}
        />
        {/* Design flavour */}
        {design === 'prizm' &&
          [...Array(7)].map((_, i) => (
            <polygon key={i} points={`${(i * 41) % 250},9 ${((i * 41) % 250) + 46},9 ${125 + (i - 3) * 22},${box.y + box.h}`} fill="#fff" opacity={0.035 + (i % 3) * 0.02} />
          ))}
        {design === 'optic' && [...Array(9)].map((_, i) => <rect key={i} x="0" y={30 + i * 30} width={W} height="1" fill="#fff" opacity="0.08" />)}
        {design === 'finest' && [...Array(6)].map((_, i) => <circle key={i} cx="125" cy="150" r={40 + i * 30} fill="none" stroke="#fff" strokeOpacity="0.06" />)}
        {design === 'heritage' && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="#a07a3c" opacity="0.14" />}
        {(parallel === 'holo' || parallel === 'silver') && <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${rid}-holo)`} opacity={parallel === 'holo' ? 1 : 0.5} />}
        {/* Light shaping */}
        <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${rid}-ptop)`} />
        <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${rid}-pbot)`} />
        <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${rid}-pvig)`} />
      </g>

      {/* Frames */}
      {layout === 'diecut' && <path d={DIECUT_PATH} fill="none" stroke={parallel === 'base' ? team.secondary : accent} strokeWidth="2.5" opacity="0.9" />}
      {border && (
        <>
          <rect x={box.x} y={box.y} width={box.w} height={box.h} rx="3" fill="none" stroke={border.stroke === 'url(#GOLD)' ? goldRef : border.stroke} strokeWidth={border.width} />
          {border.inner && <rect x={box.x + 4} y={box.y + 4} width={box.w - 8} height={box.h - 8} rx="2" fill="none" stroke={border.inner} strokeOpacity="0.35" strokeWidth="0.8" />}
        </>
      )}
      {parallel !== 'base' && layout !== 'diecut' && (
        <rect x={box.x + 1.5} y={box.y + 1.5} width={box.w - 3} height={box.h - 3} rx="3" fill="none" stroke={isGold ? goldRef : isSilver ? '#eef2f7' : accent} strokeWidth={isGold ? 3 : 2.2} opacity="0.95" />
      )}
      {design === 'chrome' && (
        <>
          <polygon points={`${box.x},${box.y} ${box.x + 46},${box.y} ${box.x},${box.y + 46}`} fill={team.primary} stroke="#f2f4f7" strokeWidth="1.5" />
          <polygon points={`${box.x + box.w},${box.y + box.h} ${box.x + box.w - 46},${box.y + box.h} ${box.x + box.w},${box.y + box.h - 46}`} fill={team.secondary} />
        </>
      )}
      {design === 'flawless' && <polygon points="125,12 139,26 125,40 111,26" fill={`url(#${rid}-gem)`} stroke="#f1dea3" strokeWidth="1.2" />}
      {design === 'upperdeck' && (
        <rect x="206" y="240" width="22" height="16" rx="2" fill={`url(#${rid}-holo)`} stroke="#fff" strokeOpacity="0.5" strokeWidth="0.6" />
      )}
      {player.legend && (
        <text x={box.x + box.w - 6} y={box.y + box.h - 8} textAnchor="end" fontFamily="-apple-system, Arial, sans-serif" fontWeight="900" fontSize="9" letterSpacing="2.5" fill="#f1dea3" opacity="0.9">
          LEGENDS
        </text>
      )}
    </g>
  );
}

/** On-card autograph panel (signature sticker look). */
export function AutoPanel({ name, accent, cut }: { name: string; accent: string; cut?: boolean }) {
  return (
    <g>
      <rect x="32" y="196" width="186" height="52" rx="7" fill="#fbfaf6" opacity="0.92" stroke={accent} strokeOpacity="0.8" strokeWidth="1.5" />
      <g transform="rotate(-6 125 224)">
        <text x="125" y="232" textAnchor="middle" fontFamily="'Snell Roundhand', 'Brush Script MT', 'Segoe Script', cursive" fontStyle="italic" fontSize="30" fill="#14286b" opacity="0.95">
          {name}
        </text>
      </g>
      <text x="212" y="244" textAnchor="end" fontFamily="-apple-system, Arial, sans-serif" fontWeight="800" fontSize="5.5" letterSpacing="1.2" fill="#6b6b6b">
        {cut ? 'CUT SIGNATURE' : 'CERTIFIED AUTOGRAPH'}
      </text>
    </g>
  );
}

/** Team badge for the nameplate: the official team logo, with a text fallback. */
export function TeamBadge({ team, number }: { team: Team; number: string }) {
  const logo = teamLogo(team.id);
  if (logo) {
    return (
      <g transform="translate(213,303)">
        <image href={logo} x="-20" y="-20" width="40" height="40" preserveAspectRatio="xMidYMid meet" />
      </g>
    );
  }
  return (
    <g transform="translate(213,304)">
      <circle r="18" fill={team.primary} stroke={team.secondary} strokeWidth="2.5" />
      <text y="0" textAnchor="middle" fontFamily="'Arial Black', Arial, sans-serif" fontWeight="900" fontSize={team.abbr.length > 2 ? 9 : 11} fill="#fff">
        {team.abbr}
      </text>
      <text y="10" textAnchor="middle" fontFamily="-apple-system, Arial, sans-serif" fontWeight="800" fontSize="7" fill="#fff" opacity="0.8">
        #{number}
      </text>
    </g>
  );
}
