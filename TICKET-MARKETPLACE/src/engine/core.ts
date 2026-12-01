/* ──────────────────────────────────────────────────────────────────────────
   Venue geometry core — extracted and generalised from the original
   `venue-ticketing.tsx` component (rounded-rect bowl generator, flat typed
   array scene graph, seat builder). The original rounded-rectangle bowl math
   is preserved verbatim; a generic "segment path" is added so the same bowl
   builder can wrap a baseball infield, a theatre fan or an amphitheatre.
   ────────────────────────────────────────────────────────────────────────── */

export const PI = Math.PI;

/* ── rng (unchanged from original) ─────────────────────────────────────── */

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ── colour helpers (unchanged) ────────────────────────────────────────── */

export type Pal = { [k: string]: string };
export function hexToRgb(h: string) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(h: string, to: string, k: number) {
  const a = hexToRgb(h),
    b = hexToRgb(to);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function makeColorFn(pal: Pal) {
  const cache: { [k: string]: string } = {};
  return (tok: string) => {
    const hit = cache[tok];
    if (hit) return hit;
    const i = tok.indexOf(":");
    const base = pal[i < 0 ? tok : tok.slice(0, i)] || "#ff00ff";
    let out = base;
    if (i >= 0 && base[0] === "#") {
      const sh = parseFloat(tok.slice(i + 1));
      out = sh < 1 ? mixHex(base, "#000000", 1 - sh) : mixHex(base, "#ffffff", sh - 1);
    }
    cache[tok] = out;
    return out;
  };
}

/* ── paths ─────────────────────────────────────────────────────────────── */

/** A centre-line that seating rows are offset from. `d` = outward offset, `s` = arc length at that offset. */
export interface Path {
  closed: boolean;
  lens(d: number): number[];
  at(d: number, s: number): number[]; // [x, y, nx, ny] (n = outward unit normal)
}

/* original rounded-rectangle math */
export function rrLens(A: number, B: number, r: number, d: number) {
  const a = A - r,
    b = B - r,
    q = ((r + d) * PI) / 2;
  return [b, q, 2 * a, q, 2 * b, q, 2 * a, q, b];
}
export function rrAt(A: number, B: number, r: number, d: number, s: number) {
  const a = A - r,
    b = B - r,
    R = r + d,
    q = (R * PI) / 2;
  const L = 4 * a + 4 * b + 4 * q;
  s = ((s % L) + L) % L;
  if (s < b) return [A + d, s, 1, 0];
  s -= b;
  if (s < q) {
    const t = s / R;
    return [a + R * Math.cos(t), b + R * Math.sin(t), Math.cos(t), Math.sin(t)];
  }
  s -= q;
  if (s < 2 * a) return [a - s, B + d, 0, 1];
  s -= 2 * a;
  if (s < q) {
    const t = PI / 2 + s / R;
    return [-a + R * Math.cos(t), b + R * Math.sin(t), Math.cos(t), Math.sin(t)];
  }
  s -= q;
  if (s < 2 * b) return [-(A + d), b - s, -1, 0];
  s -= 2 * b;
  if (s < q) {
    const t = PI + s / R;
    return [-a + R * Math.cos(t), -b + R * Math.sin(t), Math.cos(t), Math.sin(t)];
  }
  s -= q;
  if (s < 2 * a) return [-a + s, -(B + d), 0, -1];
  s -= 2 * a;
  if (s < q) {
    const t = 1.5 * PI + s / R;
    return [a + R * Math.cos(t), -b + R * Math.sin(t), Math.cos(t), Math.sin(t)];
  }
  s -= q;
  return [A + d, -b + s, 1, 0];
}
/** Map an arc-length position between two offsets of the same piecewise path (generalised to N pieces). */
export function mapArc(from: number[], to: number[], x: number) {
  const n = from.length;
  let Lf = 0,
    Lt = 0;
  for (let i = 0; i < n; i++) {
    Lf += from[i];
    Lt += to[i];
  }
  const k = Math.floor(x / Lf);
  let rem = x - k * Lf;
  let acc = k * Lt;
  for (let i = 0; i < n; i++) {
    if (rem <= from[i] || i === n - 1) return acc + (from[i] ? rem / from[i] : 0) * to[i];
    rem -= from[i];
    acc += to[i];
  }
  return acc;
}

export function rrPath(A: number, B: number, r: number): Path {
  return { closed: true, lens: (d) => rrLens(A, B, r, d), at: (d, s) => rrAt(A, B, r, d, s) };
}

/** Tangent-continuous open path made of straight and circular pieces. Normals point "outward" (away from the action). */
export type Seg =
  | { t: "line"; x0: number; y0: number; x1: number; y1: number; nx: number; ny: number }
  | { t: "arc"; cx: number; cy: number; r: number; a0: number; a1: number };

export function segPath(segs: Seg[]): Path {
  const lens = (d: number) => segs.map((g) => (g.t === "line" ? Math.hypot(g.x1 - g.x0, g.y1 - g.y0) : Math.abs(g.a1 - g.a0) * Math.max(0.01, g.r + d)));
  return {
    closed: false,
    lens,
    at(d: number, s: number) {
      const L = lens(d);
      let i = 0;
      s = Math.max(0, s);
      while (i < segs.length - 1 && s > L[i]) {
        s -= L[i];
        i++;
      }
      const g = segs[i];
      const k = L[i] ? Math.min(1, s / L[i]) : 0;
      if (g.t === "line") return [g.x0 + (g.x1 - g.x0) * k + g.nx * d, g.y0 + (g.y1 - g.y0) * k + g.ny * d, g.nx, g.ny];
      const a = g.a0 + (g.a1 - g.a0) * k;
      const R = g.r + d;
      return [g.cx + R * Math.cos(a), g.cy + R * Math.sin(a), Math.cos(a), Math.sin(a)];
    },
  };
}

/* ── scene graph (flat typed arrays, unchanged layout) ─────────────────── */

export type Geo = {
  v: Float32Array;
  nv: number;
  ps: Int32Array;
  pn: Uint8Array;
  tok: string[];
  kind: Uint8Array; // 0 fill · 1 seat cushion · 2 seat back · 3 line · 4 GA zone (seat = section index)
  seat: Int32Array;
  layer: Uint8Array; // 0 ground (in order) · 1 depth-sorted
  grp: Int32Array;
  wid: Float32Array;
  np: number;
};
export type GB = {
  add: (pts: number[], t: string, k?: number, lay?: number, s?: number, w?: number) => number;
  group: (from: number, to: number, key: number) => void;
  count: () => number;
  done: () => Geo;
};

export function geoBuilder(): GB {
  const v = [] as number[],
    ps = [] as number[],
    pn = [] as number[],
    tok = [] as string[],
    kind = [] as number[],
    seat = [] as number[],
    layer = [] as number[],
    grp = [] as number[],
    wid = [] as number[];
  const add = (pts: number[], t: string, k = 0, lay = 1, s = -1, w = 0) => {
    const id = ps.length;
    ps.push(v.length / 3);
    pn.push(pts.length / 3);
    for (let i = 0; i < pts.length; i++) v.push(pts[i]);
    tok.push(t);
    kind.push(k);
    layer.push(lay);
    seat.push(s);
    grp.push(id);
    wid.push(w);
    return id;
  };
  const group = (from: number, to: number, key: number) => {
    for (let i = from; i < to; i++) grp[i] = key;
  };
  const count = () => ps.length;
  const done = (): Geo => ({
    v: new Float32Array(v),
    nv: v.length / 3,
    ps: new Int32Array(ps),
    pn: new Uint8Array(pn),
    tok,
    kind: new Uint8Array(kind),
    seat: new Int32Array(seat),
    layer: new Uint8Array(layer),
    grp: new Int32Array(grp),
    wid: new Float32Array(wid),
    np: ps.length,
  });
  return { add, group, count, done };
}

export const vface = (x1: number, y1: number, x2: number, y2: number, z0: number, z1: number) => [x1, y1, z0, x2, y2, z0, x2, y2, z1, x1, y1, z1];
export const rect = (x0: number, y0: number, x1: number, y1: number, z: number) => [x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z];
export const circ = (cx: number, cy: number, R: number, z: number, n = 40, a0 = 0, a1 = 2 * PI) => {
  const o = [] as number[];
  for (let i = 0; i <= n; i++) {
    const t = a0 + ((a1 - a0) * i) / n;
    o.push(cx + Math.cos(t) * R, cy + Math.sin(t) * R, z);
  }
  return o;
};
export const shadeOf = (nx: number, ny: number) => Math.max(0.55, Math.min(1, 0.78 - ny * 0.18 - nx * 0.08)).toFixed(2);

/** Axis-aligned box: 4 shaded walls + top, grouped for depth sorting. */
export function box(G: GB, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, tok: string, top?: string) {
  const g0 = G.count();
  const k = G.add(rect(x0, y0, x1, y1, z1), (top || tok) + ":1.08");
  G.add(vface(x0, y1, x1, y1, z0, z1), tok + ":" + shadeOf(0, 1));
  G.add(vface(x1, y1, x1, y0, z0, z1), tok + ":" + shadeOf(1, 0));
  G.add(vface(x1, y0, x0, y0, z0, z1), tok + ":" + shadeOf(0, -1));
  G.add(vface(x0, y0, x0, y1, z0, z1), tok + ":" + shadeOf(-1, 0));
  G.group(g0, G.count(), k);
  return k;
}

/* ── venue model types ─────────────────────────────────────────────────── */

export type SeatT = {
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  sec: number;
  row: string;
  ri: number;
  num: number;
  tier: number;
  front: boolean;
  /** general-admission slot: no physical chair geometry */
  ga?: boolean;
};
export type SectionT = {
  id: string;
  /** human label, e.g. "Section 101" or "Orchestra Center" */
  name: string;
  level: string;
  tier: number;
  lx: number;
  ly: number;
  lz: number;
  ox: number;
  oy: number;
  start: number;
  end: number;
  rows: number[][];
  q: number;
  ideal: number;
  ga?: boolean;
  /** ground polygon (x,y pairs) for GA hit-testing */
  poly?: number[];
};
export type TierCategory = "vip" | "premium" | "club" | "floor" | "ga" | "standard";
export type TierDef = { name: string; category: TierCategory; base: number };

export type VenueModel = {
  key: string;
  kind: string;
  geo: Geo;
  seats: SeatT[];
  sections: SectionT[];
  tiers: TierDef[];
  R: number;
  look: number[];
  yaw: number;
  pitch: number;
  T: number[];
  /** what the seats face (field, rink, stage…) */
  focusLabel: string;
  /** metres → feet when reporting distances */
  unitsToFeet: number;
};

/* ── seats + bowls ─────────────────────────────────────────────────────── */

export function addSeat(G: GB, seats: SeatT[], s: SeatT) {
  const i = seats.length;
  seats.push(s);
  const ix = -s.ox,
    iy = -s.oy,
    tx = -iy,
    ty = ix;
  const w = 0.34,
    dpt = 0.27,
    zc = s.z + 0.42,
    zt = s.z + 0.98;
  const bx = s.x - ix * dpt,
    by = s.y - iy * dpt;
  const back = G.add([bx - tx * w, by - ty * w, zc, bx + tx * w, by + ty * w, zc, bx + tx * w - ix * 0.09, by + ty * w - iy * 0.09, zt, bx - tx * w - ix * 0.09, by - ty * w - iy * 0.09, zt], "", 2, 1, i);
  const cush = G.add([s.x - tx * w + ix * dpt, s.y - ty * w + iy * dpt, zc, s.x + tx * w + ix * dpt, s.y + ty * w + iy * dpt, zc, bx + tx * w, by + ty * w, zc, bx - tx * w, by - ty * w, zc], "", 1, 1, i);
  return [back, cush];
}

export type BowlTier = {
  d0: number;
  rows: number;
  rd: number;
  rise: number;
  z0: number;
  /** number of sections */
  n: number;
  /** first section number, or explicit ids */
  start?: number;
  ids?: string[];
  names?: string[];
  level: string;
  pitch: number;
  upper: boolean;
  frontZ: number;
  /** front-of-level fascia token (defaults: wall/fascia) */
  fascia?: string;
  /** LED ribbon on the front edge */
  ribbon?: boolean;
  /** sections numbered in reverse direction */
  reverse?: boolean;
  /** optional fraction [from,to] of the path to use (open paths) */
  span?: [number, number];
};

export function buildBowl(
  G: GB,
  seats: SeatT[],
  sections: SectionT[],
  path: Path,
  T: BowlTier,
  tierOf: (x: number, y: number, upper: boolean, row: number) => number,
  skip: (x: number, y: number) => boolean,
) {
  const base = path.lens(0);
  const L0 = base.reduce((a, b) => a + b, 0);
  const sOf = (u: number, d: number) => mapArc(base, path.lens(d), u);
  const uOf = (s: number, d: number) => mapArc(path.lens(d), base, s);
  const pt = (u: number, d: number) => path.at(d, sOf(u, d));
  const sp0 = (T.span ? T.span[0] : 0) * L0,
    sp1 = (T.span ? T.span[1] : 1) * L0;
  const Ls = sp1 - sp0;
  const h = Ls / (2 * T.n);
  let made = 0;
  for (let i = 0; i < T.n; i++) {
    const c = path.closed && !T.span ? (i * L0) / T.n : sp0 + ((i + 0.5) * Ls) / T.n;
    const mid = path.at(0, c);
    if (skip(mid[0], mid[1])) continue;
    const tierMid = tierOf(mid[0], mid[1], T.upper, 0);
    const secIdx = sections.length;
    const ordinal = T.reverse ? T.n - 1 - i : i;
    const id = T.ids ? T.ids[ordinal] : String((T.start ?? 100) + ordinal + 1);
    const S: SectionT = {
      id,
      name: T.names ? T.names[ordinal] : `Section ${id}`,
      level: T.level,
      tier: tierMid,
      lx: 0,
      ly: 0,
      lz: 0,
      ox: mid[2],
      oy: mid[3],
      start: seats.length,
      end: 0,
      rows: [],
      q: 0,
      ideal: T.upper ? 1 : 3,
    };
    const ang = Math.abs(Math.atan2(mid[0], Math.abs(mid[1]))) / (PI / 2);
    S.q = tierMid * 10 + ang * 4;
    for (let k = 0; k < T.rows; k++) {
      const d = T.d0 + k * T.rd;
      const z = T.z0 + k * T.rise;
      const s0 = sOf(c - h, d),
        s1 = sOf(c + h, d);
      const usable = s1 - s0 - 1.3;
      const cnt = Math.max(0, Math.floor(usable / T.pitch) + 1);
      const first = (s0 + s1) / 2 - ((cnt - 1) * T.pitch) / 2;
      const rowSeats = [] as { s: SeatT; u: number }[];
      const rowL = rowLabel(k);
      for (let j = 0; j < cnt; j++) {
        const s = first + j * T.pitch;
        const p = path.at(d, s);
        const tier = tierOf(mid[0], mid[1], T.upper, k);
        rowSeats.push({ s: { x: p[0], y: p[1], z, ox: p[2], oy: p[3], sec: secIdx, row: rowL, ri: k, num: j + 1, tier, front: k < 2 && !T.upper }, u: uOf(s, d) });
      }
      const rowStart = seats.length;
      const nCh = Math.max(1, Math.ceil((s1 - s0) / 3.4));
      let si = 0;
      for (let q = 0; q < nCh; q++) {
        const ua = c - h + (q * 2 * h) / nCh - 0.04,
          ub = c - h + ((q + 1) * 2 * h) / nCh + 0.04;
        const g0 = G.count();
        const i0 = pt(ua, d - T.rd / 2),
          i1 = pt(ub, d - T.rd / 2),
          o0 = pt(ua, d + T.rd / 2),
          o1 = pt(ub, d + T.rd / 2);
        const nx = (i0[2] + i1[2]) / 2,
          ny = (i0[3] + i1[3]) / 2;
        if (k === T.rows - 1) G.add(vface(o0[0], o0[1], o1[0], o1[1], z, z + 1.4), "wall:" + shadeOf(-nx, -ny));
        const zb = k === 0 ? T.frontZ : z - T.rise;
        G.add(vface(i0[0], i0[1], i1[0], i1[1], zb, z), (k === 0 ? T.fascia || (T.upper ? "fascia" : "wall") : "riser") + ":" + shadeOf(-nx, -ny));
        const tr = G.add([i0[0], i0[1], z, i1[0], i1[1], z, o1[0], o1[1], z, o0[0], o0[1], z], "tread:" + (k % 2 ? "0.94" : "1"));
        if (k === 0 && (T.ribbon ?? T.upper)) G.add([i0[0] - nx * 0.02, i0[1] - ny * 0.02, z - 0.9, i1[0] - nx * 0.02, i1[1] - ny * 0.02, z - 0.9], "led", 3, 1, -1, 0.35);
        while (si < rowSeats.length && rowSeats[si].u < ub - 0.04) {
          addSeat(G, seats, rowSeats[si].s);
          si++;
        }
        G.group(g0, G.count(), tr);
      }
      while (si < rowSeats.length) addSeat(G, seats, rowSeats[si++].s);
      S.rows.push([rowStart, seats.length]);
    }
    S.end = seats.length;
    const lp = pt(c, T.d0 + (T.rows * T.rd) / 2);
    S.lx = lp[0];
    S.ly = lp[1];
    S.lz = T.z0 + (T.rows * T.rise) / 2 + 1;
    if (S.end > S.start) {
      sections.push(S);
      made++;
    }
  }
  return made;
}

/** Row labels: A–Z then AA, BB… (skipping I and O like many venues). */
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export function rowLabel(k: number) {
  if (k < LETTERS.length) return LETTERS[k];
  const c = LETTERS[(k - LETTERS.length) % LETTERS.length];
  return c + c;
}

/** Floor chairs in straight rows facing direction (fx,fy). */
export function floorBlock(
  G: GB,
  seats: SeatT[],
  sections: SectionT[],
  o: { id: string; name: string; level: string; cx: number; cy: number; fx: number; fy: number; rows: number; perRow: number; pitch?: number; rowGap?: number; tier: (row: number) => number; frontRows?: number; z?: number },
) {
  const pitch = o.pitch ?? 0.62,
    rg = o.rowGap ?? 0.95,
    z = o.z ?? 0;
  const secIdx = sections.length;
  // facing direction (fx,fy); "outward" normal is opposite of facing
  const ox = -o.fx,
    oy = -o.fy;
  const tx = -o.fy,
    ty = o.fx;
  const S: SectionT = { id: o.id, name: o.name, level: o.level, tier: o.tier(0), lx: o.cx, ly: o.cy, lz: z + 1.2, ox, oy, start: seats.length, end: 0, rows: [], q: 0, ideal: 0 };
  for (let k = 0; k < o.rows; k++) {
    const rowStart = seats.length;
    const back = k * rg - ((o.rows - 1) * rg) / 2;
    for (let j = 0; j < o.perRow; j++) {
      const lat = (j - (o.perRow - 1) / 2) * pitch;
      const x = o.cx + ox * back + tx * lat,
        y = o.cy + oy * back + ty * lat;
      const [b, c] = addSeat(G, seats, { x, y, z, ox, oy, sec: secIdx, row: rowLabel(k), ri: k, num: j + 1, tier: o.tier(k), front: k < (o.frontRows ?? 1) });
      G.group(b, c + 1, c);
    }
    S.rows.push([rowStart, seats.length]);
  }
  S.end = seats.length;
  S.q = S.tier * 10;
  sections.push(S);
  return S;
}

/** General admission zone: a ground polygon + virtual slots (no chair geometry). */
export function gaZone(
  G: GB,
  seats: SeatT[],
  sections: SectionT[],
  o: { id: string; name: string; level: string; poly: number[]; capacity: number; tier: number; fx: number; fy: number; z?: number },
) {
  const secIdx = sections.length;
  const z = o.z ?? 0;
  const pts: number[] = [];
  for (let i = 0; i < o.poly.length; i += 2) pts.push(o.poly[i], o.poly[i + 1], z + 0.01);
  G.add(pts, "gaZone", 4, 0, secIdx);
  // bounding box for slot positions
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (let i = 0; i < o.poly.length; i += 2) {
    x0 = Math.min(x0, o.poly[i]);
    x1 = Math.max(x1, o.poly[i]);
    y0 = Math.min(y0, o.poly[i + 1]);
    y1 = Math.max(y1, o.poly[i + 1]);
  }
  const S: SectionT = { id: o.id, name: o.name, level: o.level, tier: o.tier, lx: (x0 + x1) / 2, ly: (y0 + y1) / 2, lz: z + 1, ox: -o.fx, oy: -o.fy, start: seats.length, end: 0, rows: [], q: o.tier * 10 + 1, ideal: 0, ga: true, poly: o.poly };
  const r = rng(hashStr(o.id));
  const rowStart = seats.length;
  let n = 0;
  while (n < o.capacity) {
    const x = x0 + r() * (x1 - x0),
      y = y0 + r() * (y1 - y0);
    if (!pointInPoly(x, y, o.poly)) continue;
    n++;
    seats.push({ x, y, z, ox: -o.fx, oy: -o.fy, sec: secIdx, row: "GA", ri: 0, num: n, tier: o.tier, front: false, ga: true });
  }
  S.rows.push([rowStart, seats.length]);
  S.end = seats.length;
  sections.push(S);
  return S;
}

export function pointInPoly(x: number, y: number, p: number[]) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i],
      yi = p[i + 1],
      xj = p[j],
      yj = p[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Big video board: front screen face + housing. */
export function board(G: GB, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, nx: number, ny: number) {
  const g0 = G.count();
  const k = G.add(vface(x0, y0, x1, y1, z0, z1), "screenIn");
  const m = 0.06 * Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / Math.hypot(x1 - x0, y1 - y0),
    uy = (y1 - y0) / Math.hypot(x1 - x0, y1 - y0);
  G.add(vface(x0 + ux * m + nx * 0.05, y0 + uy * m + ny * 0.05, x1 - ux * m + nx * 0.05, y1 - uy * m + ny * 0.05, z0 + (z1 - z0) * 0.1, z1 - (z1 - z0) * 0.1), "screen");
  G.add(vface(x0, y0, x0 - nx * 1.2, y0 - ny * 1.2, z0, z1), "wall:0.7");
  G.add(vface(x1, y1, x1 - nx * 1.2, y1 - ny * 1.2, z0, z1), "wall:0.7");
  G.add([x0, y0, z1, x1, y1, z1, x1 - nx * 1.2, y1 - ny * 1.2, z1, x0 - nx * 1.2, y0 - ny * 1.2, z1], "wall:1.1");
  G.group(g0, G.count(), k);
}
