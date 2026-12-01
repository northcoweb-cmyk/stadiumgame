/* Indoor arena: one building, several floor configurations
   (hockey rink, basketball court, end-stage concert, wrestling ring, music hall).
   The hockey and wrestling floors are the original component's "ice" and "arena"
   builds, re-homed into a shared, configurable bowl. */

import { BowlTier, GB, PI, SeatT, SectionT, TierDef, board, box, buildBowl, circ, floorBlock, gaZone, rect, rrAt, rrPath, shadeOf, vface, addSeat } from "../core";

export type LevelCfg = { n: number; start?: number; rows: number; ids?: string[] };
export type ArenaCfg = {
  variant: "hockey" | "basketball" | "concert" | "wrestling" | "hall";
  /** bowl half-length / half-width / corner radius of the seating front (m) */
  A?: number;
  B?: number;
  r?: number;
  lower: LevelCfg;
  club?: LevelCfg;
  upper?: LevelCfg;
  gaCapacity?: number;
  /** center-hung video board */
  centerHung?: boolean;
};

export const ARENA_TIERS: { [k: string]: TierDef[] } = {
  hockey: [
    { name: "Glass Seats", category: "vip", base: 289 },
    { name: "Lower Center Ice", category: "premium", base: 189 },
    { name: "Lower Sideline", category: "standard", base: 132 },
    { name: "Lower End", category: "standard", base: 96 },
    { name: "Club Level", category: "club", base: 165 },
    { name: "Upper Level", category: "standard", base: 58 },
  ],
  basketball: [
    { name: "Courtside", category: "vip", base: 650 },
    { name: "Lower Center", category: "premium", base: 210 },
    { name: "Lower Sideline", category: "standard", base: 128 },
    { name: "Lower Baseline", category: "standard", base: 88 },
    { name: "Club Level", category: "club", base: 155 },
    { name: "Upper Level", category: "standard", base: 42 },
  ],
  concert: [
    { name: "VIP Floor", category: "vip", base: 325 },
    { name: "Reserved Floor", category: "floor", base: 179 },
    { name: "GA Pit", category: "ga", base: 149 },
    { name: "Lower Side", category: "premium", base: 135 },
    { name: "Lower Rear", category: "standard", base: 99 },
    { name: "Upper Level", category: "standard", base: 65 },
  ],
  wrestling: [
    { name: "Ringside", category: "vip", base: 349 },
    { name: "Floor", category: "floor", base: 189 },
    { name: "Lower Sideline", category: "premium", base: 119 },
    { name: "Lower End", category: "standard", base: 85 },
    { name: "Club Level", category: "club", base: 110 },
    { name: "Upper Level", category: "standard", base: 49 },
  ],
  hall: [
    { name: "GA Floor", category: "ga", base: 89 },
    { name: "Balcony Front", category: "premium", base: 129 },
    { name: "Balcony", category: "standard", base: 99 },
    { name: "Upper Balcony", category: "standard", base: 75 },
  ],
};

export function buildArena(G: GB, seats: SeatT[], sections: SectionT[], cfg: ArenaCfg) {
  const v = cfg.variant;
  const hall = v === "hall";
  const A = cfg.A ?? (hall ? 21 : 30),
    B = cfg.B ?? (hall ? 15 : 15),
    r = cfg.r ?? (hall ? 4 : 8.5);
  const path = rrPath(A, B, r);
  const rrPoly = (d: number, z: number, n = 96) => {
    const L = 4 * (A - r) + 4 * (B - r) + 2 * PI * (r + d);
    const o = [] as number[];
    for (let i = 0; i < n; i++) {
      const p = rrAt(A, B, r, d, (i * L) / n);
      o.push(p[0], p[1], z);
    }
    return o;
  };
  const line = (pts: number[], tok: string, w: number, lay = 0) => G.add(pts, tok, 3, lay, -1, w);
  G.add(rrPoly(34, 0), "ground", 0, 0);
  G.add(rrPoly(1.7, 0), "floorA", 0, 0);

  let skip = (_x: number, _y: number) => false;
  let look = [0, 0, 0];
  const stageEnd = v === "concert" || v === "hall";

  if (v === "hockey") {
    /* ── original ice build ── */
    const RA = 30,
      RB = 15,
      Rr = 8.5;
    const rp = (d: number) => {
      const L = 4 * (RA - Rr) + 4 * (RB - Rr) + 2 * PI * (Rr + d);
      const o = [] as number[];
      for (let i = 0; i < 96; i++) {
        const p = rrAt(RA, RB, Rr, d, (i * L) / 96);
        o.push(p[0], p[1], 0);
      }
      return o;
    };
    G.add(rp(0), "ice", 0, 0);
    G.add(rect(-0.16, -15, 0.16, 15, 0), "iceR", 0, 0);
    for (const sx of [-1, 1]) {
      G.add(rect(sx * 7.6 - 0.16, -15, sx * 7.6 + 0.16, 15, 0), "iceB", 0, 0);
      line([sx * 26.6, -13.2, 0, sx * 26.6, 13.2, 0], "iceR", 0.06);
      G.add(circ(sx * 26.6, 0, 1.83, 0, 16, sx > 0 ? PI / 2 : -PI / 2, sx > 0 ? 1.5 * PI : PI / 2), "iceB:1.5", 0, 0);
      for (const sy of [-1, 1]) {
        line(circ(sx * 20.1, sy * 6.7, 4.57, 0, 40), "iceR", 0.06);
        G.add(circ(sx * 20.1, sy * 6.7, 0.3, 0, 10), "iceR", 0, 0);
      }
    }
    line(circ(0, 0, 4.57, 0, 44), "iceB", 0.07);
    const L = 4 * (RA - Rr) + 4 * (RB - Rr) + 2 * PI * Rr;
    const N = 72;
    for (let i = 0; i < N; i++) {
      const p = rrAt(RA, RB, Rr, 0, (i * L) / N),
        q = rrAt(RA, RB, Rr, 0, ((i + 1) * L) / N);
      const g0 = G.count();
      const k = G.add(vface(p[0], p[1], q[0], q[1], 0, 1.1), "board:" + shadeOf(-p[2], -p[3]));
      line([p[0], p[1], 1.12, q[0], q[1], 1.12], "rail", 0.12, 1);
      G.add(vface(p[0], p[1], q[0], q[1], 1.12, 2.3), "glass");
      G.group(g0, G.count(), k);
    }
    for (const sx of [-1, 1]) {
      const gx = sx * 26.6,
        gb = gx + sx * 1.1;
      const g0 = G.count();
      const n = G.add([gx, -0.92, 1.22, gx, 0.92, 1.22, gb, 0.92, 0.6, gb, -0.92, 0.6], "net");
      line([gx, -0.92, 0, gx, -0.92, 1.22, gx, 0.92, 1.22, gx, 0.92, 0], "iceR", 0.1, 1);
      G.group(g0, G.count(), n);
    }
    // benches / penalty boxes
    for (const sx of [-1, 1]) box(G, sx * 3 - 4, -RB - 2.2, sx * 3 + 4, -RB - 0.3, 0, 0.9, "barricade");
  } else if (v === "basketball") {
    const hx = 14.325,
      hy = 7.62;
    G.add(rect(-hx - 2, -hy - 2, hx + 2, hy + 2, 0), "courtB", 0, 0);
    G.add(rect(-hx, -hy, hx, hy, 0), "court", 0, 0);
    for (let i = 0; i < 12; i++) if (i % 2) G.add(rect(-hx, -hy + (i * 2 * hy) / 12, hx, -hy + ((i + 1) * 2 * hy) / 12, 0), "courtB:1.04", 0, 0);
    const W = 0.07;
    line([-hx, -hy, 0, hx, -hy, 0, hx, hy, 0, -hx, hy, 0, -hx, -hy, 0], "pline", W);
    line([0, -hy, 0, 0, hy, 0], "pline", W);
    line(circ(0, 0, 1.83, 0, 36), "pline", W);
    for (const sx of [-1, 1]) {
      const bx = sx * (hx - 1.575);
      G.add(rect(Math.min(sx * hx, sx * (hx - 5.79)), -2.44, Math.max(sx * hx, sx * (hx - 5.79)), 2.44, 0), "paint", 0, 0);
      line([sx * hx, -2.44, 0, sx * (hx - 5.79), -2.44, 0, sx * (hx - 5.79), 2.44, 0, sx * hx, 2.44, 0], "pline", W);
      line(circ(sx * (hx - 5.79), 0, 1.83, 0, 28, sx > 0 ? PI / 2 : -PI / 2, sx > 0 ? 1.5 * PI : PI / 2), "pline", W);
      // three-point line: corner straights + arc
      const a = Math.asin(6.71 / 7.24);
      line([sx * hx, -6.71, 0, bx - sx * 0, -6.71, 0], "pline", W);
      line([sx * hx, 6.71, 0, bx, 6.71, 0], "pline", W);
      line(sx > 0 ? circ(bx, 0, 7.24, 0, 40, PI - a, PI + a) : circ(bx, 0, 7.24, 0, 40, -a, a), "pline", W);
      // hoop
      const g0 = G.count();
      const bb = sx * (hx - 1.22);
      const k = G.add(vface(bb, -0.915, bb, 0.915, 2.9, 3.95), "glass");
      line([bb, -0.915, 2.9, bb, 0.915, 2.9, bb, 0.915, 3.95, bb, -0.915, 3.95, bb, -0.915, 2.9], "goal", 0.05, 1);
      line(circ(bx, 0, 0.23, 3.05, 16), "ropeB", 0.04, 1);
      line([sx * (hx + 1.2), 0, 0, sx * (hx + 1.2), 0, 3.6, bb, 0, 3.6], "post", 0.18, 1);
      G.group(g0, G.count(), k);
    }
    // scorer's table
    box(G, -4.2, -hy - 2.0, 4.2, -hy - 1.1, 0, 0.85, "barricade", "stageTop");
    // courtside rows along both sidelines (split by the table on the near side)
    const cs = (id: string, cx: number, cy: number, fy: number, per: number) =>
      floorBlock(G, seats, sections, { id, name: `Courtside ${id}`, level: "Courtside", cx, cy, fx: 0, fy, rows: 2, perRow: per, pitch: 0.62, rowGap: 0.95, tier: () => 0, frontRows: 1 });
    cs("CS1", -9.2, -hy - 2.1, 1, 14);
    cs("CS2", 9.2, -hy - 2.1, 1, 14);
    cs("CS3", -7, hy + 2.1, -1, 22);
    cs("CS4", 7, hy + 2.1, -1, 22);
  } else if (v === "wrestling") {
    /* ── original wrestling build ── */
    G.add(rect(-15.5, -12.6, 15.5, 12.6, 0), "carpet", 0, 0);
    G.add(rect(-4.8, -4.8, 4.8, 4.8, 0), "ringFloor", 0, 0);
    const bz = 1.0,
      bh = 4.8;
    for (const [x1, y1, x2, y2] of [
      [-bh, bh, bh, bh],
      [bh, bh, bh, -bh],
      [bh, -bh, -bh, -bh],
      [-bh, -bh, -bh, -1.7],
      [-bh, 1.7, -bh, bh],
    ]) {
      const nx = Math.sign(x1 + x2),
        ny = Math.sign(y1 + y2);
      G.add(vface(x1, y1, x2, y2, 0, bz), "barricade:" + shadeOf(nx, ny));
    }
    const rs = 3.35,
      rz = 1.15;
    const g0 = G.count();
    for (const [x1, y1, x2, y2, nx, ny] of [
      [-rs, rs, rs, rs, 0, 1],
      [rs, rs, rs, -rs, 1, 0],
      [rs, -rs, -rs, -rs, 0, -1],
      [-rs, -rs, -rs, rs, -1, 0],
    ]) {
      const k = G.add(vface(x1, y1, x2, y2, 0, rz), "apronRing:" + shadeOf(nx, ny));
      line([x1, y1, rz * 0.72, x2, y2, rz * 0.72], "ringAcc", 0.09, 1);
      G.group(G.count() - 1, G.count(), k);
    }
    const mat = G.add(rect(-rs, -rs, rs, rs, rz), "mat");
    line([-2.7, -2.7, rz, 2.7, -2.7, rz, 2.7, 2.7, rz, -2.7, 2.7, rz, -2.7, -2.7, rz], "ringAcc", 0.08, 1);
    G.group(g0 + 8, G.count(), mat);
    const pp = 3.05;
    const posts = [
      [pp, pp],
      [-pp, pp],
      [-pp, -pp],
      [pp, -pp],
    ];
    for (let i = 0; i < 4; i++) {
      const [x, y] = posts[i];
      const [x2, y2] = posts[(i + 1) % 4];
      const gg = G.count();
      const k = line([x, y, rz, x, y, rz + 1.45], "post", 0.2, 1);
      [0.45, 0.85, 1.25].forEach((hh, j) => line([x, y, rz + hh, x2, y2, rz + hh], j === 1 ? "ropeB" : "ropeA", 0.06, 1));
      G.group(gg, G.count(), k);
    }
    const sx0 = -(A - 1.5);
    const rg = G.count();
    const rampTop = G.add(rect(sx0 + 4.5, -1.5, -4.9, 1.5, 0.95), "rampTop");
    G.add(vface(sx0 + 4.5, 1.5, -4.9, 1.5, 0, 0.95), "ramp:0.7");
    G.add(vface(-4.9, -1.5, sx0 + 4.5, -1.5, 0, 0.95), "ramp:0.85");
    line([sx0 + 4.5, 1.5, 0.97, -4.9, 1.5, 0.97], "ringAcc", 0.08, 1);
    line([sx0 + 4.5, -1.5, 0.97, -4.9, -1.5, 0.97], "ringAcc", 0.08, 1);
    G.group(rg, G.count(), rampTop);
    stage(G, sx0, sx0 + 4.5, 7.5, 1.6);
    const tg = G.count();
    const tk = line([-5, -5, 12, 5, -5, 12, 5, 5, 12, -5, 5, 12, -5, -5, 12], "truss", 0.35, 1);
    G.group(tg, G.count(), tk);
    const floorSecs: { id: string; side: number; half: number }[] = [
      { id: "F1", side: 0, half: 0 },
      { id: "F2", side: 1, half: 0 },
      { id: "F3", side: 2, half: 0 },
      { id: "F4", side: 3, half: 1 },
      { id: "F5", side: 3, half: -1 },
    ];
    for (const F of floorSecs) {
      const secIdx = sections.length;
      const ox = [0, 1, 0, -1][F.side],
        oy = [1, 0, -1, 0][F.side];
      const S: SectionT = { id: F.id, name: `Floor ${F.id}`, level: "Floor", tier: 0, lx: ox * 8.5, ly: oy * 8.5 + F.half * 7, lz: 1.6, ox, oy, start: seats.length, end: 0, rows: [], q: 0, ideal: 0 };
      S.q = F.side === 3 ? 6 : 0;
      for (let k = 0; k < 8; k++) {
        const hh = 5.3 + k * 0.92;
        const rowStart = seats.length;
        let num = 1;
        for (let t = -(hh - 1.1); t <= hh - 1.1 + 1e-6; t += 0.74) {
          if (F.side === 3 && (F.half > 0 ? t < 2.0 : t > -2.0)) continue;
          const tt = F.side === 0 || F.side === 3 ? t : -t;
          const x = F.side === 0 || F.side === 2 ? tt : ox * hh;
          const y = F.side === 0 || F.side === 2 ? oy * hh : tt;
          const tier = k < 3 ? 0 : 1;
          const [b, c] = addSeat(G, seats, { x, y, z: 0, ox, oy, sec: secIdx, row: String.fromCharCode(65 + k), ri: k, num: num++, tier, front: k === 0 });
          G.group(b, c + 1, c);
        }
        S.rows.push([rowStart, seats.length]);
      }
      S.end = seats.length;
      sections.push(S);
    }
    skip = (x, y) => x < -(A - 1) && Math.abs(y) < B - r + 0.5;
    look = [0, 0, 1.4];
  } else if (stageEnd) {
    /* ── end-stage concert / music hall ── */
    const sx0 = -(A - 0.5),
      depth = hall ? 7 : 8.5,
      half = hall ? 8 : 9.5;
    G.add(rect(sx0, -B + 0.5, A - 0.5, B - 0.5, 0), "pitArea", 0, 0);
    stage(G, sx0, sx0 + depth, half, hall ? 1.4 : 1.9);
    // speaker hangs + lighting truss
    for (const sy of [-1, 1]) {
      const gg = G.count();
      const k = box(G, sx0 + depth - 1.2, sy * (half + 0.6) - 0.6, sx0 + depth, sy * (half + 0.6) + 0.6, 6, 11, "truss");
      G.group(gg, G.count(), k);
    }
    const tg = G.count();
    const tk = line([sx0 + 1, -half, 13, sx0 + depth + 3, -half, 13, sx0 + depth + 3, half, 13, sx0 + 1, half, 13, sx0 + 1, -half, 13], "truss", 0.3, 1);
    for (let i = -3; i <= 3; i++) line([sx0 + depth + 3, i * (half / 3.5), 13, sx0 + depth + 3, i * (half / 3.5), 12.2], "led", 0.25, 1);
    G.group(tg, G.count(), tk);
    // front-of-house mix position
    box(G, 10, -2.5, 14, 2.5, 0, 1.1, "barricade", "stageTop");
    const fx0 = sx0 + depth + 1.2;
    line([fx0, -half - 2, 0.02, fx0, half + 2, 0.02], "ringAcc", 0.15);
    if (hall) {
      gaZone(G, seats, sections, { id: "GA", name: "General Admission Floor", level: "Floor", poly: [fx0, -B + 1, A - 1.5, -B + 1, A - 1.5, B - 1, fx0, B - 1], capacity: cfg.gaCapacity ?? 900, tier: 0, fx: -1, fy: 0 });
    } else {
      gaZone(G, seats, sections, { id: "PIT", name: "GA Pit", level: "Floor", poly: [fx0, -half, fx0 + 6.5, -half, fx0 + 6.5, half, fx0, half], capacity: cfg.gaCapacity ?? 450, tier: 2, fx: -1, fy: 0 });
      const rows = 16,
        x0 = fx0 + 8.2 + (rows - 1) * 0.475;
      const fl = (id: string, cy: number, per: number) =>
        floorBlock(G, seats, sections, { id, name: `Floor ${id}`, level: "Floor", cx: x0, cy, fx: -1, fy: 0, rows, perRow: per, pitch: 0.6, rowGap: 0.95, tier: (k) => (k < 4 ? 0 : 1), frontRows: 2 });
      fl("A", -7.6, 10);
      fl("B", 0, 12);
      fl("C", 7.6, 10);
    }
    skip = (x, y) => x < -(A - 4.5) && Math.abs(y) < B - 1;
    look = [sx0 + depth * 0.5, 0, 4];
  }

  // video board
  if (cfg.centerHung !== false && !stageEnd && v !== "wrestling") {
    const s = 3.2,
      z0 = 23,
      z1 = 26.5;
    const g0 = G.count();
    const k = G.add(vface(-s, -s * 0.7, s, -s * 0.7, z0, z1), "screen");
    G.add(vface(s, -s * 0.7, s, s * 0.7, z0, z1), "screen:0.8");
    G.add(vface(s, s * 0.7, -s, s * 0.7, z0, z1), "screen");
    G.add(vface(-s, s * 0.7, -s, -s * 0.7, z0, z1), "screen:0.8");
    G.add(vface(-s * 0.8, -s * 0.55, s * 0.8, -s * 0.55, z0 - 1.6, z0), "screenIn");
    G.add(vface(-s * 0.8, s * 0.55, s * 0.8, s * 0.55, z0 - 1.6, z0), "screenIn");
    G.group(g0, G.count(), k);
  }

  /* ── seating bowl ── */
  const isFloorTierLayout = v === "concert";
  const lowRows = cfg.lower.rows,
    lowRd = 0.85,
    lowRise = hall ? 0.4 : 0.48;
  const lowZ0 = hall ? 4.6 : 1.5;
  const lower: BowlTier = {
    d0: hall ? 0.2 : 1.8,
    rows: lowRows,
    rd: lowRd,
    rise: lowRise,
    z0: lowZ0,
    n: cfg.lower.n,
    start: cfg.lower.start ?? 100,
    ids: cfg.lower.ids,
    level: hall ? "Balcony" : "Lower Level",
    pitch: 1.0,
    upper: hall,
    frontZ: hall ? 3.6 : 0,
    ribbon: hall,
  };
  const tierLower = (x: number, y: number, _u: boolean, row: number) => {
    const long = Math.abs(y) >= B - 0.5;
    if (hall) return long || x > 0 ? 1 : 2;
    if (v === "hockey") return long && Math.abs(x) < 12 ? (row < 2 ? 0 : 1) : long ? 2 : 3;
    if (v === "basketball") return long && Math.abs(x) < 12 ? 1 : long ? 2 : 3;
    if (v === "wrestling") return long ? 2 : 3;
    // concert: lower side vs rear
    return x < 8 ? 3 : 4;
  };
  buildBowl(G, seats, sections, path, lower, tierLower, skip);
  let dEnd = lower.d0 + lowRows * lowRd,
    zEnd = lowZ0 + lowRows * lowRise;
  if (cfg.club) {
    const club: BowlTier = {
      d0: dEnd + 1.6,
      rows: cfg.club.rows,
      rd: 0.9,
      rise: 0.55,
      z0: zEnd + 3.2,
      n: cfg.club.n,
      start: cfg.club.start ?? 200,
      ids: cfg.club.ids,
      level: "Club Level",
      pitch: 1.05,
      upper: true,
      frontZ: zEnd + 1.6,
      fascia: "suite",
      ribbon: true,
    };
    const tierClub = () => (v === "concert" ? 3 : 4);
    buildBowl(G, seats, sections, path, club, tierClub, skip);
    dEnd = club.d0 + club.rows * club.rd;
    zEnd = club.z0 + club.rows * club.rise;
  }
  if (cfg.upper) {
    const up: BowlTier = {
      d0: dEnd + (hall ? 0.6 : 2.2),
      rows: cfg.upper.rows,
      rd: 0.9,
      rise: hall ? 0.55 : 0.64,
      z0: zEnd + (hall ? 2.6 : 3.3),
      n: cfg.upper.n,
      start: cfg.upper.start ?? (cfg.club ? 400 : 200),
      ids: cfg.upper.ids,
      level: hall ? "Upper Balcony" : "Upper Level",
      pitch: 1.0,
      upper: true,
      frontZ: zEnd + (hall ? 1.6 : 1.1),
    };
    const tierUp = () => (hall ? 3 : 5);
    buildBowl(G, seats, sections, path, up, tierUp, skip);
  }

  // corner video boards for halls/concerts (simple side screens)
  if (stageEnd) {
    for (const sy of [-1, 1]) board(G, -(A - 1), sy * (B - 2), -(A - 6), sy * (B - 0.5), 5, 9.5, 1, 0);
  }

  const R = hall ? 36 : 55;
  return { look, R, yaw: stageEnd ? 0.95 : v === "wrestling" ? 0.55 : 0.38, pitch: 0.72, T: stageEnd ? [3, 0, 0] : v === "wrestling" ? [2, 0, 0] : [0, 0, 0], tiers: ARENA_TIERS[v], focus: v === "hockey" ? "center ice" : v === "basketball" ? "center court" : v === "wrestling" ? "the ring" : "the stage" };
}

function stage(G: GB, x0: number, x1: number, half: number, h: number) {
  const sg = G.count();
  const stTop = G.add(rect(x0, -half, x1, half, h), "stageTop");
  G.add(vface(x1, half, x1, -half, 0, h), "stage:0.9");
  G.add(vface(x0, half, x1, half, 0, h), "stage:0.7");
  G.add(vface(x1, -half, x0, -half, 0, h), "stage:0.8");
  G.group(sg, G.count(), stTop);
  const scg = G.count();
  const scr = G.add(vface(x0 + 0.3, half - 0.3, x0 + 0.3, -(half - 0.3), h, h + 8.8), "screenIn");
  G.add(vface(x0 + 0.4, half - 0.9, x0 + 0.4, -(half - 0.9), h + 0.6, h + 8.2), "screen");
  G.add(vface(x0 + 0.45, half - 2.3, x0 + 0.45, -(half - 2.3), h + 1.8, h + 7.0), "screen:1.25");
  G.group(scg, G.count(), scr);
}
