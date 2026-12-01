import { hashStr, rng } from "@/engine/core";

/** QR-*style* pattern for demonstration tickets. Deliberately NOT a valid QR code:
 *  no finder/timing patterns, no encoded data — it cannot be scanned. */
export function demoModules(seed: string, n = 25) {
  const r = rng(hashStr(seed));
  const m: boolean[][] = [];
  for (let y = 0; y < n; y++) {
    m.push([]);
    for (let x = 0; x < n; x++) m[y].push(r() > 0.52);
  }
  // clear a centre window for the DEMO stamp
  const c0 = Math.floor(n * 0.3),
    c1 = Math.ceil(n * 0.7);
  for (let y = c0; y < c1; y++) for (let x = c0; x < c1; x++) m[y][x] = false;
  return m;
}

export function DemoQR({ seed, className, fg = "#0a0a0a", bg = "#ffffff" }: { seed: string; className?: string; fg?: string; bg?: string }) {
  const n = 25;
  const m = demoModules(seed, n);
  return (
    <svg viewBox={`0 0 ${n + 2} ${n + 2}`} className={className} role="img" aria-label="Demonstration pattern — not a scannable code, not valid for entry">
      <rect width={n + 2} height={n + 2} fill={bg} />
      {m.map((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x + 1} y={y + 1} width={1} height={1} rx={0.32} fill={fg} /> : null)))}
      <g transform={`translate(${(n + 2) / 2} ${(n + 2) / 2})`}>
        <rect x={-5.4} y={-3.2} width={10.8} height={6.4} rx={1} fill={fg} />
        <text x={0} y={-0.2} textAnchor="middle" fontSize={3} fontWeight={800} fill={bg} fontFamily="ui-sans-serif, system-ui">
          DEMO
        </text>
        <text x={0} y={2.2} textAnchor="middle" fontSize={1.35} fontWeight={700} fill={bg} fontFamily="ui-sans-serif, system-ui">
          NOT VALID
        </text>
      </g>
    </svg>
  );
}
