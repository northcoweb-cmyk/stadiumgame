import * as React from "react";
import { Route, Routes } from "react-router-dom";
import { BottomNav, Footer, Header, ScrollToTop } from "@/components/site/Chrome";
import { Toasts } from "@/components/site/Toasts";
import Home from "@/pages/Home";
import Explore from "@/pages/Explore";
import EventPage from "@/pages/EventPage";
import CartPage from "@/pages/CartPage";
import CheckoutPage from "@/pages/CheckoutPage";
import OrderPage from "@/pages/OrderPage";
import TicketsPage, { TicketView } from "@/pages/TicketsPage";
import AccountPage from "@/pages/AccountPage";
import SearchPage from "@/pages/SearchPage";
import VenuesPage, { VenuePage } from "@/pages/VenuesPage";
import AboutPage from "@/pages/AboutPage";
import NotFound from "@/pages/NotFound";

const SeatsPage = React.lazy(() => import("@/pages/SeatsPage"));

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <main className="flex-1">
        <React.Suspense fallback={<div className="grid min-h-[60svh] place-items-center bg-[#050505] text-white/60">Loading 3D venue…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/event/:id" element={<EventPage />} />
            <Route path="/event/:id/seats" element={<SeatsPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/order/:ids" element={<OrderPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/tickets/:tid" element={<TicketView />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/venues" element={<VenuesPage />} />
            <Route path="/venue/:id" element={<VenuePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </React.Suspense>
      </main>
      <Footer />
      <BottomNav />
      <Toasts />
    </>
  );
}
