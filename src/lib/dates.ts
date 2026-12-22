/** Calendar-day keys in the visitor's own time zone (YYYY-MM-DD). Never use toISOString for "today". */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The key `offset` calendar days away from `from` (safe across daylight-saving changes). */
export function shiftDay(offset: number, from: Date = new Date()): string {
  return dayKey(new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, 12));
}

/** Consecutive active days ending today, or yesterday if today is still open. */
export function streakFrom(dates: Iterable<string>, now: Date = new Date()): number {
  const active = new Set(dates);
  let offset = active.has(shiftDay(0, now)) ? 0 : -1;
  let streak = 0;
  while (active.has(shiftDay(offset, now))) { streak++; offset--; }
  return streak;
}
