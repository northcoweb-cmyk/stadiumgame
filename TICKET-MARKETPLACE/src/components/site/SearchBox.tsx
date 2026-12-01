import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Building2, CalendarDays, MapPin, Mic2, Search, X } from "lucide-react";
import { search, SearchHit } from "@/services/catalog";
import { cn } from "@/lib/utils";

const ICON = { event: CalendarDays, venue: Building2, performer: Mic2, city: MapPin } as const;

export function hitHref(h: SearchHit) {
  if (h.kind === "event") return `/event/${h.id}`;
  if (h.kind === "venue") return `/venue/${h.id}`;
  if (h.kind === "city") return `/explore?city=${encodeURIComponent(h.id)}`;
  return `/search?q=${encodeURIComponent(h.label)}`;
}

export function SearchBox({ className, dark = false, autoFocus = false, onDone, placeholder = "Search events, teams, artists, venues, cities" }: { className?: string; dark?: boolean; autoFocus?: boolean; onDone?: () => void; placeholder?: string }) {
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [act, setAct] = React.useState(-1);
  const nav = useNavigate();
  const hits = React.useMemo(() => search(q).slice(0, 8), [q]);
  const id = React.useId();
  const go = (href: string) => {
    setOpen(false);
    setQ("");
    onDone?.();
    nav(href);
  };
  const submit = () => {
    if (act >= 0 && hits[act]) go(hitHref(hits[act]));
    else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
  };
  return (
    <div className={cn("relative", className)}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn("flex h-12 items-center gap-2 rounded-full border px-4 transition", dark ? "border-white/15 bg-white/10 text-white focus-within:border-white/50" : "border-black/12 bg-white text-ink focus-within:border-ink")}
      >
        <Search className="h-[18px] w-[18px] shrink-0 opacity-60" />
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setAct(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 160)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setAct((a) => Math.min(hits.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setAct((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={placeholder}
          aria-label="Search"
          role="combobox"
          aria-expanded={open && !!q}
          aria-controls={id}
          aria-autocomplete="list"
          className={cn("h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none sm:text-[15px]", dark ? "placeholder:text-white/45" : "placeholder:text-black/40")}
          data-testid="search-input"
        />
        {q && (
          <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="grid h-8 w-8 place-items-center rounded-full opacity-60 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        )}
      </form>
      {open && q.trim().length > 0 && (
        <div id={id} role="listbox" className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-[18px] border border-black/10 bg-white text-ink shadow-2xl" data-testid="search-suggestions">
          {hits.length ? (
            hits.map((h, i) => {
              const I = ICON[h.kind];
              return (
                <button
                  key={h.kind + h.id}
                  role="option"
                  aria-selected={i === act}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(hitHref(h))}
                  className={cn("flex w-full items-center gap-3 px-4 py-3 text-left transition", i === act ? "bg-black/[0.05]" : "hover:bg-black/[0.03]")}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-black/[0.05]">
                    <I className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{h.label}</span>
                    <span className="block truncate text-[12px] text-black/50">{h.sub}</span>
                  </span>
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-black/35">{h.kind}</span>
                </button>
              );
            })
          ) : (
            <div className="px-4 py-5 text-[13px] text-black/55">
              No matches for “{q}”. Try a team (e.g. <em>Capitals</em>), an artist, a venue or a city.
            </div>
          )}
          {hits.length > 0 && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={submit} className="w-full border-t border-black/[0.06] px-4 py-3 text-left text-[13px] font-semibold hover:bg-black/[0.03]">
              See all results for “{q}” →
            </button>
          )}
        </div>
      )}
    </div>
  );
}
