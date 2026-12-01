import { EVENTS, IMAGES, VENUES, fmtDate } from "@/services/catalog";
import { INVENTORY_SOURCE } from "@/services/inventory";
import { PRICING } from "@/services/pricing";

export default function AboutPage() {
  const counts = { official: 0, press: 0, listed: 0 } as Record<string, number>;
  EVENTS.forEach((e) => counts[e.verification.status]++);
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="eyebrow">About this build</div>
      <h1 className="display mt-2 text-[40px] leading-none sm:text-[56px]">What's real, and what's demo</h1>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {[
          ["Real", ["Event names, performers, teams, dates, start times and venues — each with source links and a verification status.", "Venue names, addresses, cities and section-level numbering schemes.", "Venue and performer photography, used under the Creative Commons / public-domain licenses credited below."]],
          ["Demonstration only", ["Ticket inventory, availability and seat-level prices (configurable tiers, not real face values).", "Other buyers and 'viewing' counts on seat maps (simulated; can be turned off in Account).", "Checkout: no payment is collected. Issued tickets are marked DEMO / NOT VALID FOR ENTRY and carry a decorative, non-scannable pattern.", "3D venue models are approximations — not architectural replicas or exact seat maps."]],
        ].map(([h, items]) => (
          <div key={h as string} className="rounded-[20px] border border-black/[0.08] bg-white p-6">
            <h2 className="text-[20px] font-semibold">{h as string}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[14px] text-black/70">
              {(items as string[]).map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <section className="mt-14">
        <h2 className="display text-[28px] sm:text-[34px]">Event data</h2>
        <p className="mt-3 max-w-[760px] text-[14.5px] leading-relaxed text-black/70">
          The catalog is a bundled JSON file ({EVENTS.length} events, {VENUES.length} venues), last checked {fmtDate(EVENTS[0]?.checkedOn ?? "2026-12-01")}. Each event lists its sources. <strong>Official</strong> ({counts.official}) means a team, league, venue, promoter or institution page lists it; <strong>Press</strong> ({counts.press}) means it was reported by a news outlet, press release or official tourism listing; <strong>Unconfirmed</strong> ({counts.listed}) means it was only found on third-party listing sites and is labelled as such. Verification was done through search-indexed copies of these pages; schedules change, so always confirm with the official source before travelling. Categories with no verifiable upcoming events (e.g. UFC, soccer, festivals) are intentionally empty.
        </p>
      </section>

      <section className="mt-14">
        <h2 className="display text-[28px] sm:text-[34px]">Pricing & inventory</h2>
        <ul className="mt-3 max-w-[760px] list-disc space-y-1.5 pl-5 text-[14.5px] text-black/70">
          <li>Service fee {Math.round(PRICING.serviceFeeRate * 100)}% per ticket · facility fee ${(PRICING.facilityFeeCents / 100).toFixed(2)} per ticket · order processing ${(PRICING.orderFeeCents / 100).toFixed(2)} per order.</li>
          <li>Estimated tax uses configurable demo rates by venue state ({Object.entries(PRICING.taxRates).map(([k, v]) => `${k} ${(v * 100).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}%`).join(", ")}). Not tax advice.</li>
          <li>Seat holds last {PRICING.holdMinutes} minutes; maximum {PRICING.maxTicketsPerEvent} tickets per event. Purchases are validated transactionally so the same seat can never be sold twice, even across browser tabs.</li>
          <li>Inventory source: {INVENTORY_SOURCE}.</li>
        </ul>
      </section>

      <section id="credits" className="mt-14 scroll-mt-24">
        <h2 className="display text-[28px] sm:text-[34px]">Photo credits & licenses</h2>
        <p className="mt-3 max-w-[760px] text-[14px] text-black/60">All photos come from Wikimedia Commons under the licenses shown, resized for the web. Where no verified, licensed photo was available, a typographic poster is shown instead — no AI-generated imagery of real people or places is used.</p>
        <ul className="mt-5 grid gap-3 md:grid-cols-2" data-testid="credits">
          {Object.entries(IMAGES).map(([k, im]) => (
            <li key={k} className="flex gap-3 rounded-[14px] border border-black/[0.08] bg-white p-3">
              <img src={`${import.meta.env.BASE_URL}${im.src}`} alt={im.title} className="h-16 w-24 shrink-0 rounded-[8px] object-cover" loading="lazy" />
              <div className="min-w-0 text-[12.5px]">
                <a href={im.sourceUrl} target="_blank" rel="noreferrer" className="block truncate font-semibold hover:underline">
                  {im.title}
                </a>
                <div className="truncate text-black/60">{im.author}</div>
                <div className="text-black/50">
                  {im.licenseUrl ? (
                    <a href={im.licenseUrl} target="_blank" rel="noreferrer" className="underline">
                      {im.license}
                    </a>
                  ) : (
                    im.license
                  )}{" "}
                  · resized
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
