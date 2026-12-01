import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Lock, ShieldAlert } from "lucide-react";
import { fmtDate, getEvent, getVenue } from "@/services/catalog";
import { loadInventory } from "@/services/inventory";
import { PRICING, Quote, money } from "@/services/pricing";
import { useStore } from "@/services/store";

export function PriceBreakdown({ q }: { q: Quote }) {
  return (
    <dl className="mt-4 space-y-2 text-[14px]" data-testid="price-breakdown">
      <div className="flex justify-between">
        <dt className="text-black/60">Tickets ({q.count})</dt>
        <dd className="font-mono tabular">{money(q.subtotal, { cents: true })}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-black/60">Service fees ({Math.round(PRICING.serviceFeeRate * 100)}% per ticket)</dt>
        <dd className="font-mono tabular">{money(q.serviceFees, { cents: true })}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-black/60">Facility fees ({money(PRICING.facilityFeeCents, { cents: true })} per ticket)</dt>
        <dd className="font-mono tabular">{money(q.facilityFees, { cents: true })}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-black/60">Order processing</dt>
        <dd className="font-mono tabular">{money(q.orderFee, { cents: true })}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-black/60">Est. tax (demo rate)</dt>
        <dd className="font-mono tabular">{money(q.tax, { cents: true })}</dd>
      </div>
      <div className="flex justify-between border-t border-black/[0.08] pt-3 text-[17px] font-semibold">
        <dt>Total</dt>
        <dd className="font-mono tabular" data-testid="order-total">
          {money(q.total, { cents: true })}
        </dd>
      </div>
    </dl>
  );
}

export default function CheckoutPage() {
  const { state, cartQuote, checkout, setProfile, heldFor } = useStore();
  const nav = useNavigate();
  const [name, setName] = React.useState(state.profile.displayName);
  const [email, setEmail] = React.useState(state.profile.email);
  const [agree, setAgree] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState<string | null>(null);
  const q = cartQuote();
  if (!state.cart.length)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="display text-[32px]">Nothing to check out</h1>
        <Link to="/explore" className="btn-ink mt-6">
          Explore events
        </Link>
      </div>
    );
  const emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setErr(null);
    if (!name.trim()) return setErr("Enter the ticket holder's name.");
    if (!emailOk) return setErr("Enter a valid email or leave it blank.");
    if (!agree) return setErr("Please confirm you understand this is a demonstration purchase.");
    setBusy(true);
    const r = await checkout({ name, email });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setProfile({ displayName: state.profile.displayName || name.trim(), email: state.profile.email || email.trim() });
    nav(`/order/${r.orders.map((o) => o.id).join(",")}`);
  };
  const soonest = Math.min(...state.cart.map((l) => heldFor(l.eventId).expiresAt || Infinity));
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Checkout</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">Confirm your order</h1>
      <div className="mt-5 flex items-start gap-3 rounded-[16px] border border-amber-300 bg-amber-50 p-4 text-[13.5px] text-amber-950" data-testid="demo-banner">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <strong>Demonstration checkout.</strong> No card details are requested and no payment is processed. Tickets issued here are demo tickets from simulated inventory and are <strong>not valid for entry</strong>. To attend, buy from the official ticket source linked on each event page.
        </div>
      </div>
      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <section className="rounded-[20px] border border-black/[0.08] bg-white p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold">Ticket holder</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="co-name">
                  Full name
                </label>
                <input id="co-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name on tickets" data-testid="co-name" />
              </div>
              <div>
                <label className="label" htmlFor="co-email">
                  Email (optional, stored on this device only)
                </label>
                <input id="co-email" className="input" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
            </div>
          </section>
          <section className="rounded-[20px] border border-black/[0.08] bg-white p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold">Payment</h2>
            <div className="mt-3 flex items-center gap-3 rounded-[14px] border border-dashed border-black/20 p-4 text-[13.5px] text-black/60">
              <Lock className="h-5 w-5 shrink-0" />
              Payment is disabled in this demonstration build. Nothing will be charged and no card information is collected.
            </div>
            <label className="mt-4 flex items-start gap-3 text-[13.5px]">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5 accent-black" data-testid="co-agree" />
              <span>I understand this is a demonstration purchase and the tickets will be marked DEMO / NOT VALID FOR ENTRY.</span>
            </label>
          </section>
          <section className="rounded-[20px] border border-black/[0.08] bg-white p-5 sm:p-6">
            <h2 className="text-[17px] font-semibold">Your seats</h2>
            <ul className="mt-3 divide-y divide-black/[0.06]">
              {state.cart.flatMap((line) => {
                const e = getEvent(line.eventId)!;
                const inv = loadInventory(e.id);
                return line.seats.map((i) => {
                  const s = inv.model.seats[i];
                  const S = inv.model.sections[s.sec];
                  return (
                    <li key={line.eventId + i} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{e.title}</span>
                        <span className="text-black/55">
                          {fmtDate(e.date, { month: "short", day: "numeric" })} · {s.ga ? S.name : `Sec ${S.id}, Row ${s.row}, Seat ${s.num}`} · {getVenue(e.venueId)!.name}
                        </span>
                      </span>
                      <span className="font-mono tabular">{money(inv.prices[i], { cents: true })}</span>
                    </li>
                  );
                });
              })}
            </ul>
          </section>
        </div>
        <aside className="lg:sticky lg:top-[84px] lg:self-start">
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5">
            <div className="text-[16px] font-semibold">Total due (demo)</div>
            <PriceBreakdown q={q} />
            {Number.isFinite(soonest) && <div className="mt-3 text-[12px] text-black/50">Seat holds expire at {new Date(soonest).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.</div>}
            {err && (
              <div className="mt-4 flex gap-2 rounded-[12px] bg-rose-50 p-3 text-[13px] text-rose-800" role="alert" data-testid="checkout-error">
                <AlertTriangle className="h-4 w-4 shrink-0" /> {err}
              </div>
            )}
            <button type="submit" disabled={busy} className="btn-ink mt-5 w-full" data-testid="place-order">
              {busy ? "Confirming…" : `Place demo order · ${money(q.total, { cents: true })}`}
            </button>
            <Link to="/cart" className="mt-3 block text-center text-[13px] font-semibold text-black/60 hover:text-ink">
              Back to cart
            </Link>
          </div>
        </aside>
      </form>
    </div>
  );
}
