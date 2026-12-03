// Dates as the books see them: calendar days in the company's own time zone, never UTC.
import { BOOKS_TIMEZONE } from '../config';

/** Today's date (YYYY-MM-DD) in the books' time zone. new Date().toISOString() would give the UTC day, which in
 *  India is yesterday until 05:30 in the morning. */
export function todayLocal(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: BOOKS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** The day after an ISO date. */
export function nextDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
