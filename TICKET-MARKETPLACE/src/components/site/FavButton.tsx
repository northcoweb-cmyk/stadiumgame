import { Heart } from "lucide-react";
import { useStore } from "@/services/store";
import { cn } from "@/lib/utils";

export function FavButton({ eventId, venueId, className, dark = false }: { eventId?: string; venueId?: string; className?: string; dark?: boolean }) {
  const { state, toggleFavEvent, toggleFavVenue } = useStore();
  const on = eventId ? state.favorites.events.includes(eventId) : venueId ? state.favorites.venues.includes(venueId) : false;
  return (
    <button
      type="button"
      aria-label={on ? "Remove from favorites" : "Save to favorites"}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (eventId) toggleFavEvent(eventId);
        else if (venueId) toggleFavVenue(venueId);
      }}
      className={cn("grid h-10 w-10 place-items-center rounded-full backdrop-blur transition active:scale-90", dark ? "bg-black/45 text-white hover:bg-black/60" : "border border-black/10 bg-white/90 text-ink hover:bg-white", className)}
    >
      <Heart className={cn("h-[18px] w-[18px]", on && "fill-current")} />
    </button>
  );
}
