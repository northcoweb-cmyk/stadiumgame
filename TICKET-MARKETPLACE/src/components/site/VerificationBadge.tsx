import { BadgeCheck, Newspaper, CircleAlert } from "lucide-react";
import type { EventRec } from "@/services/catalog";

export function VerificationBadge({ e, compact = false }: { e: EventRec; compact?: boolean }) {
  const s = e.verification.status;
  const map = {
    official: { Icon: BadgeCheck, label: "Verified · official source", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    press: { Icon: Newspaper, label: "Verified · press report", cls: "text-sky-800 bg-sky-50 border-sky-200" },
    listed: { Icon: CircleAlert, label: "Unconfirmed listing", cls: "text-amber-800 bg-amber-50 border-amber-200" },
  } as const;
  const m = map[s];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${m.cls}`} title={e.verification.notes}>
      <m.Icon className="h-3.5 w-3.5" />
      {compact ? (s === "official" ? "Official" : s === "press" ? "Press" : "Unconfirmed") : m.label}
    </span>
  );
}
