import * as React from "react";
import { categoryLabel, EventRec, getImage, imageUrl } from "@/services/catalog";
import { cn } from "@/lib/utils";

/** Licensed photo with attribution, or a typographic poster when no verified photo is bundled. */
export function EventImage({ event, className, imgKey, showCredit = false, priority = false }: { event?: EventRec; imgKey?: string; className?: string; showCredit?: boolean; priority?: boolean }) {
  const key = imgKey ?? event?.image;
  const src = imageUrl(key);
  const im = getImage(key);
  const [failed, setFailed] = React.useState(false);
  if (!src || failed) return <Poster event={event} className={className} />;
  return (
    <div className={cn("relative overflow-hidden bg-ink", className)}>
      <img src={src} alt={event ? `${event.title} — ${im?.title ?? "photo"}` : im?.title ?? ""} loading={priority ? "eager" : "lazy"} decoding="async" onError={() => setFailed(true)} className="absolute inset-0 h-full w-full object-cover" />
      {showCredit && im && (
        <a href={im.sourceUrl} target="_blank" rel="noreferrer" className="absolute bottom-2 right-2 max-w-[80%] truncate rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-white/85 backdrop-blur hover:text-white">
          Photo: {im.author} · {im.license}
        </a>
      )}
    </div>
  );
}

/** No-photo fallback: a typographic poster (not an image of the performer). */
export function Poster({ event, className }: { event?: EventRec; className?: string }) {
  const words = (event?.primaryPerformer ?? "Sightline").split(" ");
  const hue = Array.from(event?.id ?? "x").reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
  const bg = ["#0a0a0a", "#141414", "#1c1c1c"][hue];
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ background: bg }} aria-label={event ? `${event.title} poster` : "poster"}>
      <svg className="absolute inset-0 h-full w-full opacity-[0.16]" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${-40 + i * 4} 320 A ${180 - i * 18} ${180 - i * 18} 0 0 1 ${440 - i * 4} 320`} fill="none" stroke="#fafaf7" strokeWidth="1.2" />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col justify-end p-4">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">{event ? categoryLabel(event.category) : "Live"}</span>
        <span className="mt-1 font-serif text-[clamp(22px,5vw,38px)] italic leading-[0.95] text-white">
          {words.slice(0, 3).join(" ")}
        </span>
      </div>
    </div>
  );
}
