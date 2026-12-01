import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, ExternalLink, ImageDown, Ticket } from "lucide-react";
import { fmtDate, fmtTime, getEvent, getVenue, isPast } from "@/services/catalog";
import { useStore } from "@/services/store";
import { saveTicketImage, ticketsPdf } from "@/services/ticketExport";
import { DigitalTicket } from "@/components/site/DigitalTicket";
import { cn } from "@/lib/utils";

export default function TicketsPage() {
  const { state } = useStore();
  const [tab, setTab] = React.useState<"upcoming" | "past">("upcoming");
  const byEvent = new Map<string, typeof state.orders>();
  for (const o of state.orders) byEvent.set(o.eventId, [...(byEvent.get(o.eventId) || []), o]);
  const groups = Array.from(byEvent.entries())
    .map(([id, orders]) => ({ e: getEvent(id)!, orders }))
    .filter((g) => g.e && (tab === "past" ? isPast(g.e) : !isPast(g.e)))
    .sort((a, b) => a.e.date.localeCompare(b.e.date));
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">Wallet</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">My Tickets</h1>
      <p className="mt-2 text-[14px] text-black/55">Demonstration tickets saved on this device. Not valid for entry.</p>
      <div className="mt-6 inline-flex rounded-full border border-black/12 p-0.5">
        {(["upcoming", "past"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cn("h-10 rounded-full px-5 text-[13.5px] font-semibold capitalize", tab === t ? "bg-ink text-paper" : "text-black/60")}>
            {t}
          </button>
        ))}
      </div>
      {!groups.length ? (
        <div className="mt-10 rounded-[20px] border border-dashed border-black/15 px-6 py-14 text-center" data-testid="no-tickets">
          <Ticket className="mx-auto h-9 w-9 text-black/30" />
          <div className="mt-3 text-[18px] font-semibold">{tab === "upcoming" ? "No upcoming tickets yet" : "No past tickets"}</div>
          <p className="mt-1 text-[14px] text-black/55">Tickets you purchase in the demo checkout appear here.</p>
          <Link to="/explore" className="btn-ink mt-6">
            Find an event
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {groups.map(({ e, orders }) => {
            const v = getVenue(e.venueId)!;
            const tickets = orders.flatMap((o) => o.tickets);
            return (
              <section key={e.id}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-black/45">
                      {fmtDate(e.date)} · {fmtTime(e.time)}
                    </div>
                    <Link to={`/event/${e.id}`} className="mt-1 block text-[22px] font-semibold tracking-tight hover:underline">
                      {e.title}
                    </Link>
                    <div className="text-[13.5px] text-black/55">
                      {v.name}, {v.city} · {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"}
                    </div>
                  </div>
                  <button type="button" className="btn-line min-h-[40px]" onClick={() => ticketsPdf(tickets)}>
                    <Download className="h-4 w-4" /> PDF
                  </button>
                </div>
                <div className="no-scrollbar -mx-4 mt-5 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-3">
                  {tickets.map((t) => (
                    <DigitalTicket key={t.ticketId} t={t} className="w-[86vw] max-w-[380px] shrink-0 snap-center md:w-auto md:max-w-none" />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TicketView() {
  const { tid = "" } = useParams();
  const ticketId = decodeURIComponent(tid);
  const { state, notify } = useStore();
  const nav = useNavigate();
  const order = state.orders.find((o) => o.tickets.some((t) => t.ticketId === ticketId));
  const t = order?.tickets.find((x) => x.ticketId === ticketId);
  if (!order || !t)
    return (
      <div className="container-x py-20 text-center">
        <h1 className="display text-[32px]">Ticket not found</h1>
        <Link to="/tickets" className="btn-ink mt-6">
          My tickets
        </Link>
      </div>
    );
  const e = getEvent(t.eventId)!;
  return (
    <div className="container-x pb-16 pt-6">
      <button type="button" onClick={() => nav(-1)} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-black/60 hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <div className="mx-auto mt-6 max-w-[440px]">
        <DigitalTicket t={t} link={false} />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" className="btn-ink" onClick={() => ticketsPdf([t], order)} data-testid="ticket-pdf">
            <Download className="h-4 w-4" /> Download PDF
          </button>
          <button
            type="button"
            className="btn-line"
            onClick={async () => {
              const r = await saveTicketImage(t);
              notify(r === "shared" ? "Shared demo ticket" : "Demo ticket image saved", "good");
            }}
          >
            <ImageDown className="h-4 w-4" /> Save to device
          </button>
        </div>
        <dl className="mt-6 divide-y divide-black/[0.06] rounded-[16px] border border-black/[0.08] bg-white text-[13.5px]">
          {[
            ["Event", e.title],
            ["Order number", order.id],
            ["Ticket ID", t.ticketId],
            ["Holder", t.holderName],
            ["Purchased", new Date(t.issuedAt).toLocaleString()],
            ["Ticket status", "Issued — DEMO, not valid for entry"],
            ["Inventory source", t.inventorySource],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-4 px-4 py-3">
              <dt className="w-[120px] shrink-0 text-black/50">{k}</dt>
              <dd className="min-w-0 break-words font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <a href={e.ticketUrl} target="_blank" rel="noreferrer" className="btn-line mt-5 w-full">
          Get real tickets from the official source <ExternalLink className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
}
