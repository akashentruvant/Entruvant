import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { FIRM_WORK, SALES_STEPS, type FirmWork, type HourLine, type MyTimeEntry, type SalesStep, type TimeOffKind, type TimeTarget } from '../../data/types';
import { STAGES } from '../../content';
import { fmtH } from '../../hours';
import { localDay, useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { LineChart, Ring } from '../../ui/charts';
import { DateInput, TimeInput } from '../../ui/DateField';

const errText = (x: unknown) => (x as Error).message;
export const firmName = (k?: string) => FIRM_WORK.find((f) => f.id === k)?.name ?? 'Firm work';
const DAY = (d: string) => new Date(`${d}T12:00:00`);
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plus = (d: string, n: number) => { const x = DAY(d); x.setDate(x.getDate() + n); return iso(x); };
export const mondayOf = (d: string) => plus(d, -((DAY(d).getDay() + 6) % 7));
const wd = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'short' }) => DAY(d).toLocaleDateString('en-GB', o);
const hhmm = (s?: string) => (s ? new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
const targetKey = (t: TimeTarget) => `${t.familyId ?? ''}|${t.familyId ? '' : t.internal ?? ''}|${t.lineId ?? ''}`;
const prospectName = (t: { dealName?: string; introName?: string }) => (t.dealName ?? t.introName ?? '').replace(/: journey$/, '');
export const stepName = (k?: string) => SALES_STEPS.find((s) => s.id === k)?.name ?? 'Other';
const targetName = (t: { familyName?: string; internal?: string; item?: string; dealName?: string; introName?: string; salesStep?: string }) => (t.familyName ? `${t.familyName}${t.item ? ` · ${t.item}` : ''}`
  : t.internal === 'sales' && (prospectName(t) || t.salesStep) ? ['Sales', prospectName(t), t.salesStep && stepName(t.salesStep)].filter(Boolean).join(' · ') : firmName(t.internal));
/** Tell the header's timer (and anything else listening) that time changed. */
export const timeChanged = () => window.dispatchEvent(new Event('time-changed'));

type Tab = 'day' | 'week' | 'calendar' | 'off' | 'insights';
const TABS: [Tab, string][] = [['day', 'Day'], ['week', 'Timesheet'], ['calendar', 'Calendar'], ['off', 'Time off'], ['insights', 'Your numbers']];

export default function MyTime() {
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.some(([t]) => t === sp.get('tab')) ? sp.get('tab') : 'day') as Tab;
  const [day, setDay] = useState(sp.get('day') ?? localDay());
  const [prefill, setPrefill] = useState<{ start?: string; end?: string } | null>(null);
  const go = (t: Tab) => setSp((p) => { p.set('tab', t); return p; }, { replace: true });
  return (
    <>
      <PageHead label="The firm" title="Your time">
        Log time as you go with the timer, by the day, or on the weekly timesheet. Time for families counts against their plan; time for the firm counts towards your hours. Hours only: no rates show here.
      </PageHead>
      <div className="tabs tt-tabs" role="tablist" aria-label="Your time">
        {TABS.map(([t, n]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => go(t)}>{n}</button>)}
      </div>
      {tab === 'day' && <DayView day={day} setDay={setDay} prefill={prefill} clearPrefill={() => setPrefill(null)} />}
      {tab === 'week' && <WeekSheet day={day} setDay={setDay} />}
      {tab === 'calendar' && <CalendarWeek day={day} setDay={setDay} onSlot={(d, start, end) => { setDay(d); setPrefill({ start, end }); go('day'); }} />}
      {tab === 'off' && <TimeOffView />}
      {tab === 'insights' && <MyNumbers />}
    </>
  );
}

// ---------------------------------------------------------------- shared: what the time is for

export function useTargets() {
  return useLoad(async () => {
    const fams = await api.myFamilies();
    return fams.map((f) => ({ id: f.id, name: f.name })).sort((a, b) => a.name.localeCompare(b.name));
  }, []);
}

/** Family (and a line in its plan) or firm work. */
export function TargetPicker({ value, onChange, families, prospect = true }: { value: TimeTarget; onChange: (t: TimeTarget) => void; families: { id: string; name: string }[]; /** the weekly timesheet adds up by family or kind of work only */ prospect?: boolean }) {
  const [lines, setLines] = useState<HourLine[]>([]);
  useEffect(() => { if (value.familyId) api.hourLines(value.familyId).then(setLines).catch(() => setLines([])); else setLines([]); }, [value.familyId]);
  const v = value.familyId ? `f:${value.familyId}` : value.internal ? `i:${value.internal}` : '';
  return (
    <>
      <label className="tt-w">For
        <select required value={v} onChange={(e) => {
          const [k, x] = e.target.value.split(':');
          onChange(k === 'f' ? { familyId: x } : k === 'i' ? { internal: x as FirmWork, ...(x === 'sales' ? { salesStep: value.salesStep } : {}) } : {});
        }}>
          <option value="">Choose…</option>
          <optgroup label="Families">{families.map((f) => <option key={f.id} value={`f:${f.id}`}>{f.name}</option>)}</optgroup>
          <optgroup label="The firm">{FIRM_WORK.map((f) => <option key={f.id} value={`i:${f.id}`}>{f.name}</option>)}</optgroup>
        </select>
      </label>
      {value.familyId && (
        <label className="tt-w">Work in the plan
          <select value={value.lineId ?? ''} onChange={(e) => onChange({ ...value, lineId: e.target.value || undefined })}>
            <option value="">Other (not in the plan)</option>
            {STAGES.filter((s) => lines.some((l) => l.stage === s.id)).map((s) => (
              <optgroup key={s.id} label={s.name}>{lines.filter((l) => l.stage === s.id).map((l) => <option key={l.id} value={l.id}>{l.item}</option>)}</optgroup>
            ))}
          </select>
        </label>
      )}
      {prospect && !value.familyId && value.internal === 'sales' && <ProspectPicker value={value} onChange={onChange} />}
    </>
  );
}

/** Sales time names the prospect (a HubSpot deal or an introduction) and the step, so the team can see how long it takes to convert someone. */
let prospectsCache: Promise<{ deals: { id: string; name: string }[]; intros: { id: string; name: string }[] }> | null = null;
const loadProspects = () => (prospectsCache ??= Promise.all([
  api.pipeline().then((p) => p.deals.filter((d) => !d.familyId).map((d) => ({ id: d.id, name: d.name.replace(/: journey$/, '') }))).catch(() => []),
  api.allIntroductions().then((l) => l.filter((i) => i.status === 'received' || i.status === 'contacted').map((i) => ({ id: i.id, name: i.familyName }))).catch(() => []),
]).then(([deals, intros]) => ({ deals, intros })));

function ProspectPicker({ value, onChange }: { value: TimeTarget; onChange: (t: TimeTarget) => void }) {
  const [opts, setOpts] = useState<{ deals: { id: string; name: string }[]; intros: { id: string; name: string }[] } | null>(null);
  useEffect(() => { let on = true; loadProspects().then((o) => on && setOpts(o)); return () => { on = false; }; }, []);
  const v = value.dealRef ? `d:${value.dealRef}` : value.introId ? `n:${value.introId}` : '';
  // Keep a deal already on the entry even if it has since joined (and so left the open list).
  const deals = opts?.deals ?? [];
  const extra = value.dealRef && !deals.some((d) => d.id === value.dealRef) ? [{ id: value.dealRef, name: prospectName(value) || 'This deal' }] : [];
  return (
    <>
      <label className="tt-w">Prospect
        <select value={v} onChange={(e) => {
          const [k, x] = [e.target.value.slice(0, 1), e.target.value.slice(2)];
          const d = [...extra, ...deals].find((o) => o.id === x);
          onChange({ ...value, dealRef: k === 'd' ? x : undefined, dealName: k === 'd' ? d?.name : undefined, introId: k === 'n' ? x : undefined });
        }}>
          <option value="">{opts ? 'General sales work' : 'Loading…'}</option>
          {(extra.length > 0 || deals.length > 0) && <optgroup label="Deals in HubSpot">{[...extra, ...deals].map((d) => <option key={d.id} value={`d:${d.id}`}>{d.name}</option>)}</optgroup>}
          {opts && opts.intros.length > 0 && <optgroup label="Introductions">{opts.intros.map((i) => <option key={i.id} value={`n:${i.id}`}>{i.name}</option>)}</optgroup>}
        </select>
      </label>
      <label className="tt-step">Step
        <select value={value.salesStep ?? ''} onChange={(e) => onChange({ ...value, salesStep: (e.target.value || undefined) as SalesStep | undefined })}>
          <option value="">Choose…</option>
          {SALES_STEPS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
    </>
  );
}

// ---------------------------------------------------------------- day

function DayView({ day, setDay, prefill, clearPrefill }: { day: string; setDay: (d: string) => void; prefill: { start?: string; end?: string } | null; clearPrefill: () => void }) {
  const wk = mondayOf(day);
  const { data, error, reload } = useLoad(async () => {
    const [week, log, policy, timer, weeks] = await Promise.all([api.myTime(wk, plus(wk, 6)), api.workLog(day), api.timePolicy(), api.myTimer(), api.timesheetWeeks(wk, plus(wk, 6))]);
    return { week, log, policy, timer, weeks };
  }, [day]);
  const fams = useTargets();
  const [editing, setEditing] = useState<string | null>(null);
  useEffect(() => { const f = () => reload(); window.addEventListener('time-changed', f); return () => window.removeEventListener('time-changed', f); }, [reload]);
  if (!data || !fams.data) return <Loading error={error ?? fams.error} />;
  const done = () => { reload(); timeChanged(); };
  const today = data.week.filter((t) => t.workedOn === day);
  const total = today.reduce((n, t) => n + t.hours, 0);
  const myWeek = data.weeks.find((w) => w.weekStart === wk);

  return (
    <div className="stack">
      <div className="tt-strip" role="group" aria-label="This week">
        <button className="tt-nav" aria-label="Previous week" onClick={() => setDay(plus(day, -7))}>‹</button>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const d = plus(wk, i), h = data.week.filter((t) => t.workedOn === d).reduce((n, t) => n + t.hours, 0);
          return (
            <button key={d} className={`tt-day${d === day ? ' on' : ''}${d === localDay() ? ' now' : ''}`} onClick={() => setDay(d)} aria-pressed={d === day}>
              <span>{wd(d)} {DAY(d).getDate()}</span><b>{h ? fmtH(h) : '–'}</b>
            </button>
          );
        })}
        <button className="tt-nav" aria-label="Next week" onClick={() => setDay(plus(day, 7))}>›</button>
        <div className="tt-wk"><span>Week</span><b>{fmtH(data.week.reduce((n, t) => n + t.hours, 0))}</b>{myWeek && <em className={`tt-ws ${myWeek.status}`}>{myWeek.status}</em>}</div>
      </div>
      {day !== localDay() && <button className="link small" onClick={() => setDay(localDay())}>Back to today</button>}

      <TimerCard running={data.timer} families={fams.data} onDone={done} />

      <div className="tt-cols">
        <section className="card">
          <div className="hr-head"><p className="lbl">{wd(day, { weekday: 'long', day: 'numeric', month: 'long' })}</p><b>{fmtH(total)} hours</b></div>
          {today.length === 0 && <p className="muted">Nothing logged for this day yet.</p>}
          <ul className="tt-list">
            {today.map((t) => editing === t.id
              ? <li key={t.id}><EntryForm day={day} entry={t} families={fams.data!} overtime={!!data.policy?.overtimeAllowed} onDone={() => { setEditing(null); done(); }} onCancel={() => setEditing(null)} /></li>
              : <EntryLine key={t.id} t={t} onEdit={() => setEditing(t.id)} onDone={done} />)}
          </ul>
          <EntryForm key={`${day}-${prefill?.start ?? ''}`} day={day} families={fams.data} overtime={!!data.policy?.overtimeAllowed} start={prefill?.start} end={prefill?.end} onDone={() => { clearPrefill(); done(); }} />
        </section>
        <WorkLogCard day={day} log={data.log} onDone={done} />
      </div>
    </div>
  );
}

function EntryLine({ t, onEdit, onDone }: { t: MyTimeEntry; onEdit: () => void; onDone: () => void }) {
  const [err, setErr] = useState('');
  const remove = async () => {
    if (!confirm(`Remove ${fmtH(t.hours)} hours?`)) return;
    try { await api.deleteTime(t.id); onDone(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <li className="tt-entry">
      <span className={`tt-dot ${t.familyId ? 'fam' : 'firm'}`} aria-hidden="true" />
      <div>
        <b>{targetName(t)}</b>
        <span className="muted small">
          {t.startedAt ? `${hhmm(t.startedAt)}–${hhmm(t.endedAt)} · ` : ''}{t.note || (t.taskTitle ? `Task: ${t.taskTitle}` : '')}
          {t.source !== 'manual' && <> · {t.source === 'timer' ? 'timer' : t.source === 'timesheet' ? 'timesheet' : t.source === 'booking' ? 'from a booking' : 'from your diary'}</>}
        </span>
        {err && <span className="err small">{err}</span>}
      </div>
      <div className="tt-tags">
        {t.overtime && <span className="pill p-next">Overtime</span>}
        {!t.billable && t.familyId && <span className="pill p-later">Not billable</span>}
        {t.invoiced && <span className="pill p-done">Invoiced</span>}
        {!t.editable && !t.invoiced && <span className="pill p-later" title="Locked by the policy, or in a submitted week">Locked</span>}
      </div>
      <b className="tt-h">{fmtH(t.hours)}</b>
      {t.editable && <span className="tt-act"><button className="link" onClick={onEdit}>Edit</button><button className="link danger" onClick={remove}>Remove</button></span>}
    </li>
  );
}

function EntryForm({ day, entry, families, overtime, start, end, onDone, onCancel }: {
  day: string; entry?: MyTimeEntry; families: { id: string; name: string }[]; overtime: boolean; start?: string; end?: string; onDone: () => void; onCancel?: () => void;
}) {
  const [target, setTarget] = useState<TimeTarget>(entry ? { familyId: entry.familyId, internal: entry.internal, lineId: entry.lineId, dealRef: entry.dealRef, dealName: entry.dealName, introId: entry.introId, salesStep: entry.salesStep } : {});
  const [mode, setMode] = useState<'hours' | 'span'>(entry?.startedAt || start ? 'span' : 'hours');
  const [f, setF] = useState({ hours: entry ? String(entry.hours) : '', start: start ?? (entry?.startedAt ? hhmm(entry.startedAt) : ''), end: end ?? (entry?.endedAt ? hhmm(entry.endedAt) : ''),
    note: entry?.note ?? '', billable: entry?.billable ?? true, overtime: entry?.overtime ?? false });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!target.familyId && !target.internal) return setErr('Choose a family, or the kind of work for the firm.');
    const at = (t: string) => new Date(`${day}T${t}:00`).toISOString();
    if (mode === 'span' && !(f.start && f.end && f.end > f.start)) return setErr('The end is after the start.');
    const h = Number(f.hours);
    if (mode === 'hours' && !(h > 0 && h <= 24)) return setErr('Hours are more than 0 and at most 24 (0.25 is a quarter of an hour).');
    setBusy(true);
    try {
      await api.saveTime(entry?.id ?? null, { ...target, workedOn: day, hours: mode === 'hours' ? h : undefined, startedAt: mode === 'span' ? at(f.start) : undefined,
        endedAt: mode === 'span' ? at(f.end) : undefined, note: f.note, billable: !!target.familyId && f.billable, overtime: f.overtime });
      if (!entry) { setF({ ...f, hours: '', start: '', end: '', note: '', overtime: false }); }
      onDone();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <form className={`tt-form${entry ? ' edit' : ''}`} onSubmit={save}>
      {!entry && <p className="lbl">Add time</p>}
      <div className="hr-row"><TargetPicker value={target} onChange={setTarget} families={families} /></div>
      <div className="hr-row">
        <div className="tt-seg" role="group" aria-label="How">
          <button type="button" className={mode === 'hours' ? 'on' : ''} onClick={() => setMode('hours')}>Hours</button>
          <button type="button" className={mode === 'span' ? 'on' : ''} onClick={() => setMode('span')}>From–to</button>
        </div>
        {mode === 'hours'
          ? <label>Hours<input type="number" min="0.25" max="24" step="0.25" inputMode="decimal" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></label>
          : <><label>From<TimeInput value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></label><label>To<TimeInput value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></label></>}
        <label className="tt-w">Note (team only)<input maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      </div>
      <div className="hr-row">
        {target.familyId && <label className="tt-chk"><input type="checkbox" checked={f.billable} onChange={(e) => setF({ ...f, billable: e.target.checked })} /> Billable</label>}
        {overtime && <label className="tt-chk"><input type="checkbox" checked={f.overtime} onChange={(e) => setF({ ...f, overtime: e.target.checked })} /> Overtime</label>}
        <BusyButton busy={busy}>{entry ? 'Save' : 'Add'}</BusyButton>
        {onCancel && <button type="button" className="btn secondary" onClick={onCancel}>Cancel</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

function TimerCard({ running, families, onDone }: { running: Awaited<ReturnType<typeof api.myTimer>>; families: { id: string; name: string }[]; onDone: () => void }) {
  const [target, setTarget] = useState<TimeTarget>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const elapsed = useElapsed(running?.startedAt);
  const act = async (fn: () => Promise<unknown>) => { setErr(''); setBusy(true); try { await fn(); setNote(''); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); } };
  if (running) return (
    <section className="card tt-timer on">
      <div className="tt-trow">
        <span className="tt-pulse" aria-hidden="true" />
        <div className="tt-w"><p className="lbl">Timer running</p><b>{targetName(running)}</b>{running.taskTitle && <span className="muted small"> · {running.taskTitle}</span>}</div>
        <span className="tt-clock" aria-live="off">{elapsed}</span>
      </div>
      <div className="hr-row">
        <label className="tt-w">Note<input maxLength={500} value={note} placeholder={running.note || 'What was it for?'} onChange={(e) => setNote(e.target.value)} /></label>
        <BusyButton busy={busy} onClick={() => act(() => api.stopTimer(note))}>Stop and save</BusyButton>
        <button className="link danger" onClick={() => confirm('Discard this timer without saving?') && act(() => api.discardTimer())}>Discard</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
  return (
    <form className="card tt-timer" onSubmit={(e) => { e.preventDefault(); if (!target.familyId && !target.internal) return setErr('Choose what the time is for.'); act(() => api.startTimer({ ...target, note })); }}>
      <p className="lbl">Timer</p>
      <div className="hr-row">
        <TargetPicker value={target} onChange={setTarget} families={families} />
        <label className="tt-w">Note<input maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <BusyButton busy={busy}>Start</BusyButton>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

export function useElapsed(since?: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!since) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [since]);
  if (!since) return '';
  const s = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function WorkLogCard({ day, log, onDone }: { day: string; log: Awaited<ReturnType<typeof api.workLog>>; onDone: () => void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const add = async (k: string, fn: () => Promise<unknown>) => { setErr(''); setBusy(k); try { await fn(); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(''); } };
  const empty = !log.connections.length && !log.bookings.length && !log.tasksDone.length && !log.messages && !log.documents.length;
  return (
    <section className="card tt-log">
      <p className="lbl">Your day</p>
      <p className="muted small">What the portal saw you do, to help you remember and write notes. Nothing here is logged until you add it.</p>
      {empty && <p className="muted">Nothing yet for this day.</p>}
      {log.bookings.length > 0 && <>
        <h4>Booked</h4>
        <ul className="tt-sug">{log.bookings.map((b) => (
          <li key={b.id}><div><b>{targetName(b)}</b><span className="muted small">{fmtH(b.hours)} hours planned{b.note ? ` · ${b.note}` : ''}</span></div>
            {b.logged ? <span className="pill p-done">Logged</span>
              : <BusyButton busy={busy === b.id} className="btn secondary tt-sm" onClick={() => add(b.id, () => api.saveTime(null, { familyId: b.familyId, internal: b.internal, lineId: b.lineId, workedOn: day, hours: b.hours, billable: !!b.familyId, note: b.note, source: 'booking', bookingId: b.id }))}>Log {fmtH(b.hours)}h</BusyButton>}
          </li>))}
        </ul></>}
      {log.connections.length > 0 && <>
        <h4>Connections</h4>
        <ul className="tt-sug">{log.connections.map((c) => (
          <li key={c.id}><div><b>{c.familyName}</b><span className="muted small">{hhmm(c.startsAt)} with {c.who.split(' ')[0]} · {c.minutes} minutes</span></div>
            {c.logged ? <span className="pill p-done">Logged</span>
              : <BusyButton busy={busy === c.id} className="btn secondary tt-sm" onClick={() => add(c.id, () => api.saveTime(null, { familyId: c.familyId, workedOn: day, startedAt: c.startsAt, endedAt: new Date(Date.parse(c.startsAt) + c.minutes * 6e4).toISOString(), billable: true, note: `Connection with ${c.who.split(' ')[0]}`, source: 'diary', connectionId: c.id }))}>Log it</BusyButton>}
          </li>))}
        </ul></>}
      {log.tasksDone.length > 0 && <><h4>Tasks you finished</h4><ul className="tt-plain">{log.tasksDone.map((k) => <li key={k.id}>{k.title}{k.familyName && <span className="muted"> · {k.familyName}</span>}</li>)}</ul></>}
      {log.messages > 0 && <><h4>Messages</h4><p className="small">{log.messages} sent{log.messageFamilies.length ? ` · ${log.messageFamilies.join(', ')}` : ''}</p></>}
      {log.documents.length > 0 && <><h4>Documents</h4><p className="small">{log.documents.length} published or uploaded</p></>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

// ---------------------------------------------------------------- week timesheet

function WeekSheet({ day, setDay }: { day: string; setDay: (d: string) => void }) {
  const wk = mondayOf(day), days = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(wk, i));
  const { data, error, reload } = useLoad(async () => {
    const [week, weeks, policy] = await Promise.all([api.myTime(wk, plus(wk, 6)), api.timesheetWeeks(wk, plus(wk, 6)), api.timePolicy()]);
    return { week, weeks, policy };
  }, [wk]);
  const fams = useTargets();
  const [extra, setExtra] = useState<(TimeTarget & { name: string })[]>([]);
  const [adding, setAdding] = useState<TimeTarget>({});
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => setExtra([]), [wk]);
  const rows = useMemo(() => {
    const m = new Map<string, TimeTarget & { name: string }>();
    for (const t of data?.week ?? []) m.set(targetKey(t), { familyId: t.familyId, internal: t.familyId ? undefined : t.internal, lineId: t.lineId, name: targetName(t) });
    for (const x of extra) if (!m.has(targetKey(x))) m.set(targetKey(x), x);
    return [...m.entries()];
  }, [data, extra]);
  if (!data || !fams.data) return <Loading error={error ?? fams.error} />;
  const status = data.weeks.find((w) => w.weekStart === wk);
  const locked = status && status.status !== 'returned';
  const cell = (k: string, d: string) => data.week.filter((t) => targetKey(t) === k && t.workedOn === d).reduce((n, t) => n + t.hours, 0);
  const setCell = async (t: TimeTarget, d: string, v: string, was: number) => {
    const h = v === '' ? 0 : Number(v);
    if (Number.isNaN(h) || h === was) return;
    setErr('');
    try { await api.setDayHours(d, t, h); reload(); timeChanged(); } catch (x) { setErr(errText(x)); reload(); }
  };
  const total = data.week.reduce((n, t) => n + t.hours, 0);
  const submit = async () => { setErr(''); setBusy(true); try { await api.submitWeek(wk); reload(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); } };
  return (
    <section className="card">
      <div className="hr-head tt-sheethead">
        <div className="tt-wknav"><button className="tt-nav" aria-label="Previous week" onClick={() => setDay(plus(day, -7))}>‹</button>
          <b>Week of {fmtDate(wk)}</b><button className="tt-nav" aria-label="Next week" onClick={() => setDay(plus(day, 7))}>›</button></div>
        <div className="tt-wknav">
          {status && <span className={`tt-ws ${status.status}`}>{status.status === 'returned' ? `Returned: ${status.note}` : status.status}</span>}
          {!locked && <BusyButton busy={busy} className="btn secondary" onClick={submit} disabled={total === 0}>Submit week</BusyButton>}
        </div>
      </div>
      <div className="tt-scroll keep-table">
        <table className="grid tt-sheet">
          <thead><tr><th>For</th>{days.map((d) => <th key={d} className={`num${d === localDay() ? ' now' : ''}`}>{wd(d)}<small>{DAY(d).getDate()}</small></th>)}<th className="num">Total</th></tr></thead>
          <tbody>
            {rows.map(([k, t]) => {
              const sum = days.reduce((n, d) => n + cell(k, d), 0);
              return (
                <tr key={k}>
                  <td><span className={`tt-dot ${t.familyId ? 'fam' : 'firm'}`} aria-hidden="true" /> {t.name}</td>
                  {days.map((d) => {
                    const v = cell(k, d);
                    return <td key={d} className="num"><input className="tt-cell" aria-label={`${t.name}, ${wd(d, { weekday: 'long' })}`} type="number" min="0" max="24" step="0.25" inputMode="decimal"
                      disabled={!!locked || (data.policy?.allowWeekends === false && DAY(d).getDay() % 6 === 0)} defaultValue={v || ''} key={`${k}${d}${v}`}
                      onBlur={(e) => setCell(t, d, e.target.value, v)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></td>;
                  })}
                  <td className="num"><b>{fmtH(sum)}</b></td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={9} className="muted">No time this week yet. Add a row below.</td></tr>}
          </tbody>
          <tfoot><tr><th>Total</th>{days.map((d) => <th key={d} className="num">{((h) => (h ? fmtH(h) : '–'))(data.week.filter((t) => t.workedOn === d).reduce((n, t) => n + t.hours, 0))}</th>)}<th className="num">{fmtH(total)}</th></tr></tfoot>
        </table>
      </div>
      {!locked && (
        <form className="hr-row" onSubmit={(e) => {
          e.preventDefault();
          if (!adding.familyId && !adding.internal) return;
          const fam = fams.data!.find((f) => f.id === adding.familyId);
          setExtra([...extra, { ...adding, name: fam ? fam.name : firmName(adding.internal) }]); setAdding({});
        }}>
          <TargetPicker value={adding} onChange={setAdding} families={fams.data} prospect={false} />
          <button className="btn secondary">Add row</button>
        </form>
      )}
      <p className="muted small">A cell changes only the time you entered on the timesheet. Time from the timer or the day view stays, so a cell cannot go below it.{data.policy?.lockDate ? ` Time before ${fmtDate(data.policy.lockDate)} is locked.` : ''}</p>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

// ---------------------------------------------------------------- calendar

const H0 = 7, H1 = 21, PX = 44;
function CalendarWeek({ day, setDay, onSlot }: { day: string; setDay: (d: string) => void; onSlot: (d: string, start: string, end: string) => void }) {
  const wk = mondayOf(day), days = [0, 1, 2, 3, 4, 5, 6].map((i) => plus(wk, i));
  const { data, error } = useLoad(() => api.myTime(wk, plus(wk, 6)), [wk]);
  if (!data) return <Loading error={error} />;
  const pos = (s: string) => { const d = new Date(s); return (d.getHours() + d.getMinutes() / 60 - H0) * PX; };
  return (
    <section className="card">
      <div className="hr-head"><div className="tt-wknav"><button className="tt-nav" aria-label="Previous week" onClick={() => setDay(plus(day, -7))}>‹</button>
        <b>Week of {fmtDate(wk)}</b><button className="tt-nav" aria-label="Next week" onClick={() => setDay(plus(day, 7))}>›</button></div>
        <span className="muted small">Click an empty hour to log time from then.</span></div>
      <div className="tt-scroll">
        <div className="tt-cal">
          <div className="tt-calh" />
          {days.map((d) => (
            <div key={d} className={`tt-calh${d === localDay() ? ' now' : ''}`}>
              <b>{wd(d)} {DAY(d).getDate()}</b><span>{((h) => (h ? `${fmtH(h)} h` : '–'))(data.filter((t) => t.workedOn === d).reduce((n, t) => n + t.hours, 0))}</span>
              <div className="tt-allday">{data.filter((t) => t.workedOn === d && !t.startedAt).map((t) => <span key={t.id} className={`tt-chip ${t.familyId ? 'fam' : 'firm'}`} title={targetName(t)}>{fmtH(t.hours)}h {t.familyName ?? firmName(t.internal)}</span>)}</div>
            </div>
          ))}
          <div className="tt-hours">{Array.from({ length: H1 - H0 }, (_, i) => <span key={i} style={{ height: PX }}>{String(H0 + i).padStart(2, '0')}:00</span>)}</div>
          {days.map((d) => (
            <div key={d} className="tt-col" style={{ height: (H1 - H0) * PX }}>
              {Array.from({ length: H1 - H0 }, (_, i) => (
                <button key={i} className="tt-slot" style={{ top: i * PX, height: PX }} aria-label={`Log time on ${wd(d, { weekday: 'long' })} from ${H0 + i}:00`}
                  onClick={() => onSlot(d, `${String(H0 + i).padStart(2, '0')}:00`, `${String(H0 + i + 1).padStart(2, '0')}:00`)} />
              ))}
              {data.filter((t) => t.workedOn === d && t.startedAt && t.endedAt).map((t) => (
                <div key={t.id} className={`tt-block ${t.familyId ? 'fam' : 'firm'}`} style={{ top: Math.max(0, pos(t.startedAt!)), height: Math.max(18, pos(t.endedAt!) - pos(t.startedAt!) - 2) }}>
                  <b>{t.familyName ?? firmName(t.internal)}</b><span>{hhmm(t.startedAt)}–{hhmm(t.endedAt)}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- time off

const OFF_KINDS: [TimeOffKind, string][] = [['holiday', 'Holiday'], ['sick', 'Sick'], ['training', 'Training'], ['family', 'Family'], ['other', 'Other']];
export const offKind = (k: string) => OFF_KINDS.find(([x]) => x === k)?.[1] ?? 'Away';

function TimeOffView() {
  const me = useUser();
  const from = plus(localDay(), -30), to = plus(localDay(), 180);
  const { data, error, reload } = useLoad(async () => {
    const [off, bal] = await Promise.all([api.timeOff(from, to), api.leaveBalance()]);
    return { off, bal };
  }, []);
  const [f, setF] = useState({ kind: 'holiday' as TimeOffKind, starts: localDay(), ends: localDay(), halfDay: false, note: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  if (!data) return <Loading error={error} />;
  const mine = data.off.filter((o) => o.userId === me.id), team = data.off.filter((o) => o.userId !== me.id);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    try { await api.requestTimeOff({ ...f, ends: f.halfDay ? f.starts : f.ends }); setOk(f.kind === 'sick' ? 'Recorded. Get well soon.' : 'Sent to the Ops lead.'); reload(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const cancel = async (id: string) => { if (!confirm('Cancel this time off?')) return; try { await api.cancelTimeOff(id); reload(); } catch (x) { setErr(errText(x)); } };
  const b = data.bal;
  return (
    <div className="tt-cols">
      <div className="stack">
        {b && (
          <section className="card">
            <p className="lbl">Holiday this year</p>
            <div className="rings">
              <Ring value={b.used + b.requested} of={b.allowance} size={120} color="#2F5D9E" label="Taken or asked for" sub={`${fmtH(b.used)} taken · ${fmtH(b.requested)} waiting`}>
                <span className="tt-ringn">{fmtH(b.allowance - b.used - b.requested)}<small>days left</small></span>
              </Ring>
              <dl className="tt-dl"><dt>Allowance</dt><dd>{fmtH(b.allowance)} days</dd><dt>Taken</dt><dd>{fmtH(b.used)}</dd><dt>Waiting</dt><dd>{fmtH(b.requested)}</dd></dl>
            </div>
          </section>
        )}
        <form className="card" onSubmit={save}>
          <p className="lbl">Ask for time off</p>
          <div className="hr-row">
            <label>Kind<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as TimeOffKind })}>{OFF_KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label>First day<DateInput required value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value, ends: e.target.value > f.ends ? e.target.value : f.ends })} /></label>
            {!f.halfDay && <label>Last day<DateInput required min={f.starts} value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>}
            <label className="tt-chk"><input type="checkbox" checked={f.halfDay} onChange={(e) => setF({ ...f, halfDay: e.target.checked })} /> Half day</label>
          </div>
          <label>Note (you and the Ops lead only)<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
          <p className="muted small">Weekdays only are counted. Sick days are recorded at once; the rest go to the Ops lead.</p>
          <BusyButton busy={busy}>{f.kind === 'sick' ? 'Record' : 'Ask'}</BusyButton>
          {err && <p className="err" role="alert">{err}</p>}{ok && <p className="ok" role="status">{ok}</p>}
        </form>
      </div>
      <div className="stack">
        <section className="card">
          <p className="lbl">Yours</p>
          {mine.length === 0 ? <p className="muted">Nothing booked.</p> : <ul className="tt-sug">{mine.map((o) => (
            <li key={o.id}><div><b>{offKind(o.kind)}: {fmtDate(o.starts)}{o.ends !== o.starts ? ` to ${fmtDate(o.ends)}` : ''}</b><span className="muted small">{fmtH(o.days)} {o.days === 1 ? 'day' : 'days'}{o.note ? ` · ${o.note}` : ''}</span></div>
              <span className={`pill ${o.status === 'approved' ? 'p-done' : 'p-next'}`}>{o.status === 'approved' ? 'Approved' : 'Waiting'}</span>
              {o.starts > localDay() && <button className="link danger" onClick={() => cancel(o.id)}>Cancel</button>}
            </li>))}</ul>}
        </section>
        <section className="card">
          <p className="lbl">Who else is away</p>
          {team.length === 0 ? <p className="muted">Nobody, in the next six months.</p> : <ul className="tt-plain">{team.map((o) => (
            <li key={o.id}><b>{o.who.split(' ')[0]}</b> · {offKind(o.kind)}, {fmtDate(o.starts)}{o.ends !== o.starts ? ` to ${fmtDate(o.ends)}` : ''}{o.status === 'requested' && <span className="muted"> (asked)</span>}</li>))}</ul>}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- your numbers

function MyNumbers() {
  const me = useUser();
  const end = localDay(), start = plus(mondayOf(end), -7 * 11), monthStart = `${end.slice(0, 8)}01`;
  const { data, error } = useLoad(async () => {
    const [entries, month, policy] = await Promise.all([api.myTime(start, end), api.utilisation(monthStart, end), api.timePolicy()]);
    return { entries, month: month.find((r) => r.userId === me.id), policy };
  }, []);
  if (!data) return <Loading error={error} />;
  const weeks = Array.from({ length: 12 }, (_, i) => plus(mondayOf(start), i * 7));
  const sumWk = (w: string, f: (t: MyTimeEntry) => boolean = () => true) => data.entries.filter((t) => t.workedOn >= w && t.workedOn <= plus(w, 6) && f(t)).reduce((n, t) => n + t.hours, 0);
  const m = data.month, target = data.policy?.utilisationTarget ?? 70;
  const days = Array.from({ length: 28 }, (_, i) => plus(end, i - 27));
  return (
    <div className="stack">
      {m && (
        <section className="card">
          <p className="lbl">This month so far</p>
          <div className="rings">
            <Ring value={m.worked} of={m.capacity} size={128} label="Of your capacity" sub={`${fmtH(m.worked)} of ${fmtH(m.capacity)} hours`} />
            <Ring value={m.billable} of={m.capacity} size={128} color="#C8871F" target={target} label="Billable" sub={`target ${target}%`} />
            <Ring value={m.familyHours} of={m.worked || 1} size={128} color="#2E8B62" label="For families" sub={`${fmtH(m.firmHours)} hours for the firm`} />
          </div>
        </section>
      )}
      <section className="card">
        <LineChart title="Hours each week" total={`${fmtH(data.entries.reduce((n, t) => n + t.hours, 0))} h`} unit=" h"
          labels={weeks.map((w) => DAY(w).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}
          series={[{ name: 'Worked', values: weeks.map((w) => sumWk(w)), area: true }, { name: 'Billable', values: weeks.map((w) => sumWk(w, (t) => t.billable)) }]}
          target={data.policy?.weekHours} targetLabel="Contracted week" />
      </section>
      <section className="card">
        <LineChart title="Hours a day, last four weeks" curve="step" unit=" h" labels={days.map((d) => `${wd(d)} ${DAY(d).getDate()}`)}
          series={[{ name: 'Hours', values: days.map((d) => data.entries.filter((t) => t.workedOn === d).reduce((n, t) => n + t.hours, 0)), area: true }]}
          target={data.policy ? data.policy.weekHours / 5 : undefined} targetLabel="A normal day" />
      </section>
    </div>
  );
}
