import { BRAND_LOGOS } from '@/data/logos';
import type { SetDesign } from '@/types';

// Product identity for every set design: the maker (real Topps / Upper Deck logos
// where available) plus the product wordmark, used on both cards and pack wrappers.

type Maker = 'panini' | 'topps' | 'upperdeck' | 'bowman';

export interface ProductIdentity {
  maker: Maker;
  /** Big product word(s) on the pack */
  word: string;
  /** Small line above the word (e.g. "DONRUSS" over "OPTIC") */
  over?: string;
  style: 'chrome' | 'heavy' | 'script' | 'serif-gold' | 'thin-gold' | 'vintage';
  color: string;
}

export const PRODUCT: Record<SetDesign, ProductIdentity> = {
  prizm: { maker: 'panini', word: 'PRIZM', style: 'chrome', color: '#e9eef5' },
  select: { maker: 'panini', word: 'SELECT', style: 'heavy', color: '#e9eef5' },
  optic: { maker: 'panini', word: 'OPTIC', over: 'DONRUSS', style: 'chrome', color: '#e9eef5' },
  donruss: { maker: 'panini', word: 'Donruss', style: 'script', color: '#ffffff' },
  treasures: { maker: 'panini', word: 'TREASURES', over: 'NATIONAL', style: 'serif-gold', color: '#e6cf8f' },
  flawless: { maker: 'panini', word: 'FLAWLESS', style: 'thin-gold', color: '#e6cf8f' },
  chrome: { maker: 'topps', word: 'CHROME', style: 'chrome', color: '#e9eef5' },
  bowman: { maker: 'bowman', word: 'CHROME', over: 'BOWMAN', style: 'chrome', color: '#e9eef5' },
  heritage: { maker: 'topps', word: 'HERITAGE', style: 'vintage', color: '#f3ead6' },
  finest: { maker: 'topps', word: 'FINEST', style: 'chrome', color: '#e9eef5' },
  younguns: { maker: 'upperdeck', word: 'YOUNG GUNS', style: 'heavy', color: '#ffffff' },
  upperdeck: { maker: 'upperdeck', word: 'SERIES ONE', style: 'heavy', color: '#ffffff' },
  cup: { maker: 'upperdeck', word: 'THE CUP', style: 'serif-gold', color: '#e6cf8f' },
};

const SANS = "-apple-system, 'Helvetica Neue', Arial, sans-serif";
const HEAVY = "'Arial Black', 'Helvetica Neue', Arial, sans-serif";
const SERIF = "'Didot', 'Bodoni 72', Georgia, 'Times New Roman', serif";
const SCRIPT = "Georgia, 'Times New Roman', serif";

/** Shared SVG gradients used by wordmarks. Render once inside a <defs>. */
export function BrandDefs({ id }: { id: string }) {
  return (
    <>
      <linearGradient id={`${id}-chrome`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" />
        <stop offset="0.45" stopColor="#d8dde5" />
        <stop offset="0.55" stopColor="#8f96a1" />
        <stop offset="1" stopColor="#eef1f5" />
      </linearGradient>
      <linearGradient id={`${id}-goldtxt`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f6e6b0" />
        <stop offset="0.55" stopColor="#c8a961" />
        <stop offset="1" stopColor="#8d7036" />
      </linearGradient>
    </>
  );
}

function fillFor(p: ProductIdentity, id: string) {
  if (p.style === 'chrome') return `url(#${id}-chrome)`;
  if (p.style === 'serif-gold' || p.style === 'thin-gold') return `url(#${id}-goldtxt)`;
  return p.color;
}

function fontFor(p: ProductIdentity) {
  switch (p.style) {
    case 'script':
      return { fontFamily: SCRIPT, fontStyle: 'italic' as const, fontWeight: 700 };
    case 'serif-gold':
    case 'vintage':
      return { fontFamily: SERIF, fontWeight: 700 };
    case 'thin-gold':
      return { fontFamily: SERIF, fontWeight: 400 };
    case 'chrome':
      return { fontFamily: HEAVY, fontStyle: 'italic' as const, fontWeight: 900 };
    default:
      return { fontFamily: HEAVY, fontWeight: 900 };
  }
}

/** Small maker + product mark in the top-left corner of a card (card viewBox units). */
export function CardBrandMark({ design, x = 15, y = 15 }: { design: SetDesign; x?: number; y?: number }) {
  const p = PRODUCT[design];
  const label = (p.over ? `${p.over} ${p.word}` : p.word).toUpperCase();
  const logo = p.maker === 'topps' ? BRAND_LOGOS.topps : p.maker === 'upperdeck' ? BRAND_LOGOS.upperdeck : undefined;
  const logoW = logo ? (p.maker === 'topps' ? 28 : 26) : 0;
  const text = p.maker === 'topps' || p.maker === 'upperdeck' ? p.word.toUpperCase() : label;
  const textW = text.length * 7.1;
  const w = 10 + logoW + (logo ? 5 : 0) + textW;
  const light = p.maker === 'upperdeck';
  return (
    <g transform={`translate(${x},${y})`}>
      <rect width={w} height="19" rx="4" fill={light ? '#f4f1ea' : '#000'} opacity={light ? 0.95 : 0.6} />
      {logo && <image href={logo} x="5" y={p.maker === 'upperdeck' ? 2 : 3} width={logoW} height={p.maker === 'upperdeck' ? 15 : 13} preserveAspectRatio="xMidYMid meet" />}
      <text
        x={5 + logoW + (logo ? 5 : 0)}
        y="13.5"
        fontFamily={p.style === 'script' ? SCRIPT : SANS}
        fontStyle={p.style === 'script' || p.style === 'chrome' ? 'italic' : undefined}
        fontWeight={800}
        fontSize="9.5"
        letterSpacing={p.style === 'script' ? 0.4 : 1.4}
        fill={light ? '#0b2a5a' : p.style === 'serif-gold' || p.style === 'thin-gold' ? '#e6cf8f' : p.style === 'script' ? '#ff6a5e' : '#ffffff'}
      >
        {p.style === 'script' ? 'Donruss' : text}
      </text>
    </g>
  );
}

/** Large product wordmark for pack wrappers (pack viewBox units, centered on cx). */
export function PackWordmark({ design, id, cx, y, override, maxWidth = 170 }: { design: SetDesign; id: string; cx: number; y: number; override?: string; maxWidth?: number }) {
  const p = PRODUCT[design];
  const word = override ?? p.word;
  const font = override ? { fontFamily: HEAVY, fontWeight: 900, fontStyle: 'italic' as const } : fontFor(p);
  const size = word.length > 10 ? 24 : word.length > 7 ? 30 : 38;
  const est = word.length * size * (p.style === 'thin-gold' ? 0.78 : 0.72);
  const fit = est > maxWidth ? { textLength: maxWidth, lengthAdjust: 'spacingAndGlyphs' as const } : {};
  return (
    <g>
      {!override && p.over && (
        <text x={cx} y={y - size + 2} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize="10" letterSpacing="5" fill={p.style === 'serif-gold' ? `url(#${id}-goldtxt)` : '#ffffff'} opacity="0.9">
          {p.over}
        </text>
      )}
      <text
        x={cx}
        y={y}
        textAnchor="middle"
        {...font}
        fontSize={size}
        letterSpacing={p.style === 'thin-gold' ? 6 : p.style === 'script' ? 0 : 1.5}
        fill={override ? `url(#${id}-chrome)` : fillFor(p, id)}
        stroke="#000"
        strokeOpacity="0.35"
        strokeWidth="0.8"
        style={{ paintOrder: 'stroke' }}
        {...fit}
      >
        {word}
      </text>
    </g>
  );
}

/** Maker logo / name for the top crimp of a pack. */
export function MakerMark({ design, cx, y, maker }: { design: SetDesign; cx: number; y: number; maker?: Maker | 'cardvault' }) {
  const m = maker ?? PRODUCT[design].maker;
  if (m === 'topps' && BRAND_LOGOS.topps) return <image href={BRAND_LOGOS.topps} x={cx - 22} y={y - 11} width="44" height="21" preserveAspectRatio="xMidYMid meet" />;
  if (m === 'upperdeck' && BRAND_LOGOS.upperdeck) {
    return (
      <g>
        <rect x={cx - 24} y={y - 12} width="48" height="24" rx="4" fill="#f4f1ea" />
        <image href={BRAND_LOGOS.upperdeck} x={cx - 21} y={y - 10} width="42" height="20" preserveAspectRatio="xMidYMid meet" />
      </g>
    );
  }
  const label = m === 'panini' ? 'PANINI' : m === 'bowman' ? 'BOWMAN' : 'CARDVAULT';
  return (
    <text x={cx} y={y + 4} textAnchor="middle" fontFamily={HEAVY} fontWeight={900} fontSize="11" letterSpacing="4" fill="#ffffff" opacity="0.92">
      {label}
    </text>
  );
}
