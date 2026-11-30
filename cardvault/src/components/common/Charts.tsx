import { useId, useMemo, useState } from 'react';
import { money, shortDate } from '@/lib/format';

export interface Series {
  label: string;
  color: string;
  points: { ts: number; value: number }[];
  fill?: boolean;
}

/** Lightweight responsive SVG line chart (no chart library needed). */
export function LineChart({ series, height = 160, formatY = (v: number) => money(v, { compact: true, whole: true }) }: { series: Series[]; height?: number; formatY?: (v: number) => string }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const W = 340;
  const H = height;
  const pad = { l: 4, r: 4, t: 10, b: 18 };
  const all = series.flatMap((s) => s.points);
  const { minX, maxX, minY, maxY } = useMemo(() => {
    if (!all.length) return { minX: 0, maxX: 1, minY: 0, maxY: 1 };
    const xs = all.map((p) => p.ts);
    const ys = all.map((p) => p.value);
    let lo = Math.min(...ys);
    let hi = Math.max(...ys);
    if (hi - lo < 1) {
      hi += 1;
      lo -= 1;
    }
    const m = (hi - lo) * 0.12;
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.max(0, lo - m), maxY: hi + m };
  }, [all]);
  if (all.length < 2 || new Set(all.map((p) => p.ts)).size < 2) {
    return <div className="flex items-center justify-center text-[13px] text-ink-400" style={{ height }}>Not enough data yet — keep collecting.</div>;
  }
  const x = (t: number) => pad.l + ((t - minX) / Math.max(1, maxX - minX)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - minY) / Math.max(1e-9, maxY - minY)) * (H - pad.t - pad.b);
  const main = series[0].points;
  const hp = hover != null ? main[hover] : null;

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full touch-none"
        style={{ height }}
        preserveAspectRatio="none"
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const fx = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          let bd = Infinity;
          main.forEach((p, i) => {
            const d = Math.abs(x(p.ts) - fx);
            if (d < bd) {
              bd = d;
              best = i;
            }
          });
          setHover(best);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`${id}-f${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity="0.28" />
              <stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1="0" x2={W} y1={pad.t + f * (H - pad.t - pad.b)} y2={pad.t + f * (H - pad.t - pad.b)} stroke="#fff" strokeOpacity="0.05" />
        ))}
        {series.map((s, i) => {
          if (s.points.length < 2) return null;
          const d = s.points.map((p, j) => `${j ? 'L' : 'M'}${x(p.ts).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
          return (
            <g key={i}>
              {s.fill && <path d={`${d} L${x(s.points[s.points.length - 1].ts)},${H - pad.b} L${x(s.points[0].ts)},${H - pad.b} Z`} fill={`url(#${id}-f${i})`} />}
              <path d={d} fill="none" stroke={s.color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hp && <line x1={x(hp.ts)} x2={x(hp.ts)} y1={pad.t} y2={H - pad.b} stroke="#fff" strokeOpacity="0.25" vectorEffect="non-scaling-stroke" />}
        <text x={W - pad.r} y={pad.t + 8} textAnchor="end" fontSize="9" fill="#8a909b">{formatY(maxY)}</text>
        <text x={W - pad.r} y={H - pad.b - 3} textAnchor="end" fontSize="9" fill="#8a909b">{formatY(minY)}</text>
        <text x={pad.l} y={H - 4} fontSize="9" fill="#5a606b">{shortDate(minX)}</text>
        <text x={W - pad.r} y={H - 4} textAnchor="end" fontSize="9" fill="#5a606b">{shortDate(maxX)}</text>
      </svg>
      {hp && (
        <div className="pointer-events-none absolute left-2 top-1 rounded-lg border border-white/10 bg-ink-900/95 px-2 py-1 text-[11px]">
          <div className="text-ink-300">{new Date(hp.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric' })}</div>
          {series.map((s) => {
            const p = s.points[Math.min(hover!, s.points.length - 1)];
            return p ? (
              <div key={s.label} className="num font-semibold" style={{ color: s.color }}>
                {s.label}: {money(p.value)}
              </div>
            ) : null;
          })}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ points, color = '#c9ced6', width = 80, height = 26 }: { points: number[]; color?: string; width?: number; height?: number }) {
  if (points.length < 2) return null;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${((i / (points.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - lo) / Math.max(1e-9, hi - lo)) * (height - 4)).toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BarList({ rows }: { rows: { label: string; value: number; color?: string; display?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="space-y-2.5">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 flex justify-between text-[12.5px]">
            <span className="text-ink-200">{r.label}</span>
            <span className="num font-semibold text-white">{r.display ?? money(r.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: r.color ?? '#c9ced6' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
