import * as React from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Compass, Home, Search, ShoppingBag, Ticket, User } from "lucide-react";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";
import { useStore } from "@/services/store";
import { cn } from "@/lib/utils";

export function Header() {
  const { cartCount, state } = useStore();
  const loc = useLocation();
  const dark = loc.pathname === "/" || loc.pathname.endsWith("/seats");
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const solid = !dark || scrolled;
  return (
    <header
      className={cn("sticky top-0 z-[60] w-full pt-[var(--safe-top)] transition-colors", dark ? (solid ? "bg-ink/95 text-paper backdrop-blur" : "bg-ink text-paper") : "border-b border-black/[0.07] bg-paper/90 text-ink backdrop-blur")}
    >
      <div className="container-x flex h-[60px] items-center gap-4">
        <Link to="/" aria-label="Sightline home" className="shrink-0">
          <Logo invert={dark} />
        </Link>
        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {[
            ["/explore", "Explore"],
            ["/explore?cat=concert", "Concerts"],
            ["/explore?group=sports", "Sports"],
            ["/explore?cat=comedy", "Comedy"],
            ["/venues", "Venues"],
          ].map(([to, l]) => (
            <Link key={to} to={to} className={cn("rounded-full px-3 py-2 text-[14px] font-medium transition", dark ? "text-white/75 hover:text-white" : "text-black/65 hover:text-ink")}>
              {l}
            </Link>
          ))}
        </nav>
        <SearchBox dark={dark} className="ml-auto hidden w-full max-w-[380px] md:block" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Link to="/search" aria-label="Search" className="grid h-11 w-11 place-items-center rounded-full md:hidden">
            <Search className="h-5 w-5" />
          </Link>
          <Link to="/tickets" className={cn("hidden h-11 items-center gap-2 rounded-full px-3 text-[14px] font-medium md:flex", dark ? "hover:bg-white/10" : "hover:bg-black/5")}>
            <Ticket className="h-[18px] w-[18px]" /> My Tickets
          </Link>
          <Link to="/cart" aria-label={`Cart, ${cartCount} tickets`} className={cn("relative grid h-11 w-11 place-items-center rounded-full", dark ? "hover:bg-white/10" : "hover:bg-black/5")} data-testid="cart-link">
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className={cn("absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10.5px] font-bold", dark ? "bg-paper text-ink" : "bg-ink text-paper")} data-testid="cart-count">
                {cartCount}
              </span>
            )}
          </Link>
          <Link to="/account" aria-label="Account" className={cn("hidden h-11 items-center gap-2 rounded-full pl-1 pr-3 md:flex", dark ? "hover:bg-white/10" : "hover:bg-black/5")}>
            <span className={cn("grid h-8 w-8 place-items-center rounded-full text-[13px] font-bold", dark ? "bg-paper text-ink" : "bg-ink text-paper")}>{(state.profile.displayName || "G")[0].toUpperCase()}</span>
            <span className="text-[14px] font-medium">{state.profile.displayName ? state.profile.displayName.split(" ")[0] : "Guest"}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { cartCount } = useStore();
  const items = [
    { to: "/", l: "Home", I: Home, end: true },
    { to: "/explore", l: "Explore", I: Compass },
    { to: "/search", l: "Search", I: Search },
    { to: "/tickets", l: "Tickets", I: Ticket },
    { to: "/account", l: "Account", I: User },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[60] border-t border-black/[0.08] bg-paper/95 pb-[var(--safe-bottom)] backdrop-blur md:hidden" aria-label="Primary" data-testid="bottom-nav">
      <div className="grid h-[62px] grid-cols-5">
        {items.map(({ to, l, I, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cn("flex flex-col items-center justify-center gap-1 text-[10.5px] font-semibold", isActive ? "text-ink" : "text-black/45")}>
            {({ isActive }) => (
              <>
                <span className="relative">
                  <I className={cn("h-[22px] w-[22px]", isActive && "stroke-[2.4]")} />
                  {l === "Tickets" && cartCount > 0 && <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-ink" />}
                </span>
                {l}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto bg-ink pb-[calc(var(--safe-bottom)+84px)] text-paper md:pb-10">
      <div className="container-x grid gap-10 pt-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo invert />
          <p className="mt-4 max-w-[360px] text-[14px] leading-relaxed text-white/60">
            See your seat before you buy. Real events across the DC region, interactive 3D venues, all-in pricing up front.
          </p>
          <p className="mt-4 max-w-[400px] rounded-[12px] border border-white/15 p-3 text-[12px] leading-relaxed text-white/55">
            <strong className="text-white/85">Demonstration marketplace.</strong> Event listings are real and sourced; ticket inventory, prices and checkout are simulated. No payments are taken and tickets issued here are not valid for entry. Buy real tickets from the official source linked on each event.
          </p>
        </div>
        {[
          ["Discover", [["/explore", "All events"], ["/explore?cat=concert", "Concerts"], ["/explore?group=sports", "Sports"], ["/explore?cat=comedy", "Comedy"], ["/explore?cat=theater", "Theater"]]],
          ["Venues", [["/venues", "All venues"], ["/venue/capital-one-arena", "Capital One Arena"], ["/venue/northwest-stadium", "Northwest Stadium"], ["/venue/nationals-park", "Nationals Park"], ["/venue/the-anthem", "The Anthem"]]],
          ["Account", [["/tickets", "My tickets"], ["/account", "Orders & settings"], ["/cart", "Cart"], ["/about", "About, data & credits"]]],
        ].map(([h, links]) => (
          <div key={h as string}>
            <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/40">{h as string}</div>
            <ul className="mt-4 space-y-2.5">
              {(links as string[][]).map(([to, l]) => (
                <li key={to}>
                  <Link to={to} className="text-[14px] text-white/75 hover:text-white">
                    {l}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-x mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-[12px] text-white/40 sm:flex-row sm:justify-between">
        <span>© {new Date().getFullYear()} Sightline (demo project). Team, artist and venue names belong to their owners; no affiliation implied.</span>
        <Link to="/about#credits" className="hover:text-white">
          Photo credits & licenses
        </Link>
      </div>
    </footer>
  );
}

export function ScrollToTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}
