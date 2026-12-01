import { Link } from "react-router-dom";
import { fmtDate, fmtTime, getEvent, getVenue } from "@/services/catalog";
import { money } from "@/services/pricing";
import type { IssuedTicket } from "@/services/store";
import { DemoQR } from "./DemoQR";
import { cn } from "@/lib/utils";

export function DigitalTicket({ t, className, link = true }: { t: IssuedTicket; className?: string; link?: boolean }) {
  const e = getEvent(t.eventId);
  const v = getVenue(t.venueId);
  if (!e || !v) return null;
  const body = (
    <div className={cn("relative overflow-hidden rounded-[22px] bg-ink text-paper shadow-xl", className)} data-testid="digital-ticket">
      <div className="pointer-events-none absolute -right-8 top-6 rotate-[18deg] select-none text-[72px] font-black tracking-tight text-white/[0.05]">DEMO</div>
      <div className="flex items-center justify-between px-5 pt-5">
        <span className="text-[15px] font-bold tracking-[-0.04em]">
          sightline<span className="font-serif font-normal italic">.</span>
        </span>
        <span className="rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-amber-950">Demo · Not valid for entry</span>
      </div>
      <div className="px-5 pb-4 pt-4">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">{e.categoryLabel}</div>
        <div className="mt-1 text-[20px] font-semibold leading-tight tracking-[-0.02em]">{e.title}</div>
        <div className="mt-1.5 text-[13px] text-white/60">
          {fmtDate(e.date)} · {fmtTime(e.time)}
        </div>
        <div className="text-[13px] text-white/60">
          {v.name} · {v.city}, {v.state}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(t.ga
            ? [
                ["Admission", "GA"],
                ["Area", t.section],
                ["Level", t.level],
              ]
            : [
                ["Section", t.section],
                ["Row", t.row],
                ["Seat", String(t.seat)],
              ]
          ).map(([l, val]) => (
            <div key={l} className="rounded-[12px] bg-white/[0.07] px-3 py-2">
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/45">{l}</div>
              <div className="truncate font-mono text-[20px] font-bold">{val}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="relative border-t border-dashed border-white/20">
        <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-paper" />
        <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-paper" />
      </div>
      <div className="flex items-center gap-4 px-5 py-4">
        <DemoQR seed={t.ticketId} className="h-[104px] w-[104px] shrink-0 rounded-[10px]" />
        <dl className="min-w-0 flex-1 space-y-1.5 text-[11.5px]">
          {[
            ["Price", `${money(t.priceCents, { cents: true })} · ${t.tierName}`],
            ["Order", t.orderId],
            ["Ticket ID", t.ticketId.split("::")[1]],
            ["Status", "Issued (demo) — not valid for entry"],
          ].map(([k, val]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-[58px] shrink-0 text-white/45">{k}</dt>
              <dd className="min-w-0 truncate font-medium">{val}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="bg-white/[0.06] px-5 py-2.5 text-[10.5px] leading-snug text-white/50">Demonstration ticket from simulated inventory. Not issued by the venue, team or promoter. The pattern above is decorative and cannot be scanned.</div>
    </div>
  );
  return link ? (
    <Link to={`/tickets/${encodeURIComponent(t.ticketId)}`} className="block transition hover:-translate-y-0.5">
      {body}
    </Link>
  ) : (
    body
  );
}
