/* Baseball park: home plate at the origin, centre field toward +y.
   Diamond (90 ft bases), infield skin, mound, foul lines, warning track,
   outfield wall, foul poles, dugouts, batter's eye and scoreboard.
   Seating: field level wraps foul-pole to foul-pole around home plate,
   club and upper decks above, plus outfield reserved sections. */

import { BowlTier, GB, PI, SeatT, SectionT, TierDef, board, buildBowl, circ, rect, segPath, vface } from "../core";
import type { LevelCfg } from "./arena";

export type BaseballCfg = { lower: LevelCfg; club: LevelCfg; upper: LevelCfg; leftField: LevelCfg; rightField: LevelCfg };

export const BASEBALL_TIERS: TierDef[] = [
  { name: "Home Plate Club", category: "vip", base: 265 },
  { name: "Infield Field Level", category: "premium", base: 95 },
  { name: "Baseline Field Level", category: "standard", base: 62 },
  { name: "Club Level", category: "club", base: 120 },
  { name: "Upper Deck", category: "standard", base: 32 },
  { name: "Outfield Reserved", category: "standard", base: 45 },
];

const FT = 0.3048;
const S2 = Math.SQRT1_2;
export const fenceR = (th: number) => 100 + 22 * Math.sin(2 * (th - PI / 4));

export function buildBaseball(G: GB, seats: SeatT[], sections: SectionT[], cfg: BaseballCfg) {
  const line = (pts: number[], tok: string, w: number, lay = 0) => G.add(pts, tok, 3, lay, -1, w);
  const OFF = 17; // foul territory width beside the lines / behind the plate
  const LEN = 96;
  // seating centre-line: 3B line → arc behind home → 1B line (normals point away from the field)
  const path = segPath([
    { t: "line", x0: -LEN * S2 - OFF * S2, y0: LEN * S2 - OFF * S2, x1: -OFF * S2, y1: -OFF * S2, nx: -S2, ny: -S2 },
    { t: "arc", cx: 0, cy: 0, r: OFF, a0: 1.25 * PI, a1: 1.75 * PI },
    { t: "line", x0: OFF * S2, y0: -OFF * S2, x1: LEN * S2 + OFF * S2, y1: LEN * S2 - OFF * S2, nx: S2, ny: -S2 },
  ]);
  // ground + field
  G.add(circ(0, 45, 190, 0, 64), "ground", 0, 0);
  const field: number[] = [];
  const L0 = path.lens(0).reduce((a, b) => a + b, 0);
  for (let i = 0; i <= 40; i++) {
    const p = path.at(-0.3, (i * L0) / 40);
    field.push(p[0], p[1], 0);
  }
  for (let i = 0; i <= 40; i++) {
    const th = PI / 4 + (i * PI) / 2 / 40;
    const R = fenceR(th);
    field.push(Math.cos(th) * R, Math.sin(th) * R, 0);
  }
  G.add(field, "grassA", 0, 0);
  // outfield mowing arcs
  for (let k = 0; k < 6; k++) {
    if (k % 2) continue;
    const r0 = 42 + k * 9,
      r1 = r0 + 9;
    const band: number[] = [];
    for (let i = 0; i <= 24; i++) {
      const th = PI / 4 + (i * PI) / 2 / 24;
      const R = Math.min(r1, fenceR(th) - 4.6);
      band.push(Math.cos(th) * R, Math.sin(th) * R, 0);
    }
    for (let i = 24; i >= 0; i--) {
      const th = PI / 4 + (i * PI) / 2 / 24;
      const R = Math.min(r0, fenceR(th) - 4.6);
      band.push(Math.cos(th) * R, Math.sin(th) * R, 0);
    }
    G.add(band, "grassB", 0, 0);
  }
  // warning track
  const track: number[] = [];
  for (let i = 0; i <= 40; i++) {
    const th = PI / 4 + (i * PI) / 2 / 40;
    const R = fenceR(th);
    track.push(Math.cos(th) * R, Math.sin(th) * R, 0);
  }
  for (let i = 40; i >= 0; i--) {
    const th = PI / 4 + (i * PI) / 2 / 40;
    const R = fenceR(th) - 4.6;
    track.push(Math.cos(th) * R, Math.sin(th) * R, 0);
  }
  G.add(track, "track", 0, 0);
  // infield skin
  const mound = 60.5 * FT,
    base = 90 * FT,
    bd = base * S2;
  const skin: number[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = -0.32 + (i * (PI + 0.64)) / 36;
    skin.push(Math.cos(a) * 28.96, mound + Math.sin(a) * 28.96, 0);
  }
  skin.push(-4, -3, 0, 4, -3, 0);
  G.add(skin, "dirt", 0, 0);
  const ig = 3.2;
  G.add([0, ig, 0, bd - ig * 0.85, bd, 0, 0, 2 * bd - ig, 0, -bd + ig * 0.85, bd, 0], "grassA", 0, 0);
  G.add(circ(0, mound, 2.74, 0, 24), "dirt", 0, 0);
  G.add(circ(0, 0, 3.96, 0, 24), "dirt", 0, 0);
  G.add([-0.22, 0, 0, 0.22, 0, 0, 0.22, -0.22, 0, 0, -0.43, 0, -0.22, -0.22, 0], "pline", 0, 0);
  for (const [bx, by] of [
    [bd, bd],
    [0, 2 * bd],
    [-bd, bd],
  ])
    G.add(rect(bx - 0.23, by - 0.23, bx + 0.23, by + 0.23, 0), "pline", 0, 0);
  G.add(rect(-0.3, mound - 0.08, 0.3, mound + 0.08, 0), "pline", 0, 0);
  // foul lines + batter's boxes
  for (const sx of [-1, 1]) {
    const th = sx > 0 ? PI / 4 : (3 * PI) / 4;
    const R = fenceR(th);
    line([0, 0, 0, Math.cos(th) * R, Math.sin(th) * R, 0], "pline", 0.1);
    line([sx * 0.45, -0.9, 0, sx * 1.67, -0.9, 0, sx * 1.67, 0.9, 0, sx * 0.45, 0.9, 0, sx * 0.45, -0.9, 0], "pline", 0.05);
    // foul pole
    const g0 = G.count();
    const k = line([Math.cos(th) * R, Math.sin(th) * R, 0, Math.cos(th) * R, Math.sin(th) * R, 26], "goalY", 0.35, 1);
    G.group(g0, G.count(), k);
    // dugout (sunken shelter along the line)
    const t0 = 18,
      t1 = 34,
      off = OFF - 2.6;
    const ux = sx * S2,
      uy = S2,
      nx = sx * S2,
      ny = -S2;
    const P = (t: number, o: number) => [ux * t + nx * o, uy * t + ny * o];
    const a = P(t0, off),
      b = P(t1, off),
      c = P(t1, off + 2.4),
      d = P(t0, off + 2.4);
    const dg = G.count();
    const roof = G.add([a[0], a[1], 1.0, b[0], b[1], 1.0, c[0], c[1], 1.0, d[0], d[1], 1.0], "stageTop");
    G.add(vface(a[0], a[1], b[0], b[1], 0, 1.0), "screenIn");
    G.group(dg, G.count(), roof);
  }
  // outfield wall
  for (let i = 0; i < 40; i++) {
    const t0 = PI / 4 + (i * PI) / 2 / 40,
      t1 = PI / 4 + ((i + 1) * PI) / 2 / 40;
    G.add(vface(Math.cos(t0) * fenceR(t0), Math.sin(t0) * fenceR(t0), Math.cos(t1) * fenceR(t1), Math.sin(t1) * fenceR(t1), 0, 2.6), "fascia");
  }
  // batter's eye + scoreboard
  const be = fenceR(PI / 2) + 2;
  G.add(vface(-10, be, 10, be, 0, 9), "turfDark");
  const sbTh = 0.33 * PI,
    sbR = 160;
  const sx0 = Math.cos(sbTh) * sbR,
    sy0 = Math.sin(sbTh) * sbR;
  const tx = -Math.sin(sbTh),
    ty = Math.cos(sbTh);
  board(G, sx0 - tx * 17, sy0 - ty * 17, sx0 + tx * 17, sy0 + ty * 17, 14, 30, -Math.cos(sbTh), -Math.sin(sbTh));

  /* ── seating ── */
  const lowerT: BowlTier = { d0: 0.6, rows: cfg.lower.rows, rd: 0.85, rise: 0.4, z0: 0.9, n: cfg.lower.n, start: cfg.lower.start ?? 100, ids: cfg.lower.ids, level: "Field Level", pitch: 1.05, upper: false, frontZ: 0 };
  const lowD = lowerT.d0 + lowerT.rows * lowerT.rd,
    lowZ = lowerT.z0 + lowerT.rows * lowerT.rise;
  const clubT: BowlTier = { d0: lowD + 1.8, rows: cfg.club.rows, rd: 0.95, rise: 0.55, z0: lowZ + 4.2, n: cfg.club.n, start: cfg.club.start ?? 200, ids: cfg.club.ids, level: "Club Level", pitch: 1.12, upper: true, frontZ: lowZ + 2.4, fascia: "suite", ribbon: true, span: [0.16, 0.84] };
  const clubD = clubT.d0 + clubT.rows * clubT.rd,
    clubZ = clubT.z0 + clubT.rows * clubT.rise;
  const upperT: BowlTier = { d0: clubD + 1.0, rows: cfg.upper.rows, rd: 0.9, rise: 0.62, z0: clubZ + 6.2, n: cfg.upper.n, start: cfg.upper.start ?? 400, ids: cfg.upper.ids, level: "Upper Deck", pitch: 1.05, upper: true, frontZ: clubZ + 4.2, span: [0.08, 0.92] };
  buildBowl(
    G,
    seats,
    sections,
    path,
    lowerT,
    (x, y, _u, row) => (y < 0 && Math.abs(x) < 14 && row < 9 ? 0 : y < 32 ? 1 : 2),
    () => false,
  );
  buildBowl(G, seats, sections, path, clubT, () => 3, () => false);
  buildBowl(G, seats, sections, path, upperT, () => 4, () => false);
  // suite glass band
  const Lc = path.lens(clubD).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 48; i++) {
    const s0 = Lc * (0.16 + (0.68 * i) / 48),
      s1 = Lc * (0.16 + (0.68 * (i + 1)) / 48);
    const p = path.at(clubD + 0.3, s0),
      q = path.at(clubD + 0.3, s1);
    G.add([p[0], p[1], clubZ + 1.0, q[0], q[1], clubZ + 1.0, q[0], q[1], clubZ + 4.2, p[0], p[1], clubZ + 4.2], "suite:0.9");
  }
  // outfield reserved (left + right field, facing home plate)
  const of = (lc: LevelCfg, a0: number, a1: number, level: string) => {
    const p = segPath([{ t: "arc", cx: 0, cy: 0, r: 126, a0, a1 }]);
    const T: BowlTier = { d0: 0, rows: lc.rows, rd: 0.85, rise: 0.5, z0: 3.2, n: lc.n, start: lc.start, ids: lc.ids, level, pitch: 1.05, upper: false, frontZ: 0, fascia: "fascia" };
    buildBowl(G, seats, sections, p, T, () => 5, () => false);
  };
  of(cfg.rightField, 0.27 * PI, 0.43 * PI, "Right Field");
  of(cfg.leftField, 0.57 * PI, 0.73 * PI, "Left Field");

  return { look: [0, 26, 0], R: 108, yaw: 0, pitch: 0.82, T: [0, 50, 0], tiers: BASEBALL_TIERS, focus: "the infield" };
}
