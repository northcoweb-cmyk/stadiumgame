/* App state: account, cart (backed by inventory holds), orders, favorites,
   recently viewed. Persisted to localStorage; no backend, no external auth. */

import * as React from "react";
import { getEvent, getVenue } from "./catalog";
import { holdSeats, loadInventory, purchaseSeats, releaseSeats, statusFor, subscribeInventory, TicketRecord } from "./inventory";
import { PRICING, Quote, combineQuotes, quote } from "./pricing";

export type CartLine = { eventId: string; seats: number[]; addedAt: number };
export type IssuedTicket = TicketRecord & {
  orderId: string;
  sectionName: string;
  level: string;
  ga: boolean;
  holderName: string;
  issuedAt: string;
  ticketStatus: "demo-issued" | "demo-transferred";
};
export type Order = {
  id: string;
  createdAt: string;
  eventId: string;
  buyer: { name: string; email: string };
  tickets: IssuedTicket[];
  quote: Quote;
  status: "confirmed (demo)";
  paymentNote: string;
};
export type Profile = { displayName: string; email: string; homeCity: string; allInPricing: boolean; reduceMotion: boolean; simulatedDemand: boolean; emailUpdates: boolean };
type Persisted = { v: 1; holder: string; profile: Profile; cart: CartLine[]; orders: Order[]; favorites: { events: string[]; venues: string[] }; recent: string[] };

const KEY = "sightline.app.v1";
const rid = (n = 10) => {
  const a = new Uint8Array(n);
  (globalThis.crypto || ({} as Crypto)).getRandomValues?.(a);
  return Array.from(a, (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
};
const fresh = (): Persisted => ({
  v: 1,
  holder: "h_" + rid(12),
  profile: { displayName: "", email: "", homeCity: "Washington, DC", allInPricing: false, reduceMotion: false, simulatedDemand: true, emailUpdates: false },
  cart: [],
  orders: [],
  favorites: { events: [], venues: [] },
  recent: [],
});
function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const p = JSON.parse(raw) as Persisted;
    if (p.v !== 1) return fresh();
    const f = fresh();
    return { ...f, ...p, profile: { ...f.profile, ...p.profile }, favorites: { ...f.favorites, ...p.favorites } };
  } catch {
    return fresh();
  }
}
function save(p: Persisted) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full / private mode: state stays in memory */
  }
}

export type Toast = { id: number; text: string; tone: "info" | "good" | "warn" };

type Ctx = {
  state: Persisted;
  holder: string;
  invVersion: number;
  toasts: Toast[];
  notify: (text: string, tone?: Toast["tone"]) => void;
  setProfile: (p: Partial<Profile>) => void;
  toggleFavEvent: (id: string) => void;
  toggleFavVenue: (id: string) => void;
  pushRecent: (id: string) => void;
  /** seats currently held by me for an event (from inventory) */
  heldFor: (eventId: string) => { seats: number[]; expiresAt: number };
  holdSeat: (eventId: string, seats: number[]) => Promise<boolean>;
  releaseSeat: (eventId: string, seats: number[] | "all") => Promise<void>;
  setCartLine: (eventId: string, seats: number[]) => void;
  removeCartLine: (eventId: string) => Promise<void>;
  cartCount: number;
  cartQuote: (eventId?: string) => Quote;
  checkout: (buyer: { name: string; email: string }) => Promise<{ ok: true; orders: Order[] } | { ok: false; error: string; eventId?: string }>;
  clearAllData: () => void;
};

const StoreCtx = React.createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<Persisted>(load);
  const [invVersion, setInvVersion] = React.useState(0);
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const stateRef = React.useRef(state);
  stateRef.current = state;

  const update = React.useCallback((f: (p: Persisted) => Persisted) => {
    setState((p) => {
      const n = f(p);
      save(n);
      return n;
    });
  }, []);

  React.useEffect(() => subscribeInventory(() => setInvVersion((v) => v + 1)), []);
  React.useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setState(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const notify = React.useCallback((text: string, tone: Toast["tone"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
  }, []);

  const holder = state.holder;
  const heldFor = React.useCallback(
    (eventId: string) => {
      const s = statusFor(eventId, holder);
      return { seats: s.mine, expiresAt: s.holdExpiresAt };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holder, invVersion],
  );

  /* hold expiry watcher: drop expired cart lines and release */
  React.useEffect(() => {
    const t = setInterval(() => {
      const st = stateRef.current;
      const now = Date.now();
      for (const line of st.cart) {
        const h = statusFor(line.eventId, st.holder, now);
        const stillMine = line.seats.filter((i) => h.mine.includes(i));
        if (stillMine.length !== line.seats.length) {
          const ev = getEvent(line.eventId);
          update((p) => ({ ...p, cart: stillMine.length ? p.cart.map((c) => (c.eventId === line.eventId ? { ...c, seats: stillMine } : c)) : p.cart.filter((c) => c.eventId !== line.eventId) }));
          notify(`Your hold expired for ${ev?.title ?? "an event"} — seats were released`, "warn");
          setInvVersion((v) => v + 1);
        }
      }
    }, 1000);
    return () => clearInterval(t);
  }, [update, notify]);

  const holdSeat = React.useCallback(
    async (eventId: string, seats: number[]) => {
      const r = await holdSeats(eventId, seats, holder);
      if (!r.ok) {
        const reason = r.rejected[0]?.reason;
        notify(reason === "limit" ? `Limit ${PRICING.maxTicketsPerEvent} tickets per event` : reason === "sold" ? "Sorry — that seat just sold" : reason === "held" ? "Another buyer is holding that seat" : "That seat can't be selected", "warn");
      }
      return r.ok;
    },
    [holder, notify],
  );
  const releaseSeat = React.useCallback(
    async (eventId: string, seats: number[] | "all") => {
      await releaseSeats(eventId, seats, holder);
    },
    [holder],
  );
  const setCartLine = React.useCallback(
    (eventId: string, seats: number[]) =>
      update((p) => {
        const others = p.cart.filter((c) => c.eventId !== eventId);
        return { ...p, cart: seats.length ? [...others, { eventId, seats: [...seats].sort((a, b) => a - b), addedAt: Date.now() }] : others };
      }),
    [update],
  );
  const removeCartLine = React.useCallback(
    async (eventId: string) => {
      await releaseSeats(eventId, "all", holder);
      update((p) => ({ ...p, cart: p.cart.filter((c) => c.eventId !== eventId) }));
    },
    [holder, update],
  );

  const lineQuote = (line: CartLine) => {
    const inv = loadInventory(line.eventId);
    const v = getVenue(inv.event.venueId)!;
    return quote(line.seats.map((i) => inv.prices[i]), v.state);
  };
  const cartQuote = React.useCallback(
    (eventId?: string) => combineQuotes(stateRef.current.cart.filter((l) => !eventId || l.eventId === eventId).map(lineQuote)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.cart],
  );

  const checkout = React.useCallback(
    async (buyer: { name: string; email: string }) => {
      const st = stateRef.current;
      if (!st.cart.length) return { ok: false as const, error: "Your cart is empty." };
      if (!buyer.name.trim()) return { ok: false as const, error: "Please enter the ticket holder's name." };
      const orders: Order[] = [];
      for (const line of st.cart) {
        const q = lineQuote(line);
        const r = await purchaseSeats({ eventId: line.eventId, seats: line.seats, holder: st.holder, expectedTotalCents: q.total });
        if (!r.ok) {
          const msg: Record<string, string> = {
            sold: "One of your seats was sold to another buyer.",
            "not-held": "Your hold on one of these seats was lost.",
            "hold-expired": "Your seat hold expired.",
            "total-mismatch": "Prices changed — please review your cart.",
            "invalid-seat": "Your cart contained an invalid seat.",
            "duplicate-seat": "Your cart contained a duplicate seat.",
            limit: `Limit ${PRICING.maxTicketsPerEvent} tickets per event.`,
          };
          if (orders.length) commitOrders(orders);
          return { ok: false as const, error: (msg[r.error] || "Checkout failed.") + (orders.length ? " Other events in your cart were purchased." : ""), eventId: line.eventId };
        }
        const inv = loadInventory(line.eventId);
        const id = "SL-" + rid(8);
        const issuedAt = new Date().toISOString();
        orders.push({
          id,
          createdAt: issuedAt,
          eventId: line.eventId,
          buyer: { name: buyer.name.trim(), email: buyer.email.trim() },
          quote: r.quote,
          status: "confirmed (demo)",
          paymentNote: "Demonstration checkout — no payment was collected or processed.",
          tickets: r.tickets.map((t, k) => {
            const seat = inv.model.seats[line.seats[k]];
            const S = inv.model.sections[seat.sec];
            return { ...t, orderId: id, sectionName: S.name, level: S.level, ga: !!seat.ga, holderName: buyer.name.trim(), issuedAt, ticketStatus: "demo-issued" as const };
          }),
        });
      }
      commitOrders(orders);
      return { ok: true as const, orders };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const commitOrders = (orders: Order[]) => {
    const done = new Set(orders.map((o) => o.eventId));
    update((p) => ({ ...p, orders: [...orders, ...p.orders], cart: p.cart.filter((c) => !done.has(c.eventId)), profile: { ...p.profile, displayName: p.profile.displayName || orders[0]?.buyer.name || "" } }));
    setInvVersion((v) => v + 1);
  };

  const value: Ctx = {
    state,
    holder,
    invVersion,
    toasts,
    notify,
    setProfile: (pr) => update((p) => ({ ...p, profile: { ...p.profile, ...pr } })),
    toggleFavEvent: (id) => update((p) => ({ ...p, favorites: { ...p.favorites, events: p.favorites.events.includes(id) ? p.favorites.events.filter((x) => x !== id) : [id, ...p.favorites.events] } })),
    toggleFavVenue: (id) => update((p) => ({ ...p, favorites: { ...p.favorites, venues: p.favorites.venues.includes(id) ? p.favorites.venues.filter((x) => x !== id) : [id, ...p.favorites.venues] } })),
    pushRecent: (id) => update((p) => (p.recent[0] === id ? p : { ...p, recent: [id, ...p.recent.filter((x) => x !== id)].slice(0, 12) })),
    heldFor,
    holdSeat,
    releaseSeat,
    setCartLine,
    removeCartLine,
    cartCount: state.cart.reduce((a, c) => a + c.seats.length, 0),
    cartQuote,
    checkout,
    clearAllData: () => {
      for (const k of Object.keys(localStorage)) if (k.startsWith("sightline.")) localStorage.removeItem(k);
      location.reload();
    },
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = React.useContext(StoreCtx);
  if (!c) throw new Error("useStore outside provider");
  return c;
}
