/* Minimal usage example of <VenueTicketing /> wired to the venue database and
   local demo inventory (the full app uses it in src/pages/SeatsPage.tsx). */
import * as React from "react";
import { VenueTicketing } from "@/components/ui/venue-ticketing";
import { getEvent, getVenue } from "@/services/catalog";
import { holdSeats, loadInventory, releaseSeats, statusFor, subscribeInventory } from "@/services/inventory";
import { quote } from "@/services/pricing";

export default function Demo({ eventId = "commanders-vs-texans-2026-12-13" }: { eventId?: string }) {
  const holder = "demo-holder";
  const [v, setV] = React.useState(0);
  React.useEffect(() => subscribeInventory(() => setV((x) => x + 1)), []);
  const e = getEvent(eventId)!;
  const venue = getVenue(e.venueId)!;
  const inv = loadInventory(eventId);
  const view = statusFor(eventId, holder);
  return (
    <div className="dark flex min-h-screen w-full items-center justify-center bg-black p-3 sm:p-8">
      <VenueTicketing
        className="max-w-[1320px] shadow-2xl"
        model={inv.model}
        status={view.status}
        prices={inv.prices}
        selected={view.mine}
        version={v}
        event={{ title: e.title, kicker: e.categoryLabel, dateLabel: e.date, venueName: venue.name }}
        holdExpiresAt={view.holdExpiresAt}
        quote={quote(view.mine.map((i) => inv.prices[i]), venue.state)}
        onToggleSeat={(i) => (view.mine.includes(i) ? releaseSeats(eventId, [i], holder) : holdSeats(eventId, [i], holder))}
        onSelectSeats={async (ids) => {
          await releaseSeats(eventId, "all", holder);
          await holdSeats(eventId, ids, holder);
        }}
        onContinue={() => alert("Selected seats: " + view.mine.join(", "))}
        liveSales={false}
      />
    </div>
  );
}
