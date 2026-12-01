import * as React from "react";
import { Link, useParams } from "react-router-dom";
import { Box, ExternalLink, MapPin, Train, Users } from "lucide-react";
import { VENUES, getImage, getVenue, venueEvents, venueModel } from "@/services/catalog";
import { EventImage } from "@/components/site/EventImage";
import { EventRow } from "@/components/site/EventCard";
import { FavButton } from "@/components/site/FavButton";
import { VenueThumb } from "@/components/site/VenueThumb";
import NotFound from "./NotFound";
import { cn } from "@/lib/utils";

export default function VenuesPage() {
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Venues</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">Every venue, in 3D</h1>
      <p className="mt-3 max-w-[640px] text-[15px] text-black/60">Stadiums, arenas, a ballpark, music halls, theaters and amphitheaters across the DC region (plus MetLife Stadium for the Army–Navy Game). Each 3D model is an approximation built from the venue's published level scheme.</p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {VENUES.map((v) => {
          const n = venueEvents(v.id).length;
          return (
            <Link key={v.id} to={`/venue/${v.id}`} className="group overflow-hidden rounded-[20px] border border-black/[0.08] bg-white transition hover:border-black/25" data-testid="venue-card">
              <div className="relative">
                <EventImage imgKey={v.images[0]} className="aspect-[16/10] w-full" />
                <FavButton venueId={v.id} dark className="absolute right-3 top-3 h-9 w-9" />
                <span className="absolute left-3 top-3 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold">{v.category}</span>
              </div>
              <div className="p-4">
                <div className="text-[17px] font-semibold group-hover:underline">{v.name}</div>
                <div className="mt-0.5 text-[13px] text-black/55">
                  {v.city}, {v.state} · {n ? `${n} upcoming` : "No verified upcoming events"}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function VenuePage() {
  const { id = "" } = useParams();
  const v = getVenue(id);
  const layouts = v ? Object.keys(v.layouts) : [];
  const [layout, setLayout] = React.useState(layouts[0]);
  React.useEffect(() => setLayout(layouts[0]), [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const model = React.useMemo(() => (v ? venueModel(v, layout) : null), [v, layout]);
  if (!v || !model) return <NotFound />;
  const events = venueEvents(v.id);
  return (
    <div className="pb-16">
      <section className="bg-ink text-paper">
        <div className="container-x grid gap-8 pb-10 pt-6 lg:grid-cols-2 lg:items-end lg:pt-10">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">{v.category}</div>
            <h1 className="display mt-3 text-[40px] leading-[0.95] sm:text-[64px]">{v.name}</h1>
            {v.formerNames.length > 0 && <p className="mt-2 text-[13px] text-white/50">Formerly {v.formerNames.join(", ")}</p>}
            <p className="mt-4 max-w-[560px] text-[15px] leading-relaxed text-white/70">{v.description}</p>
            <div className="mt-5 flex items-center gap-3">
              <FavButton venueId={v.id} dark className="h-11 w-11" />
              <a href={v.officialUrl} target="_blank" rel="noreferrer" className="btn-line-dark">
                Official site <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div>
            <EventImage imgKey={v.images[0]} showCredit className="aspect-[16/10] w-full rounded-[22px]" />
          </div>
        </div>
      </section>
      <div className="container-x mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-12">
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="eyebrow">3D model</div>
                <h2 className="display mt-1 text-[28px] sm:text-[34px]">Seating configurations</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {layouts.map((l) => (
                  <button key={l} type="button" onClick={() => setLayout(l)} className={cn("chip capitalize", l === layout && "chip-on")}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 overflow-hidden rounded-[22px] bg-ink">
              <VenueThumb model={model} className="block aspect-[16/10] w-full" />
            </div>
            <p className="mt-3 text-[12.5px] text-black/55">
              {model.sections.length} sections · {model.seats.length.toLocaleString()} modelled seats. {v.modelNote}
            </p>
            {events.find((e) => e.layout === layout) && (
              <Link to={`/event/${events.find((e) => e.layout === layout)!.id}/seats`} className="btn-ink mt-4">
                Open interactive seat map
              </Link>
            )}
          </section>
          <section>
            <div className="eyebrow">Calendar</div>
            <h2 className="display mt-1 text-[28px] sm:text-[34px]">Upcoming at {v.name}</h2>
            {events.length ? (
              <div className="mt-5 grid gap-2.5">
                {events.map((e) => (
                  <EventRow key={e.id} e={e} />
                ))}
              </div>
            ) : (
              <div className="mt-5 rounded-[18px] border border-dashed border-black/15 p-8 text-center text-[14px] text-black/55">No upcoming events at this venue could be verified for the current catalog.</div>
            )}
          </section>
          {v.images.length > 1 && (
            <section>
              <div className="eyebrow">Venue photography</div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {v.images.slice(1).map((k) => (
                  <figure key={k}>
                    <EventImage imgKey={k} className="aspect-[16/10] w-full rounded-[16px]" />
                    <figcaption className="mt-1.5 text-[11.5px] text-black/50">
                      {getImage(k)?.title} — {getImage(k)?.author}, {getImage(k)?.license}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="space-y-5 lg:sticky lg:top-[84px] lg:self-start">
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5 text-[13.5px]">
            <ul className="space-y-3 text-black/70">
              <li className="flex gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-black/40" />
                {v.address}, {v.city}, {v.state} {v.zip}, {v.country}
              </li>
              <li className="flex gap-2">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-black/40" />
                <span>
                  {v.capacity.approx}
                  <span className="block text-[11.5px] text-black/45">{v.capacity.note}</span>
                </span>
              </li>
              <li className="flex gap-2">
                <Train className="mt-0.5 h-4 w-4 shrink-0 text-black/40" />
                {v.transit}
              </li>
              <li className="flex gap-2">
                <Box className="mt-0.5 h-4 w-4 shrink-0 text-black/40" />
                <span>
                  {v.sectionScheme}
                  <span className="block text-[11.5px] text-black/45">{v.seatNumbering}</span>
                </span>
              </li>
            </ul>
            <a href={v.referencePlan.url} target="_blank" rel="noreferrer" className="btn-line mt-5 w-full">
              {v.referencePlan.label} <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5 text-[12.5px] text-black/60">
            <div className="text-[13px] font-semibold text-ink">Sources</div>
            <ul className="mt-2 space-y-1.5">
              {v.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
