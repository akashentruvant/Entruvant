// Shared calendar helpers: date labels and an .ics file a family member can add to their own calendar.
import type { CalendarEvent, EventKind } from './data/types';

export const KIND_LABEL: Record<EventKind, string> = { gathering: 'Gathering', entruvant: 'Hosted by Entruvant', family: 'Your family' };

/** Takes a whole day; anything after the date (a time) is ignored rather than making an invalid date. */
const d = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);
export const monthKey = (iso: string) => iso.slice(0, 7);
export const monthLabel = (iso: string) => d(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const dayNum = (iso: string) => d(iso).getUTCDate();
export const monShort = (iso: string) => d(iso).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

/** "24 to 29 January 2027", "3 February 2027", "about September 2027" for estimates. */
export function dateRange(starts: string, ends?: string, estimate = false) {
  const o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' };
  if (estimate) return `Expected ${d(starts).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
  if (!ends || ends === starts) return d(starts).toLocaleDateString('en-GB', o);
  const a = d(starts), b = d(ends);
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) return `${a.getUTCDate()} to ${b.toLocaleDateString('en-GB', o)}`;
  return `${a.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })} to ${b.toLocaleDateString('en-GB', o)}`;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (iso: string) => iso.replace(/-/g, '');
const next = (iso: string) => { const x = d(iso); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

/** An all-day event file. Holds only what the family member can already see. */
export function ics(e: Pick<CalendarEvent, 'id' | 'title' | 'starts' | 'ends' | 'place' | 'summary'>) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Entruvant//Portal//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${e.id}@portal.entruvant.com`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(e.starts)}`, `DTEND;VALUE=DATE:${ymd(next(e.ends ?? e.starts))}`,
    `SUMMARY:${esc(e.title)}`, ...(e.place ? [`LOCATION:${esc(e.place)}`] : []), ...(e.summary ? [`DESCRIPTION:${esc(e.summary)}`] : []),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function downloadIcs(e: Parameters<typeof ics>[0]) {
  const url = URL.createObjectURL(new Blob([ics(e)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${e.title.replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'event'}.ics` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
