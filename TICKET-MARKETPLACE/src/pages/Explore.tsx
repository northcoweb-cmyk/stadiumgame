import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, Loader2, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, CITIES, EventRec, SPORTS, VENUES, getVenue, priceRange, todayISO, upcoming, venueCity } from "@/services/catalog";
import { availabilitySummary } from "@/services/inventory";
import { money } from "@/services/pricing";
import { EventCard, EventRow } from "@/components/site/EventCard";
import { cn } from "@/lib/utils";

const availCache = new Map<string, ReturnType<typeof availabilitySummary>>();
function useAvailability(ids: string[], enabled: boolean) {
  const [, force] = React.useState(0);
  const missing = enabled ? ids.filter((id) => !availCache.has(id)) : [];
  React.useEffect(() => {
    if (!missing.length) return;
    let alive = true;
    let k = 0;
    const step = () => {
      if (!alive || k >= missing.length) return;
      const id = missing[k++];
      if (!availCache.has(id)) availCache.set(id, availabilitySummary(id));
      force((x) => x + 1);
      setTimeout(step, 0);
    };
    setTimeout(step, 0);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing.join("|")]);
  return { get: (id: string) => availCache.get(id), pending: missing.length };
}

const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};

export default function Explore() {
  const [sp, setSp] = useSearchParams();
  const cat = sp.get("cat") || "";
  const group = sp.get("group") || "";
  const city = sp.get("city") || "";
  const venue = sp.get("venue") || "";
  const when = sp.get("when") || "any";
  const from = sp.get("from") || "";
  const to = sp.get("to") || "";
  const max = Number(sp.get("max") || 0);
  const avail = sp.get("avail") || "any";
  const sort = sp.get("sort") || "date";
  const q = sp.get("q") || "";
  const [view, setView] = React.useState<"grid" | "list">("grid");
  const [showFilters, setShowFilters] = React.useState(false);

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k === "cat") n.delete("group");
    if (k === "group") n.delete("cat");
    if (k === "when" && v !== "custom") {
      n.delete("from");
      n.delete("to");
    }
    setSp(n, { replace: true });
  };

  const today = todayISO();
  const range: [string, string] =
    when === "week" ? [today, addDays(today, 7)] : when === "month" ? [today, addDays(today, 31)] : when === "3m" ? [today, addDays(today, 92)] : when === "custom" ? [from || today, to || "9999-12-31"] : [today, "9999-12-31"];

  const base = upcoming().filter((e) => {
    const v = getVenue(e.venueId)!;
    if (cat && e.category !== cat) return false;
    if (group === "sports" && !SPORTS.has(e.category)) return false;
    if (city && venueCity(v) !== city) return false;
    if (venue && e.venueId !== venue) return false;
    if (e.date < range[0] || e.date > range[1]) return false;
    if (max && priceRange(e)[0] > max * 100) return false;
    if (q) {
      const hay = `${e.title} ${e.performers.join(" ")} ${v.name} ${v.city}`.toLowerCase();
      if (!q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  const av = useAvailability(
    base.map((e) => e.id),
    avail !== "any",
  );
  let list = base.filter((e) => {
    if (avail === "any") return true;
    const s = av.get(e.id);
    if (!s) return true;
    if (avail === "good") return s.pct >= 0.3;
    if (avail === "limited") return s.pct < 0.3;
    return true;
  });
  list = [...list].sort((a, b) => {
    if (sort === "price") return priceRange(a)[0] - priceRange(b)[0];
    if (sort === "trending") return Number(b.trending) - Number(a.trending) || a.date.localeCompare(b.date);
    return (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99"));
  });
  const activeCat = CATEGORIES.find((c) => c.id === cat);
  const title = activeCat ? activeCat.label : group === "sports" ? "Sports" : "All events";
  const filterCount = [city, venue, when !== "any" ? when : "", max ? "max" : "", avail !== "any" ? avail : "", q].filter(Boolean).length;
  const emptyCategory = cat && !upcoming().some((e) => e.category === cat);

  const Filters = (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
      <div>
        <label className="label" htmlFor="f-when">
          Date
        </label>
        <select id="f-when" className="input" value={when} onChange={(e) => set("when", e.target.value === "any" ? "" : e.target.value)}>
          <option value="any">Any date</option>
          <option value="week">Next 7 days</option>
          <option value="month">Next 30 days</option>
          <option value="3m">Next 3 months</option>
          <option value="custom">Custom range…</option>
        </select>
        {when === "custom" && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <input aria-label="From date" type="date" className="input" value={from} min={today} onChange={(e) => set("from", e.target.value)} />
            <input aria-label="To date" type="date" className="input" value={to} min={from || today} onChange={(e) => set("to", e.target.value)} />
          </div>
        )}
      </div>
      <div>
        <label className="label" htmlFor="f-city">
          City
        </label>
        <select id="f-city" className="input" value={city} onChange={(e) => set("city", e.target.value)}>
          <option value="">All cities</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-venue">
          Venue
        </label>
        <select id="f-venue" className="input" value={venue} onChange={(e) => set("venue", e.target.value)}>
          <option value="">All venues</option>
          {VENUES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="f-max">
          Starting price up to {max ? money(max * 100) : "any"}
        </label>
        <input id="f-max" type="range" min={0} max={300} step={10} value={max} onChange={(e) => set("max", e.target.value === "0" ? "" : e.target.value)} className="w-full accent-black" />
        <div className="mt-1 flex justify-between text-[11px] text-black/45">
          <span>Any</span>
          <span>$300</span>
        </div>
      </div>
      <div>
        <span className="label">Availability</span>
        <div className="flex flex-wrap gap-2">
          {[
            ["any", "Any"],
            ["good", "Good availability"],
            ["limited", "Limited / selling fast"],
          ].map(([k, l]) => (
            <button key={k} type="button" onClick={() => set("avail", k === "any" ? "" : k)} className={cn("chip", avail === k && "chip-on")}>
              {l}
            </button>
          ))}
        </div>
        {avail !== "any" && av.pending > 0 && (
          <div className="mt-2 flex items-center gap-1.5 text-[12px] text-black/50">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking demo inventory… ({av.pending} left)
          </div>
        )}
      </div>
      {filterCount > 0 && (
        <button type="button" className="btn-line w-full" onClick={() => setSp(new URLSearchParams(cat ? { cat } : group ? { group } : {}), { replace: true })}>
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Explore</div>
      <h1 className="display mt-2 text-[40px] leading-[0.95] sm:text-[60px]">{title}</h1>
      <p className="mt-2 text-[14px] text-black/55">
        {list.length} upcoming {list.length === 1 ? "event" : "events"} · DC, Maryland, Northern Virginia & more
      </p>

      {/* categories */}
      <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" data-testid="category-chips">
        <button type="button" className={cn("chip shrink-0", !cat && !group && "chip-on")} onClick={() => setSp(new URLSearchParams(), { replace: true })}>
          All
        </button>
        <button type="button" className={cn("chip shrink-0", group === "sports" && "chip-on")} onClick={() => set("group", "sports")}>
          All sports
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" className={cn("chip shrink-0", cat === c.id && "chip-on")} onClick={() => set("cat", c.id)}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-6 flex items-center gap-2">
        <button type="button" className="btn-line min-h-[40px] px-4 lg:hidden" onClick={() => setShowFilters(true)}>
          <SlidersHorizontal className="h-4 w-4" /> Filters {filterCount ? `(${filterCount})` : ""}
        </button>
        {q && (
          <span className="chip chip-on">
            “{q}”
            <button aria-label="Clear text filter" onClick={() => set("q", "")}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <select aria-label="Sort events" className="h-10 rounded-full border border-black/12 bg-white px-3 text-[13px] font-medium outline-none" value={sort} onChange={(e) => set("sort", e.target.value === "date" ? "" : e.target.value)}>
            <option value="date">Sort: Date</option>
            <option value="price">Sort: Lowest price</option>
            <option value="trending">Sort: Trending</option>
          </select>
          <div className="hidden rounded-full border border-black/12 p-0.5 sm:flex">
            {(["grid", "list"] as const).map((v) => (
              <button key={v} type="button" onClick={() => setView(v)} className={cn("h-9 rounded-full px-3 text-[13px] font-medium capitalize", view === v ? "bg-ink text-paper" : "text-black/60")}>
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-[84px]">{Filters}</div>
        </aside>
        <div className="min-w-0">
          {list.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-black/15 px-6 py-14 text-center" data-testid="empty-state">
              <CalendarDays className="mx-auto h-8 w-8 text-black/30" />
              <div className="mt-3 text-[18px] font-semibold">{emptyCategory ? `No verified ${activeCat?.label ?? ""} events right now` : "No events match these filters"}</div>
              <p className="mx-auto mt-1 max-w-[440px] text-[14px] text-black/55">
                {emptyCategory
                  ? "We only publish events whose date, venue and performers we could verify from an official or press source. None in this category passed verification for the current catalog."
                  : "Try widening the date range, choosing another city, or clearing filters."}
              </p>
            </div>
          ) : view === "grid" ? (
            <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3" data-testid="results">
              {list.map((e: EventRec) => (
                <EventCard key={e.id} e={e} />
              ))}
            </div>
          ) : (
            <div className="grid gap-2.5" data-testid="results">
              {list.map((e) => (
                <EventRow key={e.id} e={e} />
              ))}
            </div>
          )}
        </div>
      </div>

      {showFilters && (
        <div className="fixed inset-0 z-[70] flex items-end bg-black/40 lg:hidden" onClick={() => setShowFilters(false)}>
          <div className="max-h-[88svh] w-full overflow-y-auto rounded-t-[24px] bg-paper p-5 pb-[calc(var(--safe-bottom)+20px)]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filters">
            <div className="mb-5 flex items-center justify-between">
              <div className="text-[18px] font-semibold">Filters</div>
              <button aria-label="Close filters" className="grid h-10 w-10 place-items-center rounded-full bg-black/5" onClick={() => setShowFilters(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            {Filters}
            <button className="btn-ink mt-6 w-full" onClick={() => setShowFilters(false)}>
              Show {list.length} events
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
