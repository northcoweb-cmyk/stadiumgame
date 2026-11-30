import { memo, useId } from 'react';

function CardBackInner({ glow }: { glow?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <div className="tc" style={{ boxShadow: glow ? `0 0 0 1px ${glow}, 0 0 40px -4px ${glow}` : undefined }}>
      <svg viewBox="0 0 250 350" className="tc-art" aria-label="Card back">
        <defs>
          <linearGradient id={`${id}-b`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1d2026" />
            <stop offset="1" stopColor="#0a0b0e" />
          </linearGradient>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f3e2ad" />
            <stop offset="0.6" stopColor="#c8a961" />
            <stop offset="1" stopColor="#8d7036" />
          </linearGradient>
          <pattern id={`${id}-p`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="22" height="22" fill="none" />
            <rect x="0" y="0" width="1" height="22" fill="#fff" opacity="0.05" />
            <rect x="0" y="0" width="22" height="1" fill="#fff" opacity="0.05" />
          </pattern>
        </defs>
        <rect width="250" height="350" rx="11" fill={`url(#${id}-b)`} />
        <rect x="9" y="9" width="232" height="332" rx="7" fill={`url(#${id}-p)`} stroke={`url(#${id}-g)`} strokeWidth="1.5" />
        <rect x="16" y="16" width="218" height="318" rx="5" fill="none" stroke="#c8a961" strokeOpacity="0.25" />
        <g transform="translate(125 160)">
          <rect x="-34" y="-46" width="68" height="92" rx="9" fill="#0e1014" stroke={`url(#${id}-g)`} strokeWidth="3" />
          <path d="M-16,-16 L0,18 L16,-16" fill="none" stroke={`url(#${id}-g)`} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="125" y="250" textAnchor="middle" fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif" fontWeight="900" fontSize="20" letterSpacing="5" fill={`url(#${id}-g)`}>
          CARDVAULT
        </text>
        <text x="125" y="268" textAnchor="middle" fontFamily="-apple-system, Arial, sans-serif" fontWeight="600" fontSize="7" letterSpacing="3" fill="#8a909b">
          AUTHENTIC VIRTUAL COLLECTIBLE
        </text>
      </svg>
      <div className="tc-sheen" />
    </div>
  );
}

export const CardBack = memo(CardBackInner);
