import { memo, useId, useState } from 'react';
import { cardInfo, parallelName, printRun } from '@/data/cards/catalog';
import { PARALLELS } from '@/data/cards/parallels';
import { PLAYER_PHOTOS } from '@/data/players/photos';
import { AutoPanel, PhotoWindow, TeamBadge } from './PhotoArt';
import { BrandDefs, CardBrandMark } from '@/components/brand/Brand';
import { teamLogo } from '@/data/logos';
import type { ParallelId, SetDesign, Sport } from '@/types';

// ───────────────────────────────────────────────────────────────
// Procedural, fully local card artwork rendered as SVG. This is
// illustrative art (jersey-back style) — not a photograph of a real card.
// Every card always renders, so missing images can never break the game.
// ───────────────────────────────────────────────────────────────

const W = 250;
const H = 350;

type Grad = [string, string, string];

const FRAMES: Record<ParallelId, Grad> = {
  base: ['#2b2f36', '#1b1e24', '#2b2f36'],
  silver: ['#f4f6f8', '#9aa1ab', '#e4e8ee'],
  holo: ['#e8f4ff', '#a3b4c8', '#f6e8ff'],
  red: ['#ff6a5e', '#9e1c16', '#e2453b'],
  purple: ['#c49bff', '#4f2390', '#9a6be0'],
  green: ['#7be0a2', '#1b6a3c', '#4fbf7a'],
  black: ['#4a4f58', '#08090b', '#33373e'],
  gold: ['#f6e3a6', '#8d7036', '#e0c27a'],
  auto: ['#f3eee0', '#b9b09a', '#ece5d2'],
  patch: ['#e9cf8b', '#6b5424', '#c8a961'],
  oneofone: ['#1a1a1a', '#000000', '#1f1c16'],
};

const BASE_FRAME_BY_DESIGN: Partial<Record<SetDesign, Grad>> = {
  chrome: ['#f2f4f7', '#bfc5ce', '#eef1f5'],
  bowman: ['#f2f4f7', '#c3cad4', '#eef1f5'],
  heritage: ['#f3ead6', '#d8ccb0', '#efe5cf'],
  younguns: ['#f4f6f8', '#d5dae1', '#f0f2f5'],
  upperdeck: ['#f4f6f8', '#d5dae1', '#f0f2f5'],
  treasures: ['#5a4320', '#2a1e0c', '#4d3a1b'],
  flawless: ['#1e1e1e', '#050505', '#1a1a1a'],
  cup: ['#151515', '#050505', '#151515'],
  donruss: ['#e9edf2', '#b8c0cb', '#e9edf2'],
};


function lightText(hex: string) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 150;
}

function Jersey({ sport, primary, secondary, pinstripes, id }: { sport: Sport; primary: string; secondary: string; pinstripes: boolean; id: string }) {
  const tank = 'M78,96 Q96,88 103,78 Q125,104 147,78 Q154,88 172,96 L170,132 Q160,140 160,164 L165,262 L85,262 L90,164 Q90,140 80,132 Z';
  const tee = 'M60,104 L100,80 Q125,98 150,80 L190,104 L214,150 L184,164 L180,262 L70,262 L66,164 L36,150 Z';
  const sweater = 'M54,106 L98,80 Q125,96 152,80 L196,106 L222,160 L190,176 L188,266 L62,266 L60,176 L28,160 Z';
  const d = sport === 'NBA' ? tank : sport === 'NHL' ? sweater : tee;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-jg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={primary} />
          <stop offset="1" stopColor={primary} stopOpacity="0.78" />
        </linearGradient>
        <clipPath id={`${id}-jc`}>
          <path d={d} />
        </clipPath>
        <pattern id={`${id}-pin`} width="9" height="10" patternUnits="userSpaceOnUse">
          <rect width="1.3" height="10" fill={secondary} opacity="0.55" />
        </pattern>
      </defs>
      <path d={d} fill="#000" opacity="0.35" transform="translate(3,6)" />
      <path d={d} fill={`url(#${id}-jg)`} stroke={secondary} strokeWidth="3" strokeLinejoin="round" />
      <g clipPath={`url(#${id}-jc)`}>
        {pinstripes && <rect x="0" y="0" width={W} height={H} fill={`url(#${id}-pin)`} />}
        {sport === 'NHL' && (
          <>
            <rect x="0" y="232" width={W} height="10" fill={secondary} />
            <rect x="0" y="246" width={W} height="5" fill={secondary} opacity="0.8" />
            <rect x="20" y="136" width="50" height="9" fill={secondary} transform="rotate(25 45 140)" />
            <rect x="180" y="136" width="50" height="9" fill={secondary} transform="rotate(-25 205 140)" />
          </>
        )}
        {sport === 'NFL' && (
          <>
            <rect x="30" y="128" width="46" height="7" fill={secondary} transform="rotate(32 53 131)" />
            <rect x="174" y="128" width="46" height="7" fill={secondary} transform="rotate(-32 197 131)" />
          </>
        )}
        <path d="M0,0 L250,0 L250,120 Q125,60 0,140 Z" fill="#fff" opacity="0.06" />
      </g>
      {sport === 'NBA' && <path d="M103,78 Q125,104 147,78" fill="none" stroke={secondary} strokeWidth="5" />}
      {sport !== 'NBA' && <path d="M100,80 Q125,98 150,80" fill="none" stroke={secondary} strokeWidth="5" />}
    </g>
  );
}

function Background({ design, primary, secondary, id }: { design: SetDesign; primary: string; secondary: string; id: string }) {
  switch (design) {
    case 'prizm':
    case 'optic':
      return (
        <g>
          <rect width={W} height={H} fill="#0d0f13" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} />
          {[...Array(9)].map((_, i) => (
            <polygon key={i} points={`${(i * 37) % 250},0 ${((i * 37) % 250) + 60},0 ${125 + (i - 4) * 18},${design === 'optic' ? 175 : 210}`} fill="#fff" opacity={0.025 + (i % 3) * 0.012} />
          ))}
          {design === 'optic' && [...Array(7)].map((_, i) => <rect key={i} x="0" y={40 + i * 42} width={W} height="1.2" fill="#fff" opacity="0.07" />)}
          <polygon points="0,350 0,250 125,300 250,250 250,350" fill={primary} opacity="0.35" />
        </g>
      );
    case 'select':
      return (
        <g>
          <rect width={W} height={H} fill="#121318" />
          <polygon points="0,0 250,0 250,90 0,170" fill={primary} opacity="0.55" />
          <polygon points="0,170 250,90 250,120 0,200" fill={secondary} opacity="0.45" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} opacity="0.7" />
          {[...Array(12)].map((_, i) => <circle key={i} cx={20 + i * 20} cy={320} r="2" fill="#fff" opacity="0.08" />)}
        </g>
      );
    case 'donruss':
      return (
        <g>
          <rect width={W} height={H} fill={primary} />
          <rect x="0" y="0" width={W} height={H} fill="#000" opacity="0.35" />
          <rect x="0" y="0" width={W} height="46" fill={secondary} opacity="0.9" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} opacity="0.6" />
          {[...Array(14)].map((_, i) => <rect key={i} x={i * 19} y="46" width="9" height="304" fill="#fff" opacity="0.025" />)}
        </g>
      );
    case 'treasures':
      return (
        <g>
          <rect width={W} height={H} fill="#1a130a" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} opacity="0.5" />
          {[...Array(18)].map((_, i) => <path key={i} d={`M0,${i * 20} Q125,${i * 20 + 14} 250,${i * 20}`} stroke="#c8a961" strokeWidth="0.6" fill="none" opacity="0.1" />)}
          <rect x="10" y="10" width={W - 20} height={H - 20} rx="4" fill="none" stroke="#c8a961" strokeWidth="1.5" opacity="0.7" />
          <rect x="15" y="15" width={W - 30} height={H - 30} rx="3" fill="none" stroke="#c8a961" strokeWidth="0.6" opacity="0.5" />
        </g>
      );
    case 'flawless':
      return (
        <g>
          <rect width={W} height={H} fill="#050505" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} opacity="0.35" />
          {[...Array(10)].map((_, i) => <line key={i} x1={i * 28} y1="0" x2={i * 28 - 120} y2={H} stroke="#e6cf8f" strokeWidth="0.5" opacity="0.12" />)}
          <polygon points="125,22 141,38 125,54 109,38" fill={`url(#${id}-gem)`} stroke="#f1dea3" strokeWidth="1.2" />
        </g>
      );
    case 'chrome':
    case 'bowman':
    case 'finest':
      return (
        <g>
          <rect width={W} height={H} fill="#11141a" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} />
          {design === 'finest' && [...Array(7)].map((_, i) => <circle key={i} cx="125" cy="170" r={30 + i * 26} fill="none" stroke="#fff" strokeWidth="1" opacity="0.06" />)}
          {design === 'bowman' && [...Array(6)].map((_, i) => <rect key={i} x={-40 + i * 60} y="-20" width="22" height="420" fill="#fff" opacity="0.035" transform="rotate(18 125 175)" />)}
          {design === 'chrome' && <polygon points="0,0 70,0 0,70" fill={primary} />}
          {design === 'chrome' && <polygon points="250,350 180,350 250,280" fill={secondary} />}
        </g>
      );
    case 'heritage':
      return (
        <g>
          <rect width={W} height={H} fill="#e9dfc6" />
          <rect x="14" y="14" width={W - 28} height="250" fill={primary} />
          <rect x="14" y="14" width={W - 28} height="250" fill={`url(#${id}-rad)`} opacity="0.5" />
          <circle cx="200" cy="56" r="26" fill={secondary} stroke="#e9dfc6" strokeWidth="3" />
        </g>
      );
    case 'younguns':
    case 'upperdeck':
      return (
        <g>
          <rect width={W} height={H} fill="#0e1116" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} />
          <rect x="0" y="0" width={W} height={H} fill={primary} opacity="0.25" />
          {[...Array(8)].map((_, i) => <circle key={i} cx={i * 36} cy="40" r="60" fill="#fff" opacity="0.015" />)}
        </g>
      );
    case 'cup':
      return (
        <g>
          <rect width={W} height={H} fill="#070707" />
          <rect width={W} height={H} fill={`url(#${id}-rad)`} opacity="0.4" />
          <path d="M108,20 h34 v6 q0,16 -10,20 v6 h6 v6 h-26 v-6 h6 v-6 q-10,-4 -10,-20 z" fill="#c8a961" opacity="0.85" />
          <rect x="10" y="10" width={W - 20} height={H - 20} fill="none" stroke="#c8a961" strokeWidth="1" opacity="0.5" />
        </g>
      );
  }
}

/** Card art for players without a photo: the official team logo on a lit backdrop. */
function LogoArt({ rid, logo, number, compact }: { rid: string; logo: string; number: string; compact?: boolean }) {
  // Smaller and higher when an autograph panel / patch window shares the space.
  const box = compact ? { x: 70, y: 50, s: 130 } : { x: 40, y: 55, s: 170 };
  return (
    <g>
      <radialGradient id={`${rid}-lglow`} cx="50%" cy="50%" r="50%">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </radialGradient>
      <text x="125" y="236" textAnchor="middle" fontFamily="'Arial Black', 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize="150" fill="none" stroke="#ffffff" strokeOpacity="0.07" strokeWidth="2">
        {number}
      </text>
      <circle cx={box.x + box.s / 2} cy={box.y + box.s / 2} r={box.s * 0.6} fill={`url(#${rid}-lglow)`} />
      <image href={logo} x={box.x} y={box.y} width={box.s} height={box.s} preserveAspectRatio="xMidYMid meet" />
    </g>
  );
}

export interface CardArtProps {
  templateId: string;
  parallel: ParallelId;
  serial: number | null;
  /** Render subtle details only on bigger cards. */
  detail?: boolean;
}

function CardArtInner({ templateId, parallel, serial, detail = true }: CardArtProps) {
  const rid = useId().replace(/:/g, '');
  const [photoFailed, setPhotoFailed] = useState(false);
  const info = cardInfo(templateId);
  if (!info) {
    return (
      <svg className="tc-art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Unknown card">
        <rect width={W} height={H} fill="#16181d" />
        <text x="125" y="180" textAnchor="middle" fill="#8a909b" fontSize="16" fontWeight="700">CARDVAULT</text>
      </svg>
    );
  }
  const { player, team, set, template } = info;
  const design = set.design;
  const frame = parallel === 'base' ? BASE_FRAME_BY_DESIGN[design] ?? FRAMES.base : FRAMES[parallel];
  const lastName = player.name.split(' ').slice(1).join(' ').replace(/ (Jr\.|Sr\.)$/, '').toUpperCase() || player.name.toUpperCase();
  const run = printRun(set.id, parallel);
  const pName = parallelName(set.id, parallel, player.id);
  const lightFrame = parallel === 'base' ? !lightText(frame[1]) : ['silver', 'holo', 'auto', 'gold', 'patch'].includes(parallel);
  const plateText = lightFrame ? '#0b0c0f' : '#ffffff';
  const isAuto = parallel === 'auto' || parallel === 'patch';
  const mythic = parallel === 'oneofone';
  const pinstripes = team.id === 'mlb-nyy';
  const nameLen = lastName.length;
  const nameSize = nameLen > 11 ? 15 : nameLen > 8 ? 18 : 22;
  const photo = !photoFailed ? PLAYER_PHOTOS[player.id] : undefined;
  const logo = teamLogo(team.id);
  const nameFont = player.name.length > 20 ? 12.5 : player.name.length > 15 ? 14 : 16.5;
  // Keep nameplate text clear of the team badge (photo cards) / frame edge.
  const maxText = photo ? 172 : 214;
  const teamLine = `${team.city.toUpperCase()} ${team.name.toUpperCase()} · ${player.position}`;
  const fit = (text: string, size: number, k: number) => (text.length * size * k > maxText ? { textLength: maxText, lengthAdjust: 'spacingAndGlyphs' as const } : {});

  return (
    <svg className="tc-art" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${set.name} ${player.name} ${pName}`}>
      <defs>
        <linearGradient id={`${rid}-frame`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={frame[0]} />
          <stop offset="0.5" stopColor={frame[1]} />
          <stop offset="1" stopColor={frame[2]} />
        </linearGradient>
        <radialGradient id={`${rid}-rad`} cx="50%" cy="38%" r="70%">
          <stop offset="0" stopColor={team.primary} stopOpacity="0.85" />
          <stop offset="1" stopColor={team.primary} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${rid}-gem`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor={team.secondary} />
          <stop offset="1" stopColor={team.primary} />
        </linearGradient>
        <linearGradient id={`${rid}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e6b0" />
          <stop offset="0.55" stopColor="#c8a961" />
          <stop offset="1" stopColor="#8d7036" />
        </linearGradient>
        <linearGradient id={`${rid}-plate`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.35" stopColor="#000" stopOpacity="0.55" />
          <stop offset="1" stopColor="#000" stopOpacity="0.9" />
        </linearGradient>
        <BrandDefs id={rid} />
        <clipPath id={`${rid}-inner`}>
          <rect x="9" y="9" width={W - 18} height={H - 18} rx="6" />
        </clipPath>
        <pattern id={`${rid}-patch`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="6" height="6" fill={team.primary} />
          <rect width="3" height="6" fill={team.secondary} opacity="0.9" />
        </pattern>
      </defs>

      {/* Frame */}
      <rect width={W} height={H} rx="11" fill={`url(#${rid}-frame)`} />
      {mythic && <rect x="4" y="4" width={W - 8} height={H - 8} rx="9" fill="none" stroke={`url(#${rid}-gold)`} strokeWidth="2.5" />}

      {/* Art window */}
      <g clipPath={`url(#${rid}-inner)`}>
        <Background design={design} primary={team.primary} secondary={team.secondary} id={rid} />
        {photo ? (
          <PhotoWindow rid={rid} href={photo.file} design={design} team={team} player={player} parallel={parallel} onError={() => setPhotoFailed(true)} />
        ) : logo ? (
          <LogoArt rid={rid} logo={logo} number={player.number} compact={parallel === 'patch' || isAuto} />
        ) : (
        <g transform="translate(0,6)">
          <Jersey sport={player.sport} primary={team.primary} secondary={team.secondary} pinstripes={pinstripes} id={rid} />
          <text x="125" y="128" textAnchor="middle" fontFamily="'Arial Black', 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize={nameSize} fill={team.secondary} letterSpacing="1.5" style={{ paintOrder: 'stroke' }} stroke="#000" strokeOpacity="0.25" strokeWidth="1">
            {lastName}
          </text>
          <text x="125" y="214" textAnchor="middle" fontFamily="'Arial Black', 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize={player.number.length > 1 ? 74 : 82} fill={lightText(team.primary) ? '#ffffff' : '#0b0c0f'} stroke={team.secondary} strokeWidth="3.5" style={{ paintOrder: 'stroke' }}>
            {player.number}
          </text>
        </g>
        )}

        {/* Patch window */}
        {parallel === 'patch' && (
          <g>
            <rect x="18" y="44" width="64" height="48" rx="6" fill={`url(#${rid}-patch)`} stroke={`url(#${rid}-gold)`} strokeWidth="3" />
            <rect x="23" y="49" width="54" height="38" rx="3" fill="none" stroke="#fff" strokeDasharray="2 2" strokeOpacity="0.6" />
          </g>
        )}

        {/* Autograph */}
        {isAuto && (photo || logo) && <AutoPanel name={player.name} accent={parallel === 'patch' ? '#c8a961' : PARALLELS[parallel].accent} cut={player.cutAuto} />}
        {isAuto && !photo && !logo && (
          <g transform="rotate(-8 125 238)">
            <text x="125" y="246" textAnchor="middle" fontFamily="'Snell Roundhand', 'Brush Script MT', 'Segoe Script', cursive" fontStyle="italic" fontSize="34" fill={design === 'heritage' ? '#1d2c6b' : '#e9eefc'} stroke="#0b1b4d" strokeWidth="0.6" opacity="0.95">
              {player.name}
            </text>
          </g>
        )}

        {/* Nameplate */}
        <rect x="0" y="262" width={W} height="90" fill={`url(#${rid}-plate)`} />
        {photo && <rect x="0" y="279" width={W} height="72" fill="#000" opacity="0.35" />}
        {photo && <TeamBadge team={team} number={player.number} />}
        <text x="18" y="300" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="800" fontSize={photo ? nameFont : player.name.length > 20 ? 14 : 16.5} fill="#fff" letterSpacing="0.6" {...fit(player.name, photo ? nameFont : player.name.length > 20 ? 14 : 16.5, 0.72)}>
          {player.name.toUpperCase()}
        </text>
        <text x="18" y="316" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="600" fontSize="9.5" fill="#fff" opacity="0.72" letterSpacing="1.4" {...fit(teamLine, 9.5, 0.78)}>
          {teamLine}
        </text>
        {detail && (
          <text x="18" y="331" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="700" fontSize="8" fill={mythic ? '#f1dea3' : '#fff'} opacity="0.6" letterSpacing="1.6">
            {`${set.year} · #${template.number}${parallel !== 'base' ? ` · ${pName.toUpperCase()}` : ''}`}
          </text>
        )}
      </g>

      {/* Brand mark */}
      <CardBrandMark design={design} />

      {/* Rookie badge */}
      {template.rookie && (
        <g transform="translate(206,16)">
          {design === 'donruss' || design === 'optic' ? (
            <>
              <circle cx="14" cy="14" r="14" fill="#c8102e" stroke="#fff" strokeWidth="2" />
              <text x="14" y="12" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">RATED</text>
              <text x="14" y="20" textAnchor="middle" fontSize="6" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">ROOKIE</text>
            </>
          ) : (
            <>
              <path d="M2,0 h24 v18 l-12,8 l-12,-8 z" fill={`url(#${rid}-gold)`} stroke="#000" strokeOpacity="0.4" />
              <text x="14" y="14" textAnchor="middle" fontSize="10" fontWeight="900" fill="#1a1405" fontFamily="Arial, sans-serif">RC</text>
            </>
          )}
        </g>
      )}

      {/* Serial number */}
      {serial != null && run != null && (
        <g transform={`translate(${W - 16},${template.rookie ? 64 : 40})`}>
          <rect x={mythic ? -54 : -50} y="-14" width={mythic ? 54 : 50} height="20" rx="4" fill={mythic ? `url(#${rid}-gold)` : '#000'} opacity={mythic ? 1 : 0.7} stroke={mythic ? 'none' : '#e6cf8f'} strokeOpacity="0.6" />
          <text x={mythic ? -27 : -25} y="1" textAnchor="middle" fontFamily="'SF Mono', Menlo, monospace" fontWeight="800" fontSize="11" fill={mythic ? '#140f04' : '#f1dea3'}>
            {mythic ? '1 OF 1' : `${serial}/${run}`}
          </text>
        </g>
      )}

      {/* Corner parallel tag on the frame */}
      {parallel !== 'base' && detail && (
        <text x={W - 16} y={H - 5} textAnchor="end" fontFamily="-apple-system, Arial, sans-serif" fontWeight="800" fontSize="6.5" fill={plateText} opacity="0.6" letterSpacing="1.2">
          {pName.toUpperCase()}
        </text>
      )}
    </svg>
  );
}

export const CardArt = memo(CardArtInner);
