import * as React from "react";
import { Link } from "react-router-dom";
import { Heart, Receipt, Settings, Trash2 } from "lucide-react";
import { CITIES, VENUES, fmtDate, getEvent, getVenue, upcoming } from "@/services/catalog";
import { money } from "@/services/pricing";
import { useStore } from "@/services/store";
import { EventCard } from "@/components/site/EventCard";
import { EventImage } from "@/components/site/EventImage";
import { FavButton } from "@/components/site/FavButton";

export default function AccountPage() {
  const { state, setProfile, clearAllData, notify } = useStore();
  const [name, setName] = React.useState(state.profile.displayName);
  const [email, setEmail] = React.useState(state.profile.email);
  const favEvents = state.favorites.events.map(getEvent).filter(Boolean) as ReturnType<typeof upcoming>;
  const favVenues = state.favorites.venues.map(getVenue).filter(Boolean) as typeof VENUES;
  const ticketCount = state.orders.reduce((a, o) => a + o.tickets.length, 0);
  return (
    <div className="container-x pb-16 pt-6 sm:pt-10">
      <div className="flex items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-ink text-[24px] font-bold text-paper">{(state.profile.displayName || "G")[0].toUpperCase()}</span>
        <div>
          <div className="eyebrow">Account · stored on this device</div>
          <h1 className="display text-[34px] leading-none sm:text-[46px]" data-testid="account-name">
            {state.profile.displayName || "Guest"}
          </h1>
          <p className="mt-1 text-[13.5px] text-black/55">
            {state.orders.length} orders · {ticketCount} demo tickets · {favEvents.length + favVenues.length} favorites
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-12">
          <section>
            <h2 className="flex items-center gap-2 text-[20px] font-semibold">
              <Receipt className="h-5 w-5" /> Order history
            </h2>
            {!state.orders.length ? (
              <p className="mt-3 text-[14px] text-black/55">No orders yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-black/[0.06] rounded-[18px] border border-black/[0.08] bg-white" data-testid="order-history">
                {state.orders.map((o) => {
                  const e = getEvent(o.eventId);
                  return (
                    <li key={o.id}>
                      <Link to={`/order/${o.id}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-black/[0.02]">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14.5px] font-semibold">{e?.title ?? o.eventId}</div>
                          <div className="text-[12.5px] text-black/50">
                            {o.id} · {new Date(o.createdAt).toLocaleDateString()} · {o.tickets.length} {o.tickets.length === 1 ? "ticket" : "tickets"} · {e ? fmtDate(e.date, { month: "short", day: "numeric" }) : ""}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-[14px] font-semibold">{money(o.quote.total, { cents: true })}</div>
                          <div className="text-[11px] text-black/45">demo · confirmed</div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-[20px] font-semibold">
              <Heart className="h-5 w-5" /> Favorite events
            </h2>
            {favEvents.length ? (
              <div className="mt-4 grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                {favEvents.map((e) => (
                  <EventCard key={e.id} e={e} />
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[14px] text-black/55">Tap the heart on any event to save it here.</p>
            )}
          </section>

          <section>
            <h2 className="flex items-center gap-2 text-[20px] font-semibold">
              <Heart className="h-5 w-5" /> Favorite venues
            </h2>
            {favVenues.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {favVenues.map((v) => (
                  <Link key={v.id} to={`/venue/${v.id}`} className="flex items-center gap-3 rounded-[16px] border border-black/[0.08] bg-white p-3 hover:border-black/25">
                    <EventImage imgKey={v.images[0]} className="h-16 w-20 shrink-0 rounded-[10px]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold">{v.name}</div>
                      <div className="text-[12.5px] text-black/55">
                        {v.city}, {v.state}
                      </div>
                    </div>
                    <FavButton venueId={v.id} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[14px] text-black/55">Save venues from any venue page.</p>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <form
            className="rounded-[20px] border border-black/[0.08] bg-white p-5"
            onSubmit={(e) => {
              e.preventDefault();
              setProfile({ displayName: name.trim(), email: email.trim() });
              notify("Profile saved", "good");
            }}
          >
            <h2 className="flex items-center gap-2 text-[16px] font-semibold">
              <Settings className="h-4 w-4" /> Profile & preferences
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="ac-name">
                  Display name
                </label>
                <input id="ac-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" data-testid="ac-name" />
              </div>
              <div>
                <label className="label" htmlFor="ac-email">
                  Email (optional)
                </label>
                <input id="ac-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="label" htmlFor="ac-city">
                  Home city
                </label>
                <select id="ac-city" className="input" value={state.profile.homeCity} onChange={(e) => setProfile({ homeCity: e.target.value })}>
                  {CITIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              {(
                [
                  ["simulatedDemand", "Simulated demand on seat maps", "Show other (simulated) buyers taking seats while you browse."],
                  ["emailUpdates", "Event reminders", "Stored as a preference only — this demo never sends email."],
                ] as const
              ).map(([k, l, d]) => (
                <label key={k} className="flex items-start gap-3">
                  <input type="checkbox" className="mt-0.5 h-5 w-5 accent-black" checked={state.profile[k]} onChange={(e) => setProfile({ [k]: e.target.checked })} />
                  <span>
                    <span className="block text-[14px] font-medium">{l}</span>
                    <span className="block text-[12px] text-black/50">{d}</span>
                  </span>
                </label>
              ))}
              <button className="btn-ink w-full" type="submit" data-testid="ac-save">
                Save profile
              </button>
            </div>
          </form>
          <div className="rounded-[20px] border border-black/[0.08] bg-white p-5 text-[13px] text-black/60">
            <div className="text-[14px] font-semibold text-ink">Your data</div>
            <p className="mt-1">Everything (profile, cart holds, orders, favorites) is stored in this browser's local storage. Nothing is sent to a server.</p>
            <button
              type="button"
              className="btn-line mt-4 w-full text-rose-700"
              onClick={() => {
                if (confirm("Delete all Sightline data on this device, including demo tickets?")) clearAllData();
              }}
            >
              <Trash2 className="h-4 w-4" /> Clear all local data
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
