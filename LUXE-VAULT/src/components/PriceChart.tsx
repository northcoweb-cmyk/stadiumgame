import { useId, useMemo, useState } from 'react';
import { money } from '../lib/format';

interface Props {
  data: number[];
  height?: number;
  reference?: number;
  format?: (n: number) => string;
  interactive?: boolean;
}

/** Lightweight SVG line/area chart with touch scrubbing. */
export function PriceChart({ data, height = 170, reference, format = (n) => money(n), interactive = true }: Props) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const W = 340;
  const H = height;
  const pad = { t: 14, b: 22, l: 2, r: 2 };
  const { path, area, pts, min, max } = useMemo(() => {
    const vals = reference ? [...data, reference] : data;
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (max - min < 1e-9) {
      max += 1;
      min -= 1;
    }
    const span = max - min;
    min -= span * 0.08;
    max += span * 0.08;
    const pts = data.map((v, i) => [
      pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r),
      pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b),
    ]);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');
    const area = `${path}L${pts[pts.length - 1][0].toFixed(1)},${H - pad.b}L${pts[0][0].toFixed(1)},${H - pad.b}Z`;
    return { path, area, pts, min, max };
  }, [data, reference, H]);

  if (data.length < 2) return null;
  const up = data[data.length - 1] >= data[0];
  const color = up ? 'var(--pos)' : 'var(--neg)';
  const yOf = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const hi = hover ?? data.length - 1;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.round(((x - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div>
      {interactive && (
        <div className="row between small" style={{ marginBottom: 6 }}>
          <span className="muted">{hover === null ? 'Latest' : `${data.length - 1 - hover} ticks ago`}</span>
          <span className="num" style={{ fontWeight: 650 }}>
            {format(data[hi])}
          </span>
        </div>
      )}
      <svg
        className="chart"
        viewBox={`0 0 ${W} ${H}`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        style={{ touchAction: 'pan-y' }}
        role="img"
        aria-label="Price history chart"
      >
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={up ? '#93c095' : '#d98b78'} stopOpacity="0.28" />
            <stop offset="100%" stopColor={up ? '#93c095' : '#d98b78'} stopOpacity="0" />
          </linearGradient>
        </defs>
        {reference !== undefined && (
          <g>
            <line x1={0} x2={W} y1={yOf(reference)} y2={yOf(reference)} stroke="var(--gold)" strokeDasharray="3 5" strokeOpacity="0.6" />
            <text x={W - 4} y={yOf(reference) - 5} textAnchor="end" fontSize="10" fill="var(--gold)" opacity="0.85">
              Real-world ref.
            </text>
          </g>
        )}
        <path d={area} fill={`url(#g${id})`} />
        <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={pts[hi][0]} cy={pts[hi][1]} r="4.5" fill={color} stroke="#0a0908" strokeWidth="2" />
        {hover !== null && <line x1={pts[hi][0]} x2={pts[hi][0]} y1={pad.t} y2={H - pad.b} stroke="rgba(255,255,255,.25)" />}
        <text x={2} y={H - 6} fontSize="10" fill="var(--dim)">
          {data.length} ticks ago
        </text>
        <text x={W - 2} y={H - 6} fontSize="10" fill="var(--dim)" textAnchor="end">
          now
        </text>
      </svg>
    </div>
  );
}

export function Sparkline({ data, width = 64, height = 24 }: { data: number[]; width?: number; height?: number }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const d = data
    .map(
      (v, i) =>
        `${i ? 'L' : 'M'}${((i / (data.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - min) / span) * (height - 4)).toFixed(1)}`,
    )
    .join('');
  const up = data[data.length - 1] >= data[0];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={d} fill="none" stroke={up ? 'var(--pos)' : 'var(--neg)'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
