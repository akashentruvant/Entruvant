// Fuller profiles (0061): the small rules the screens, the demo and the live backend share.

/** A LinkedIn profile address. The database applies the same pattern. */
export const LINKEDIN = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9_%-]{2,100}\/?$/;

export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Tidy a list of labels: trimmed, at most 40 characters each, no blanks or repeats, at most `most`. */
export function cleanLabels(xs: string[], most: number): string[] {
  const out: string[] = [];
  for (const x of xs) { const v = x.trim().slice(0, 40); if (v && !out.includes(v)) out.push(v); }
  return out.slice(0, most);
}

/** "Mon to Thu" or "Mon, Wed, Fri"; empty when no days are set. */
export function dayRange(days: number[]): string {
  const d = [...new Set(days)].filter((x) => x >= 1 && x <= 7).sort((a, b) => a - b);
  if (!d.length) return '';
  if (d.length === 7) return 'Every day';
  const run = d.length > 2 && d[d.length - 1] - d[0] === d.length - 1;
  return run ? `${DAY_SHORT[d[0] - 1]} to ${DAY_SHORT[d[d.length - 1] - 1]}` : d.map((x) => DAY_SHORT[x - 1]).join(', ');
}

/** The day (ISO 1–7) and minutes since midnight now, in a time zone. */
export function localNow(timeZone: string, now = new Date()): { day: number; minutes: number } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    const day = DAY_SHORT.indexOf(get('weekday')) + 1;
    if (!day) return null;
    return { day, minutes: Number(get('hour')) * 60 + Number(get('minute')) };
  } catch { return null; }
}

const mins = (t?: string) => { if (!t) return null; const [h, m] = t.split(':').map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };

/** Whether someone is working now, from their days, hours and time zone. null when they have not set enough to say. */
export function atWork(c: { workDays: number[]; workStart?: string; workEnd?: string; timezone: string }, now = new Date()): boolean | null {
  const s = mins(c.workStart), e = mins(c.workEnd);
  if (!c.workDays.length || s === null || e === null || !c.timezone) return null;
  const n = localNow(c.timezone, now);
  if (!n) return null;
  return c.workDays.includes(n.day) && n.minutes >= s && n.minutes < e;
}

/** "9:00 to 17:30" */
export const hoursText = (a?: string, b?: string) => (a && b ? `${a.replace(/^0/, '')} to ${b.replace(/^0/, '')}` : '');

/** How long since a date, in years and months: "1 year 4 months", "3 months", "Joined this month". */
export function tenure(start: string, now = new Date()): string {
  const s = new Date(start + 'T00:00:00Z');
  if (Number.isNaN(s.getTime()) || s > now) return '';
  let m = (now.getUTCFullYear() - s.getUTCFullYear()) * 12 + now.getUTCMonth() - s.getUTCMonth();
  if (now.getUTCDate() < s.getUTCDate()) m -= 1;
  if (m <= 0) return 'Joined this month';
  const y = Math.floor(m / 12), r = m % 12;
  const p = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [y ? p(y, 'year') : '', r ? p(r, 'month') : ''].filter(Boolean).join(' ');
}
