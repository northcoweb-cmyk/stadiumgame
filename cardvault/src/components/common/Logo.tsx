import { leagueLogo, teamLogo } from '@/data/logos';
import { TEAM_BY_ID } from '@/data/players';
import { cn } from '@/lib/cn';
import type { Sport } from '@/types';

/** Official team logo with a text fallback. */
export function TeamLogo({ teamId, size = 20, className }: { teamId: string; size?: number; className?: string }) {
  const src = teamLogo(teamId);
  if (src) return <img src={src} alt={TEAM_BY_ID[teamId]?.name ?? ''} width={size} height={size} loading="lazy" className={cn('shrink-0 object-contain', className)} style={{ width: size, height: size }} />;
  return <span className={cn('shrink-0 text-[10px] font-bold text-ink-300', className)}>{TEAM_BY_ID[teamId]?.abbr}</span>;
}

/** League logo (NBA / NFL / MLB / NHL). */
export function LeagueLogo({ sport, size = 16, className }: { sport: Sport; size?: number; className?: string }) {
  const src = leagueLogo(sport);
  if (!src) return null;
  return <img src={src} alt={sport} width={size} height={size} className={cn('shrink-0 object-contain', className)} style={{ width: size, height: size }} />;
}
