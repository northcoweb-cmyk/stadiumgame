import * as React from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Info, Minus, Plus, RotateCcw, X } from "lucide-react";
import type { VenueModel } from "@/engine/core";
import { makeColorFn, mixHex } from "@/engine/core";
import { PAL_DARK, TIER_COLORS, makeBuf, makePaint, renderSeatView, seatDistanceFt, seatEye } from "@/engine/renderer";
import { money } from "@/services/pricing";
import { getImage, imageUrl } from "@/services/catalog";

type Props = {
  model: VenueModel;
  status: Uint8Array;
  prices: Int32Array;
  seat: number;
  selected: number[];
  venuePhotos?: string[];
  onClose: () => void;
  onSelectSeat?: (i: number) => void;
  isSelected?: (i: number) => boolean;
};

function compass(model: VenueModel, si: number) {
  const s = model.seats[si];
  const e = seatEye(model, si);
  const dx = e[0] - model.look[0],
    dy = e[1] - model.look[1];
  const a = Math.atan2(dy, dx);
  const deg = ((a * 180) / Math.PI + 360) % 360;
  const side = deg > 45 && deg <= 135 ? "far sideline" : deg > 135 && deg <= 225 ? "left end" : deg > 225 && deg <= 315 ? "near sideline" : "right end";
  return { side, elev: s.z * model.unitsToFeet };
}

/** Immersive first-person view from a seat, rendered from the venue geometry. */
export function SeatViewer({ model, status, prices, seat, selected, venuePhotos = [], onClose, onSelectSeat, isSelected }: Props) {
  const [cur, setCur] = React.useState(seat);
  const [look, setLook] = React.useState({ yaw: 0, pitch: 0, fov: 1 });
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  const buf = React.useMemo(() => makeBuf(model.geo), [model]);
  const paint = React.useMemo(() => makePaint(), []);
  const col = React.useMemo(() => makeColorFn(PAL_DARK), []);
  React.useEffect(() => setCur(seat), [seat]);
  React.useEffect(() => setLook({ yaw: 0, pitch: 0, fov: 1 }), [cur]);
  const sel = React.useMemo(() => {
    const a = new Uint8Array(model.seats.length);
    selected.forEach((i) => (a[i] = 1));
    return a;
  }, [selected, model]);

  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    let raf = 0;
    const draw = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = Math.max(100, r.width),
        H = Math.max(80, r.height);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderSeatView(ctx, W, H, model, buf, cur, { col, pal: PAL_DARK, paint, status, sel, gaFill: (s) => mixHex(TIER_COLORS[model.sections[s].tier], "#000000", 0.35) }, { ...look, fov: look.fov * (W > H ? Math.min(1, (H / W) * 1.5) : 1) });
    };
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    });
    ro.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [model, buf, cur, look, status, sel, paint, col]);

  /* drag to look around, wheel/pinch to zoom */
  const drag = React.useRef<{ x: number; y: number; id: number } | null>(null);
  const pinch = React.useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastD = React.useRef(0);
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    lastD.current = 0;
  };
  const onMove = (e: React.PointerEvent) => {
    if (!pinch.current.has(e.pointerId)) return;
    pinch.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current.size === 2) {
      const [a, b] = Array.from(pinch.current.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastD.current) setLook((l) => ({ ...l, fov: Math.max(0.8, Math.min(3.2, l.fov * (d / lastD.current))) }));
      lastD.current = d;
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    drag.current = { ...d, x: e.clientX, y: e.clientY };
    setLook((l) => ({ ...l, yaw: Math.max(-1.6, Math.min(1.6, l.yaw + dx * 0.004 / l.fov)), pitch: Math.max(-0.8, Math.min(0.6, l.pitch + dy * 0.003 / l.fov)) }));
  };
  const onUp = (e: React.PointerEvent) => {
    pinch.current.delete(e.pointerId);
    drag.current = null;
    lastD.current = 0;
  };
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const w = (e: WheelEvent) => {
      e.preventDefault();
      setLook((l) => ({ ...l, fov: Math.max(0.8, Math.min(3.2, l.fov * Math.exp(-e.deltaY * 0.0015))) }));
    };
    cv.addEventListener("wheel", w, { passive: false });
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", k);
    return () => {
      cv.removeEventListener("wheel", w);
      window.removeEventListener("keydown", k);
    };
  }, [onClose]);

  const s = model.seats[cur];
  const S = model.sections[s.sec];
  const tier = model.tiers[s.tier];
  const dist = Math.round(seatDistanceFt(model, cur));
  const { side, elev } = compass(model, cur);
  // neighbours for switching
  const row = S.rows[s.ri] ?? S.rows[0];
  const sameRow = (d: number) => {
    const i = cur + d;
    return i >= row[0] && i < row[1] ? i : -1;
  };
  const otherRow = (d: number) => {
    const r = S.rows[s.ri + d];
    if (!r || r[1] <= r[0]) return -1;
    const k = Math.min(r[1] - 1, r[0] + Math.round(((cur - row[0]) / Math.max(1, row[1] - row[0] - 1)) * (r[1] - r[0] - 1)));
    return k;
  };
  const neighbours = s.ga
    ? []
    : ([
        ["Row in front", otherRow(-1)],
        ["Row behind", otherRow(1)],
        ["Seat left", sameRow(-1)],
        ["Seat right", sameRow(1)],
      ] as [string, number][]);
  const st = status[cur];
  const mine = isSelected ? isSelected(cur) : sel[cur] === 1;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dark fixed inset-0 z-[90] flex flex-col bg-black text-paper" role="dialog" aria-modal="true" aria-label="View from seat" data-testid="seat-viewer">
      <div className="flex items-center gap-3 px-4 pb-2 pt-[calc(var(--safe-top)+10px)]">
        <button type="button" onClick={onClose} aria-label="Close seat view" className="grid h-11 w-11 place-items-center rounded-full bg-white/10 hover:bg-white/20">
          <X className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold">
            {S.ga ? S.name : `Section ${S.id} · Row ${s.row} · Seat ${s.num}`}
          </div>
          <div className="truncate text-[12px] text-white/55">
            {S.level} · {tier.name} · {money(prices[cur])}
          </div>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <canvas ref={ref} className="absolute inset-0 h-full w-full touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} aria-label="3D visualization of the view from this seat. Drag to look around." />
        <div className="pointer-events-none absolute left-3 top-3 max-w-[78%] rounded-[10px] bg-black/60 px-3 py-2 text-[11px] leading-snug text-white/80 backdrop-blur">
          <span className="font-semibold text-white">3D seating visualization</span> — generated from an approximate venue model. Not a photograph; obstructions, rails and screens may differ.
        </div>
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button type="button" aria-label="Zoom in" className="grid h-10 w-10 place-items-center rounded-[10px] bg-black/60 backdrop-blur" onClick={() => setLook((l) => ({ ...l, fov: Math.min(3.2, l.fov * 1.25) }))}>
            <Plus className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Zoom out" className="grid h-10 w-10 place-items-center rounded-[10px] bg-black/60 backdrop-blur" onClick={() => setLook((l) => ({ ...l, fov: Math.max(0.8, l.fov / 1.25) }))}>
            <Minus className="h-4 w-4" />
          </button>
          <button type="button" aria-label="Reset view" className="grid h-10 w-10 place-items-center rounded-[10px] bg-black/60 backdrop-blur" onClick={() => setLook({ yaw: 0, pitch: 0, fov: 1 })}>
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[11px] text-white/70 backdrop-blur">Drag to look around · pinch to zoom</div>
      </div>

      <div className="border-t border-white/10 bg-[#0b0b0b] px-4 pb-[calc(var(--safe-bottom)+14px)] pt-3">
        <div className="mx-auto max-w-[980px]">
          <div className="grid grid-cols-3 gap-2 text-center sm:grid-cols-5">
            {[
              ["Distance", `${dist.toLocaleString()} ft`],
              ["Elevation", `${Math.round(elev)} ft`],
              ["Faces", model.focusLabel],
              ["Position", side],
              ["Status", mine ? "Selected" : st === 1 ? "Unavailable" : st === 2 ? "Held" : "Available"],
            ].map(([k, v], i) => (
              <div key={k} className={`rounded-[10px] bg-white/[0.06] px-2 py-2 ${i > 2 ? "hidden sm:block" : ""}`}>
                <div className="text-[9.5px] uppercase tracking-[0.1em] text-white/45">{k}</div>
                <div className="truncate text-[13px] font-semibold capitalize">{v}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {neighbours.map(([l, i]) => (
              <button key={l} type="button" disabled={i < 0} onClick={() => setCur(i)} className="inline-flex h-9 items-center gap-1 rounded-full border border-white/15 px-3 text-[12px] font-medium disabled:opacity-30">
                {l.includes("left") || l.includes("front") ? <ChevronLeft className="h-3.5 w-3.5" /> : null}
                {l}
                {l.includes("right") || l.includes("behind") ? <ChevronRight className="h-3.5 w-3.5" /> : null}
              </button>
            ))}
            {selected.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {selected.map((i) => (
                  <button key={i} type="button" onClick={() => setCur(i)} className={`h-9 rounded-full px-3 font-mono text-[11.5px] ${i === cur ? "bg-paper text-ink" : "bg-white/10"}`}>
                    {model.sections[model.seats[i].sec].id}·{model.seats[i].row}·{model.seats[i].ga ? "GA" : model.seats[i].num}
                  </button>
                ))}
              </div>
            )}
            {onSelectSeat && (
              <button type="button" disabled={!mine && st !== 0} onClick={() => onSelectSeat(cur)} className="btn-paper ml-auto min-h-[40px] px-4 text-[13px]" data-testid="viewer-select">
                {mine ? "Remove seat" : st === 0 ? `Select this seat · ${money(prices[cur])}` : "Not available"}
              </button>
            )}
          </div>
          {venuePhotos.length > 0 && (
            <div className="mt-3 flex items-center gap-3 overflow-x-auto">
              <Info className="h-4 w-4 shrink-0 text-white/40" />
              <span className="shrink-0 text-[11px] text-white/50">Venue photography (general views, not from this seat):</span>
              {venuePhotos.map((k) => {
                const im = getImage(k);
                const u = imageUrl(k);
                if (!im || !u) return null;
                return (
                  <a key={k} href={im.sourceUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-2 rounded-[8px] bg-white/5 p-1 pr-2" title={`${im.title} — ${im.author}, ${im.license}`}>
                    <img src={u} alt={im.title} className="h-9 w-14 rounded-[6px] object-cover" />
                    <span className="max-w-[140px] truncate text-[10.5px] text-white/60">
                      {im.author} · {im.license}
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
