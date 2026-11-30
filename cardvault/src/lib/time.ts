/** Local calendar day index (days since epoch in the player's timezone). */
export function dayIndex(ts = Date.now()): number {
  const d = new Date(ts);
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60_000) / 86_400_000);
}

export function weekIndex(ts = Date.now()): number {
  // Weeks start Monday. Day 0 (1970-01-01) was a Thursday.
  return Math.floor((dayIndex(ts) + 3) / 7);
}

export function msUntilNextDay(ts = Date.now()): number {
  const d = new Date(ts);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  return next.getTime() - ts;
}
