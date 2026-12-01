import * as React from "react";
import type { VenueModel } from "@/engine/core";
import { makeColorFn, mixHex } from "@/engine/core";
import { PAL_DARK, TIER_COLORS, makeBuf, makePaint, orbitCam, renderScene } from "@/engine/renderer";

/** Static 3D overview render of a venue (used on event & venue pages). */
export function VenueThumb({ model, status, className, yawOffset = 0 }: { model: VenueModel; status?: Uint8Array; className?: string; yawOffset?: number }) {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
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
      const pal = PAL_DARK;
      const bg = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
      bg.addColorStop(0, pal.bg1);
      bg.addColorStop(1, pal.bg0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      const F = Math.min(W, H) * 1.25;
      const D = (model.R * F) / Math.min(W * 0.48, H * 0.62);
      const cam = orbitCam({ T: model.T, yaw: model.yaw + yawOffset, pitch: model.pitch + 0.08, D }, F, W, H);
      const st = status ?? new Uint8Array(model.seats.length);
      renderScene(ctx, W, H, cam, model, makeBuf(model.geo), {
        col: makeColorFn(pal),
        pal,
        paint: makePaint(),
        status: st,
        sel: new Uint8Array(model.seats.length),
        hoverSeat: -1,
        hoverSec: -1,
        mask: 0,
        hit: null,
        skip: -1,
        near: 0.5,
        gaFill: (sec) => mixHex(TIER_COLORS[model.sections[sec].tier], "#000000", 0.35),
      });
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
  }, [model, status, yawOffset]);
  return <canvas ref={ref} className={className} aria-label="3D overview of the venue seating" role="img" />;
}
