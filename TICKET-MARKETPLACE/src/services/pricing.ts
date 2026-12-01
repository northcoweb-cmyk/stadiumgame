/* Pricing engine — all money is integer cents.

   IMPORTANT: prices are DEMONSTRATION prices derived from configurable tiers;
   they are not real face values or market prices for these events. */

import type { SeatT, TierDef } from "@/engine/core";

export const PRICING = {
  currency: "USD",
  /** % of ticket price, per ticket */
  serviceFeeRate: 0.15,
  /** flat, per ticket */
  facilityFeeCents: 300,
  /** flat, per order */
  orderFeeCents: 350,
  /** front-row premium (first two rows of a lower-level section / floor) */
  frontRowPremium: 1.12,
  /** price falls slightly by row, floored */
  rowDecay: 0.006,
  rowDecayFloor: 0.85,
  /** demonstration tax rates on ticket subtotal, by venue state (configurable; not tax advice) */
  taxRates: { DC: 0.06, MD: 0.06, VA: 0.053, NJ: 0.06625 } as Record<string, number>,
  maxTicketsPerEvent: 8,
  holdMinutes: 10,
};

export function seatPriceCents(seat: SeatT, tiers: TierDef[], scale: number): number {
  const t = tiers[seat.tier];
  if (!t) return 0;
  let p = t.base * scale;
  if (seat.front) p *= PRICING.frontRowPremium;
  if (!seat.ga) p *= Math.max(PRICING.rowDecayFloor, 1 - seat.ri * PRICING.rowDecay);
  return Math.max(100, Math.round(p) * 100);
}

export function tierFromCents(tiers: TierDef[], scale: number, tier: number) {
  return Math.round((tiers[tier]?.base ?? 0) * scale * PRICING.rowDecayFloor) * 100;
}

export type Quote = {
  count: number;
  subtotal: number;
  serviceFees: number;
  facilityFees: number;
  orderFee: number;
  fees: number;
  taxRate: number;
  tax: number;
  total: number;
};

export function feePerTicket(priceCents: number) {
  return Math.round(priceCents * PRICING.serviceFeeRate) + PRICING.facilityFeeCents;
}
export function allInCents(priceCents: number, state?: string) {
  const rate = (state && PRICING.taxRates[state]) || 0;
  return priceCents + feePerTicket(priceCents) + Math.round(priceCents * rate);
}

export function quote(prices: number[], state?: string): Quote {
  for (const p of prices) if (!Number.isInteger(p) || p < 0) throw new Error("Invalid price");
  const count = prices.length;
  const subtotal = prices.reduce((a, b) => a + b, 0);
  const serviceFees = prices.reduce((a, p) => a + Math.round(p * PRICING.serviceFeeRate), 0);
  const facilityFees = count * PRICING.facilityFeeCents;
  const orderFee = count ? PRICING.orderFeeCents : 0;
  const fees = serviceFees + facilityFees + orderFee;
  const taxRate = (state && PRICING.taxRates[state]) || 0;
  const tax = Math.round(subtotal * taxRate);
  const total = subtotal + fees + tax;
  return { count, subtotal, serviceFees, facilityFees, orderFee, fees, taxRate, tax, total };
}

export function combineQuotes(qs: Quote[]): Quote {
  const z: Quote = { count: 0, subtotal: 0, serviceFees: 0, facilityFees: 0, orderFee: 0, fees: 0, taxRate: 0, tax: 0, total: 0 };
  for (const q of qs) {
    z.count += q.count;
    z.subtotal += q.subtotal;
    z.serviceFees += q.serviceFees;
    z.facilityFees += q.facilityFees;
    z.orderFee += q.orderFee;
    z.fees += q.fees;
    z.tax += q.tax;
    z.total += q.total;
  }
  return z;
}

export const money = (cents: number, opts: { cents?: boolean } = {}) => {
  const d = cents / 100;
  const showCents = opts.cents ?? cents % 100 !== 0;
  return "$" + d.toLocaleString("en-US", { minimumFractionDigits: showCents ? 2 : 0, maximumFractionDigits: showCents ? 2 : 0 });
};
