/* ──────────────────────────────────────────────────────────────────────────
   Canvas 2D perspective renderer — the original component's camera +
   painter's-algorithm renderer (bucket depth sort, near-plane clipping,
   seat LOD squares, hit buffer), extended with:
     · per-seat inventory status (available / sold / held by others)
     · general-admission zones (kind 4) coloured by availability
     · VIP / premium seat outlines
   ────────────────────────────────────────────────────────────────────────── */

import { Geo, Pal, PI, VenueModel, mixHex } from "./core";

export const TIER_COLORS = ["#f2c14e", "#b69cff", "#5fa8ff", "#38d5b8", "#a8e05f", "#ff8a5b", "#f472b6"];

export const PAL_DARK: Pal = {
  bg0: "#050505", bg1: "#151515", ground: "#0b0b0c", floorA: "#121214", apron: "#17432a", grassA: "#1d6a39", grassB: "#227a43",
  pline: "rgba(255,255,255,0.82)", tread: "#26272b", riser: "#1a1b1e", wall: "#151618", fascia: "#0d0d0f", led: "#e8e8e8",
  ice: "#d9e6ef", iceR: "#e0525f", iceB: "#3d77d6", board: "#e8ecf1", glass: "rgba(190,220,245,0.14)", rail: "#8d96a6",
  carpet: "#18191c", ringFloor: "#0f1013", mat: "#e6e7ec", apronRing: "#151619", ringAcc: "#d9d9d9", post: "#c5c9d2", ropeA: "#f0f0f3", ropeB: "#e5484d",
  barricade: "#2a2b30", ramp: "#1f2024", rampTop: "#2c2d33", stage: "#19191d", stageTop: "#2a2a2f", screen: "#3b3b46", screenIn: "#0b0b10", truss: "#4a4b52",
  goal: "#f4f4f6", goalY: "#f4d03f", net: "rgba(255,255,255,0.1)", sold: "#2c2d31", soldB: "#232428", held: "#6b5a2a", heldB: "#4d4120", sel: "#ffffff", selB: "#d9d9e3", dim: "#36373c", dimB: "#2d2e32",
  label: "rgba(255,255,255,0.8)", labelBg: "rgba(8,8,10,0.74)", court: "#b98a55", courtB: "#a77a48", paint: "#7a2430", dirt: "#9c6b45", track: "#7d5638", turfDark: "#185c31", endzone: "#13492a",
  suite: "#1d2a33", press: "#202227", roof: "rgba(255,255,255,0.05)", lawn: "#1f5530", gaZone: "#333", pitArea: "#141416", concrete: "#1b1c1f", water: "#0c1a24",
};
export const PAL_LIGHT: Pal = {
  bg0: "#e7e7e3", bg1: "#fbfbf8", ground: "#deded9", floorA: "#d2d2cd", apron: "#5aa46d", grassA: "#4ea365", grassB: "#5ab070",
  pline: "rgba(255,255,255,0.95)", tread: "#e9e9e6", riser: "#cbcbc6", wall: "#bdbdb7", fascia: "#1e1e20", led: "#111111",
  ice: "#f3f8fb", iceR: "#e0525f", iceB: "#3d77d6", board: "#ffffff", glass: "rgba(110,150,185,0.16)", rail: "#8d96a6",
  carpet: "#c8c8c3", ringFloor: "#b9b9b4", mat: "#ffffff", apronRing: "#232325", ringAcc: "#111111", post: "#98a0ad", ropeA: "#ffffff", ropeB: "#e5484d",
  barricade: "#8f8f8a", ramp: "#9b9b96", rampTop: "#b6b6b1", stage: "#3a3a3d", stageTop: "#4b4b4f", screen: "#55555f", screenIn: "#1a1a20", truss: "#7d7d82",
  goal: "#ffffff", goalY: "#e8b923", net: "rgba(255,255,255,0.35)", sold: "#c4c4bf", soldB: "#b3b3ae", held: "#d9c07a", heldB: "#c4aa60", sel: "#0a0a0a", selB: "#2a2a2a", dim: "#d0d0cb", dimB: "#c2c2bd",
  label: "rgba(10,10,10,0.82)", labelBg: "rgba(255,255,255,0.86)", court: "#d9a86c", courtB: "#c99658", paint: "#a63a48", dirt: "#c08a5e", track: "#a8754d", turfDark: "#3f8f55", endzone: "#2f7a47",
  suite: "#7f97a6", press: "#9a9a96", roof: "rgba(0,0,0,0.05)", lawn: "#6fb07c", gaZone: "#bbb", pitArea: "#cfcfca", concrete: "#c9c9c4", water: "#9cc1d6",
};

/* ── camera ────────────────────────────────────────────────────────────── */

export type Cam = { C: number[]; r: number[]; u: number[]; f: number[]; F: number; cx: number; cy: number };
export function lookCam(C: number[], T: number[], F: number, W: number, H: number): Cam {
  let f = [T[0] - C[0], T[1] - C[1], T[2] - C[2]];
  const fl = Math.hypot(f[0], f[1], f[2]) || 1;
  f = [f[0] / fl, f[1] / fl, f[2] / fl];
  let r = [f[1], -f[0], 0];
  const rl = Math.hypot(r[0], r[1]);
  r = rl < 1e-6 ? [1, 0, 0] : [r[0] / rl, r[1] / rl, 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { C, r, u, f, F, cx: W / 2, cy: H / 2 };
}
export type CamState = { T: number[]; yaw: number; pitch: number; D: number };
export function orbitCam(s: CamState, F: number, W: number, H: number) {
  const cp = Math.cos(s.pitch),
    sp = Math.sin(s.pitch);
  const C = [s.T[0] + s.D * cp * Math.sin(s.yaw), s.T[1] - s.D * cp * Math.cos(s.yaw), s.T[2] + s.D * sp];
  return lookCam(C, s.T, F, W, H);
}

export type Buf = { cx: Float32Array; cy: Float32Array; cz: Float32Array; sx: Float32Array; sy: Float32Array; dep: Float32Array; key: Float32Array; ord: Int32Array; cnt: Int32Array };
export function makeBuf(g: Geo): Buf {
  return {
    cx: new Float32Array(g.nv), cy: new Float32Array(g.nv), cz: new Float32Array(g.nv), sx: new Float32Array(g.nv), sy: new Float32Array(g.nv),
    dep: new Float32Array(g.np), key: new Float32Array(g.np), ord: new Int32Array(g.np), cnt: new Int32Array(4097),
  };
}
export type Hit = { x: Float32Array; y: Float32Array; s: Float32Array };
export type SeatPaint = { c: string[]; b: string[]; hi: string[]; hib: string[] };
export function makePaint(): SeatPaint {
  return {
    c: TIER_COLORS.slice(),
    b: TIER_COLORS.map((h) => mixHex(h, "#000000", 0.32)),
    hi: TIER_COLORS.map((h) => mixHex(h, "#ffffff", 0.45)),
    hib: TIER_COLORS.map((h) => mixHex(h, "#ffffff", 0.15)),
  };
}
export type RenderOpts = {
  col: (t: string) => string;
  pal: Pal;
  paint: SeatPaint;
  /** 0 available · 1 sold · 2 held by another buyer */
  status: Uint8Array;
  sel: Uint8Array;
  hoverSeat: number;
  hoverSec: number;
  mask: number;
  hit: Hit | null;
  skip: number;
  near: number;
  /** GA zone fill per section index */
  gaFill?: (sec: number) => string;
  /** seats smaller than this many px render as flat squares (raise while the camera moves) */
  lod?: number;
};

export function renderScene(ctx: CanvasRenderingContext2D, W: number, H: number, cam: Cam, V: VenueModel, buf: Buf, o: RenderOpts) {
  const g = V.geo;
  const { C, r, u, f, F, cx, cy } = cam;
  const vv = g.v;
  for (let i = 0; i < g.nv; i++) {
    const dx = vv[i * 3] - C[0],
      dy = vv[i * 3 + 1] - C[1],
      dz = vv[i * 3 + 2] - C[2];
    const x = dx * r[0] + dy * r[1] + dz * r[2];
    const y = dx * u[0] + dy * u[1] + dz * u[2];
    const z = dx * f[0] + dy * f[1] + dz * f[2];
    buf.cx[i] = x;
    buf.cy[i] = y;
    buf.cz[i] = z;
    if (z > o.near) {
      buf.sx[i] = cx + (x * F) / z;
      buf.sy[i] = cy - (y * F) / z;
    }
  }
  for (let p = 0; p < g.np; p++) {
    const s = g.ps[p],
      n = g.pn[p];
    let z = 0;
    for (let k = 0; k < n; k++) z += buf.cz[s + k];
    buf.dep[p] = z / n;
  }
  if (o.hit) o.hit.s.fill(0);

  const sel = o.sel,
    st = o.status,
    seats = V.seats;
  const seatFill = (si: number, back: boolean) => {
    if (sel[si]) return back ? o.pal.selB : o.pal.sel;
    const s = st[si];
    if (s === 1) return back ? o.pal.soldB : o.pal.sold;
    if (s === 2) return back ? o.pal.heldB : o.pal.held;
    const t = seats[si].tier;
    if (o.mask && !(o.mask & (1 << t))) return back ? o.pal.dimB : o.pal.dim;
    if (si === o.hoverSeat || seats[si].sec === o.hoverSec) return back ? o.paint.hib[t] : o.paint.hi[t];
    return back ? o.paint.b[t] : o.paint.c[t];
  };

  const path = (p: number) => {
    const s = g.ps[p],
      n = g.pn[p];
    let behind = 0,
      offL = 0,
      offR = 0,
      offT = 0,
      offB = 0;
    for (let k = 0; k < n; k++) {
      if (buf.cz[s + k] <= o.near) behind++;
      else {
        const x = buf.sx[s + k],
          y = buf.sy[s + k];
        if (x < -40) offL++;
        if (x > W + 40) offR++;
        if (y < -40) offT++;
        if (y > H + 40) offB++;
      }
    }
    if (behind === n) return false;
    if (!behind && (offL === n || offR === n || offT === n || offB === n)) return false;
    ctx.beginPath();
    if (!behind) {
      ctx.moveTo(buf.sx[s], buf.sy[s]);
      for (let k = 1; k < n; k++) ctx.lineTo(buf.sx[s + k], buf.sy[s + k]);
    } else {
      let first = true;
      const emit = (x: number, y: number, z: number) => {
        const X = cx + (x * F) / z,
          Y = cy - (y * F) / z;
        if (first) {
          ctx.moveTo(X, Y);
          first = false;
        } else ctx.lineTo(X, Y);
      };
      for (let k = 0; k < n; k++) {
        const a = s + k,
          b = s + ((k + 1) % n);
        const za = buf.cz[a],
          zb = buf.cz[b];
        if (za > o.near) emit(buf.cx[a], buf.cy[a], za);
        if (za > o.near !== zb > o.near) {
          const t = (o.near - za) / (zb - za);
          emit(buf.cx[a] + (buf.cx[b] - buf.cx[a]) * t, buf.cy[a] + (buf.cy[b] - buf.cy[a]) * t, o.near + 1e-3);
        }
      }
      if (first) return false;
    }
    return true;
  };

  const drawOne = (p: number) => {
    const k = g.kind[p];
    if (k === 1 || k === 2) {
      const si = g.seat[p];
      if (si === o.skip) return;
      const z = buf.dep[p];
      if (z < o.near + 0.4) return;
      const size = (0.72 * F) / z;
      const lod = o.lod ?? 3.4;
      if (k === 2 && size < lod) return;
      const s = g.ps[p];
      if (k === 1 && size < lod) {
        const x = (buf.sx[s] + buf.sx[s + 1] + buf.sx[s + 2] + buf.sx[s + 3]) / 4;
        const y = (buf.sy[s] + buf.sy[s + 1] + buf.sy[s + 2] + buf.sy[s + 3]) / 4;
        if (x < -10 || y < -10 || x > W + 10 || y > H + 10) return;
        const w = Math.max(1.3, size * 0.92);
        ctx.fillStyle = seatFill(si, false);
        ctx.fillRect(x - w / 2, y - w / 2, w, w);
        if (o.hit) {
          o.hit.x[si] = x;
          o.hit.y[si] = y;
          o.hit.s[si] = size;
        }
        return;
      }
      if (!path(p)) return;
      ctx.fillStyle = seatFill(si, k === 2);
      ctx.fill();
      if (k === 1 && o.hit) {
        o.hit.x[si] = (buf.sx[s] + buf.sx[s + 1] + buf.sx[s + 2] + buf.sx[s + 3]) / 4;
        o.hit.y[si] = (buf.sy[s] + buf.sy[s + 1] + buf.sy[s + 2] + buf.sy[s + 3]) / 4;
        o.hit.s[si] = size;
      }
      return;
    }
    if (k === 3) {
      const s = g.ps[p],
        n = g.pn[p];
      for (let j = 0; j < n; j++) if (buf.cz[s + j] <= o.near) return;
      ctx.beginPath();
      ctx.moveTo(buf.sx[s], buf.sy[s]);
      for (let j = 1; j < n; j++) ctx.lineTo(buf.sx[s + j], buf.sy[s + j]);
      ctx.strokeStyle = o.col(g.tok[p]);
      ctx.lineWidth = Math.max(0.6, Math.min(7, (g.wid[p] * F) / buf.dep[p]));
      ctx.stroke();
      return;
    }
    if (!path(p)) return;
    if (k === 4) {
      ctx.fillStyle = o.gaFill ? o.gaFill(g.seat[p]) : o.col("gaZone");
      ctx.fill();
      ctx.strokeStyle = o.pal.label;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    ctx.fillStyle = o.col(g.tok[p]);
    ctx.fill();
  };

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let p = 0; p < g.np; p++) if (g.layer[p] === 0) drawOne(p);

  let mn = Infinity,
    mx = -Infinity,
    m = 0;
  for (let p = 0; p < g.np; p++) {
    if (g.layer[p] !== 1) continue;
    const d = buf.dep[g.grp[p]];
    buf.key[p] = d;
    if (d < mn) mn = d;
    if (d > mx) mx = d;
    m++;
  }
  if (!m) return;
  const NB = 4096,
    cnt = buf.cnt;
  cnt.fill(0);
  const span = mx - mn + 1e-6;
  for (let p = 0; p < g.np; p++) if (g.layer[p] === 1) cnt[(((mx - buf.key[p]) / span) * (NB - 1)) | 0]++;
  for (let b = 1; b < NB; b++) cnt[b] += cnt[b - 1];
  for (let p = g.np - 1; p >= 0; p--) if (g.layer[p] === 1) buf.ord[--cnt[(((mx - buf.key[p]) / span) * (NB - 1)) | 0]] = p;
  for (let i = 0; i < m; i++) drawOne(buf.ord[i]);
}

/** Eye position for a seat (seated head height, nudged back). */
export function seatEye(V: VenueModel, si: number) {
  const s = V.seats[si];
  if (s.ga) return [s.x, s.y, s.z + 1.65];
  return [s.x - s.ox * 0.05, s.y - s.oy * 0.05, s.z + 1.2];
}

/** Render a first-person view from a seat. yawOff/pitchOff let the viewer look around. */
export function renderSeatView(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  V: VenueModel,
  buf: Buf,
  si: number,
  o: Omit<RenderOpts, "hit" | "skip" | "near" | "hoverSeat" | "hoverSec" | "mask">,
  look: { yaw: number; pitch: number; fov: number } = { yaw: 0, pitch: 0, fov: 1 },
) {
  const eye = seatEye(V, si);
  const T = V.look;
  const dx = T[0] - eye[0],
    dy = T[1] - eye[1],
    dz = T[2] - eye[2];
  const baseYaw = Math.atan2(dy, dx);
  const hd = Math.hypot(dx, dy);
  const basePitch = Math.atan2(dz, hd);
  const yaw = baseYaw + look.yaw,
    pitch = Math.max(-1.3, Math.min(0.9, basePitch + look.pitch));
  const tgt = [eye[0] + Math.cos(yaw) * Math.cos(pitch) * 10, eye[1] + Math.sin(yaw) * Math.cos(pitch) * 10, eye[2] + Math.sin(pitch) * 10];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, o.pal.bg0);
  bg.addColorStop(1, o.pal.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const c = lookCam(eye, tgt, W * 0.62 * look.fov, W, H);
  renderScene(ctx, W, H, c, V, buf, { ...o, hoverSeat: -1, hoverSec: -1, mask: 0, hit: null, skip: si, near: 0.35 });
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.42)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

/** Straight-line distance from seat eye to the focal point, in feet. */
export function seatDistanceFt(V: VenueModel, si: number) {
  const e = seatEye(V, si);
  return Math.hypot(e[0] - V.look[0], e[1] - V.look[1], e[2] - V.look[2]) * V.unitsToFeet;
}

export function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
export { PI };
