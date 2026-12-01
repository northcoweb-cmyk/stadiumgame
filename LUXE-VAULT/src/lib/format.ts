export function money(n: number, opts: { compact?: boolean; sign?: boolean } = {}): string {
  const sign = n < 0 ? '−' : opts.sign && n > 0 ? '+' : '';
  const v = Math.abs(n);
  if (opts.compact && v >= 1_000_000) return `${sign}$${trim(v / 1_000_000)}M`;
  if (opts.compact && v >= 10_000) return `${sign}$${trim(v / 1_000)}K`;
  return `${sign}$${Math.round(v).toLocaleString('en-US')}`;
}

function trim(n: number): string {
  return n >= 100 ? Math.round(n).toString() : n.toFixed(n >= 10 ? 1 : 2).replace(/\.?0+$/, '');
}

export function pct(n: number, digits = 1): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}%`;
}

export function chance(n: number): string {
  if (n >= 10) return `${n.toFixed(1)}%`;
  if (n >= 1) return `${n.toFixed(2)}%`;
  if (n >= 0.01) return `${n.toFixed(3)}%`;
  return `${n.toFixed(4)}%`;
}

export function timeAgo(t: number): string {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
