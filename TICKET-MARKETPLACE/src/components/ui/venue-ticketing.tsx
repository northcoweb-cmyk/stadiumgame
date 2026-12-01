"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { PI, VenueModel, mixHex, makeColorFn, pointInPoly } from "@/engine/core";
import {
  Buf, CamState, Hit, PAL_DARK, PAL_LIGHT, TIER_COLORS, easeInOut, lookCam, makeBuf, makePaint, orbitCam, renderScene, renderSeatView, seatDistanceFt,
} from "@/engine/renderer";

/* ──────────────────────────────────────────────────────────────────────────
   Venue Ticketing — a 3D seat map with every seat selectable.

   Improved version of the original component. The geometry engine, camera
   (orbit / zoom / pan / fly-to-section), canvas renderer, seat-view preview,
   best-available search, hold timer and tier filtering are preserved; the
   hard-coded demo venue ("Meridian Dome") and fictional events are gone —
   the component now renders any VenueModel built from the venue database and
   is driven by an external inventory (status / prices / selection).
   ────────────────────────────────────────────────────────────────────────── */

export type SeatMapEventInfo = { title: string; kicker: string; dateLabel: string; venueName: string; doors?: string | null };

export type VenueTicketingProps = {
  model: VenueModel;
  /** 0 available · 1 sold · 2 held by another buyer */
  status: Uint8Array;
  /** per-seat price in cents */
  prices: Int32Array;
  /** seat indices currently held by this customer */
  selected: number[];
  /** bump to force a redraw after inventory changes */
  version: number;
  event: SeatMapEventInfo;
  holdExpiresAt: number;
  maxTickets?: number;
  /** fees + tax preview for the current selection */
  quote: { subtotal: number; fees: number; tax: number; taxRate: number; total: number };
  onToggleSeat: (i: number) => void;
  onSelectSeats: (ids: number[]) => void;
  onContinue: () => void;
  continueLabel?: string;
  /** simulate other buyers (demo realism) */
  liveSales?: boolean;
  onSimulateSale?: (ids: number[]) => Promise<number[]>;
  onOpenSeatView?: (i: number) => void;
  onCompareSection?: (sec: number) => void;
  /** dollars-with-fees display */
  allIn?: (cents: number) => number;
  disabled?: string | null;
  className?: string;
  style?: React.CSSProperties;
};

const money = (c: number) => "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
function useScope() {
  return "vt" + React.useId().replace(/[^a-zA-Z0-9]/g, "");
}

export function VenueTicketing({
  model: V,
  status,
  prices,
  selected,
  version,
  event: ev,
  holdExpiresAt,
  maxTickets = 8,
  quote,
  onToggleSeat,
  onSelectSeats,
  onContinue,
  continueLabel,
  liveSales = true,
  onSimulateSale,
  onOpenSeatView,
  onCompareSection,
  allIn,
  disabled,
  className,
  style,
}: VenueTicketingProps) {
  const sc = useScope();
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const wrapRef = React.useRef<HTMLDivElement | null>(null);
  const cvRef = React.useRef<HTMLCanvasElement | null>(null);
  const pvRef = React.useRef<HTMLCanvasElement | null>(null);

  const vRef = React.useRef(V);
  vRef.current = V;
  const stRef = React.useRef(status);
  stRef.current = status;
  const selArr = React.useMemo(() => {
    const a = new Uint8Array(V.seats.length);
    for (const i of selected) a[i] = 1;
    return a;
  }, [selected, V]);
  const selRef = React.useRef(selArr);
  selRef.current = selArr;

  const [mask, setMask] = React.useState(0);
  const [qty, setQty] = React.useState(2);
  const [hover, setHover] = React.useState({ seat: -1, sec: -1, x: 0, y: 0 });
  const [dark, setDark] = React.useState(true);
  const [now, setNow] = React.useState(Date.now());
  const [toast, setToast] = React.useState(null as null | { text: string; tone: string; id: number });
  const [viewing, setViewing] = React.useState(() => 40 + Math.floor(Math.random() * 120));
  const [topView, setTopView] = React.useState(false);
  const [jump, setJump] = React.useState("");

  const size = React.useRef({ W: 800, H: 600, dpr: 1, F: 900 });
  const cam = React.useRef({ T: [0, 0, 0], yaw: 0.4, pitch: 0.74, D: 160 } as CamState);
  const tween = React.useRef(null as null | { from: CamState; to: CamState; t0: number; dur: number });
  const dirty = React.useRef(true);
  const hoverRef = React.useRef({ seat: -1, sec: -1 });
  const maskRef = React.useRef(0);
  maskRef.current = mask;
  const flashes = React.useRef([] as { seat: number; t: number }[]);
  const hitRef = React.useRef(null as null | { key: string; h: Hit });
  const bufRef = React.useRef({} as { [k: string]: Buf });
  const pvBufRef = React.useRef({} as { [k: string]: Buf });
  const interacted = React.useRef(false);
  /** true while the user is dragging/pinching — renders a lighter level of detail */
  const moving = React.useRef(false);
  const lastFast = React.useRef(false);

  const say = React.useCallback((text: string, tone = "info") => setToast({ text, tone, id: Date.now() }), []);
  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  /* theme */
  React.useEffect(() => {
    const check = () => {
      const el = rootRef.current;
      setDark(!!(document.documentElement.classList.contains("dark") || (el && el.closest(".dark"))));
    };
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);
  const pal = dark ? PAL_DARK : PAL_LIGHT;
  const paint = React.useMemo(() => makePaint(), []);
  const colFn = React.useMemo(() => makeColorFn(pal), [pal]);

  /* stats per tier / section */
  const stats = React.useMemo(() => {
    const nt = V.tiers.length;
    const avail = new Array(nt).fill(0),
      total = new Array(nt).fill(0),
      minP = new Array(nt).fill(Infinity);
    const secAvail = new Array(V.sections.length).fill(0);
    const secMin = new Array(V.sections.length).fill(Infinity);
    V.seats.forEach((s, i) => {
      total[s.tier]++;
      if (!status[i] || selArr[i]) {
        if (!selArr[i]) {
          avail[s.tier]++;
          secAvail[s.sec]++;
        }
        if (prices[i] < minP[s.tier]) minP[s.tier] = prices[i];
        if (prices[i] < secMin[s.sec]) secMin[s.sec] = prices[i];
      }
    });
    return { avail, total, minP, secAvail, secMin };
  }, [V, status, selArr, prices, version]);
  const statsRef = React.useRef(stats);
  statsRef.current = stats;

  const gaFill = React.useCallback(
    (sec: number) => {
      const S = vRef.current.sections[sec];
      const st = statsRef.current;
      const base = TIER_COLORS[S.tier];
      if (maskRef.current && !(maskRef.current & (1 << S.tier))) return pal.dim;
      if (!st.secAvail[sec]) return pal.sold;
      return mixHex(base, dark ? "#000000" : "#ffffff", hoverRef.current.sec === sec ? 0.05 : 0.35);
    },
    [pal, dark],
  );
  const drawCtx = React.useRef({ pal, paint, colFn, gaFill });
  drawCtx.current = { pal, paint, colFn, gaFill };
  React.useEffect(() => {
    dirty.current = true;
  }, [dark, mask, selected, version, V, status]);

  /* camera helpers */
  const fitCam = React.useCallback((v: VenueModel): CamState => {
    const { W, H, F } = size.current;
    const D = (v.R * F) / Math.min(W * 0.46, H * 0.6);
    return { T: v.T.slice(), yaw: v.yaw, pitch: v.pitch, D };
  }, []);
  const flyTo = React.useCallback((to: CamState, dur = 900) => {
    const from = { ...cam.current, T: cam.current.T.slice() };
    let dy = to.yaw - from.yaw;
    dy = ((((dy + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
    tween.current = { from, to: { ...to, yaw: from.yaw + dy }, t0: performance.now(), dur };
  }, []);

  /* sizing */
  React.useEffect(() => {
    const el = wrapRef.current,
      cv = cvRef.current;
    if (!el || !cv) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(200, r.width),
        H = Math.max(200, r.height);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.width = W + "px";
      cv.style.height = H + "px";
      size.current = { W, H, dpr, F: Math.min(W, H) * 1.25 };
      if (!interacted.current) cam.current = fitCam(vRef.current);
      dirty.current = true;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitCam]);

  /* intro fly-in whenever the model changes */
  React.useEffect(() => {
    const goal = fitCam(V);
    cam.current = { ...goal, yaw: goal.yaw - 0.9, pitch: Math.min(1.35, goal.pitch + 0.35), D: goal.D * 1.35 };
    flyTo(goal, 1300);
    interacted.current = false;
    hoverRef.current = { seat: -1, sec: -1 };
    setMask(0);
    dirty.current = true;
  }, [V, fitCam, flyTo]);

  /* draw */
  const draw = React.useCallback((t: number) => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const v = vRef.current;
    const { W, H, dpr, F } = size.current;
    const { pal: P, paint: PT, colFn: CF, gaFill: GF } = drawCtx.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    bg.addColorStop(0, P.bg1);
    bg.addColorStop(1, P.bg0);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const c = orbitCam(cam.current, F, W, H);
    const buf = bufRef.current[v.key] || (bufRef.current[v.key] = makeBuf(v.geo));
    if (!hitRef.current || hitRef.current.key !== v.key) {
      const n = v.seats.length;
      hitRef.current = { key: v.key, h: { x: new Float32Array(n), y: new Float32Array(n), s: new Float32Array(n) } };
    }
    const hit = hitRef.current.h;
    const sel = selRef.current;
    const fast = !!tween.current || moving.current;
    lastFast.current = fast;
    renderScene(ctx, W, H, c, v, buf, { col: CF, pal: P, paint: PT, status: stRef.current, sel, hoverSeat: hoverRef.current.seat, hoverSec: hoverRef.current.sec, mask: maskRef.current, hit, skip: -1, near: 0.5, gaFill: GF, lod: fast ? 7 : 3.4 });

    const avgSize = (0.72 * F) / cam.current.D;
    const project = (x: number, y: number, z: number) => {
      const dx = x - c.C[0],
        dy = y - c.C[1],
        dz = z - c.C[2];
      const zz = dx * c.f[0] + dy * c.f[1] + dz * c.f[2];
      if (zz < 1) return null;
      return [c.cx + ((dx * c.r[0] + dy * c.r[1] + dz * c.r[2]) * F) / zz, c.cy - ((dx * c.u[0] + dy * c.u[1] + dz * c.u[2]) * F) / zz];
    };
    /* section labels when zoomed out */
    if (avgSize < 7) {
      ctx.font = "600 10px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const placed: number[][] = [];
      v.sections.forEach((S, i) => {
        const p = project(S.lx, S.ly, S.lz);
        if (!p) return;
        const [x, y] = p;
        if (x < 0 || y < 0 || x > W || y > H) return;
        const on = hoverRef.current.sec === i;
        const w = ctx.measureText(S.id).width + 8;
        // skip labels that would collide with one already drawn (keeps the overview legible)
        if (!on && placed.some((r) => Math.abs(r[0] - x) < (r[1] + w) / 2 + 2 && Math.abs(r[2] - y) < 15)) return;
        placed.push([x, w, y]);
        ctx.globalAlpha = on ? 1 : 0.82;
        ctx.fillStyle = on ? "#ffffff" : P.labelBg;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 7, w, 14, 4);
        ctx.fill();
        ctx.fillStyle = on ? "#111" : P.label;
        ctx.fillText(S.id, x, y + 0.5);
      });
      ctx.globalAlpha = 1;
    }
    /* selected markers (GA slots get a marker at the zone centre) */
    let n = 0;
    for (let i = 0; i < v.seats.length; i++) {
      if (!sel[i]) continue;
      n++;
      const seat = v.seats[i];
      let x: number, y: number, s: number;
      if (seat.ga) {
        const p = project(seat.x, seat.y, seat.z);
        if (!p) continue;
        [x, y] = p;
        s = 4;
      } else {
        s = hit.s[i];
        if (!s) continue;
        x = hit.x[i];
        y = hit.y[i];
      }
      const rr = Math.max(3.5, s * 0.55);
      ctx.lineWidth = 2;
      ctx.strokeStyle = TIER_COLORS[seat.tier];
      ctx.beginPath();
      ctx.arc(x, y, rr + 2, 0, 2 * PI);
      ctx.stroke();
      if (s < 9) {
        const py = y - 16;
        ctx.strokeStyle = P.sel;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y - rr - 2);
        ctx.lineTo(x, py + 6);
        ctx.stroke();
        ctx.fillStyle = P.sel;
        ctx.beginPath();
        ctx.arc(x, py, 7, 0, 2 * PI);
        ctx.fill();
        ctx.fillStyle = P.bg0;
        ctx.font = "700 9px ui-sans-serif, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(n), x, py + 0.5);
      }
    }
    /* hover ring */
    const hs = hoverRef.current.seat;
    if (hs >= 0 && hit.s[hs]) {
      ctx.strokeStyle = P.sel;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hit.x[hs], hit.y[hs], Math.max(5, hit.s[hs] * 0.7), 0, 2 * PI);
      ctx.stroke();
    }
    /* live-sale flashes */
    flashes.current = flashes.current.filter((f) => t - f.t < 1400);
    for (const f of flashes.current) {
      const s = hit.s[f.seat];
      if (!s) continue;
      const p = (t - f.t) / 1400;
      ctx.strokeStyle = `rgba(244,63,94,${(1 - p).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hit.x[f.seat], hit.y[f.seat], 3 + p * 18, 0, 2 * PI);
      ctx.stroke();
    }
  }, []);

  /* loop */
  React.useEffect(() => {
    let raf = 0;
    let vis = true;
    const io = new IntersectionObserver((es) => {
      vis = es[0].isIntersecting;
      if (vis) dirty.current = true;
    });
    if (wrapRef.current) io.observe(wrapRef.current);
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (!vis) return;
      const tw = tween.current;
      if (tw) {
        const p = Math.min(1, (t - tw.t0) / tw.dur);
        const e = easeInOut(p);
        const L = (a: number, b: number) => a + (b - a) * e;
        cam.current = { T: [0, 1, 2].map((i) => L(tw.from.T[i], tw.to.T[i])), yaw: L(tw.from.yaw, tw.to.yaw), pitch: L(tw.from.pitch, tw.to.pitch), D: L(tw.from.D, tw.to.D) };
        if (p >= 1) tween.current = null;
        dirty.current = true;
      }
      if (flashes.current.length) dirty.current = true;
      if (lastFast.current && !tween.current && !moving.current) dirty.current = true;
      if (dirty.current) {
        dirty.current = false;
        draw(t);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [draw]);

  /* selection */
  const toggleSeat = (i: number) => {
    if (disabled) {
      say(disabled, "warn");
      return;
    }
    const st = stRef.current[i];
    if (!selRef.current[i] && st === 1) {
      say("That seat is already sold", "warn");
      return;
    }
    if (!selRef.current[i] && st === 2) {
      say("Another buyer is holding that seat", "warn");
      return;
    }
    if (!selRef.current[i] && selected.length >= maxTickets) {
      say(`You can hold up to ${maxTickets} tickets for this event`, "warn");
      return;
    }
    onToggleSeat(i);
  };
  const addGA = (sec: number) => {
    const S = vRef.current.sections[sec];
    for (let i = S.start; i < S.end; i++) {
      if (!stRef.current[i] && !selRef.current[i]) {
        toggleSeat(i);
        return;
      }
    }
    say(`${S.name} is sold out`, "warn");
  };
  const focusSection = (si: number) => {
    const S = vRef.current.sections[si];
    const { F } = size.current;
    interacted.current = true;
    if (S.ga || S.level === "Floor" || S.level === "Courtside") {
      flyTo({ T: [S.lx * 0.85, S.ly * 0.85, 0], yaw: Math.atan2(-S.ox, S.oy), pitch: 0.95, D: S.ga ? 30 : 22 });
      return;
    }
    flyTo({ T: [S.lx * 0.94, S.ly * 0.94, S.lz * 0.5], yaw: Math.atan2(-S.ox, S.oy), pitch: 0.52, D: Math.max(14, Math.min(30, (0.72 * F) / 10.5)) });
  };

  /* hold timer tick */
  React.useEffect(() => {
    if (!holdExpiresAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [holdExpiresAt]);

  /* live sales + viewers (simulated demand) */
  React.useEffect(() => {
    if (!liveSales || !onSimulateSale) return;
    let alive = true;
    let to = 0 as unknown as ReturnType<typeof setTimeout>;
    const run = async () => {
      if (!alive) return;
      const v = vRef.current;
      const R = Math.random;
      const S = v.sections[Math.floor(R() * v.sections.length)];
      const row = S.rows[Math.floor(R() * S.rows.length)];
      if (row && row[1] > row[0]) {
        const len = 1 + Math.floor(R() * 4);
        let i = row[0] + Math.floor(R() * (row[1] - row[0]));
        const pick: number[] = [];
        while (i < row[1] && pick.length < len && !stRef.current[i] && !selRef.current[i]) pick.push(i++);
        if (pick.length) {
          const done = await onSimulateSale(pick);
          for (const s of done) flashes.current.push({ seat: s, t: performance.now() });
        }
      }
      setViewing((x) => Math.max(20, Math.min(320, x + Math.round((R() - 0.47) * 9))));
      to = setTimeout(run, 2600 + R() * 4200);
    };
    to = setTimeout(run, 3500);
    return () => {
      alive = false;
      clearTimeout(to);
    };
  }, [liveSales, onSimulateSale]);

  /* pointer */
  const ptrs = React.useRef({} as { [id: string]: { x: number; y: number } });
  const nPtr = () => Object.keys(ptrs.current).length;
  const ptrVals = () => Object.values(ptrs.current);
  const drag = React.useRef({ moved: 0, pan: false, lastPinch: 0, sx: 0, sy: 0 });

  const groundAt = (x: number, y: number, z = cam.current.T[2]) => {
    const { W, H, F } = size.current;
    const c = orbitCam(cam.current, F, W, H);
    const a = (x - c.cx) / F,
      b = -(y - c.cy) / F;
    const d = [c.f[0] + c.r[0] * a + c.u[0] * b, c.f[1] + c.r[1] * a + c.u[1] * b, c.f[2] + c.r[2] * a + c.u[2] * b];
    if (d[2] > -1e-3) return null;
    const t = (z - c.C[2]) / d[2];
    return [c.C[0] + d[0] * t, c.C[1] + d[1] * t];
  };
  const hitAt = (x: number, y: number) => {
    const h = hitRef.current;
    const v = vRef.current;
    const none = { seat: -1, sec: -1, size: 0 };
    if (!h) return none;
    let best = -1,
      bd = Infinity;
    for (let i = 0; i < v.seats.length; i++) {
      const s = h.h.s[i];
      if (!s) continue;
      const dx = h.h.x[i] - x,
        dy = h.h.y[i] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bd) {
        bd = d2;
        best = i;
      }
    }
    if (best >= 0) {
      const s = h.h.s[best];
      if (s >= 5.5 && bd <= Math.max(s * 0.8, 5) ** 2) return { seat: best, sec: -1, size: s };
      if (s < 5.5 && bd <= 14 * 14) return { seat: -1, sec: v.seats[best].sec, size: s };
    }
    // general-admission zones
    for (let si = 0; si < v.sections.length; si++) {
      const S = v.sections[si];
      if (!S.ga || !S.poly) continue;
      const g = groundAt(x, y, S.lz - 1);
      if (g && pointInPoly(g[0], g[1], S.poly)) return { seat: -1, sec: si, size: 0 };
    }
    return none;
  };
  const setHov = (seat: number, sec: number, x: number, y: number) => {
    if (hoverRef.current.seat !== seat || hoverRef.current.sec !== sec) {
      hoverRef.current = { seat, sec };
      dirty.current = true;
    }
    setHover((h) => (h.seat === seat && h.sec === sec && Math.abs(h.x - x) < 1 && Math.abs(h.y - y) < 1 ? h : { seat, sec, x, y }));
  };
  const local = (e: { clientX: number; clientY: number }) => {
    const r = cvRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const zoomBy = (k: number, x?: number, y?: number) => {
    const v = vRef.current;
    tween.current = null;
    interacted.current = true;
    const s = cam.current;
    const D = Math.max(7, Math.min(v.R * 3.4, s.D * k));
    let T = s.T;
    if (x !== undefined && y !== undefined) {
      const g = groundAt(x, y);
      if (g) {
        const f = 1 - D / s.D;
        T = [s.T[0] + (g[0] - s.T[0]) * f, s.T[1] + (g[1] - s.T[1]) * f, s.T[2]];
      }
    }
    const lim = v.R * 0.9;
    cam.current = { ...s, D, T: [Math.max(-lim, Math.min(lim, T[0])), Math.max(-lim, Math.min(lim, T[1])), T[2]] };
    dirty.current = true;
  };
  const panBy = (dx: number, dy: number) => {
    const s = cam.current,
      v = vRef.current;
    const k = s.D / size.current.F;
    const cy = Math.cos(s.yaw),
      sy = Math.sin(s.yaw);
    const lim = v.R * 0.9;
    const x = s.T[0] - (dx * cy - dy * -sy) * k;
    const y = s.T[1] - (dx * sy + dy * cy) * k;
    cam.current = { ...s, T: [Math.max(-lim, Math.min(lim, x)), Math.max(-lim, Math.min(lim, y)), s.T[2]] };
    dirty.current = true;
  };

  React.useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = local(e);
      zoomBy(Math.exp(e.deltaY * 0.0014), p.x, p.y);
    };
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => cv.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = local(e);
    ptrs.current[e.pointerId] = p;
    drag.current = { moved: 0, pan: e.shiftKey || e.button === 2, lastPinch: 0, sx: p.x, sy: p.y };
    if (nPtr() === 2) {
      const [a, b] = ptrVals();
      drag.current.lastPinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onMove = (e: React.PointerEvent) => {
    const p = local(e);
    const prev = ptrs.current[e.pointerId];
    if (!prev) {
      if (e.pointerType === "mouse") {
        const h = hitAt(p.x, p.y);
        setHov(h.seat, h.sec, p.x, p.y);
      }
      return;
    }
    const dx = p.x - prev.x,
      dy = p.y - prev.y;
    ptrs.current[e.pointerId] = p;
    drag.current.moved += Math.abs(dx) + Math.abs(dy);
    if (nPtr() === 2) {
      const [a, b] = ptrVals();
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (drag.current.lastPinch) zoomBy(drag.current.lastPinch / d, (a.x + b.x) / 2, (a.y + b.y) / 2);
      drag.current.lastPinch = d;
      panBy(dx / 2, dy / 2);
      moving.current = true;
      drag.current.moved += 10;
      return;
    }
    if (drag.current.moved < 5) return;
    moving.current = true;
    tween.current = null;
    interacted.current = true;
    if (drag.current.pan) panBy(dx, dy);
    else {
      const s = cam.current;
      const pitch = Math.max(0.16, Math.min(1.53, s.pitch + dy * 0.005));
      cam.current = { ...s, yaw: s.yaw - dx * 0.0062, pitch };
      if (topView && pitch < 1.3) setTopView(false);
      dirty.current = true;
    }
    if (hoverRef.current.seat >= 0 || hoverRef.current.sec >= 0) setHov(-1, -1, 0, 0);
  };
  const onUp = (e: React.PointerEvent) => {
    const p = local(e);
    const wasMulti = nPtr() > 1;
    delete ptrs.current[e.pointerId];
    if (!nPtr()) {
      moving.current = false;
      dirty.current = true;
    }
    if (wasMulti || drag.current.moved >= 6) return;
    const h = hitAt(p.x, p.y);
    if (h.seat >= 0) {
      toggleSeat(h.seat);
      if (e.pointerType !== "mouse") setHov(h.seat, -1, p.x, p.y);
    } else if (h.sec >= 0) {
      const S = vRef.current.sections[h.sec];
      if (S.ga && (cam.current.D < 60 || hoverRef.current.sec === h.sec)) addGA(h.sec);
      else {
        focusSection(h.sec);
        if (e.pointerType !== "mouse") setHov(-1, h.sec, p.x, p.y);
      }
    }
  };

  /* keyboard: arrows orbit, +/- zoom */
  const onKey = (e: React.KeyboardEvent) => {
    const s = cam.current;
    if (e.key === "ArrowLeft") cam.current = { ...s, yaw: s.yaw + 0.12 };
    else if (e.key === "ArrowRight") cam.current = { ...s, yaw: s.yaw - 0.12 };
    else if (e.key === "ArrowUp") cam.current = { ...s, pitch: Math.min(1.53, s.pitch + 0.08) };
    else if (e.key === "ArrowDown") cam.current = { ...s, pitch: Math.max(0.16, s.pitch - 0.08) };
    else if (e.key === "+" || e.key === "=") zoomBy(0.8);
    else if (e.key === "-") zoomBy(1.25);
    else return;
    e.preventDefault();
    interacted.current = true;
    dirty.current = true;
  };

  /* view-from-seat preview */
  const preview = hover.seat >= 0 ? hover.seat : selected.length ? selected[selected.length - 1] : -1;
  React.useEffect(() => {
    const cv = pvRef.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(100, r.width),
      H = Math.max(60, r.height);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (preview < 0) {
      ctx.fillStyle = pal.bg0;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const buf = pvBufRef.current[V.key] || (pvBufRef.current[V.key] = makeBuf(V.geo));
    renderSeatView(ctx, W, H, V, buf, preview, { col: colFn, pal, paint, status, sel: selArr, gaFill });
  }, [preview, V, pal, paint, colFn, version, selArr, status, gaFill]);

  /* derived data */
  const tiers = V.tiers;
  const totalAvail = stats.avail.reduce((a, b) => a + b, 0);
  const items = selected.map((i) => {
    const s = V.seats[i];
    return { i, s, sec: V.sections[s.sec], tier: tiers[s.tier] };
  });
  const left = holdExpiresAt ? Math.max(0, holdExpiresAt - now) : 0;
  const mm = Math.floor(left / 60000),
    ss = Math.floor((left % 60000) / 1000);

  const bestAvailable = () => {
    if (disabled) {
      say(disabled, "warn");
      return;
    }
    const v = vRef.current;
    let best = null as null | number[];
    let bs = Infinity;
    const st = stRef.current;
    v.sections.forEach((S) => {
      if (mask && !(mask & (1 << S.tier))) return;
      if (S.ga) {
        const free: number[] = [];
        for (let i = S.start; i < S.end && free.length < qty; i++) if (!st[i]) free.push(i);
        const sc2 = S.q * 10 + 8;
        if (free.length >= qty && sc2 < bs) {
          bs = sc2;
          best = free;
        }
        return;
      }
      S.rows.forEach(([a, b], k) => {
        const mid = (a + b - 1) / 2;
        let run = 0;
        for (let i = a; i < b; i++) {
          run = st[i] ? 0 : run + 1;
          if (run >= qty) {
            const st0 = i - qty + 1;
            const sc2 = S.q * 10 + Math.abs(k - S.ideal) * 1.6 + Math.abs((st0 + i) / 2 - mid) * 0.22;
            if (sc2 < bs) {
              bs = sc2;
              best = Array.from({ length: qty }, (_, j) => st0 + j);
            }
          }
        }
      });
    });
    if (!best) {
      say(`No ${qty} seats together${mask ? " in this price range" : ""}`, "warn");
      return;
    }
    const pick = best as number[];
    onSelectSeats(pick);
    const s = v.seats[pick[0]];
    focusSection(s.sec);
    say(s.ga ? `Found ${qty} · ${v.sections[s.sec].name}` : `Found ${qty} together · Sec ${v.sections[s.sec].id}, Row ${s.row}`, "good");
  };

  const hs = hover.seat >= 0 ? V.seats[hover.seat] : null;
  const hsec = hover.sec >= 0 ? V.sections[hover.sec] : null;

  const css = `
.${sc}{--bg:#f6f6f3;--card:#ffffff;--card2:#f2f2ef;--bd:rgba(0,0,0,.08);--bd2:rgba(0,0,0,.14);--tx:#0a0a0a;--tx2:rgba(10,10,10,.64);--tx3:rgba(10,10,10,.46);--hv:rgba(0,0,0,.045);--acc:#0a0a0a;--accTx:#fff;--acc2:rgba(0,0,0,.07);--good:#15803d;--bad:#e11d48;--warn:#b45309;--ov:rgba(255,255,255,.8);color:var(--tx)}
.dark .${sc},.${sc}.dark{--bg:#070707;--card:#0f0f10;--card2:#161618;--bd:rgba(255,255,255,.08);--bd2:rgba(255,255,255,.14);--tx:#f5f5f2;--tx2:rgba(245,245,242,.66);--tx3:rgba(245,245,242,.42);--hv:rgba(255,255,255,.055);--acc:#f5f5f2;--accTx:#0a0a0a;--acc2:rgba(255,255,255,.09);--good:#4ade80;--bad:#fb7185;--warn:#fbbf24;--ov:rgba(12,12,13,.74)}
@keyframes ${sc}-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes ${sc}-pop{0%{opacity:0;transform:translateY(10px) scale(.97)}100%{opacity:1;transform:none}}
@keyframes ${sc}-ping{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.4);opacity:0}}
.${sc} .vt-in{animation:${sc}-in .3s cubic-bezier(.2,.8,.2,1) both}
.${sc} .vt-ping{animation:${sc}-ping 1.6s cubic-bezier(0,0,.2,1) infinite}
.${sc} .vt-glass{background:var(--ov);backdrop-filter:blur(12px) saturate(1.4);-webkit-backdrop-filter:blur(12px) saturate(1.4);border:1px solid var(--bd)}
.${sc} .vt-scroll::-webkit-scrollbar{width:8px}.${sc} .vt-scroll::-webkit-scrollbar-thumb{background:var(--bd2);border-radius:8px}
@media (prefers-reduced-motion: reduce){.${sc} *{animation-duration:1ms!important;transition-duration:1ms!important}}
`;
  const catBadge = (c: string) => (c === "vip" ? "VIP" : c === "premium" ? "Premium" : c === "club" ? "Club" : c === "floor" ? "Floor" : c === "ga" ? "GA" : null);

  return (
    <div ref={rootRef} className={cn(sc, "relative w-full overflow-hidden rounded-[22px] border", className)} style={{ background: "var(--bg)", borderColor: "var(--bd)", ...style }} data-testid="venue-ticketing">
      <style>{css}</style>
      <div className="grid lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* ── map ── */}
        <div ref={wrapRef} className="relative h-[62svh] min-h-[380px] overflow-hidden sm:h-[580px] lg:h-[760px]">
          <canvas
            ref={cvRef}
            tabIndex={0}
            role="application"
            aria-label={`Interactive 3D seat map of ${ev.venueName}. Drag to orbit, pinch or scroll to zoom, tap a section to fly in, tap a seat to select.`}
            className="absolute inset-0 block touch-none select-none outline-none"
            style={{ cursor: hover.seat >= 0 || hover.sec >= 0 ? "pointer" : "grab" }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={(e) => {
              delete ptrs.current[e.pointerId];
              if (!nPtr()) {
                moving.current = false;
                dirty.current = true;
              }
            }}
            onPointerLeave={() => setHov(-1, -1, 0, 0)}
            onContextMenu={(e) => e.preventDefault()}
            onDoubleClick={() => flyTo(fitCam(vRef.current))}
            onKeyDown={onKey}
            data-testid="seatmap-canvas"
          />

          {/* section jump (accessible alternative to tapping the 3D map) */}
          <div className="vt-glass absolute left-3 top-3 flex items-center gap-1 rounded-[12px] p-1 pl-2.5 shadow-lg">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" style={{ color: "var(--tx2)" }}>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <select
              aria-label="Jump to section"
              value={jump}
              onChange={(e) => {
                const i = Number(e.target.value);
                setJump("");
                if (!Number.isNaN(i)) {
                  focusSection(i);
                  setHov(-1, i, size.current.W / 2, size.current.H / 2 - 40);
                }
              }}
              className="h-8 max-w-[150px] cursor-pointer rounded-[8px] bg-transparent pr-1 text-[12px] font-medium outline-none"
              style={{ color: "var(--tx)" }}
            >
              <option value="">Jump to section</option>
              {Array.from(new Set(V.sections.map((s) => s.level))).map((lv) => (
                <optgroup key={lv} label={lv}>
                  {V.sections.map((s, i) =>
                    s.level === lv ? (
                      <option key={s.id} value={i}>
                        {s.ga ? s.name : `${s.id}`} · {stats.secAvail[i]} left
                      </option>
                    ) : null,
                  )}
                </optgroup>
              ))}
            </select>
          </div>

          {/* camera controls */}
          <div className="absolute right-3 top-3 flex flex-col gap-1.5">
            {[
              { l: "+", t: "Zoom in", f: () => zoomBy(0.7) },
              { l: "−", t: "Zoom out", f: () => zoomBy(1.4) },
            ].map((b) => (
              <button key={b.t} type="button" title={b.t} aria-label={b.t} onClick={b.f} className="vt-glass grid h-10 w-10 place-items-center rounded-[10px] text-[18px] font-medium shadow-md outline-none hover:brightness-110 focus-visible:ring-2 sm:h-9 sm:w-9">
                {b.l}
              </button>
            ))}
            <button
              type="button"
              title="Top view"
              aria-label="Toggle top view"
              onClick={() => {
                interacted.current = true;
                const s = cam.current;
                if (topView) flyTo({ ...s, pitch: vRef.current.pitch }, 700);
                else flyTo({ ...s, pitch: 1.53 }, 700);
                setTopView(!topView);
              }}
              className="vt-glass grid h-10 w-10 place-items-center rounded-[10px] font-mono text-[10.5px] font-semibold shadow-md outline-none focus-visible:ring-2 sm:h-9 sm:w-9"
            >
              {topView ? "3D" : "2D"}
            </button>
            <button
              type="button"
              title="Reset view"
              aria-label="Reset view"
              onClick={() => {
                interacted.current = false;
                setTopView(false);
                flyTo(fitCam(vRef.current));
              }}
              className="vt-glass grid h-10 w-10 place-items-center rounded-[10px] shadow-md outline-none focus-visible:ring-2 sm:h-9 sm:w-9"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7" />
                <path d="M3 4v5h5" />
              </svg>
            </button>
          </div>

          {/* legend */}
          <div className="vt-glass absolute bottom-3 left-3 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] px-3 py-2 text-[11px] shadow-md sm:max-w-[62%]" style={{ color: "var(--tx2)" }} data-testid="seat-legend">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `linear-gradient(135deg, ${TIER_COLORS[2]}, ${TIER_COLORS[3]}, ${TIER_COLORS[4]})` }} />
              Available
            </span>
            {tiers.some((t) => t.category === "vip") && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: TIER_COLORS[tiers.findIndex((t) => t.category === "vip")] }} />
                VIP
              </span>
            )}
            {tiers.some((t) => t.category === "premium" || t.category === "club") && (
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: TIER_COLORS[tiers.findIndex((t) => t.category === "premium" || t.category === "club")] }} />
                Premium
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px] ring-2 ring-[var(--acc)]" style={{ background: pal.sel }} />
              Selected
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: pal.held }} />
              Held
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: pal.sold }} />
              Unavailable
            </span>
          </div>

          {/* seat view preview */}
          <button
            type="button"
            onClick={() => preview >= 0 && onOpenSeatView?.(preview)}
            className="vt-glass absolute bottom-[86px] right-3 w-[170px] overflow-hidden rounded-[12px] text-left shadow-2xl transition-all duration-300 sm:bottom-3 sm:w-[280px]"
            style={{ opacity: preview >= 0 ? 1 : 0, transform: preview >= 0 ? "none" : "translateY(8px) scale(.97)", pointerEvents: preview >= 0 ? "auto" : "none" }}
            aria-label="Open full view from seat"
            data-testid="seat-preview"
          >
            <div className="flex items-center justify-between px-2.5 py-1.5 text-[10.5px]">
              <span className="flex items-center gap-1.5 font-semibold">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
                View from seat
              </span>
              {preview >= 0 && (
                <span className="font-mono" style={{ color: "var(--tx3)" }}>
                  {V.sections[V.seats[preview].sec].id}·{V.seats[preview].row}·{V.seats[preview].ga ? "GA" : V.seats[preview].num}
                </span>
              )}
            </div>
            <canvas ref={pvRef} className="block aspect-[16/10] w-full" />
            <div className="flex items-center justify-between px-2.5 py-1 text-[9.5px] uppercase tracking-[0.08em]" style={{ color: "var(--tx3)" }}>
              <span>3D visualization · not a photo</span>
              <span className="hidden sm:inline">Tap to expand</span>
            </div>
          </button>

          {/* tooltip */}
          {(hs || hsec) && (
            <div
              className="pointer-events-none absolute z-10 w-[224px] rounded-[12px] border p-3 text-[12px] shadow-2xl"
              style={{ left: Math.max(8, Math.min(hover.x + 16, size.current.W - 232)), top: Math.max(8, Math.min(hover.y + 16, size.current.H - 150)), background: "var(--card)", borderColor: "var(--bd2)" }}
              data-testid="seat-tooltip"
            >
              {hs ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--tx2)" }}>
                      <span className="h-2 w-2 rounded-full" style={{ background: TIER_COLORS[hs.tier] }} />
                      {tiers[hs.tier].name}
                    </span>
                    <span className="font-mono text-[13px] font-semibold">{money(prices[hover.seat])}</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1 text-center">
                    {[
                      ["Sec", V.sections[hs.sec].id],
                      ["Row", hs.row],
                      ["Seat", hs.ga ? "GA" : String(hs.num)],
                    ].map(([l, v]) => (
                      <div key={l} className="rounded-[8px] py-1" style={{ background: "var(--hv)" }}>
                        <div className="text-[9.5px] uppercase tracking-[0.08em]" style={{ color: "var(--tx3)" }}>
                          {l}
                        </div>
                        <div className="font-mono text-[14px] font-semibold">{v}</div>
                      </div>
                    ))}
                  </div>
                  {allIn && <div className="mt-1.5 text-[10.5px]" style={{ color: "var(--tx3)" }}>≈ {money(allIn(prices[hover.seat]))} incl. est. fees & tax</div>}
                  <div className="mt-1.5 text-[11px]" style={{ color: status[hover.seat] === 1 ? "var(--bad)" : status[hover.seat] === 2 ? "var(--warn)" : selArr[hover.seat] ? "var(--tx)" : "var(--tx3)" }}>
                    {selArr[hover.seat] ? "Selected · tap to remove" : status[hover.seat] === 1 ? "Unavailable" : status[hover.seat] === 2 ? "Held by another buyer" : hs.front ? "Front rows · tap to select" : "Tap to select"}
                  </div>
                </>
              ) : hsec ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-semibold">{hsec.ga ? hsec.name : `Section ${hsec.id}`}</span>
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: TIER_COLORS[hsec.tier] }} />
                  </div>
                  <div className="mt-0.5 text-[11.5px]" style={{ color: "var(--tx2)" }}>
                    {hsec.level} · {tiers[hsec.tier].name}
                    {Number.isFinite(stats.secMin[hover.sec]) ? ` · from ${money(stats.secMin[hover.sec])}` : ""}
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--hv)" }}>
                    <div className="h-full rounded-full" style={{ width: `${(stats.secAvail[hover.sec] / Math.max(1, hsec.end - hsec.start)) * 100}%`, background: TIER_COLORS[hsec.tier] }} />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px]" style={{ color: "var(--tx3)" }}>
                    <span>{stats.secAvail[hover.sec]} left</span>
                    <span>{hsec.ga ? "Tap again to add 1" : "Tap to zoom in"}</span>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {toast && (
            <div
              key={toast.id}
              role="status"
              className="vt-glass absolute left-1/2 top-16 z-20 max-w-[calc(100%-24px)] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium shadow-lg"
              style={{ animation: `${sc}-pop .3s cubic-bezier(.2,.8,.2,1) both`, color: toast.tone === "warn" ? "var(--warn)" : toast.tone === "good" ? "var(--good)" : "var(--tx)" }}
            >
              {toast.text}
            </div>
          )}
        </div>

        {/* ── panel ── */}
        <aside className="flex flex-col border-t lg:h-[760px] lg:border-l lg:border-t-0" style={{ borderColor: "var(--bd)", background: "var(--card)" }}>
          <div className="vt-scroll flex flex-1 flex-col lg:overflow-y-auto">
            <div className="border-b p-5" style={{ borderColor: "var(--bd)" }}>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--tx2)" }}>
                  {ev.kicker}
                </span>
                {liveSales && (
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-medium" style={{ background: "var(--hv)", color: "var(--tx2)" }} title="Demonstration: other buyers are simulated">
                    <span className="relative grid h-1.5 w-1.5 place-items-center">
                      <span className="vt-ping absolute h-1.5 w-1.5 rounded-full" style={{ background: "var(--bad)" }} />
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--bad)" }} />
                    </span>
                    Simulated demand
                  </span>
                )}
              </div>
              <div className="vt-in mt-1.5 text-[20px] font-semibold leading-tight tracking-[-0.02em]">{ev.title}</div>
              <div className="mt-1.5 text-[12.5px]" style={{ color: "var(--tx2)" }}>
                {ev.dateLabel} · {ev.venueName}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 whitespace-nowrap text-[11px]" style={{ color: "var(--tx3)" }}>
                {ev.doors && (
                  <span className="rounded-[7px] border px-2 py-0.5" style={{ borderColor: "var(--bd)" }}>
                    {ev.doors}
                  </span>
                )}
                {liveSales && (
                  <span className="rounded-[7px] border px-2 py-0.5 font-mono tabular-nums" style={{ borderColor: "var(--bd)" }}>
                    {viewing} viewing (sim.)
                  </span>
                )}
                <span className="rounded-[7px] border px-2 py-0.5 font-mono tabular-nums" style={{ borderColor: "var(--bd)" }} data-testid="seats-left">
                  {totalAvail.toLocaleString()} demo seats left
                </span>
              </div>
            </div>

            {/* tiers */}
            <div className="border-b p-5" style={{ borderColor: "var(--bd)" }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold">Price levels</span>
                {mask ? (
                  <button type="button" onClick={() => setMask(0)} className="text-[11.5px] font-medium underline underline-offset-2">
                    Show all
                  </button>
                ) : (
                  <span className="text-[11px]" style={{ color: "var(--tx3)" }}>
                    Tap to filter
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                {tiers.map((t, i) => {
                  const on = !mask || mask & (1 << i);
                  const pct = stats.total[i] ? stats.avail[i] / stats.total[i] : 0;
                  const badge = catBadge(t.category);
                  return (
                    <button
                      key={t.name}
                      type="button"
                      onClick={() => setMask((m) => (m & (1 << i) ? m & ~(1 << i) : m | (1 << i)))}
                      aria-pressed={!!(mask & (1 << i))}
                      className="group flex min-h-[44px] items-center gap-3 rounded-[10px] px-2 py-1.5 text-left outline-none transition-colors hover:bg-[var(--hv)] focus-visible:ring-2"
                      style={{ opacity: on ? 1 : 0.42, background: mask & (1 << i) ? "var(--hv)" : undefined }}
                    >
                      <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ background: TIER_COLORS[i] }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[13px] font-medium">
                          {t.name}
                          {badge && (
                            <span className="rounded-[4px] border px-1 text-[9px] font-semibold uppercase tracking-[0.06em]" style={{ borderColor: "var(--bd2)", color: "var(--tx2)" }}>
                              {badge}
                            </span>
                          )}
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="h-1 w-16 overflow-hidden rounded-full" style={{ background: "var(--hv)" }}>
                            <span className="block h-full rounded-full" style={{ width: `${pct * 100}%`, background: TIER_COLORS[i] }} />
                          </span>
                          <span className="text-[10.5px] tabular-nums" style={{ color: pct < 0.2 ? "var(--bad)" : "var(--tx3)" }}>
                            {stats.avail[i].toLocaleString()} left
                          </span>
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="block text-[9.5px] uppercase tracking-[0.06em]" style={{ color: "var(--tx3)" }}>
                          from
                        </span>
                        <span className="font-mono text-[13px] font-semibold tabular-nums">{Number.isFinite(stats.minP[i]) ? money(stats.minP[i]) : "—"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center gap-2">
                <div className="flex h-11 items-center rounded-[10px] border" style={{ borderColor: "var(--bd2)" }}>
                  <button type="button" aria-label="Fewer tickets" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-full w-10 place-items-center text-[16px] outline-none" style={{ color: "var(--tx2)" }}>
                    −
                  </button>
                  <span className="w-14 text-center text-[12.5px] font-medium tabular-nums" data-testid="qty">
                    {qty} {qty === 1 ? "seat" : "seats"}
                  </span>
                  <button type="button" aria-label="More tickets" onClick={() => setQty((q) => Math.min(maxTickets, q + 1))} className="grid h-full w-10 place-items-center text-[16px] outline-none" style={{ color: "var(--tx2)" }}>
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={bestAvailable}
                  className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-[12.5px] font-semibold outline-none transition-transform active:scale-[.98] focus-visible:ring-2"
                  style={{ background: "var(--acc2)", color: "var(--tx)" }}
                  data-testid="best-available"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 2l2.6 6.9L22 9.3l-5.6 4.8L18.2 22 12 18l-6.2 4 1.8-7.9L2 9.3l7.4-.4z" />
                  </svg>
                  Best available
                </button>
              </div>
            </div>

            {/* selection */}
            <div className="flex flex-1 flex-col p-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-semibold">
                  Your seats{" "}
                  {items.length ? (
                    <span style={{ color: "var(--tx3)" }}>
                      · {items.length}/{maxTickets}
                    </span>
                  ) : null}
                </span>
                {holdExpiresAt > 0 && items.length > 0 && (
                  <span
                    className="flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                    style={{ background: left < 60000 ? "rgba(244,63,94,.12)" : "var(--hv)", color: left < 60000 ? "var(--bad)" : "var(--tx2)" }}
                    data-testid="hold-timer"
                  >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                      <circle cx="12" cy="13" r="8" />
                      <path d="M12 9v4l2 2M9 2h6" />
                    </svg>
                    Held {mm}:{String(ss).padStart(2, "0")}
                  </span>
                )}
              </div>
              {!items.length ? (
                <div className="grid flex-1 place-items-center rounded-[12px] border border-dashed py-5 text-center text-[12px]" style={{ borderColor: "var(--bd2)", color: "var(--tx3)" }}>
                  <div>
                    No seats yet.
                    <br />
                    Tap a section, then pick your seats — or use Best available.
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5" data-testid="selected-list">
                  {items.map((x) => (
                    <div key={x.i} className="vt-in group flex items-center gap-3 rounded-[10px] border px-2.5 py-2" style={{ borderColor: "var(--bd)", background: "var(--card2)" }}>
                      <span className="grid h-9 min-w-9 shrink-0 place-items-center rounded-[8px] px-1 font-mono text-[10.5px] font-bold" style={{ background: TIER_COLORS[x.s.tier], color: "#111" }}>
                        {x.sec.id}
                      </span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <div className="text-[12.5px] font-medium">{x.s.ga ? `${x.sec.name} · Admission` : `Row ${x.s.row} · Seat ${x.s.num}`}</div>
                        <div className="truncate text-[11px]" style={{ color: "var(--tx3)" }}>
                          {x.tier.name}
                        </div>
                      </div>
                      <button type="button" onClick={() => onOpenSeatView?.(x.i)} aria-label="View from this seat" className="grid h-8 w-8 place-items-center rounded-[6px] outline-none hover:bg-[var(--hv)]" style={{ color: "var(--tx2)" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>
                      <span className="font-mono text-[12.5px] font-semibold tabular-nums">{money(prices[x.i])}</span>
                      <button type="button" aria-label="Remove seat" onClick={() => onToggleSeat(x.i)} className="grid h-8 w-8 place-items-center rounded-[6px] text-[12px] outline-none hover:bg-[var(--hv)]" style={{ color: "var(--tx3)" }}>
                        ✕
                      </button>
                    </div>
                  ))}
                  {onCompareSection && items.length > 0 && (
                    <button type="button" onClick={() => onCompareSection(items[items.length - 1].s.sec)} className="mt-1 text-left text-[11.5px] font-medium underline underline-offset-2" style={{ color: "var(--tx2)" }}>
                      Compare this section with others →
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="border-t p-5 pt-4" style={{ borderColor: "var(--bd)" }}>
            <div className="flex flex-col gap-1 text-[12.5px]">
              <div className="flex justify-between" style={{ color: "var(--tx2)" }}>
                <span>Tickets ({items.length})</span>
                <span className="font-mono tabular-nums">{money(quote.subtotal)}</span>
              </div>
              <div className="flex justify-between" style={{ color: "var(--tx2)" }}>
                <span>Service & facility fees</span>
                <span className="font-mono tabular-nums">{money(quote.fees)}</span>
              </div>
              <div className="flex justify-between" style={{ color: "var(--tx2)" }}>
                <span>Est. tax {quote.taxRate ? `(${(quote.taxRate * 100).toFixed(2).replace(/\.?0+$/, "")}% demo rate)` : ""}</span>
                <span className="font-mono tabular-nums">{money(quote.tax)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t pt-2 text-[14px] font-semibold" style={{ borderColor: "var(--bd)" }}>
                <span>Total</span>
                <span className="font-mono tabular-nums" data-testid="map-total">
                  {money(quote.total)}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={!items.length}
              onClick={onContinue}
              className="mt-4 h-12 w-full rounded-[12px] text-[13.5px] font-semibold outline-none transition-transform active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:ring-2"
              style={{ background: "var(--acc)", color: "var(--accTx)" }}
              data-testid="add-to-cart"
            >
              {items.length ? continueLabel || `Add to cart · ${money(quote.total)}` : "Select seats to continue"}
            </button>
            <div className="mt-2 text-center text-[10.5px]" style={{ color: "var(--tx3)" }}>
              All-in total shown before checkout · Demo inventory, not official tickets
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ── standalone helpers re-exported for the seat-view & compare UIs ── */
export { renderSeatView, seatDistanceFt, lookCam, makeBuf };
export default VenueTicketing;
