import { Link, useSearchParams } from "react-router-dom";
import { Building2, MapPin, Mic2 } from "lucide-react";
import { getEvent, getVenue, search, upcoming } from "@/services/catalog";
import { SearchBox, hitHref } from "@/components/site/SearchBox";
import { EventCard } from "@/components/site/EventCard";

export default function SearchPage() {
  const [sp] = useSearchParams();
  const q = sp.get("q") || "";
  const hits = search(q);
  const events = hits.filter((h) => h.kind === "event").map((h) => getEvent(h.id)!);
  const others = hits.filter((h) => h.kind !== "event");
  const suggestions = ["Capitals", "Wizards", "Commanders", "Gracie Abrams", "Capital One Arena", "Baltimore", "Comedy", "Hamilton"];
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Search</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">{q ? <>Results for “{q}”</> : "Find your next event"}</h1>
      <SearchBox autoFocus={!q} className="mt-6 max-w-[640px]" />
      {!q && (
        <div className="mt-6">
          <div className="text-[13px] font-semibold text-black/50">Try</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <Link key={s} to={`/search?q=${encodeURIComponent(s)}`} className="chip">
                {s}
              </Link>
            ))}
          </div>
          <div className="mt-10 text-[13px] font-semibold text-black/50">Coming up</div>
          <div className="mt-4 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {upcoming()
              .slice(0, 4)
              .map((e) => (
                <EventCard key={e.id} e={e} />
              ))}
          </div>
        </div>
      )}
      {q && !hits.length && (
        <div className="mt-10 rounded-[20px] border border-dashed border-black/15 px-6 py-14 text-center" data-testid="search-empty">
          <div className="text-[18px] font-semibold">No results for “{q}”</div>
          <p className="mx-auto mt-1 max-w-[440px] text-[14px] text-black/55">
            Check the spelling, or search for a team, artist, venue or city. The catalog only lists events we could verify, so some real events may not appear yet.
          </p>
          <Link to="/explore" className="btn-ink mt-6">
            Browse all events
          </Link>
        </div>
      )}
      {others.length > 0 && (
        <div className="mt-8 flex flex-wrap gap-2" data-testid="search-entities">
          {others.map((h) => {
            const I = h.kind === "venue" ? Building2 : h.kind === "city" ? MapPin : Mic2;
            return (
              <Link key={h.kind + h.id} to={h.kind === "performer" ? `/explore?q=${encodeURIComponent(h.label)}` : hitHref(h)} className="flex items-center gap-2 rounded-full border border-black/12 bg-white py-1.5 pl-1.5 pr-4 hover:border-black/40">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-black/[0.05]">
                  <I className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[13.5px] font-semibold leading-tight">{h.label}</span>
                  <span className="block text-[11.5px] text-black/50">{h.kind === "venue" ? getVenue(h.id)?.city : h.sub}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
      {events.length > 0 && (
        <div className="mt-8 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-4" data-testid="search-results">
          {events.map((e) => (
            <EventCard key={e.id} e={e} />
          ))}
        </div>
      )}
    </div>
  );
}
