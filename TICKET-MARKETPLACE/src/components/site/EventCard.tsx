import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { EventRec, fmtDate, fmtDay, fmtDow, fmtMonth, fmtTime, getVenue, priceRange } from "@/services/catalog";
import { money } from "@/services/pricing";
import { EventImage } from "./EventImage";
import { FavButton } from "./FavButton";
import { cn } from "@/lib/utils";

export function DateBlock({ date, dark = false }: { date: string; dark?: boolean }) {
  return (
    <div className={cn("flex w-[52px] shrink-0 flex-col items-center rounded-[12px] py-1.5", dark ? "bg-white/10 text-white" : "bg-ink text-paper")}>
      <span className="text-[10px] font-semibold tracking-[0.12em] opacity-70">{fmtMonth(date)}</span>
      <span className="text-[22px] font-semibold leading-none tracking-tight">{fmtDay(date)}</span>
      <span className="mt-0.5 text-[10px] font-medium opacity-70">{fmtDow(date)}</span>
    </div>
  );
}

export function EventCard({ e, className, size = "md" }: { e: EventRec; className?: string; size?: "md" | "lg" }) {
  const v = getVenue(e.venueId)!;
  const [lo] = priceRange(e);
  return (
    <Link to={`/event/${e.id}`} className={cn("group block min-w-0", className)} data-testid="event-card">
      <div className={cn("relative overflow-hidden rounded-[18px]", size === "lg" ? "aspect-[4/3]" : "aspect-[4/3]")}>
        <EventImage event={e} className="absolute inset-0 transition duration-500 group-hover:scale-[1.03]" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
        <div className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-ink backdrop-blur">{e.categoryLabel}</div>
        <FavButton eventId={e.id} dark className="absolute right-3 top-3 h-9 w-9" />
        {e.verification.status === "listed" && <div className="absolute bottom-3 left-3 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">Unconfirmed listing</div>}
      </div>
      <div className="mt-3 flex gap-3">
        <DateBlock date={e.date} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[15.5px] font-semibold leading-snug tracking-[-0.015em] group-hover:underline group-hover:underline-offset-2">{e.title}</h3>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[13px] text-black/60">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {v.name} · {v.city}, {v.state}
            </span>
          </p>
          <p className="mt-1 text-[12.5px] text-black/55">
            {fmtTime(e.time)} · <span className="font-semibold text-ink">from {money(lo)}</span>
          </p>
        </div>
      </div>
    </Link>
  );
}

export function EventRow({ e, className }: { e: EventRec; className?: string }) {
  const v = getVenue(e.venueId)!;
  const [lo] = priceRange(e);
  return (
    <Link to={`/event/${e.id}`} className={cn("group flex items-center gap-3 rounded-[16px] border border-black/[0.07] bg-white p-3 transition hover:border-black/25 sm:gap-4", className)} data-testid="event-row">
      <DateBlock date={e.date} />
      <EventImage event={e} className="hidden h-[64px] w-[96px] shrink-0 rounded-[10px] sm:block" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-black/45">
          {e.categoryLabel} · {fmtTime(e.time)}
        </div>
        <div className="truncate text-[15px] font-semibold tracking-[-0.01em]">{e.title}</div>
        <div className="truncate text-[12.5px] text-black/55">
          {v.name} · {v.city}, {v.state}
        </div>
      </div>
      <div className="hidden shrink-0 text-right sm:block">
        <div className="text-[11px] text-black/45">from</div>
        <div className="text-[15px] font-semibold">{money(lo)}</div>
      </div>
      <span className="btn-ink hidden min-h-[40px] px-4 text-[13px] md:inline-flex">Tickets</span>
    </Link>
  );
}

export function eventDateLine(e: EventRec) {
  const d = fmtDate(e.date, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  if (e.endDate) return `${fmtDate(e.date, { month: "short", day: "numeric", year: "numeric" })} – ${fmtDate(e.endDate, { month: "short", day: "numeric", year: "numeric" })}`;
  return `${d} · ${fmtTime(e.time)}`;
}
