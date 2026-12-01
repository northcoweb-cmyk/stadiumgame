/* Inventory manager — LOCAL DEMONSTRATION INVENTORY.

   Every seat in a venue model is a ticket record with a stable ID
   (`<eventId>::<section>-<row>-<seat>`). A deterministic baseline marks some
   seats sold / held by other buyers; on top of that, a per-event delta is
   persisted in localStorage (holds + seats sold in this browser). All
   mutations go through one lock (Web Locks API when available) and re-read
   storage before writing, so two tabs cannot sell the same seat.

   This is NOT a real ticket supplier. `InventoryProvider` is the seam where an
   authorised supplier integration would plug in later. */

import { hashStr, rng, VenueModel } from "@/engine/core";
import { EventRec, eventModel, getEvent, getVenue } from "./catalog";
import { PRICING, quote, Quote, seatPriceCents } from "./pricing";

export const INVENTORY_SOURCE = "Local demonstration inventory (simulated — not supplied by a venue, team or promoter)";
export type SeatStatus = "available" | "held" | "sold";
export type TicketRecord = {
  ticketId: string;
  eventId: string;
  venueId: string;
  section: string;
  row: string;
  seat: number;
  category: string;
  tierName: string;
  priceCents: number;
  currency: string;
  status: SeatStatus;
  inventorySource: string;
  lastInventoryVerification: string;
};

/** Future seam for an authorised supplier (Ticketmaster Partner API, team APIs…). */
export interface InventoryProvider {
  status(eventId: string): Promise<Uint8Array>;
  hold(eventId: string, seats: number[], holder: string): Promise<HoldResult>;
  release(eventId: string, seats: number[], holder: string): Promise<void>;
  purchase(req: PurchaseRequest): Promise<PurchaseResult>;
}

type Delta = { sold: Record<string, number>; holds: Record<string, { by: string; exp: number }> };
export type EventInventory = {
  event: EventRec;
  model: VenueModel;
  /** 0 available · 1 sold · 2 held by someone else (rendered state for a given holder) */
  base: Uint8Array;
  prices: Int32Array;
  keyOf: (i: number) => string;
  indexOf: Map<string, number>;
};

const KEY = (eventId: string) => `sightline.inv.v1.${eventId}`;
const cache = new Map<string, EventInventory>();
const listeners = new Set<(eventId: string) => void>();
let memStore: Record<string, string> = {};

function storage() {
  try {
    const t = "__sl_t";
    window.localStorage.setItem(t, "1");
    window.localStorage.removeItem(t);
    return window.localStorage;
  } catch {
    return null;
  }
}
function readDelta(eventId: string): Delta {
  const s = storage();
  const raw = s ? s.getItem(KEY(eventId)) : memStore[KEY(eventId)];
  if (!raw) return { sold: {}, holds: {} };
  try {
    const d = JSON.parse(raw) as Delta;
    return { sold: d.sold || {}, holds: d.holds || {} };
  } catch {
    return { sold: {}, holds: {} };
  }
}
function writeDelta(eventId: string, d: Delta) {
  const s = storage();
  const raw = JSON.stringify(d);
  if (s) s.setItem(KEY(eventId), raw);
  else memStore[KEY(eventId)] = raw;
  emit(eventId);
}
function emit(eventId: string) {
  listeners.forEach((f) => f(eventId));
}
export function subscribeInventory(f: (eventId: string) => void) {
  listeners.add(f);
  const onStorage = (e: StorageEvent) => {
    if (e.key && e.key.startsWith("sightline.inv.v1.")) f(e.key.slice("sightline.inv.v1.".length));
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(f);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** Serialises inventory mutations across tabs (Web Locks), falling back to an in-page queue. */
let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => T): Promise<T> {
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: { request: (n: string, cb: () => Promise<T>) => Promise<T> } }) : undefined;
  if (nav?.locks?.request) return nav.locks.request("sightline-inventory", async () => fn());
  const p = chain.then(fn);
  chain = p.catch(() => undefined);
  return p;
}

export function loadInventory(eventId: string): EventInventory {
  const hit = cache.get(eventId);
  if (hit) return hit;
  const event = getEvent(eventId);
  if (!event) throw new Error(`Unknown event ${eventId}`);
  const model = eventModel(event);
  const n = model.seats.length;
  const base = new Uint8Array(n);
  const prices = new Int32Array(n);
  // deterministic demo baseline (same run-length approach as the original component)
  const rand = rng(hashStr(eventId + "-sold"));
  const demand = Math.min(0.62, 0.22 + event.priceScale * 0.16);
  for (const S of model.sections) {
    for (const [a, b] of S.rows) {
      let i = a;
      const p = demand + (S.tier <= 1 ? 0.12 : 0) + rand() * 0.12;
      while (i < b) {
        if (rand() < p) {
          const len = 1 + Math.floor(rand() * (S.ga ? 12 : 6));
          for (let j = 0; j < len && i < b; j++) base[i++] = 1;
        } else i += 1 + Math.floor(rand() * 3);
      }
    }
  }
  const hr = rng(hashStr(eventId + "-held"));
  for (let i = 0; i < n; i++) if (!base[i] && hr() < 0.018) base[i] = 2;
  for (let i = 0; i < n; i++) prices[i] = seatPriceCents(model.seats[i], model.tiers, event.priceScale);
  const keyOf = (i: number) => {
    const s = model.seats[i];
    return `${model.sections[s.sec].id}-${s.row}-${s.num}`;
  };
  const indexOf = new Map<string, number>();
  for (let i = 0; i < n; i++) indexOf.set(keyOf(i), i);
  const inv = { event, model, base, prices, keyOf, indexOf };
  cache.set(eventId, inv);
  return inv;
}

export const ticketIdFor = (eventId: string, key: string) => `${eventId}::${key}`;
export function parseTicketId(ticketId: string) {
  const k = ticketId.indexOf("::");
  if (k < 0) return null;
  return { eventId: ticketId.slice(0, k), key: ticketId.slice(k + 2) };
}

function pruneExpired(d: Delta, now: number) {
  let changed = false;
  for (const k of Object.keys(d.holds)) {
    if (d.holds[k].exp <= now) {
      delete d.holds[k];
      changed = true;
    }
  }
  return changed;
}

/** Current status array for rendering, from the point of view of `holder`. Seats held by `holder` show as available (they render as "selected"). */
export function statusFor(eventId: string, holder: string, now = Date.now()) {
  const inv = loadInventory(eventId);
  const st = new Uint8Array(inv.base);
  const d = readDelta(eventId);
  for (const k of Object.keys(d.sold)) {
    const i = inv.indexOf.get(k);
    if (i !== undefined) st[i] = 1;
  }
  const mine: number[] = [];
  let exp = 0;
  for (const [k, h] of Object.entries(d.holds)) {
    if (h.exp <= now) continue;
    const i = inv.indexOf.get(k);
    if (i === undefined || st[i] === 1) continue;
    if (h.by === holder) {
      mine.push(i);
      exp = exp ? Math.min(exp, h.exp) : h.exp;
      st[i] = 0;
    } else st[i] = 2;
  }
  return { status: st, mine: mine.sort((a, b) => a - b), holdExpiresAt: exp };
}

export type HoldResult = { ok: boolean; held: number[]; rejected: { seat: number; reason: string }[]; expiresAt: number };

export function holdSeats(eventId: string, seats: number[], holder: string, now = Date.now()): Promise<HoldResult> {
  return withLock(() => {
    const inv = loadInventory(eventId);
    const d = readDelta(eventId);
    pruneExpired(d, now);
    const myKeys = Object.entries(d.holds).filter(([, h]) => h.by === holder);
    const exp = myKeys.length ? Math.min(...myKeys.map(([, h]) => h.exp)) : now + PRICING.holdMinutes * 60_000;
    const held: number[] = [];
    const rejected: { seat: number; reason: string }[] = [];
    let count = myKeys.length;
    for (const i of seats) {
      if (!Number.isInteger(i) || i < 0 || i >= inv.model.seats.length) {
        rejected.push({ seat: i, reason: "invalid-seat" });
        continue;
      }
      const k = inv.keyOf(i);
      if (inv.base[i] === 1 || d.sold[k]) {
        rejected.push({ seat: i, reason: "sold" });
        continue;
      }
      if (inv.base[i] === 2) {
        rejected.push({ seat: i, reason: "held" });
        continue;
      }
      const h = d.holds[k];
      if (h && h.by !== holder) {
        rejected.push({ seat: i, reason: "held" });
        continue;
      }
      if (h && h.by === holder) {
        held.push(i);
        continue;
      }
      if (count >= PRICING.maxTicketsPerEvent) {
        rejected.push({ seat: i, reason: "limit" });
        continue;
      }
      d.holds[k] = { by: holder, exp };
      held.push(i);
      count++;
    }
    writeDelta(eventId, d);
    return { ok: rejected.length === 0, held, rejected, expiresAt: exp };
  });
}

export function releaseSeats(eventId: string, seats: number[] | "all", holder: string): Promise<void> {
  return withLock(() => {
    const inv = loadInventory(eventId);
    const d = readDelta(eventId);
    if (seats === "all") {
      for (const [k, h] of Object.entries(d.holds)) if (h.by === holder) delete d.holds[k];
    } else
      for (const i of seats) {
        const k = inv.keyOf(i);
        if (d.holds[k]?.by === holder) delete d.holds[k];
      }
    writeDelta(eventId, d);
  });
}

/** Simulated other buyers (demo realism). Never touches held or sold seats. */
export function simulateSales(eventId: string, seats: number[]): Promise<number[]> {
  return withLock(() => {
    const inv = loadInventory(eventId);
    const d = readDelta(eventId);
    pruneExpired(d, Date.now());
    const done: number[] = [];
    for (const i of seats) {
      const k = inv.keyOf(i);
      if (inv.base[i] || d.sold[k] || d.holds[k]) continue;
      d.sold[k] = -1;
      done.push(i);
    }
    if (done.length) writeDelta(eventId, d);
    return done;
  });
}

export type PurchaseRequest = { eventId: string; seats: number[]; holder: string; expectedTotalCents: number; now?: number };
export type PurchaseResult =
  | { ok: true; tickets: TicketRecord[]; quote: Quote }
  | { ok: false; error: string; detail?: string };

/** Transactional purchase: validates everything under the lock, then commits all seats or none. */
export function purchaseSeats(req: PurchaseRequest): Promise<PurchaseResult> {
  return withLock((): PurchaseResult => {
    const now = req.now ?? Date.now();
    const event = getEvent(req.eventId);
    if (!event) return { ok: false, error: "invalid-event" };
    const venue = getVenue(event.venueId)!;
    const inv = loadInventory(req.eventId);
    if (!req.seats.length) return { ok: false, error: "empty" };
    if (new Set(req.seats).size !== req.seats.length) return { ok: false, error: "duplicate-seat" };
    if (req.seats.length > PRICING.maxTicketsPerEvent) return { ok: false, error: "limit" };
    const d = readDelta(req.eventId);
    const prices: number[] = [];
    for (const i of req.seats) {
      if (!Number.isInteger(i) || i < 0 || i >= inv.model.seats.length) return { ok: false, error: "invalid-seat", detail: String(i) };
      const k = inv.keyOf(i);
      if (inv.base[i] === 1 || d.sold[k]) return { ok: false, error: "sold", detail: k };
      const h = d.holds[k];
      if (!h || h.by !== req.holder) return { ok: false, error: "not-held", detail: k };
      if (h.exp <= now) return { ok: false, error: "hold-expired", detail: k };
      const p = inv.prices[i];
      if (!Number.isInteger(p) || p <= 0) return { ok: false, error: "invalid-price", detail: k };
      prices.push(p);
    }
    const q = quote(prices, venue.state);
    if (q.total !== req.expectedTotalCents || q.total < 0) return { ok: false, error: "total-mismatch", detail: `${q.total} != ${req.expectedTotalCents}` };
    const stamp = new Date(now).toISOString();
    const tickets: TicketRecord[] = [];
    for (const i of req.seats) {
      const k = inv.keyOf(i);
      d.sold[k] = now;
      delete d.holds[k];
      tickets.push(recordFor(inv, i, "sold", stamp));
    }
    writeDelta(req.eventId, d);
    return { ok: true, tickets, quote: q };
  });
}

function recordFor(inv: EventInventory, i: number, status: SeatStatus, stamp: string): TicketRecord {
  const s = inv.model.seats[i];
  const S = inv.model.sections[s.sec];
  const t = inv.model.tiers[s.tier];
  return {
    ticketId: ticketIdFor(inv.event.id, inv.keyOf(i)),
    eventId: inv.event.id,
    venueId: inv.event.venueId,
    section: S.id,
    row: s.row,
    seat: s.num,
    category: t.category,
    tierName: t.name,
    priceCents: inv.prices[i],
    currency: PRICING.currency,
    status,
    inventorySource: INVENTORY_SOURCE,
    lastInventoryVerification: stamp,
  };
}

/** Full inventory listing in the ticket-record format (used by tests and the data export). */
export function listInventory(eventId: string, now = Date.now()): TicketRecord[] {
  const inv = loadInventory(eventId);
  const d = readDelta(eventId);
  const stamp = new Date(now).toISOString();
  return inv.model.seats.map((_, i) => {
    const k = inv.keyOf(i);
    const h = d.holds[k];
    const status: SeatStatus = inv.base[i] === 1 || d.sold[k] ? "sold" : inv.base[i] === 2 || (h && h.exp > now) ? "held" : "available";
    return recordFor(inv, i, status, stamp);
  });
}

export function availabilitySummary(eventId: string) {
  const inv = loadInventory(eventId);
  const d = readDelta(eventId);
  let avail = 0;
  let min = Infinity,
    max = 0;
  for (let i = 0; i < inv.base.length; i++) {
    const p = inv.prices[i];
    if (p < min) min = p;
    if (p > max) max = p;
    if (!inv.base[i] && !d.sold[inv.keyOf(i)]) avail++;
  }
  const total = inv.base.length;
  const pct = avail / total;
  return { avail, total, pct, minPrice: min, maxPrice: max, label: pct < 0.12 ? "Almost gone" : pct < 0.3 ? "Limited" : "Good availability" };
}

/** Test helper. */
export function __resetInventory() {
  cache.clear();
  memStore = {};
  const s = storage();
  if (s) for (const k of Object.keys(s)) if (k.startsWith("sightline.inv.v1.")) s.removeItem(k);
}
