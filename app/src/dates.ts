// Booking calendar helpers, all in Fort Lauderdale time.
const TZ = 'America/New_York';
export const CLOSED_WEEKDAYS = [1]; // Monday
export const BOOKING_DAYS_AHEAD = 30;
export const SAME_DAY_CUTOFF_HOUR = 17;

function partsInTZ(d: Date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '0';
  return { y: +get('year'), m: +get('month'), d: +get('day'), h: +get('hour') % 24 };
}

export type BookDay = { iso: string; label: string; short: string; isToday: boolean };

/** Open days from today through 30 days out, skipping closed days and today after the cutoff. */
export function bookableDays(now = new Date()): BookDay[] {
  const t = partsInTZ(now);
  const out: BookDay[] = [];
  for (let i = 0; i <= BOOKING_DAYS_AHEAD; i++) {
    const day = new Date(Date.UTC(t.y, t.m - 1, t.d + i, 12));
    if (CLOSED_WEEKDAYS.includes(day.getUTCDay())) continue;
    if (i === 0 && t.h >= SAME_DAY_CUTOFF_HOUR) continue;
    const iso = day.toISOString().slice(0, 10);
    const short = day.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'numeric', day: 'numeric' });
    out.push({ iso, short, isToday: i === 0, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : short });
  }
  return out;
}
