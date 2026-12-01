import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock, Eye, ShoppingBag, Trash2 } from "lucide-react";
import { fmtDate, fmtTime, getEvent, getVenue } from "@/services/catalog";
import { loadInventory } from "@/services/inventory";
import { money, quote } from "@/services/pricing";
import { useStore } from "@/services/store";
import { EventImage } from "@/components/site/EventImage";
import { PriceBreakdown } from "./CheckoutPage";

export function useNow(ms = 1000) {
  const [n, setN] = React.useState(Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setN(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return n;
}

export default function CartPage() {
  const { state, removeCartLine, releaseSeat, setCartLine, heldFor, cartQuote } = useStore();
  const nav = useNavigate();
  const now = useNow();
  const total = cartQuote();
  if (!state.cart.length)
    return (
      <div className="container-x grid min-h-[60svh] place-items-center py-16 text-center">
        <div>
          <ShoppingBag className="mx-auto h-10 w-10 text-black/30" />
          <h1 className="display mt-4 text-[34px]">Your cart is empty</h1>
          <p className="mt-2 text-[15px] text-black/55">Pick an event, then choose your seats in 3D.</p>
          <Link to="/explore" className="btn-ink mt-6">
            Explore events
          </Link>
        </div>
      </div>
    );
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Cart</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">Review your seats</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {state.cart.map((line) => {
            const e = getEvent(line.eventId);
            if (!e) return null;
            const v = getVenue(e.venueId)!;
            const inv = loadInventory(e.id);
            const h = heldFor(e.id);
            const left = Math.max(0, h.expiresAt - now);
            const q = quote(line.seats.map((i) => inv.prices[i]), v.state);
            return (
              <div key={line.eventId} className="overflow-hidden rounded-[20px] border border-black/[0.08] bg-white" data-testid="cart-line">
                <div className="flex gap-4 p-4 sm:p-5">
                  <EventImage event={e} className="h-[76px] w-[76px] shrink-0 rounded-[14px] sm:h-[96px] sm:w-[128px]" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/event/${e.id}`} className="line-clamp-2 text-[16px] font-semibold leading-snug hover:underline">
                      {e.title}
                    </Link>
                    <div className="mt-0.5 text-[13px] text-black/55">
                      {fmtDate(e.date)} · {fmtTime(e.time)}
                    </div>
                    <div className="text-[13px] text-black/55">
                      {v.name}, {v.city}
                    </div>
                    {h.expiresAt > 0 && (
                      <div className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[12px] font-semibold ${left < 60000 ? "bg-rose-50 text-rose-700" : "bg-black/[0.05] text-black/70"}`} data-testid="cart-hold">
                        <Clock className="h-3.5 w-3.5" /> Seats held for {Math.floor(left / 60000)}:{String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}
                      </div>
                    )}
                  </div>
                </div>
                <ul className="border-t border-black/[0.06]">
                  {line.seats.map((i) => {
                    const s = inv.model.seats[i];
                    const S = inv.model.sections[s.sec];
                    return (
                      <li key={i} className="flex items-center gap-3 border-b border-black/[0.05] px-4 py-3 last:border-0 sm:px-5">
                        <span className="grid h-10 min-w-10 place-items-center rounded-[10px] bg-ink px-1.5 font-mono text-[11px] font-bold text-paper">{S.id}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-semibold">{s.ga ? `${S.name}` : `Section ${S.id} · Row ${s.row} · Seat ${s.num}`}</div>
                          <div className="text-[12px] text-black/50">
                            {S.level} · {inv.model.tiers[s.tier].name}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[14px] font-semibold tabular">{money(inv.prices[i])}</div>
                        <button
                          type="button"
                          aria-label="Remove ticket"
                          className="grid h-10 w-10 place-items-center rounded-full text-black/45 hover:bg-black/5 hover:text-ink"
                          onClick={async () => {
                            await releaseSeat(e.id, [i]);
                            setCartLine(
                              e.id,
                              line.seats.filter((x) => x !== i),
                            );
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="flex flex-wrap items-center gap-3 bg-black/[0.02] px-4 py-3 text-[13px] sm:px-5">
                  <Link to={`/event/${e.id}/seats`} className="inline-flex items-center gap-1.5 font-semibold hover:underline">
                    <Eye className="h-4 w-4" /> Change seats / view from seat
                  </Link>
                  <button type="button" onClick={() => removeCartLine(e.id)} className="font-semibold text-black/55 hover:text-ink">
                    Remove event
                  </button>
                  <span className="ml-auto font-semibold">Event total {money(q.total)}</span>
                </div>
              </div>
            );
          })}
        </div>
        <aside className="lg:sticky lg:top-[84px] lg:self-start">
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5">
            <div className="text-[16px] font-semibold">Order summary</div>
            <PriceBreakdown q={total} />
            <button type="button" className="btn-ink mt-5 w-full" onClick={() => nav("/checkout")} data-testid="go-checkout">
              Continue to checkout · {money(total.total)}
            </button>
            <p className="mt-3 text-[11.5px] leading-snug text-black/50">All fees and estimated tax are included above. Demonstration checkout — no payment is collected.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
