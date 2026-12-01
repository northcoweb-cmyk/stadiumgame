import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, BadgeInfo, Box, CalendarDays, Clock, ExternalLink, MapPin, Share2, Train, Users } from "lucide-react";
import { EVENTS, categoryLabel, eventModel, fmtDate, fmtTime, getEvent, getImage, getVenue, isPast } from "@/services/catalog";
import { availabilitySummary, loadInventory, statusFor } from "@/services/inventory";
import { allInCents, money } from "@/services/pricing";
import { useStore } from "@/services/store";
import { EventImage } from "@/components/site/EventImage";
import { VerificationBadge } from "@/components/site/VerificationBadge";
import { FavButton } from "@/components/site/FavButton";
import { VenueThumb } from "@/components/site/VenueThumb";
import { EventCard } from "@/components/site/EventCard";
import { TIER_COLORS } from "@/engine/renderer";
import NotFound from "./NotFound";

export default function EventPage() {
  const { id = "" } = useParams();
  const e = getEvent(id);
  const { pushRecent, holder, invVersion, notify } = useStore();
  React.useEffect(() => {
    if (e) pushRecent(e.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const data = React.useMemo(() => {
    if (!e) return null;
    const model = eventModel(e);
    const st = statusFor(e.id, holder).status;
    const sum = availabilitySummary(e.id);
    const prices = loadInventory(e.id).prices;
    return { model, st, sum, prices };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, invVersion]);
  if (!e || !data) return <NotFound />;
  const v = getVenue(e.venueId)!;
  const past = isPast(e);
  // tier table from inventory
  const { model, st, sum, prices: pricesArr } = data;
  const tierRows = model.tiers.map((t, i) => ({ t, i, min: Infinity, max: 0, avail: 0, total: 0 }));
  model.seats.forEach((s, i) => {
    const r = tierRows[s.tier];
    r.total++;
    if (!st[i]) r.avail++;
    r.min = Math.min(r.min, pricesArr[i]);
    r.max = Math.max(r.max, pricesArr[i]);
  });
  const img = getImage(e.image);
  const more = EVENTS.filter((x) => x.id !== e.id && (x.venueId === e.venueId || x.primaryPerformer === e.primaryPerformer) && !isPast(x)).slice(0, 4);
  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: e.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notify("Link copied", "good");
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <div className="pb-28 md:pb-16">
      {/* hero */}
      <section className="relative bg-ink text-paper">
        <div className="container-x grid gap-8 pb-10 pt-6 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:pb-14 lg:pt-10">
          <div className="order-2 lg:order-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <Link to={`/explore?cat=${e.category}`} className="rounded-full bg-white/10 px-3 py-1 font-semibold text-white hover:bg-white/20">
                {categoryLabel(e.category)}
              </Link>
              <VerificationBadge e={e} />
            </div>
            <h1 className="display mt-4 text-[38px] leading-[0.95] sm:text-[56px] lg:text-[64px]" data-testid="event-title">
              {e.title}
            </h1>
            <p className="mt-3 text-[15px] text-white/65">{e.performers.join(" · ")}</p>
            <div className="mt-6 grid gap-3 text-[14.5px] sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-white/60" />
                <div>
                  <div className="font-semibold">{e.endDate ? `${fmtDate(e.date)} – ${fmtDate(e.endDate)}` : fmtDate(e.date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</div>
                  <div className="text-white/60">
                    <Clock className="mr-1 inline h-3.5 w-3.5" />
                    {fmtTime(e.time)}
                  </div>
                </div>
              </div>
              <Link to={`/venue/${v.id}`} className="flex items-start gap-3 hover:underline">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-white/60" />
                <div>
                  <div className="font-semibold">{v.name}</div>
                  <div className="text-white/60">
                    {v.city}, {v.state}
                  </div>
                </div>
              </Link>
            </div>
            {e.timeNote && <p className="mt-4 rounded-[12px] bg-white/[0.07] px-3 py-2 text-[13px] text-white/70">{e.timeNote}</p>}
            <div className="mt-7 hidden flex-wrap items-center gap-3 md:flex">
              {past ? (
                <span className="btn-line-dark">This event has passed</span>
              ) : (
                <Link to={`/event/${e.id}/seats`} className="btn-paper" data-testid="buy-tickets">
                  Buy tickets · choose seats in 3D <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              <FavButton eventId={e.id} dark className="h-11 w-11" />
              <button type="button" onClick={share} aria-label="Share event" className="grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white hover:bg-black/60">
                <Share2 className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>
          <div className="order-1 lg:order-2">
            <EventImage event={e} priority showCredit className="aspect-[16/10] w-full rounded-[22px]" />
            {e.imageCaption && <p className="mt-2 text-[11.5px] text-white/45">{e.imageCaption}</p>}
            {!img && <p className="mt-2 text-[11.5px] text-white/45">No verified, licensed photo is bundled for this event; showing a typographic poster instead.</p>}
          </div>
        </div>
      </section>

      <div className="container-x mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-12">
          {/* seating */}
          <section>
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="eyebrow">Seating map</div>
                <h2 className="display mt-1 text-[28px] sm:text-[34px]">Pick your seat in 3D</h2>
              </div>
              <span className="text-right text-[13px] text-black/55">
                <span className="font-semibold text-ink" data-testid="availability-label">
                  {sum.label}
                </span>
                <br />
                {sum.avail.toLocaleString()} of {sum.total.toLocaleString()} demo seats
              </span>
            </div>
            <Link to={past ? "#" : `/event/${e.id}/seats`} className="group relative mt-5 block overflow-hidden rounded-[22px] bg-ink" aria-label="Open the interactive 3D seat map">
              <VenueThumb model={model} status={st} className="block aspect-[16/10] w-full sm:aspect-[16/8]" />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/85 to-transparent p-4 text-white sm:p-5">
                <div className="text-[13px] text-white/75">
                  <Box className="mr-1.5 inline h-4 w-4" />
                  {v.modelAccuracy === "approximation" ? "Approximate 3D model" : "3D model"} · {model.sections.length} sections · {model.seats.length.toLocaleString()} seats
                </div>
                {!past && <span className="btn-paper min-h-[40px] px-4 text-[13px] group-hover:bg-white">Open</span>}
              </div>
            </Link>
            <div className="mt-5 overflow-hidden rounded-[18px] border border-black/[0.08] bg-white">
              <table className="w-full text-left text-[14px]" data-testid="tier-table">
                <thead className="bg-black/[0.03] text-[11px] uppercase tracking-[0.1em] text-black/50">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Price level</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">Type</th>
                    <th className="px-4 py-3 text-right font-semibold">Price</th>
                    <th className="px-4 py-3 text-right font-semibold">Left</th>
                  </tr>
                </thead>
                <tbody>
                  {tierRows.map((r) => (
                    <tr key={r.t.name} className="border-t border-black/[0.06]">
                      <td className="px-4 py-3">
                        <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: TIER_COLORS[r.i] }} />
                        <span className="font-medium">{r.t.name}</span>
                      </td>
                      <td className="hidden px-4 py-3 capitalize text-black/55 sm:table-cell">{r.t.category === "ga" ? "General admission" : r.t.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-[13px] tabular">
                        {money(r.min)}
                        {r.max > r.min ? `–${money(r.max)}` : ""}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-black/60">{r.avail.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="border-t border-black/[0.06] px-4 py-3 text-[12px] text-black/55">
                Prices shown before fees. Example all-in for the lowest price: <strong className="text-ink">{money(allInCents(sum.minPrice, v.state))}</strong> incl. service & facility fees and est. tax (order fee added once per order).{" "}
                <strong>Demonstration prices — not the event's actual face value.</strong>
              </div>
            </div>
          </section>

          <section>
            <div className="eyebrow">About</div>
            <h2 className="display mt-1 text-[28px] sm:text-[34px]">Event details</h2>
            <p className="mt-4 max-w-[680px] text-[16px] leading-relaxed text-black/75">{e.description}</p>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                ["Performer / teams", e.performers.join(", ")],
                ["Category", categoryLabel(e.category)],
                ["Date", e.endDate ? `${fmtDate(e.date)} – ${fmtDate(e.endDate)}` : fmtDate(e.date)],
                ["Start time", fmtTime(e.time)],
                ["Venue", `${v.name}, ${v.address}, ${v.city}, ${v.state} ${v.zip}`],
                ["Event information", "official"],
              ].map(([k, val]) => (
                <div key={k} className="rounded-[14px] border border-black/[0.08] bg-white p-4">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-black/45">{k}</dt>
                  <dd className="mt-1 text-[14.5px] font-medium">
                    {val === "official" ? (
                      <a className="inline-flex items-center gap-1 underline underline-offset-2" href={e.officialUrl} target="_blank" rel="noreferrer">
                        Official event information <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : (
                      val
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section>
            <div className="eyebrow">Sources</div>
            <h2 className="display mt-1 text-[28px] sm:text-[34px]">How this listing was verified</h2>
            <div className="mt-4 rounded-[18px] border border-black/[0.08] bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <VerificationBadge e={e} />
                <span className="text-[13px] text-black/55">Last checked {fmtDate(e.checkedOn)}</span>
              </div>
              <p className="mt-3 text-[14px] text-black/70">{e.verification.notes}</p>
              <ul className="mt-4 space-y-2">
                {e.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noreferrer" className="flex items-start gap-2 text-[14px] hover:underline">
                      <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-black/40" />
                      <span>
                        {s.label} <span className="text-[11px] uppercase tracking-[0.08em] text-black/40">· {s.type}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
              <a href={e.ticketUrl} target="_blank" rel="noreferrer" className="btn-line mt-5">
                Official ticket source <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-[84px] lg:self-start">
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5">
            <div className="text-[13px] text-black/55">Demo tickets from</div>
            <div className="mt-0.5 text-[34px] font-semibold tracking-tight">{money(sum.minPrice)}</div>
            <div className="text-[12.5px] text-black/55">up to {money(sum.maxPrice)} · fees shown before checkout</div>
            {past ? (
              <div className="btn-line mt-5 w-full">This event has passed</div>
            ) : (
              <Link to={`/event/${e.id}/seats`} className="btn-ink mt-5 w-full">
                Choose seats <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <p className="mt-3 flex gap-2 text-[11.5px] leading-snug text-black/50">
              <BadgeInfo className="h-4 w-4 shrink-0" /> Sightline is a demonstration marketplace. Tickets issued here are not valid for entry. Use the official ticket source for real tickets.
            </p>
          </div>
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-black/45">Venue</div>
            <Link to={`/venue/${v.id}`} className="mt-1 block text-[18px] font-semibold hover:underline">
              {v.name}
            </Link>
            <p className="text-[13.5px] text-black/60">
              {v.address}, {v.city}, {v.state} {v.zip}
            </p>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-black/70">
              <li className="flex gap-2">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-black/40" /> {v.capacity.approx}
              </li>
              <li className="flex gap-2">
                <Train className="mt-0.5 h-4 w-4 shrink-0 text-black/40" /> {v.transit}
              </li>
              <li className="flex gap-2">
                <Box className="mt-0.5 h-4 w-4 shrink-0 text-black/40" /> {v.sectionScheme}
              </li>
            </ul>
            <p className="mt-4 rounded-[12px] bg-black/[0.04] p-3 text-[12px] leading-snug text-black/60">{v.modelNote}</p>
          </div>
        </aside>
      </div>

      {more.length > 0 && (
        <section className="container-x mt-16">
          <h2 className="display text-[26px] sm:text-[32px]">More at {v.name}</h2>
          <div className="mt-5 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {more.map((x) => (
              <EventCard key={x.id} e={x} />
            ))}
          </div>
        </section>
      )}

      {/* mobile buy bar */}
      {!past && (
        <div className="fixed inset-x-0 bottom-[calc(var(--safe-bottom)+62px)] z-50 border-t border-black/10 bg-paper/95 px-4 py-3 backdrop-blur md:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-black/50">from (before fees)</div>
              <div className="text-[18px] font-semibold leading-tight">{money(sum.minPrice)}</div>
            </div>
            <FavButton eventId={e.id} className="h-11 w-11" />
            <Link to={`/event/${e.id}/seats`} className="btn-ink" data-testid="buy-tickets-mobile">
              Buy tickets
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
