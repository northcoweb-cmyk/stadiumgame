/* Event + venue database access (bundled JSON, no network). */

import eventsJson from "@/data/events.json";
import venuesJson from "@/data/venues.json";
import imagesJson from "@/data/images.json";
import { buildVenueModel, LayoutSpec } from "@/engine/build";
import type { VenueModel } from "@/engine/core";

export type Source = { label: string; url: string; type: string };
export type EventCategory =
  | "concert" | "nfl" | "nba" | "nhl" | "mlb" | "college-football" | "college-basketball" | "soccer" | "wrestling" | "ufc" | "comedy" | "theater" | "festival" | "other";
export type EventRec = {
  id: string;
  title: string;
  performers: string[];
  primaryPerformer: string;
  category: EventCategory;
  categoryLabel: string;
  date: string;
  endDate?: string;
  time: string | null;
  timeNote: string | null;
  timezone: string;
  venueId: string;
  layout: string;
  description: string;
  officialUrl: string;
  ticketUrl: string;
  sources: Source[];
  verification: { status: "official" | "press" | "listed"; notes: string };
  checkedOn: string;
  image: string;
  imageCaption?: string;
  priceScale: number;
  featured: boolean;
  trending: boolean;
};
export type VenueRec = {
  id: string;
  name: string;
  formerNames: string[];
  address: string;
  city: string;
  state: string;
  zip: string;
  country: string;
  category: string;
  region: string;
  lat: number;
  lng: number;
  capacity: { value: number | null; approx: string; note: string };
  description: string;
  transit: string;
  officialUrl: string;
  referencePlan: { label: string; url: string };
  sectionScheme: string;
  seatNumbering: string;
  modelAccuracy: string;
  modelNote: string;
  images: string[];
  layouts: Record<string, LayoutSpec>;
  sources: { label: string; url: string }[];
};
export type ImageRec = { src: string; title: string; author: string; license: string; licenseUrl: string | null; sourceUrl: string; credit: string; dateTaken: string; modified: string };

export const EVENTS = eventsJson as unknown as EventRec[];
export const VENUES = venuesJson as unknown as VenueRec[];
export const IMAGES = imagesJson as unknown as Record<string, ImageRec>;

const eventById = new Map(EVENTS.map((e) => [e.id, e]));
const venueById = new Map(VENUES.map((v) => [v.id, v]));

export const getEvent = (id: string) => eventById.get(id);
export const getVenue = (id: string) => venueById.get(id);
export const getImage = (key?: string) => (key ? IMAGES[key] : undefined);
export const imageUrl = (key?: string) => {
  const im = getImage(key);
  return im ? `${import.meta.env.BASE_URL}${im.src}` : undefined;
};

export function eventModel(e: EventRec): VenueModel {
  const v = getVenue(e.venueId);
  if (!v) throw new Error(`Unknown venue ${e.venueId}`);
  const spec = v.layouts[e.layout];
  if (!spec) throw new Error(`Venue ${v.id} has no layout ${e.layout}`);
  return buildVenueModel(`${v.id}:${e.layout}`, spec);
}
export function venueModel(v: VenueRec, layout?: string): VenueModel {
  const key = layout && v.layouts[layout] ? layout : Object.keys(v.layouts)[0];
  return buildVenueModel(`${v.id}:${key}`, v.layouts[key]);
}

/* ── categories ── */
export const CATEGORIES: { id: EventCategory; label: string; group: "Concerts" | "Sports" | "Comedy & Theater" | "More" }[] = [
  { id: "concert", label: "Concerts", group: "Concerts" },
  { id: "nfl", label: "NFL", group: "Sports" },
  { id: "nba", label: "NBA", group: "Sports" },
  { id: "nhl", label: "NHL", group: "Sports" },
  { id: "mlb", label: "MLB", group: "Sports" },
  { id: "college-football", label: "College Football", group: "Sports" },
  { id: "college-basketball", label: "College Basketball", group: "Sports" },
  { id: "soccer", label: "Soccer", group: "Sports" },
  { id: "wrestling", label: "Wrestling", group: "Sports" },
  { id: "ufc", label: "UFC", group: "Sports" },
  { id: "comedy", label: "Comedy", group: "Comedy & Theater" },
  { id: "theater", label: "Theater", group: "Comedy & Theater" },
  { id: "festival", label: "Festivals", group: "More" },
  { id: "other", label: "Other Live Events", group: "More" },
];
export const SPORTS = new Set<EventCategory>(["nfl", "nba", "nhl", "mlb", "college-football", "college-basketball", "soccer", "wrestling", "ufc"]);
export const categoryLabel = (c: string) => CATEGORIES.find((x) => x.id === c)?.label ?? c;

/* ── dates (timezone-safe: event dates are local Eastern wall-clock values) ── */
const parts = (d: string) => d.split("-").map(Number) as [number, number, number];
const utc = (d: string) => {
  const [y, m, dd] = parts(d);
  return new Date(Date.UTC(y, m - 1, dd, 12));
};
export const fmtDate = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric", year: "numeric" }) => utc(d).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
export const fmtDow = (d: string) => utc(d).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
export const fmtMonth = (d: string) => utc(d).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
export const fmtDay = (d: string) => String(parts(d)[2]);
export function fmtTime(t: string | null) {
  if (!t) return "Time TBA";
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const hh = h % 12 || 12;
  return `${hh}:${String(m).padStart(2, "0")} ${ap} ET`;
}
export function todayISO(now = new Date()) {
  // "today" in US Eastern time
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
  return f.format(now);
}
export const isPast = (e: EventRec, now = new Date()) => (e.endDate || e.date) < todayISO(now);
export const upcoming = (now = new Date()) => EVENTS.filter((e) => !isPast(e, now));

export function venueEvents(venueId: string, now = new Date()) {
  return upcoming(now).filter((e) => e.venueId === venueId);
}

export const CITIES = Array.from(new Set(VENUES.map((v) => `${v.city}, ${v.state}`))).sort();
export const venueCity = (v: VenueRec) => `${v.city}, ${v.state}`;

/* ── search ── */
export type SearchHit =
  | { kind: "event"; id: string; label: string; sub: string; score: number }
  | { kind: "venue"; id: string; label: string; sub: string; score: number }
  | { kind: "performer"; id: string; label: string; sub: string; score: number }
  | { kind: "city"; id: string; label: string; sub: string; score: number };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
function scoreText(q: string, text: string) {
  const t = norm(text);
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.split(" ").some((w) => w.startsWith(q))) return 60;
  if (t.includes(q)) return 40;
  const qs = q.split(" ");
  if (qs.length > 1 && qs.every((w) => t.includes(w))) return 30;
  return 0;
}

export function search(raw: string, now = new Date()): SearchHit[] {
  const q = norm(raw);
  if (!q) return [];
  const hits: SearchHit[] = [];
  const live = upcoming(now);
  const performers = new Map<string, number>();
  for (const e of live) {
    const v = getVenue(e.venueId)!;
    const s = Math.max(scoreText(q, e.title), ...e.performers.map((p) => scoreText(q, p)), scoreText(q, e.categoryLabel) * 0.6, scoreText(q, v.name) * 0.5, scoreText(q, v.city) * 0.5);
    if (s > 0) hits.push({ kind: "event", id: e.id, label: e.title, sub: `${fmtDate(e.date, { month: "short", day: "numeric" })} · ${v.name}`, score: s });
    for (const p of e.performers) {
      const ps = scoreText(q, p);
      if (ps > 0) performers.set(p, Math.max(performers.get(p) || 0, ps + 5));
    }
  }
  for (const [p, s] of performers) {
    const n = live.filter((e) => e.performers.includes(p)).length;
    hits.push({ kind: "performer", id: p, label: p, sub: `${n} upcoming ${n === 1 ? "event" : "events"}`, score: s });
  }
  for (const v of VENUES) {
    const s = Math.max(scoreText(q, v.name), ...v.formerNames.map((n) => scoreText(q, n) * 0.8));
    if (s > 0) hits.push({ kind: "venue", id: v.id, label: v.name, sub: `${v.city}, ${v.state}`, score: s + 2 });
  }
  for (const c of CITIES) {
    const s = scoreText(q, c);
    if (s > 0) hits.push({ kind: "city", id: c, label: c, sub: `${live.filter((e) => venueCity(getVenue(e.venueId)!) === c).length} upcoming events`, score: s });
  }
  return hits.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
}

/* ── price range without building geometry (for cards & filters) ── */
import { ARENA_TIERS } from "@/engine/layouts/arena";
import { FOOTBALL_TIERS } from "@/engine/layouts/football";
import { BASEBALL_TIERS } from "@/engine/layouts/baseball";
import { AMPHI_TIERS, THEATER_TIERS } from "@/engine/layouts/theater";
import type { TierDef } from "@/engine/core";

export function tiersFor(e: EventRec): TierDef[] {
  const spec = getVenue(e.venueId)?.layouts[e.layout];
  if (!spec) return [];
  switch (spec.type) {
    case "arena":
      return ARENA_TIERS[spec.cfg.variant];
    case "football":
      return FOOTBALL_TIERS;
    case "baseball":
      return BASEBALL_TIERS;
    case "theater":
      return THEATER_TIERS;
    case "amphitheater":
      return AMPHI_TIERS;
  }
}
/** [min, max] demo seat price in cents (before fees). */
export function priceRange(e: EventRec): [number, number] {
  const t = tiersFor(e);
  const lo = Math.min(...t.map((x) => x.base)) * e.priceScale * 0.85;
  const hi = Math.max(...t.map((x) => x.base)) * e.priceScale * 1.12;
  return [Math.max(100, Math.round(lo) * 100), Math.round(hi) * 100];
}
