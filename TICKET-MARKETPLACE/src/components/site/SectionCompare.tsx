import * as React from "react";
import { motion } from "framer-motion";
import { Plus, X } from "lucide-react";
import type { VenueModel } from "@/engine/core";
import { makeColorFn, mixHex } from "@/engine/core";
import { PAL_DARK, TIER_COLORS, makeBuf, makePaint, renderSeatView, seatDistanceFt } from "@/engine/renderer";
import { money } from "@/services/pricing";

/** Representative seat: middle seat of the middle row (GA: a slot near the front). */
export function repSeat(model: VenueModel, sec: number) {
  const S = model.sections[sec];
  if (S.ga) return S.start + Math.floor((S.end - S.start) / 3);
  const r = S.rows[Math.floor(S.rows.length / 2)];
  return Math.floor((r[0] + r[1] - 1) / 2);
}

function Preview({ model, seat, status }: { model: VenueModel; seat: number; status: Uint8Array }) {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  React.useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderSeatView(ctx, r.width, r.height, model, makeBuf(model.geo), seat, {
      col: makeColorFn(PAL_DARK),
      pal: PAL_DARK,
      paint: makePaint(),
      status,
      sel: new Uint8Array(model.seats.length),
      gaFill: (s) => mixHex(TIER_COLORS[model.sections[s].tier], "#000000", 0.35),
    });
  }, [model, seat, status]);
  return <canvas ref={ref} className="block aspect-[16/10] w-full rounded-[12px] bg-black" />;
}

export function SectionCompare({ model, status, prices, initial, onClose, onFocusSection }: { model: VenueModel; status: Uint8Array; prices: Int32Array; initial: number[]; onClose: () => void; onFocusSection?: (sec: number) => void }) {
  const [secs, setSecs] = React.useState<number[]>(initial.slice(0, 3));
  const [adding, setAdding] = React.useState("");
  const info = (sec: number) => {
    const S = model.sections[sec];
    let lo = Infinity,
      hi = 0,
      left = 0;
    for (let i = S.start; i < S.end; i++) {
      lo = Math.min(lo, prices[i]);
      hi = Math.max(hi, prices[i]);
      if (!status[i]) left++;
    }
    const rep = repSeat(model, sec);
    return { S, lo, hi, left, rep, dist: Math.round(seatDistanceFt(model, rep)) };
  };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="dark fixed inset-0 z-[90] overflow-y-auto bg-black/95 text-paper" role="dialog" aria-modal="true" aria-label="Compare sections" data-testid="section-compare">
      <div className="mx-auto max-w-[1200px] px-4 pb-[calc(var(--safe-bottom)+24px)] pt-[calc(var(--safe-top)+14px)]">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">Compare sections</div>
            <div className="text-[22px] font-semibold tracking-tight">Views, prices & distance side by side</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close compare" className="grid h-11 w-11 place-items-center rounded-full bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-[12px] text-white/50">Each preview is a 3D visualization from a representative seat (middle of the section), generated from an approximate venue model — not a photograph.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {secs.map((sec) => {
            const x = info(sec);
            return (
              <div key={sec} className="rounded-[16px] border border-white/10 bg-white/[0.04] p-3">
                <Preview model={model} seat={x.rep} status={status} />
                <div className="mt-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[16px] font-semibold">{x.S.ga ? x.S.name : `Section ${x.S.id}`}</div>
                    <div className="text-[12px] text-white/55">
                      {x.S.level} · {model.tiers[x.S.tier].name}
                    </div>
                  </div>
                  <button type="button" aria-label="Remove from comparison" onClick={() => setSecs((s) => s.filter((y) => y !== sec))} className="grid h-8 w-8 place-items-center rounded-full bg-white/10">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ["Price", x.lo === x.hi ? money(x.lo) : `${money(x.lo)}+`],
                    ["Distance", `${x.dist} ft`],
                    ["Left", String(x.left)],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-[10px] bg-white/[0.06] py-2">
                      <dt className="text-[9.5px] uppercase tracking-[0.1em] text-white/45">{k}</dt>
                      <dd className="text-[13px] font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                {onFocusSection && (
                  <button type="button" className="btn-paper mt-3 w-full min-h-[40px] text-[13px]" onClick={() => onFocusSection(sec)}>
                    Pick seats here
                  </button>
                )}
              </div>
            );
          })}
          {secs.length < 3 && (
            <div className="grid min-h-[220px] place-items-center rounded-[16px] border border-dashed border-white/20 p-4">
              <div className="w-full max-w-[260px] text-center">
                <Plus className="mx-auto h-6 w-6 text-white/50" />
                <label className="mt-2 block text-[13px] font-semibold" htmlFor="cmp-add">
                  Add a section
                </label>
                <select
                  id="cmp-add"
                  value={adding}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v) && e.target.value !== "") setSecs((s) => (s.includes(v) ? s : [...s, v]));
                    setAdding("");
                  }}
                  className="mt-2 h-11 w-full rounded-[10px] border border-white/15 bg-black px-3 text-[14px]"
                >
                  <option value="">Choose…</option>
                  {model.sections.map((S, i) => (
                    <option key={S.id} value={i} disabled={secs.includes(i)}>
                      {S.ga ? S.name : `${S.level} · ${S.id}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
