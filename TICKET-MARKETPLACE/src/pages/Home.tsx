import * as React from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Box, Eye, Receipt, ShieldCheck } from "lucide-react";
import { CATEGORIES, EventRec, SPORTS, VENUES, getImage, getVenue, upcoming, venueEvents, fmtDate, fmtTime, priceRange } from "@/services/catalog";
import { money } from "@/services/pricing";
import { useStore } from "@/services/store";
import { EventCard, EventRow } from "@/components/site/EventCard";
import { EventImage } from "@/components/site/EventImage";
import { SearchBox } from "@/components/site/SearchBox";
import { VerificationBadge } from "@/components/site/VerificationBadge";

export function Rail({ title, kicker, events, to, empty }: { title: string; kicker?: string; events: EventRec[]; to?: string; empty?: string }) {
  return (
    <section className="container-x mt-14 sm:mt-20">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          {kicker && <div className="eyebrow mb-1.5">{kicker}</div>}
          <h2 className="display text-[28px] leading-none sm:text-[36px]">{title}</h2>
        </div>
        {to && (
          <Link to={to} className="flex shrink-0 items-center gap-1 text-[14px] font-semibold hover:underline">
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      {events.length ? (
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {events.map((e) => (
            <EventCard key={e.id} e={e} className="w-[78%] shrink-0 snap-start xs:w-[72%] sm:w-auto" />
          ))}
        </div>
      ) : (
        <div className="rounded-[18px] border border-dashed border-black/15 p-8 text-center text-[14px] text-black/55">{empty ?? "Nothing here yet."}</div>
      )}
    </section>
  );
}

export default function Home() {
  const { state } = useStore();
  const live = upcoming();
  const featured = live.find((e) => e.featured && e.verification.status === "official" && getImage(e.image)) ?? live.find((e) => e.featured) ?? live[0];
  const fv = featured ? getVenue(featured.venueId)! : null;
  const trending = live.filter((e) => e.trending).slice(0, 8);
  const concerts = live.filter((e) => e.category === "concert").slice(0, 8);
  const sports = live.filter((e) => SPORTS.has(e.category)).slice(0, 8);
  const comedy = live.filter((e) => e.category === "comedy" || e.category === "theater").slice(0, 8);
  const recent = state.recent.map((id) => live.find((e) => e.id === id)).filter(Boolean) as EventRec[];
  const recommended = React.useMemo(() => {
    const cats = new Map<string, number>();
    for (const id of [...state.recent, ...state.favorites.events]) {
      const e = live.find((x) => x.id === id);
      if (e) cats.set(e.category, (cats.get(e.category) || 0) + 1);
    }
    const seen = new Set([...state.recent.slice(0, 3)]);
    const scored = live
      .filter((e) => !seen.has(e.id) && e.verification.status !== "listed")
      .map((e) => ({ e, s: (cats.get(e.category) || 0) * 3 + (state.favorites.venues.includes(e.venueId) ? 2 : 0) + (e.featured ? 1 : 0) + (e.trending ? 0.5 : 0) }))
      .sort((a, b) => b.s - a.s);
    return scored.slice(0, 4).map((x) => x.e);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.recent, state.favorites]);
  const thisWeek = live.slice(0, 6);
  const popularVenues = VENUES.filter((v) => v.images.length).slice(0, 6);

  return (
    <div className="pb-8">
      {/* hero */}
      <section className="relative overflow-hidden bg-ink text-paper">
        <div className="container-x relative grid gap-10 pb-12 pt-8 sm:pt-14 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pb-20">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">
              Washington · Baltimore · Northern Virginia
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.05 }} className="display mt-4 text-[44px] leading-[0.92] xs:text-[52px] sm:text-[76px] lg:text-[88px]">
              See your seat
              <br />
              <span className="font-serif font-normal italic tracking-[-0.02em]">before</span> you buy.
            </motion.h1>
            <p className="mt-5 max-w-[480px] text-[16px] leading-relaxed text-white/65 sm:text-[17px]">
              Real upcoming events, every venue modelled in interactive 3D, and the all-in price before you check out.
            </p>
            <SearchBox dark className="mt-7 max-w-[520px]" />
            <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {CATEGORIES.filter((c) => ["concert", "nfl", "nba", "nhl", "mlb", "college-basketball", "comedy", "theater", "wrestling"].includes(c.id)).map((c) => (
                <Link key={c.id} to={`/explore?cat=${c.id}`} className="chip shrink-0 border-white/15 text-white/85 hover:border-white/50">
                  {c.label}
                </Link>
              ))}
            </div>
          </div>
          {featured && fv && (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, delay: 0.1 }}>
              <Link to={`/event/${featured.id}`} className="group relative block overflow-hidden rounded-[26px]" data-testid="featured-event">
                <EventImage event={featured} priority className="aspect-[4/5] w-full sm:aspect-[5/4]" />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent" />
                <div className="absolute left-4 top-4 flex gap-2">
                  <span className="rounded-full bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-ink">Featured</span>
                  <span className="rounded-full bg-black/50 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur">{featured.categoryLabel}</span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
                  <div className="text-[13px] font-medium text-white/70">
                    {fmtDate(featured.date)} · {fmtTime(featured.time)}
                  </div>
                  <div className="display mt-1 text-[30px] leading-[0.98] sm:text-[42px]">{featured.title}</div>
                  <div className="mt-2 text-[14px] text-white/70">
                    {fv.name} · {fv.city}, {fv.state}
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <span className="btn-paper">
                      Choose seats in 3D <ArrowRight className="h-4 w-4" />
                    </span>
                    <span className="text-[13px] text-white/70">from {money(priceRange(featured)[0])} · demo pricing</span>
                  </div>
                </div>
              </Link>
              {featured.imageCaption && <p className="mt-2 text-[11.5px] text-white/45">{featured.imageCaption}</p>}
            </motion.div>
          )}
        </div>
      </section>

      {/* coming up */}
      <section className="container-x mt-12">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="eyebrow mb-1.5">Next up</div>
            <h2 className="display text-[28px] leading-none sm:text-[36px]">Coming up soon</h2>
          </div>
          <Link to="/explore" className="flex items-center gap-1 text-[14px] font-semibold hover:underline">
            Calendar <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-2.5 lg:grid-cols-2">
          {thisWeek.map((e) => (
            <EventRow key={e.id} e={e} />
          ))}
        </div>
      </section>

      <Rail kicker="What people are opening" title="Trending" events={trending} to="/explore?sort=trending" />
      {recommended.length > 0 && <Rail kicker={state.recent.length || state.favorites.events.length ? "Based on what you browse" : "Editor's picks"} title="Recommended for you" events={recommended} />}
      <Rail kicker="Arenas, halls & amphitheaters" title="Upcoming concerts" events={concerts} to="/explore?cat=concert" />

      {/* 3D band */}
      <section className="container-x mt-16 sm:mt-24">
        <div className="grid overflow-hidden rounded-[28px] bg-ink text-paper lg:grid-cols-2">
          <div className="p-7 sm:p-12">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">The Sightline difference</div>
            <h2 className="display mt-3 text-[34px] leading-[0.95] sm:text-[52px]">
              Every seat. <span className="font-serif font-normal italic">In 3D.</span>
            </h2>
            <ul className="mt-8 space-y-5 text-[15px] text-white/75">
              {[
                [Box, "Orbit, zoom and fly into any section of a modelled stadium, arena, ballpark, theater or amphitheater."],
                [Eye, "Preview the view from your exact seat — a 3D visualization, clearly labelled, never passed off as a photo."],
                [Receipt, "Fees and tax shown with the ticket price before checkout. No surprises at the last step."],
                [ShieldCheck, "Every event links to its official source and shows how it was verified."],
              ].map(([I, t], k) => {
                const Ic = I as typeof Box;
                return (
                  <li key={k} className="flex gap-3">
                    <Ic className="mt-0.5 h-5 w-5 shrink-0 text-white" />
                    <span>{t as string}</span>
                  </li>
                );
              })}
            </ul>
            {featured && (
              <Link to={`/event/${featured.id}/seats`} className="btn-paper mt-9">
                Try the 3D seat map <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          <div className="relative min-h-[280px] bg-[#111]">
            <svg viewBox="0 0 600 460" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <defs>
                <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#111" stopOpacity="0" />
                  <stop offset="1" stopColor="#111" />
                </linearGradient>
              </defs>
              {Array.from({ length: 14 }, (_, i) => (
                <ellipse key={i} cx="300" cy="250" rx={120 + i * 15} ry={60 + i * 9} fill="none" stroke={["#f2c14e", "#b69cff", "#5fa8ff", "#38d5b8", "#a8e05f"][Math.floor(i / 3) % 5]} strokeOpacity={0.55 - i * 0.025} strokeWidth="5" strokeDasharray="3 4" />
              ))}
              <rect x="215" y="215" width="170" height="70" rx="10" fill="#1d6a39" />
              <rect x="215" y="215" width="170" height="70" rx="10" fill="none" stroke="#fff" strokeOpacity=".6" />
              <line x1="300" y1="215" x2="300" y2="285" stroke="#fff" strokeOpacity=".6" />
              <rect x="0" y="330" width="600" height="130" fill="url(#fade)" />
            </svg>
          </div>
        </div>
      </section>

      <Rail kicker="NFL · NBA · NHL · MLB · College" title="Sports" events={sports} to="/explore?group=sports" />
      <Rail kicker="Stand-up & stage" title="Comedy & theater" events={comedy} to="/explore?cat=comedy" />

      {/* venues */}
      <section className="container-x mt-16 sm:mt-24">
        <div className="mb-5 flex items-end justify-between">
          <div>
            <div className="eyebrow mb-1.5">Modelled in 3D</div>
            <h2 className="display text-[28px] leading-none sm:text-[36px]">Popular venues</h2>
          </div>
          <Link to="/venues" className="flex items-center gap-1 text-[14px] font-semibold hover:underline">
            All venues <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {popularVenues.map((v) => (
            <Link key={v.id} to={`/venue/${v.id}`} className="group relative overflow-hidden rounded-[18px]">
              <EventImage imgKey={v.images[0]} className="aspect-[4/3] w-full transition duration-500 group-hover:scale-[1.03] sm:aspect-[16/10]" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 text-white sm:p-5">
                <div className="text-[15px] font-semibold leading-tight sm:text-[20px]">{v.name}</div>
                <div className="mt-0.5 text-[12px] text-white/70 sm:text-[13px]">
                  {v.city}, {v.state} · {venueEvents(v.id).length} upcoming
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {recent.length > 0 && <Rail kicker="Pick up where you left off" title="Recently viewed" events={recent.slice(0, 4)} />}

      <section className="container-x mt-16">
        <div className="flex flex-col gap-3 rounded-[18px] border border-black/10 bg-white p-5 text-[13px] text-black/60 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Event details last verified <strong className="text-ink">Dec 1, 2026</strong>. Each listing shows its source and verification status, e.g. {featured && <VerificationBadge e={featured} />}
          </span>
          <Link to="/about" className="font-semibold text-ink hover:underline">
            How we source events →
          </Link>
        </div>
      </section>
    </div>
  );
}
