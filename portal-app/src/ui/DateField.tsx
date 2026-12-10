import { forwardRef, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';

/**
 * Date, month, date-and-time and time fields: a full-size field that opens a large calendar,
 * in place of the browser's small native pickers. Values are the same strings the native inputs
 * give (YYYY-MM-DD, YYYY-MM, YYYY-MM-DDTHH:MM, HH:MM), and onChange gets { target: { value } },
 * so a field swaps in for <input type="date"> without changing the code around it.
 */

type Change = { target: { value: string } };
interface Common {
  value?: string; onChange?: (e: Change) => void; required?: boolean; disabled?: boolean; min?: string; max?: string;
  id?: string; style?: CSSProperties; className?: string; placeholder?: string;
  'aria-label'?: string; 'aria-labelledby'?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) : null);
const today = () => ymd(new Date());
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const long = (s: string) => parse(s)!.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const spoken = (s: string) => parse(s)!.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const Icon = () => (
  <svg className="df-ic" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
    <rect x="2.5" y="4" width="15" height="13.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M2.5 8h15M6.5 2v4M13.5 2v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/** Closes on a click outside (focus goes where the click went) or Escape (focus returns to the field). */
function usePopover(open: boolean, close: () => void, dismiss: () => void, wrap: React.RefObject<HTMLElement>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) dismiss(); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('mousedown', down); document.addEventListener('touchstart', down); document.addEventListener('keydown', esc, true);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('touchstart', down); document.removeEventListener('keydown', esc, true); };
  }, [open, close, dismiss, wrap]);
}

/** Holds the value for the browser's own "please fill in" check on required fields. */
const Req = ({ value, required, label }: { value: string; required?: boolean; label: string }) =>
  required ? <input className="df-req" tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} title={label} /> : null;

// ------------------------------------------------------------------ the calendar

/** The field usually sits inside a <label>: a click on the panel's background must not reach the label, which would toggle it shut. */
const keepOpen = (e: React.MouseEvent) => { if (!(e.target as Element).closest('button, select, option, input')) e.preventDefault(); };
/** ...and a press on it must not take focus away from the day, or the keyboard stops working. */
const keepFocus = keepOpen;

function Calendar({ value, min, max, onPick, onClose, clearable, labelId }: {
  value: string; min?: string; max?: string; onPick: (v: string) => void; onClose: () => void; clearable: boolean; labelId: string;
}) {
  const start = parse(value) ?? parse(max && today() > max ? max : min && today() < min ? min : today())!;
  const [view, setView] = useState({ y: start.getFullYear(), m: start.getMonth() });
  const [focus, setFocus] = useState(ymd(start));
  const grid = useRef<HTMLDivElement>(null);
  const out = (d: string) => (!!min && d < min.slice(0, 10)) || (!!max && d > max.slice(0, 10));
  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1), lead = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, i) => new Date(view.y, view.m, 1 - lead + i));
  }, [view]);
  const years = useMemo(() => {
    const lo = Math.min(view.y - 100, min ? +min.slice(0, 4) : 9999), hi = Math.max(view.y + 10, max ? +max.slice(0, 4) : 0);
    const a = Math.max(min ? +min.slice(0, 4) : lo, view.y - 100), b = Math.min(max ? +max.slice(0, 4) : hi, view.y + 10);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }, [view.y, min, max]);
  useLayoutEffect(() => { grid.current?.querySelector<HTMLButtonElement>(`[data-d="${focus}"]`)?.focus(); }, [focus, view]);
  const move = (days: number, months = 0) => {
    const d = parse(focus)!; d.setMonth(d.getMonth() + months); d.setDate(d.getDate() + days);
    setFocus(ymd(d)); if (d.getMonth() !== view.m || d.getFullYear() !== view.y) setView({ y: d.getFullYear(), m: d.getMonth() });
  };
  const shift = (months: number) => { const d = new Date(view.y, view.m + months, 1); setView({ y: d.getFullYear(), m: d.getMonth() }); setFocus(ymd(d)); };
  const key = (e: KeyboardEvent) => {
    const k: Record<string, () => void> = { ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: () => move(-7), ArrowDown: () => move(7),
      PageUp: () => move(0, -1), PageDown: () => move(0, 1), Home: () => move(-((parse(focus)!.getDay() + 6) % 7)), End: () => move(6 - ((parse(focus)!.getDay() + 6) % 7)) };
    if (k[e.key]) { e.preventDefault(); k[e.key](); }
  };
  const prevOk = !min || ymd(new Date(view.y, view.m, 0)) >= min.slice(0, 10);
  const nextOk = !max || ymd(new Date(view.y, view.m + 1, 1)) <= max.slice(0, 10);
  const t = today();
  return (
    <div className="df-cal" role="dialog" aria-modal="false" aria-labelledby={labelId} onClick={keepOpen} onMouseDown={keepFocus}>
      <div className="df-top">
        <button type="button" className="df-nav" onClick={() => shift(-1)} disabled={!prevOk} aria-label="Previous month">‹</button>
        <select aria-label="Month" value={view.m} onChange={(e) => setView({ ...view, m: +e.target.value })}>{MONTHS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select>
        <select aria-label="Year" value={view.y} onChange={(e) => setView({ ...view, y: +e.target.value })}>{years.map((y) => <option key={y}>{y}</option>)}</select>
        <button type="button" className="df-nav" onClick={() => shift(1)} disabled={!nextOk} aria-label="Next month">›</button>
      </div>
      <div className="df-grid" role="grid" ref={grid} onKeyDown={key}>
        {DAYS.map((d) => <span key={d} className="df-dow" role="columnheader" aria-label={d}>{d.slice(0, 2)}</span>)}
        {cells.map((c) => {
          const d = ymd(c), other = c.getMonth() !== view.m, dis = out(d);
          return (
            <button type="button" key={d} data-d={d} role="gridcell" tabIndex={d === focus ? 0 : -1} disabled={dis}
              className={`df-day${other ? ' df-other' : ''}${d === t ? ' df-today' : ''}${d === value?.slice(0, 10) ? ' df-on' : ''}`}
              aria-selected={d === value?.slice(0, 10)} aria-current={d === t ? 'date' : undefined} aria-label={spoken(d)}
              onClick={() => onPick(d)} onFocus={() => d !== focus && setFocus(d)}>{c.getDate()}</button>
          );
        })}
      </div>
      <div className="df-foot">
        <button type="button" className="link" disabled={out(t)} onClick={() => onPick(t)}>Today</button>
        {clearable && value && <button type="button" className="link" onClick={() => onPick('')}>Clear</button>}
        <button type="button" className="link df-close" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

function MonthGrid({ value, min, max, onPick, onClose, labelId }: { value: string; min?: string; max?: string; onPick: (v: string) => void; onClose: () => void; labelId: string }) {
  const [y, setY] = useState(+(value || today()).slice(0, 4));
  const now = today().slice(0, 7);
  return (
    <div className="df-cal" role="dialog" aria-modal="false" aria-labelledby={labelId} onClick={keepOpen} onMouseDown={keepFocus}>
      <div className="df-top">
        <button type="button" className="df-nav" onClick={() => setY(y - 1)} aria-label="Previous year">‹</button>
        <b className="df-year">{y}</b>
        <button type="button" className="df-nav" onClick={() => setY(y + 1)} aria-label="Next year">›</button>
      </div>
      <div className="df-months">
        {MONTHS.map((n, i) => {
          const v = `${y}-${pad(i + 1)}`, dis = (!!min && v < min.slice(0, 7)) || (!!max && v > max.slice(0, 7));
          return <button type="button" key={n} disabled={dis} className={`df-mon${v === value ? ' df-on' : ''}${v === now ? ' df-today' : ''}`} aria-pressed={v === value} onClick={() => onPick(v)}>{n.slice(0, 3)}</button>;
        })}
      </div>
      <div className="df-foot"><button type="button" className="link df-close" onClick={onClose}>Close</button></div>
    </div>
  );
}

// ------------------------------------------------------------------ fields

/** A date: YYYY-MM-DD. */
export const DateInput = forwardRef<HTMLButtonElement, Common & { mode?: 'date' | 'month' }>(function DateInput(
  { value = '', onChange, required, disabled, min, max, id, style, className, placeholder, mode = 'date', ...aria }, ref) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null), btn = useRef<HTMLButtonElement | null>(null);
  const labelId = useId();
  const close = () => { setOpen(false); btn.current?.focus(); };
  usePopover(open, close, () => setOpen(false), wrap);
  const pick = (v: string) => { onChange?.({ target: { value: v } }); close(); };
  // Open upwards or aligned right when the window has no room below or to the right.
  const [place, setPlace] = useState('');
  useLayoutEffect(() => {
    if (!open || !wrap.current) return;
    const r = wrap.current.getBoundingClientRect(), h = mode === 'month' ? 300 : 440;
    setPlace(`${window.innerHeight - r.bottom < h && r.top > window.innerHeight - r.bottom ? ' df-up' : ''}${r.left + 340 > window.innerWidth ? ' df-right' : ''}`);
  }, [open, mode]);
  const shown = !value ? '' : mode === 'month' ? new Date(+value.slice(0, 4), +value.slice(5, 7) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : long(value);
  return (
    <span className={`df${open ? ` df-open${place}` : ''}${className ? ` ${className}` : ''}`} ref={wrap} style={style}>
      <button type="button" id={id} className="df-btn" disabled={disabled} aria-haspopup="dialog" aria-expanded={open}
        ref={(el) => { btn.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }}
        onClick={() => setOpen(!open)} {...aria}>
        <span id={labelId} className={shown ? 'df-val' : 'df-ph'}>{shown || placeholder || (mode === 'month' ? 'Choose a month' : 'Choose a date')}</span>
        <Icon />
      </button>
      <Req value={value} required={required} label={aria['aria-label'] ?? 'Choose a date'} />
      {open && (mode === 'month'
        ? <MonthGrid value={value.slice(0, 7)} min={min} max={max} onPick={pick} onClose={close} labelId={labelId} />
        : <Calendar value={value} min={min} max={max} onPick={pick} onClose={close} clearable={!required} labelId={labelId} />)}
    </span>
  );
});

/** A time: HH:MM, chosen from quarter hours (an existing odd time stays on the list). */
export function TimeInput({ value = '', onChange, required, disabled, id, style, className, step = 15, ...aria }: Common & { step?: number }) {
  const opts = useMemo(() => {
    const xs: string[] = [];
    for (let m = 0; m < 24 * 60; m += step) xs.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    if (value && !xs.includes(value.slice(0, 5))) xs.push(value.slice(0, 5));
    return xs.sort();
  }, [value, step]);
  return (
    <select id={id} className={`df-time${className ? ` ${className}` : ''}`} style={style} required={required} disabled={disabled} value={value.slice(0, 5)}
      onChange={(e) => onChange?.({ target: { value: e.target.value } })} {...aria}>
      {!required || !value ? <option value="">{required ? 'Choose a time' : 'No time'}</option> : null}
      {opts.map((t) => <option key={t} value={t}>{t}</option>)}
    </select>
  );
}

/** A date and a time: YYYY-MM-DDTHH:MM. */
export function DateTimeInput({ value = '', onChange, required, disabled, min, max, id, style, className, ...aria }: Common) {
  const day = value.slice(0, 10), time = value.slice(11, 16);
  const set = (d: string, t: string) => onChange?.({ target: { value: d ? `${d}T${t || '10:00'}` : '' } });
  const name = aria['aria-label'];
  return (
    <span className={`df-dt${className ? ` ${className}` : ''}`} style={style}>
      <DateInput id={id} value={day} min={min?.slice(0, 10)} max={max?.slice(0, 10)} required={required} disabled={disabled}
        onChange={(e) => set(e.target.value, time)} {...aria} />
      <TimeInput value={time} required={required} disabled={disabled || !day} onChange={(e) => set(day, e.target.value)}
        aria-label={name ? `${name}, time` : 'Time'} />
    </span>
  );
}
