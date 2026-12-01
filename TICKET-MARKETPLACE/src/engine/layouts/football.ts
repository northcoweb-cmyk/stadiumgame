/* American football stadium: 120 × 53⅓ yd field with end zones, yard lines,
   hash marks and goalposts; lower bowl, club ring with suite glass, upper
   deck, press box and end-zone video boards. Built on the original
   rounded-rectangle bowl generator. */

import { BowlTier, GB, PI, SeatT, SectionT, TierDef, board, box, buildBowl, circ, rect, rrAt, rrPath } from "../core";
import type { LevelCfg } from "./arena";

export type FootballCfg = { lower: LevelCfg; club: LevelCfg; upper: LevelCfg; pressBox?: boolean };

export const FOOTBALL_TIERS: TierDef[] = [
  { name: "Field Club", category: "vip", base: 425 },
  { name: "Lower Sideline", category: "premium", base: 235 },
  { name: "Lower End Zone", category: "standard", base: 150 },
  { name: "Club Level", category: "club", base: 275 },
  { name: "Upper Sideline", category: "standard", base: 115 },
  { name: "Upper End Zone", category: "standard", base: 85 },
];

const YD = 0.9144;

export function buildFootball(G: GB, seats: SeatT[], sections: SectionT[], cfg: FootballCfg) {
  const HX = 60 * YD,
    HY = (160 / 6) * YD; // 54.86 × 24.38
  const A = HX + 7.5,
    B = HY + 8.5,
    r = 16;
  const path = rrPath(A, B, r);
  const rrPoly = (d: number, z: number, n = 112) => {
    const L = 4 * (A - r) + 4 * (B - r) + 2 * PI * (r + d);
    const o = [] as number[];
    for (let i = 0; i < n; i++) {
      const p = rrAt(A, B, r, d, (i * L) / n);
      o.push(p[0], p[1], z);
    }
    return o;
  };
  const line = (pts: number[], tok: string, w: number, lay = 0) => G.add(pts, tok, 3, lay, -1, w);
  G.add(rrPoly(70, 0), "ground", 0, 0);
  G.add(rrPoly(1.7, 0), "apron", 0, 0);
  G.add(rect(-HX - 3, -HY - 4, HX + 3, HY + 4, 0), "grassA", 0, 0);
  // mowing stripes every 5 yards between the goal lines
  const GL = 50 * YD;
  for (let i = 0; i < 20; i++) if (i % 2) G.add(rect(-GL + i * 5 * YD, -HY, -GL + (i + 1) * 5 * YD, HY, 0), "grassB", 0, 0);
  // end zones
  for (const sx of [-1, 1]) G.add(rect(Math.min(sx * GL, sx * HX), -HY, Math.max(sx * GL, sx * HX), HY, 0), "endzone", 0, 0);
  const W = 0.13;
  line([-HX, -HY, 0, HX, -HY, 0, HX, HY, 0, -HX, HY, 0, -HX, -HY, 0], "pline", W * 1.6);
  for (let k = 0; k <= 20; k++) {
    const x = -GL + k * 5 * YD;
    line([x, -HY, 0, x, HY, 0], "pline", k % 2 ? W * 0.8 : W);
  }
  // hash marks (NFL: 70'9" from each sideline) and sideline ticks, every yard
  const hy = HY - 21.56;
  for (let k = 1; k < 100; k++) {
    if (k % 5 === 0) continue;
    const x = -GL + k * YD;
    line([x, hy - 0.3, 0, x, hy + 0.3, 0], "pline", 0.06);
    line([x, -hy - 0.3, 0, x, -hy + 0.3, 0], "pline", 0.06);
    line([x, HY - 0.6, 0, x, HY - 0.05, 0], "pline", 0.06);
    line([x, -HY + 0.05, 0, x, -HY + 0.6, 0], "pline", 0.06);
  }
  // yard numbers as small blocks every 10 yards
  for (let k = 1; k < 10; k++) {
    const x = -GL + k * 10 * YD;
    for (const sy of [-1, 1]) G.add(rect(x - 1.4, sy * (HY - 8.2) - 0.9, x + 1.4, sy * (HY - 8.2) + 0.9, 0), "pline", 0, 0);
  }
  line(circ(0, 0, 3.2, 0, 40), "pline", 0.12);
  // goalposts on the end lines
  for (const sx of [-1, 1]) {
    const gx = sx * HX;
    const g0 = G.count();
    const k = line([gx + sx * 1.8, 0, 0, gx + sx * 1.8, 0, 3.05, gx, 0, 3.05], "goalY", 0.22, 1);
    line([gx, -2.82, 3.05, gx, 2.82, 3.05], "goalY", 0.16, 1);
    line([gx, -2.82, 3.05, gx, -2.82, 12.2], "goalY", 0.12, 1);
    line([gx, 2.82, 3.05, gx, 2.82, 12.2], "goalY", 0.12, 1);
    G.group(g0, G.count(), k);
  }
  // team benches
  for (const sx of [-1, 1]) box(G, sx * 6, -HY - 4.2, sx * 26, -HY - 3.4, 0, 0.6, "barricade");

  const lowerT: BowlTier = { d0: 1.8, rows: cfg.lower.rows, rd: 0.85, rise: 0.44, z0: 0.9, n: cfg.lower.n, start: cfg.lower.start ?? 100, ids: cfg.lower.ids, level: "Lower Level", pitch: 1.08, upper: false, frontZ: 0 };
  const lowEndD = lowerT.d0 + lowerT.rows * lowerT.rd,
    lowEndZ = lowerT.z0 + lowerT.rows * lowerT.rise;
  const clubT: BowlTier = { d0: lowEndD + 2.0, rows: cfg.club.rows, rd: 0.95, rise: 0.55, z0: lowEndZ + 4.6, n: cfg.club.n, start: cfg.club.start ?? 200, ids: cfg.club.ids, level: "Club Level", pitch: 1.15, upper: true, frontZ: lowEndZ + 2.6, fascia: "suite", ribbon: true };
  const clubEndD = clubT.d0 + clubT.rows * clubT.rd,
    clubEndZ = clubT.z0 + clubT.rows * clubT.rise;
  const upperT: BowlTier = { d0: clubEndD + 1.2, rows: cfg.upper.rows, rd: 0.9, rise: 0.66, z0: clubEndZ + 7.0, n: cfg.upper.n, start: cfg.upper.start ?? 400, ids: cfg.upper.ids, level: "Upper Level", pitch: 1.1, upper: true, frontZ: clubEndZ + 4.8 };

  const longSide = (y: number) => Math.abs(y) >= B - 0.5;
  buildBowl(G, seats, sections, path, lowerT, (x, y, _u, row) => (longSide(y) && Math.abs(x) < 16 && row < 6 ? 0 : longSide(y) ? 1 : 2), () => false);
  buildBowl(G, seats, sections, path, clubT, () => 3, () => false);
  buildBowl(G, seats, sections, path, upperT, (x, y) => (longSide(y) ? 4 : 5), () => false);

  // suite level glass band between club and upper deck
  const L = 4 * (A - r) + 4 * (B - r) + 2 * PI * (r + clubEndD);
  const N = 84;
  for (let i = 0; i < N; i++) {
    const p = rrAt(A, B, r, clubEndD + 0.4, (i * L) / N),
      q = rrAt(A, B, r, clubEndD + 0.4, ((i + 1) * L) / N);
    G.add([p[0], p[1], clubEndZ + 1.2, q[0], q[1], clubEndZ + 1.2, q[0], q[1], clubEndZ + 4.6, p[0], p[1], clubEndZ + 4.6], "suite:0.9");
  }
  // press box on the far sideline
  if (cfg.pressBox !== false) {
    const y0 = B + clubEndD - 0.2;
    box(G, -22, y0, 22, y0 + 3.4, clubEndZ + 1.0, clubEndZ + 4.8, "press", "suite");
  }
  // end-zone video boards
  const upEndD = upperT.d0 + upperT.rows * upperT.rd,
    upEndZ = upperT.z0 + upperT.rows * upperT.rise;
  for (const sx of [-1, 1]) {
    const x = sx * (A + upEndD - 1);
    board(G, x, sx * 16, x, -sx * 16, upEndZ - 1, upEndZ + 9, -sx, 0);
  }
  return { look: [0, 0, 0], R: 98, yaw: 0.42, pitch: 0.7, T: [0, 0, 0], tiers: FOOTBALL_TIERS, focus: "midfield" };
}
