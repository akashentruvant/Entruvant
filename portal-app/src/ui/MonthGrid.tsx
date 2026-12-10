// A month on one page: Monday-first weeks, each day with its events. Shared by the family and team calendars.
import type { EventKind } from '../data/types';
import { localDay } from './hooks';

export interface GridEvent { id: string; title: string; starts: string; ends?: string; kind: EventKind; estimate: boolean; muted?: boolean }

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const at = (s: string) => new Date(`${s}T12:00:00Z`);

/** The days shown for a month (YYYY-MM): whole weeks, Monday first. */
export function monthDays(month: string) {
  const first = at(`${month}-01`);
  const start = new Date(first); start.setUTCDate(1 - ((first.getUTCDay() + 6) % 7));
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const end = new Date(last); end.setUTCDate(last.getUTCDate() + (6 - ((last.getUTCDay() + 6) % 7)));
  const out: string[] = [];
  for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) out.push(iso(d));
  return out;
}

export const shiftMonth = (month: string, n: number) => { const d = at(`${month}-01`); d.setUTCMonth(d.getUTCMonth() + n); return iso(d).slice(0, 7); };
export const onDay = (e: GridEvent, day: string) => !e.estimate && e.starts <= day && (e.ends ?? e.starts) >= day;
/** Events that touch the month, including those whose date is only estimated. */
export const inMonth = (e: GridEvent, month: string) => e.starts.slice(0, 7) <= month && (e.ends ?? e.starts).slice(0, 7) >= month;

export function MonthGrid({ month, events, selected, onSelect, onMonth }: {
  month: string; events: GridEvent[]; selected: string | null;
  onSelect: (day: string | null) => void; onMonth: (month: string) => void;
}) {
  const today = localDay();
  const days = monthDays(month);
  const label = at(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const tbc = events.filter((e) => e.estimate && inMonth(e, month));
  const go = (n: number) => { onMonth(shiftMonth(month, n)); onSelect(null); };

  return (
    <div className="mg">
      <div className="mg-head">
        <h2 className="mg-title" aria-live="polite">{label}</h2>
        <div className="mg-nav">
          <button type="button" className="btn secondary" onClick={() => go(-1)} aria-label="Previous month">‹</button>
          <button type="button" className="btn secondary" onClick={() => { onMonth(today.slice(0, 7)); onSelect(today); }}>Today</button>
          <button type="button" className="btn secondary" onClick={() => go(1)} aria-label="Next month">›</button>
        </div>
      </div>
      <div className="mg-grid" role="grid" aria-label={label}>
        <div className="mg-row mg-wk" role="row">{WEEKDAYS.map((w) => <div key={w} role="columnheader">{w}</div>)}</div>
        {Array.from({ length: days.length / 7 }, (_, w) => (
          <div className="mg-row" role="row" key={w}>
            {days.slice(w * 7, w * 7 + 7).map((day) => {
              const evs = events.filter((e) => onDay(e, day));
              const cls = ['mg-day', day.slice(0, 7) !== month && 'out', day === today && 'today', day === selected && 'sel', evs.length > 0 && 'has'].filter(Boolean).join(' ');
              const name = at(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
              return (
                <div role="gridcell" key={day} className={cls}>
                  <button type="button" className="mg-hit" aria-pressed={day === selected}
                    aria-label={`${name}${evs.length ? `, ${evs.length === 1 ? 'one event' : `${evs.length} events`}` : ''}`}
                    onClick={() => onSelect(day === selected ? null : day)}>
                    <span className="mg-n">{Number(day.slice(8))}</span>
                  </button>
                  <ul className="mg-evs" aria-hidden="true">
                    {evs.slice(0, 3).map((e) => (
                      <li key={e.id} className={`k-${e.kind}${e.muted ? ' muted' : ''}${e.starts < day ? ' cont' : ''}`}>{e.title}</li>
                    ))}
                    {evs.length > 3 && <li className="more">{evs.length - 3} more</li>}
                  </ul>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <ul className="mg-key" aria-label="Key">
        <li className="k-gathering">Gathering</li><li className="k-entruvant">Hosted by Entruvant</li><li className="k-family">Family date</li>
      </ul>
      {tbc.length > 0 && <p className="small muted mg-tbc">Date to be confirmed this month: {tbc.map((e) => e.title).join(', ')}.</p>}
    </div>
  );
}
