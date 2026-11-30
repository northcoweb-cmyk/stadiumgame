// Autograph panel shared by logo-art cards.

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

