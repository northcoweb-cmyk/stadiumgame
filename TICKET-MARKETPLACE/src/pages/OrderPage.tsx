import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Download } from "lucide-react";
import { fmtDate, fmtTime, getEvent, getVenue } from "@/services/catalog";
import { money } from "@/services/pricing";
import { useStore } from "@/services/store";
import { ticketsPdf } from "@/services/ticketExport";
import { DigitalTicket } from "@/components/site/DigitalTicket";
import { PriceBreakdown } from "./CheckoutPage";

export default function OrderPage() {
  const { ids = "" } = useParams();
  const { state } = useStore();
  const orders = ids
    .split(",")
    .map((id) => state.orders.find((o) => o.id === id))
    .filter(Boolean) as typeof state.orders;
  if (!orders.length)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="display text-[32px]">Order not found</h1>
        <Link to="/tickets" className="btn-ink mt-6">
          My tickets
        </Link>
      </div>
    );
  return (
    <div className="container-x pb-16 pt-8 sm:pt-12">
      <div className="mx-auto max-w-[760px] text-center">
        <CheckCircle2 className="mx-auto h-12 w-12" />
        <h1 className="display mt-4 text-[40px] leading-none sm:text-[56px]" data-testid="order-confirmed">
          You're going <span className="font-serif font-normal italic">(in demo)</span>.
        </h1>
        <p className="mt-3 text-[15px] text-black/60">Order confirmed. Your demonstration tickets are saved in My Tickets on this device. They are not valid for entry.</p>
      </div>
      <div className="mx-auto mt-10 max-w-[980px] space-y-10">
        {orders.map((o) => {
          const e = getEvent(o.eventId)!;
          const v = getVenue(e.venueId)!;
          return (
            <section key={o.id} className="rounded-[24px] border border-black/[0.08] bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-black/45">Order {o.id}</div>
                  <div className="mt-1 text-[20px] font-semibold">{e.title}</div>
                  <div className="text-[13.5px] text-black/55">
                    {fmtDate(e.date)} · {fmtTime(e.time)} · {v.name}
                  </div>
                </div>
                <button type="button" className="btn-line" onClick={() => ticketsPdf(o.tickets, o)}>
                  <Download className="h-4 w-4" /> Download PDF
                </button>
              </div>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                {o.tickets.map((t) => (
                  <DigitalTicket key={t.ticketId} t={t} />
                ))}
              </div>
              <div className="mt-6 max-w-[420px]">
                <PriceBreakdown q={o.quote} />
                <p className="mt-3 text-[12px] text-black/50">{o.paymentNote}</p>
              </div>
            </section>
          );
        })}
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/tickets" className="btn-ink">
            Go to My Tickets
          </Link>
          <Link to="/explore" className="btn-line">
            Keep exploring
          </Link>
        </div>
        <p className="text-center text-[12px] text-black/45">Order total paid: {money(orders.reduce((a, o) => a + o.quote.total, 0), { cents: true })} (simulated — nothing was charged).</p>
      </div>
    </div>
  );
}
