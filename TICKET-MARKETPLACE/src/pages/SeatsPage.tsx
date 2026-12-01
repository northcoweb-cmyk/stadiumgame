import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { VenueTicketing } from "@/components/ui/venue-ticketing";
import { SeatViewer } from "@/components/site/SeatViewer";
import { SectionCompare, repSeat } from "@/components/site/SectionCompare";
import { fmtDate, fmtTime, getEvent, getVenue, isPast } from "@/services/catalog";
import { loadInventory, simulateSales, statusFor } from "@/services/inventory";
import { PRICING, allInCents, quote } from "@/services/pricing";
import { useStore } from "@/services/store";
import NotFound from "./NotFound";

export default function SeatsPage() {
  const { id = "" } = useParams();
  const e = getEvent(id);
  const nav = useNavigate();
  const store = useStore();
  const { holder, invVersion, holdSeat, releaseSeat, setCartLine, notify, state, pushRecent } = store;
  const [viewer, setViewer] = React.useState<number | null>(null);
  const [compare, setCompare] = React.useState<number[] | null>(null);
  const [now, setNow] = React.useState(Date.now());

  React.useEffect(() => {
    if (e) pushRecent(e.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const inv = React.useMemo(() => (e ? loadInventory(e.id) : null), [e]);
  const view = React.useMemo(() => (e ? statusFor(e.id, holder, now) : null), [e, holder, invVersion, now]);

  // tick once a second while holding so expiry is reflected
  React.useEffect(() => {
    if (!view?.holdExpiresAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [view?.holdExpiresAt]);
  const prevHold = React.useRef({ n: 0, exp: 0 });
  React.useEffect(() => {
    if (!view) return;
    const p = prevHold.current;
    if (p.n > 0 && view.mine.length === 0 && p.exp && Date.now() >= p.exp && !state.cart.some((c) => c.eventId === id)) notify("Your seat hold expired — seats were released", "warn");
    prevHold.current = { n: view.mine.length, exp: view.holdExpiresAt || p.exp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.mine.join(","), view?.holdExpiresAt]);

  // release un-carted holds when leaving the page
  const cartRef = React.useRef(state.cart);
  cartRef.current = state.cart;
  const committed = React.useRef<number[]>([]);
  React.useEffect(() => {
    return () => {
      if (!e) return;
      const line = cartRef.current.find((c) => c.eventId === e.id);
      const mine = statusFor(e.id, holder).mine;
      const extra = mine.filter((i) => !line?.seats.includes(i) && !committed.current.includes(i));
      if (extra.length) releaseSeat(e.id, extra);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onSim = React.useCallback((ids: number[]) => (e && state.profile.simulatedDemand ? simulateSales(e.id, ids) : Promise.resolve([])), [e, state.profile.simulatedDemand]);

  if (!e || !inv || !view) return <NotFound />;
  const v = getVenue(e.venueId)!;
  const past = isPast(e);
  const selected = view.mine;
  const q = quote(
    selected.map((i) => inv.prices[i]),
    v.state,
  );
  const line = state.cart.find((c) => c.eventId === e.id);
  const inCart = !!line && line.seats.length === selected.length && line.seats.every((s) => selected.includes(s));

  const toggle = async (i: number) => {
    if (selected.includes(i)) await releaseSeat(e.id, [i]);
    else await holdSeat(e.id, [i]);
  };
  const selectMany = async (ids: number[]) => {
    const drop = selected.filter((i) => !ids.includes(i));
    if (drop.length) await releaseSeat(e.id, drop);
    await holdSeat(
      e.id,
      ids.filter((i) => !selected.includes(i)),
    );
  };
  const addToCart = () => {
    if (!selected.length) return;
    committed.current = selected.slice();
    setCartLine(e.id, selected);
    notify(`${selected.length} ${selected.length === 1 ? "ticket" : "tickets"} added to cart`, "good");
    nav("/cart");
  };

  return (
    <div className="dark min-h-[100svh] bg-[#050505] pb-[calc(var(--safe-bottom)+80px)] text-paper md:pb-10">
      <div className="container-x pt-4 sm:pt-6">
        <div className="flex items-start gap-3">
          <Link to={`/event/${e.id}`} aria-label="Back to event" className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[18px] font-semibold tracking-tight sm:text-[24px]">{e.title}</h1>
            <p className="truncate text-[13px] text-white/55">
              {fmtDate(e.date)} · {fmtTime(e.time)} · {v.name}, {v.city}
            </p>
          </div>
          <button type="button" onClick={() => setCompare(selected.length ? [inv.model.seats[selected[0]].sec] : [])} className="hidden h-10 items-center rounded-full border border-white/15 px-4 text-[13px] font-semibold hover:border-white/40 sm:inline-flex" data-testid="open-compare">
            Compare sections
          </button>
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-[12px] border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] leading-snug text-white/60">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong className="text-white/85">Demonstration inventory.</strong> Seats, prices and availability are simulated; the 3D model is an approximation of {v.name}. Holding a seat reserves it for {PRICING.holdMinutes} minutes. Max {PRICING.maxTicketsPerEvent} tickets per event.
          </span>
        </div>
      </div>
      <div className="container-x mt-4 !px-2 sm:!px-6 lg:!px-10">
        <VenueTicketing
          model={inv.model}
          status={view.status}
          prices={inv.prices}
          selected={selected}
          version={invVersion}
          event={{ title: e.title, kicker: e.categoryLabel, dateLabel: `${fmtDate(e.date, { weekday: "short", month: "short", day: "numeric" })} · ${fmtTime(e.time)}`, venueName: v.name, doors: e.timeNote && e.timeNote.startsWith("Doors") ? e.timeNote : null }}
          holdExpiresAt={view.holdExpiresAt}
          maxTickets={PRICING.maxTicketsPerEvent}
          quote={q}
          onToggleSeat={toggle}
          onSelectSeats={selectMany}
          onContinue={addToCart}
          continueLabel={inCart ? "View cart" : undefined}
          liveSales={state.profile.simulatedDemand && !past}
          onSimulateSale={onSim}
          onOpenSeatView={(i) => setViewer(i)}
          onCompareSection={(sec) => setCompare([sec])}
          allIn={(c) => allInCents(c, v.state)}
          disabled={past ? "This event has passed — tickets are no longer available" : null}
          className="shadow-2xl"
        />
        <div className="mt-3 flex justify-center sm:hidden">
          <button type="button" onClick={() => setCompare(selected.length ? [inv.model.seats[selected[0]].sec] : [])} className="h-11 rounded-full border border-white/15 px-5 text-[13px] font-semibold">
            Compare sections
          </button>
        </div>
      </div>

      {viewer !== null && (
        <SeatViewer
          model={inv.model}
          status={view.status}
          prices={inv.prices}
          seat={viewer}
          selected={selected}
          venuePhotos={v.images}
          onClose={() => setViewer(null)}
          onSelectSeat={(i) => toggle(i)}
          isSelected={(i) => selected.includes(i)}
        />
      )}
      {compare && (
        <SectionCompare
          model={inv.model}
          status={view.status}
          prices={inv.prices}
          initial={compare.length ? compare : [0, Math.floor(inv.model.sections.length / 2)]}
          onClose={() => setCompare(null)}
          onFocusSection={(sec) => {
            setCompare(null);
            setViewer(repSeat(inv.model, sec));
          }}
        />
      )}
    </div>
  );
}
