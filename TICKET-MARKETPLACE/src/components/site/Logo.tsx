import { cn } from "@/lib/utils";

/** Sightline mark: three tiers of seating arcs over a stage/field bar. */
export function LogoMark({ className, invert = false }: { className?: string; invert?: boolean }) {
  const bg = invert ? "#fafaf7" : "#0a0a0a";
  const fg = invert ? "#0a0a0a" : "#fafaf7";
  return (
    <svg viewBox="0 0 512 512" className={cn("h-8 w-8", className)} aria-hidden="true">
      <rect width="512" height="512" rx="112" fill={bg} />
      <g fill="none" stroke={fg} strokeLinecap="round" strokeWidth="34">
        <path d="M118 300a138 138 0 0 1 276 0" />
        <path d="M168 300a88 88 0 0 1 176 0" opacity=".72" />
        <path d="M218 300a38 38 0 0 1 76 0" opacity=".45" />
      </g>
      <rect x="150" y="356" width="212" height="34" rx="17" fill={fg} />
    </svg>
  );
}

export function Logo({ className, invert = false }: { className?: string; invert?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark invert={invert} className="h-7 w-7" />
      <span className={cn("text-[19px] font-bold tracking-[-0.04em]", invert ? "text-paper" : "text-ink")}>
        sightline<span className="font-serif text-[21px] font-normal italic tracking-normal">.</span>
      </span>
    </span>
  );
}
