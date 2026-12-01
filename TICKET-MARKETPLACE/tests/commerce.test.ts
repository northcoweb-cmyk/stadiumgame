import { beforeEach, describe, expect, it } from "vitest";
import { PRICING, allInCents, quote, seatPriceCents } from "@/services/pricing";
import { __resetInventory, availabilitySummary, holdSeats, listInventory, loadInventory, parseTicketId, purchaseSeats, releaseSeats, simulateSales, statusFor } from "@/services/inventory";
import { EVENTS, getVenue, search, upcoming, fmtTime, priceRange } from "@/services/catalog";

const EV = "capitals-vs-oilers-2026-12-28";
const A = "holder-A",
  B = "holder-B";
const freeSeats = (n: number, eventId = EV) => {
  const st = statusFor(eventId, "nobody").status;
  const out: number[] = [];
  for (let i = 0; i < st.length && out.length < n; i++) if (!st[i]) out.push(i);
  return out;
};
const totalFor = (seats: number[], eventId = EV) => {
  const inv = loadInventory(eventId);
  return quote(seats.map((i) => inv.prices[i]), getVenue(inv.event.venueId)!.state).total;
};

beforeEach(() => __resetInventory());

describe("pricing engine", () => {
  it("computes fees, tax and total in integer cents", () => {
    const q = quote([10000, 5050], "DC");
    expect(q.subtotal).toBe(15050);
    expect(q.serviceFees).toBe(1500 + 758);
    expect(q.facilityFees).toBe(2 * PRICING.facilityFeeCents);
    expect(q.orderFee).toBe(PRICING.orderFeeCents);
    expect(q.tax).toBe(Math.round(15050 * 0.06));
    expect(q.total).toBe(q.subtotal + q.fees + q.tax);
    for (const v of Object.values(q)) expect(Number.isFinite(v)).toBe(true);
  });
  it("empty cart totals zero and has no order fee", () => {
    expect(quote([]).total).toBe(0);
  });
  it("rejects negative or fractional prices", () => {
    expect(() => quote([-100])).toThrow();
    expect(() => quote([10.5])).toThrow();
  });
  it("seat prices are positive whole dollars and front rows cost more", () => {
    const inv = loadInventory(EV);
    for (let i = 0; i < inv.prices.length; i++) {
      expect(inv.prices[i]).toBeGreaterThan(0);
      expect(inv.prices[i] % 100).toBe(0);
    }
    const s = inv.model.seats.find((x) => x.front)!;
    expect(seatPriceCents(s, inv.model.tiers, 1)).toBeGreaterThan(seatPriceCents({ ...s, front: false }, inv.model.tiers, 1));
  });
  it("all-in price includes fees and tax", () => {
    expect(allInCents(10000, "MD")).toBe(10000 + 1500 + PRICING.facilityFeeCents + 600);
  });
  it("card price range is consistent with inventory min price", () => {
    for (const e of EVENTS.slice(0, 6)) {
      const [lo] = priceRange(e);
      expect(availabilitySummary(e.id).minPrice).toBeGreaterThanOrEqual(lo);
    }
  });
});

describe("inventory & holds", () => {
  it("every ticket record has the required fields and unique IDs", () => {
    const recs = listInventory(EV);
    expect(new Set(recs.map((r) => r.ticketId)).size).toBe(recs.length);
    const r = recs[0];
    for (const k of ["ticketId", "eventId", "venueId", "section", "row", "seat", "category", "priceCents", "currency", "status", "inventorySource", "lastInventoryVerification"]) expect(r).toHaveProperty(k);
    expect(parseTicketId(r.ticketId)?.eventId).toBe(EV);
    expect(recs.some((x) => x.status === "sold")).toBe(true);
    expect(recs.some((x) => x.status === "available")).toBe(true);
  });
  it("holds a free seat and shows it as held to other buyers", async () => {
    const [s] = freeSeats(1);
    const r = await holdSeats(EV, [s], A);
    expect(r.ok).toBe(true);
    expect(statusFor(EV, A).mine).toEqual([s]);
    expect(statusFor(EV, B).status[s]).toBe(2);
    const r2 = await holdSeats(EV, [s], B);
    expect(r2.ok).toBe(false);
    expect(r2.rejected[0].reason).toBe("held");
  });
  it("rejects sold and invalid seats", async () => {
    const st = statusFor(EV, A).status;
    const sold = st.findIndex((x) => x === 1);
    expect((await holdSeats(EV, [sold], A)).rejected[0].reason).toBe("sold");
    expect((await holdSeats(EV, [-1], A)).rejected[0].reason).toBe("invalid-seat");
    expect((await holdSeats(EV, [99999999], A)).rejected[0].reason).toBe("invalid-seat");
  });
  it("enforces the per-event ticket limit", async () => {
    const seats = freeSeats(PRICING.maxTicketsPerEvent + 2);
    const r = await holdSeats(EV, seats, A);
    expect(r.held.length).toBe(PRICING.maxTicketsPerEvent);
    expect(r.rejected.every((x) => x.reason === "limit")).toBe(true);
  });
  it("releases holds", async () => {
    const seats = freeSeats(2);
    await holdSeats(EV, seats, A);
    await releaseSeats(EV, [seats[0]], A);
    expect(statusFor(EV, A).mine).toEqual([seats[1]]);
    await releaseSeats(EV, "all", A);
    expect(statusFor(EV, A).mine).toEqual([]);
  });
  it("expired holds disappear and free the seat", async () => {
    const [s] = freeSeats(1);
    const t0 = Date.now();
    await holdSeats(EV, [s], A, t0);
    const later = t0 + PRICING.holdMinutes * 60_000 + 1000;
    expect(statusFor(EV, A, later).mine).toEqual([]);
    expect(statusFor(EV, B, later).status[s]).toBe(0);
  });
  it("simulated sales never take held seats", async () => {
    const [s, t] = freeSeats(2);
    await holdSeats(EV, [s], A);
    const done = await simulateSales(EV, [s, t]);
    expect(done).toEqual([t]);
  });
});

describe("transactional checkout", () => {
  it("purchases held seats and prevents a second purchase", async () => {
    const seats = freeSeats(2);
    await holdSeats(EV, seats, A);
    const r = await purchaseSeats({ eventId: EV, seats, holder: A, expectedTotalCents: totalFor(seats) });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.tickets.map((t) => t.status)).toEqual(["sold", "sold"]);
    expect(statusFor(EV, B).status[seats[0]]).toBe(1);
    // nobody can hold or buy them again
    expect((await holdSeats(EV, seats, B)).ok).toBe(false);
    const again = await purchaseSeats({ eventId: EV, seats, holder: A, expectedTotalCents: totalFor(seats) });
    expect(again.ok).toBe(false);
  });
  it("rejects duplicate seat IDs, empty carts, unheld seats, expired holds and total mismatches", async () => {
    const [s, t] = freeSeats(2);
    await holdSeats(EV, [s], A);
    expect((await purchaseSeats({ eventId: EV, seats: [s, s], holder: A, expectedTotalCents: 0 })).ok).toBe(false);
    expect((await purchaseSeats({ eventId: EV, seats: [], holder: A, expectedTotalCents: 0 })).ok).toBe(false);
    const notHeld = await purchaseSeats({ eventId: EV, seats: [t], holder: A, expectedTotalCents: totalFor([t]) });
    expect(notHeld.ok === false && notHeld.error).toBe("not-held");
    const mismatch = await purchaseSeats({ eventId: EV, seats: [s], holder: A, expectedTotalCents: totalFor([s]) - 1 });
    expect(mismatch.ok === false && mismatch.error).toBe("total-mismatch");
    const expired = await purchaseSeats({ eventId: EV, seats: [s], holder: A, expectedTotalCents: totalFor([s]), now: Date.now() + 3_600_000 });
    expect(expired.ok === false && expired.error).toBe("hold-expired");
    const otherHolder = await purchaseSeats({ eventId: EV, seats: [s], holder: B, expectedTotalCents: totalFor([s]) });
    expect(otherHolder.ok).toBe(false);
    const bad = await purchaseSeats({ eventId: EV, seats: [123456789], holder: A, expectedTotalCents: 0 });
    expect(bad.ok === false && bad.error).toBe("invalid-seat");
    const badEvent = await purchaseSeats({ eventId: "nope", seats: [1], holder: A, expectedTotalCents: 0 });
    expect(badEvent.ok === false && badEvent.error).toBe("invalid-event");
  });
  it("concurrent purchases of the same seat: exactly one wins", async () => {
    const [s] = freeSeats(1);
    await holdSeats(EV, [s], A);
    const tot = totalFor([s]);
    const [r1, r2] = await Promise.all([purchaseSeats({ eventId: EV, seats: [s], holder: A, expectedTotalCents: tot }), purchaseSeats({ eventId: EV, seats: [s], holder: A, expectedTotalCents: tot })]);
    expect([r1.ok, r2.ok].filter(Boolean).length).toBe(1);
  });
  it("general-admission slots can be held and purchased", async () => {
    const ga = "trixie-mattel-nye-2026-12-31";
    const inv = loadInventory(ga);
    const S = inv.model.sections.find((x) => x.ga)!;
    const st = statusFor(ga, A).status;
    const slot = Array.from({ length: S.end - S.start }, (_, k) => S.start + k).find((i) => !st[i])!;
    await holdSeats(ga, [slot], A);
    const r = await purchaseSeats({ eventId: ga, seats: [slot], holder: A, expectedTotalCents: totalFor([slot], ga) });
    expect(r.ok).toBe(true);
  });
});

describe("catalog & search", () => {
  it("every event has sources, verification status and an official URL", () => {
    for (const e of EVENTS) {
      expect(e.sources.length, e.id).toBeGreaterThan(0);
      expect(["official", "press", "listed"]).toContain(e.verification.status);
      expect(e.officialUrl).toMatch(/^https:\/\//);
      expect(e.ticketUrl).toMatch(/^https:\/\//);
      expect(e.checkedOn).toBe("2026-12-01");
      expect(e.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
  });
  it("search finds teams, artists, venues and cities", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(search("capitals", now).some((h) => h.kind === "event")).toBe(true);
    expect(search("gracie", now)[0].label).toContain("Gracie");
    expect(search("anthem", now).some((h) => h.kind === "venue" && h.id === "the-anthem")).toBe(true);
    expect(search("verizon", now).some((h) => h.id === "capital-one-arena")).toBe(true);
    expect(search("baltimore", now).some((h) => h.kind === "city")).toBe(true);
    expect(search("zzzzqqq", now)).toEqual([]);
  });
  it("upcoming excludes past events", () => {
    expect(upcoming(new Date("2027-03-01T12:00:00Z")).every((e) => (e.endDate || e.date) >= "2027-03-01")).toBe(true);
  });
  it("formats times", () => {
    expect(fmtTime("19:30")).toBe("7:30 PM ET");
    expect(fmtTime(null)).toBe("Time TBA");
  });
});
