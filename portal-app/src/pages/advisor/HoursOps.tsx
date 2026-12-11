import { Fragment, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import type { Booking, InvoiceDetail, InvoiceRow, MyTimeEntry, TimePolicy, TimeTarget, TimesheetWeek, UtilisationRow } from '../../data/types';
import { stageName } from '../../content';
import { fmtH } from '../../hours';
import { useLoad, localDay, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { FamilyHours } from './Hours';
import { firmName, mondayOf, offKind, plus, TargetPicker, useTargets } from './Time';
import { BASE_CURRENCY, invoicesCsv, money, round2 } from '../../finance';
import { DateInput } from '../../ui/DateField';

const errText = (x: unknown) => (x as Error).message;
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);
const first = (n: string) => n.split(' ')[0];
const DAY = (d: string) => new Date(`${d}T12:00:00`);
const short = (d: string) => DAY(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const span = (a: string, b: string) => (a === b ? fmtDate(a) : `${a.slice(0, 4) === b.slice(0, 4) ? short(a) : fmtDate(a)} to ${fmtDate(b)}`);
const workdays = (a: string, b: string) => { let n = 0; for (let d = a; d <= b; d = plus(d, 1)) { const w = DAY(d).getDay(); if (w !== 0 && w !== 6) n++; } return n; };

export type OpsTab = 'families' | 'approvals' | 'utilisation' | 'forecast' | 'bookings' | 'invoices' | 'sales' | 'policy';
export const OPS_TABS: [OpsTab, string][] = [
  ['families', 'Families'], ['approvals', 'Approvals'], ['utilisation', 'Utilisation'], ['forecast', 'Forecast'],
  ['bookings', 'Bookings'], ['invoices', 'Invoices'], ['sales', 'Sales time'], ['policy', 'Policy'],
];

/** The tab bar, with a count on Approvals and Invoices so waiting work is seen from any tab. */
export function OpsTabs({ tab, go, waiting, drafts }: { tab: OpsTab; go: (t: OpsTab) => void; waiting: number; drafts: number }) {
  return (
    <div className="tabs wide ho-tabs" role="tablist" aria-label="Hours">
      {OPS_TABS.map(([t, n]) => {
        const c = t === 'approvals' ? waiting : t === 'invoices' ? drafts : 0;
        return <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => go(t)}>{n}{c > 0 && <span className="ho-n" aria-label={`, ${c} waiting`}>{c}</span>}</button>;
      })}
    </div>
  );
}

// ---------------------------------------------------------------- families (budgets)

export function FamiliesTab({ onInvoice }: { onInvoice: (familyId: string) => void }) {
  const { data, error } = useLoad(() => api.hoursBudgets(), []);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState(''); const [only, setOnly] = useState<'all' | 'over' | 'invoice'>('all');
  if (!data) return <Loading error={error} />;
  const over = (b: (typeof data)[number]) => b.allocatedMax > 0 && b.used > b.allocatedMax;
  const shown = data.filter((b) => (!q || b.familyName.toLowerCase().includes(q.toLowerCase())) && (only === 'all' || (only === 'over' ? over(b) : b.unbilled > 0)));
  return (
    <div className="stack">
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={fmtH(sum(data, (b) => b.unbilled))} label="hours to invoice" sub={`${data.filter((b) => b.unbilled > 0).length} families`} />
        <Kpi n={fmtH(sum(data, (b) => b.inDraft))} label="hours in drafts" sub="not yet issued" />
        <Kpi n={data.filter(over).length} label="over their plan" sub="one-off work past the top of the range" warn={data.some(over)} />
        <Kpi n={data.filter((b) => !b.allocatedMax).length} label="without a plan" sub="set one out on the family" />
      </section>
      <section className="card">
        <div className="ho-bar">
          <div className="seg" role="group" aria-label="Show">
            {([['all', 'All'], ['invoice', 'To invoice'], ['over', 'Over plan']] as const).map(([k, n]) => <button key={k} className={only === k ? 'on' : ''} aria-pressed={only === k} onClick={() => setOnly(k)}>{n}</button>)}
          </div>
          <input type="search" aria-label="Search families" placeholder="Search families" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {shown.length === 0 ? <p className="muted">No families match.</p> : (
          <table className="grid ho-tbl">
            <thead><tr><th>Family</th><th>Stage</th><th className="num">Plan</th><th className="num">Used</th><th>Of plan</th><th className="num">Each year</th><th className="num">To invoice</th><th /></tr></thead>
            <tbody>{shown.map((b) => {
              const p = b.allocatedMax ? Math.min(100, (b.used / b.allocatedMax) * 100) : 0;
              return (
                <Fragment key={b.familyId}>
                  <tr>
                    <td><button className="link" aria-expanded={open === b.familyId} onClick={() => setOpen(open === b.familyId ? null : b.familyId)}>{b.familyName}</button></td>
                    <td>{stageName(b.stage).replace(/^Stage \d+: /, '')}</td>
                    <td className="num">{b.allocatedMax ? `${fmtH(b.allocated)}${b.allocatedMax !== b.allocated ? `–${fmtH(b.allocatedMax)}` : ''}` : <span className="muted">None</span>}</td>
                    <td className={`num${over(b) ? ' hr-over' : ''}`}>{fmtH(b.used)}</td>
                    <td>{b.allocatedMax ? <div className={`bar hr-bar${over(b) ? ' over' : ''}`}><i style={{ width: `${p}%` }} /></div> : null}</td>
                    <td className="num">{b.yearly ? `${fmtH(b.usedThisYear)} / ${fmtH(b.yearly)}` : '–'}</td>
                    <td className="num">{b.unbilled ? <b>{fmtH(b.unbilled)}</b> : '–'}{b.inDraft ? <small className="muted"> +{fmtH(b.inDraft)} draft</small> : null}</td>
                    <td className="ho-act">{b.unbilled > 0 && <button className="link" onClick={() => onInvoice(b.familyId)}>Draft invoice</button>}</td>
                  </tr>
                  {open === b.familyId && <tr className="hr-open"><td colSpan={8}><FamilyHours familyId={b.familyId} /><p className="small"><Link to={`/advisor/families/${b.familyId}?tab=hours`}>Open the family →</Link></p></td></tr>}
                </Fragment>
              );
            })}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export function Kpi({ n, label, sub, warn }: { n: React.ReactNode; label: string; sub?: string; warn?: boolean }) {
  return <div className="ho-kpi"><b className={warn ? 'warn' : ''}>{n}</b><span>{label}</span>{sub && <small>{sub}</small>}</div>;
}

// ---------------------------------------------------------------- approvals

export function ApprovalsTab({ onChange }: { onChange: () => void }) {
  const today = localDay();
  const { data, error, reload } = useLoad(async () => {
    const [weeks, off] = await Promise.all([api.timesheetWeeks(plus(today, -120), today), api.timeOff(plus(today, -30), plus(today, 365))]);
    return { weeks, off };
  }, []);
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const waiting = data.weeks.filter((w) => w.status === 'submitted'), recent = data.weeks.filter((w) => w.status !== 'submitted').slice(0, 8);
  const asked = data.off.filter((o) => o.status === 'requested');
  const done = () => { reload(); onChange(); };
  const decideOff = async (id: string, ok: boolean) => {
    setErr('');
    if (!ok && !confirm('Decline this time off? They will see it is no longer booked.')) return;
    try { await api.decideTimeOff(id, ok); done(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <div className="ho-two">
      <section className="card">
        <div className="hr-head"><h2>Timesheets</h2><span className="muted small">{waiting.length ? `${waiting.length} waiting` : 'Nothing waiting'}</span></div>
        {waiting.length === 0 && <p className="muted">No week is waiting for you. A week arrives here when its owner submits it.</p>}
        <ul className="ho-list">{waiting.map((w) => <WeekItem key={`${w.userId}${w.weekStart}`} w={w} onDone={done} />)}</ul>
        {recent.length > 0 && (
          <>
            <p className="lbl ho-sub">Decided recently</p>
            <ul className="tt-plain">{recent.map((w) => (
              <li key={`${w.userId}${w.weekStart}`}><b>{first(w.who)}</b> · week of {short(w.weekStart)} · {fmtH(w.hours)} h · <span className={`tt-ws ${w.status}`}>{w.status}</span>{w.note && <span className="muted"> · {w.note}</span>}</li>))}
            </ul>
          </>
        )}
      </section>
      <section className="card">
        <div className="hr-head"><h2>Time off</h2><span className="muted small">{asked.length ? `${asked.length} waiting` : 'Nothing waiting'}</span></div>
        {asked.length === 0 && <p className="muted">No requests waiting. Sick days are recorded without approval.</p>}
        <ul className="ho-list">{asked.map((o) => {
          const clash = data.off.filter((x) => x.id !== o.id && x.ends >= o.starts && x.starts <= o.ends);
          return (
            <li key={o.id} className="ho-item">
              <div className="ho-main">
                <b>{o.who}</b>
                <span>{offKind(o.kind)} · {span(o.starts, o.ends)} · {fmtH(o.days)} {o.days === 1 ? 'day' : 'days'}{o.halfDay ? ' (half)' : ''}</span>
                {o.note && <span className="muted small">“{o.note}”</span>}
                {clash.length > 0 && <span className="ho-warn small">Also away then: {clash.map((x) => first(x.who)).join(', ')}</span>}
              </div>
              <div className="ho-btns"><button className="btn sm" onClick={() => decideOff(o.id, true)}>Approve</button><button className="btn danger sm" onClick={() => decideOff(o.id, false)}>Decline</button></div>
            </li>
          );
        })}</ul>
        {err && <p className="err" role="alert">{err}</p>}
        <p className="lbl ho-sub">Away in the next 60 days</p>
        {(() => { const ahead = data.off.filter((o) => o.status === 'approved' && o.ends >= today && o.starts <= plus(today, 60)); return ahead.length === 0 ? <p className="muted">Nobody.</p> : (
          <ul className="tt-plain">{ahead.map((o) => <li key={o.id}><b>{first(o.who)}</b> · {offKind(o.kind)}, {span(o.starts, o.ends)}</li>)}</ul>); })()}
      </section>
    </div>
  );
}

function WeekItem({ w, onDone }: { w: TimesheetWeek; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<MyTimeEntry[] | null>(null);
  const [note, setNote] = useState(''); const [returning, setReturning] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const show = async () => {
    setOpen(!open);
    if (!entries) try { setEntries(await api.myTime(w.weekStart, plus(w.weekStart, 6), w.userId)); } catch (x) { setErr(errText(x)); }
  };
  const decide = async (ok: boolean) => {
    setErr('');
    if (!ok && !note.trim()) { setReturning(true); return setErr('Say why it is going back.'); }
    setBusy(true);
    try { await api.decideWeek(w.userId, w.weekStart, ok, note); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const days = Array.from({ length: 7 }, (_, i) => plus(w.weekStart, i));
  const es = entries ?? [];
  const fam = sum(es.filter((t) => t.familyId), (t) => t.hours), bill = sum(es.filter((t) => t.billable), (t) => t.hours), ot = sum(es.filter((t) => t.overtime), (t) => t.hours);
  return (
    <li className="ho-item ho-week">
      <div className="ho-main">
        <b>{w.who}</b>
        <span>Week of {fmtDate(w.weekStart)} · <b>{fmtH(w.hours)} h</b></span>
        <span className="muted small">Submitted {fmtDate(w.submittedAt.slice(0, 10))}</span>
      </div>
      <div className="ho-btns">
        <button className="link" aria-expanded={open} onClick={show}>{open ? 'Hide' : 'See the week'}</button>
        <BusyButton busy={busy} className="btn sm" onClick={() => decide(true)} type="button">Approve</BusyButton>
        <button className="btn secondary sm" onClick={() => (returning ? decide(false) : setReturning(true))} disabled={busy}>{returning ? 'Send back' : 'Return'}</button>
      </div>
      {returning && <label className="ho-full">Why it is going back (they see this)<input autoFocus maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Tuesday is missing the Avery meeting" /></label>}
      {open && (
        <div className="ho-full ho-detail">
          {!entries ? <p className="muted small">Loading…</p> : (
            <>
              <div className="ho-days">{days.map((d) => {
                const h = sum(es.filter((t) => t.workedOn === d), (t) => t.hours);
                return <div key={d} className={h ? '' : 'none'}><span>{DAY(d).toLocaleDateString('en-GB', { weekday: 'short' })}</span><b>{h ? fmtH(h) : '–'}</b></div>;
              })}</div>
              <p className="small muted">{fmtH(fam)} h for families · {fmtH(w.hours - fam)} h for the firm · {fmtH(bill)} h billable{ot ? ` · ${fmtH(ot)} h overtime` : ''}</p>
              <table className="grid ho-tbl ho-mini">
                <tbody>{es.map((t, i) => (
                  <tr key={t.id} className={i && es[i - 1].workedOn === t.workedOn ? 'ho-same' : ''}><td>{i && es[i - 1].workedOn === t.workedOn ? '' : DAY(t.workedOn).toLocaleDateString('en-GB', { weekday: 'short' })}</td><td>{t.familyName ? `${t.familyName}${t.item ? ` · ${t.item}` : ''}` : firmName(t.internal)}{t.note && <span className="muted small"> · {t.note}</span>}</td>
                    <td>{t.overtime && <span className="pill p-next">Overtime</span>}{!t.billable && t.familyId && <span className="pill p-later">Not billable</span>}</td><td className="num">{fmtH(t.hours)}</td></tr>))}</tbody>
              </table>
            </>
          )}
        </div>
      )}
      {err && <p className="err ho-full" role="alert">{err}</p>}
    </li>
  );
}

// ---------------------------------------------------------------- utilisation

type Period = 'week' | 'lastweek' | 'month' | 'lastmonth' | 'quarter';
const PERIODS: [Period, string][] = [['week', 'This week'], ['lastweek', 'Last week'], ['month', 'This month'], ['lastmonth', 'Last month'], ['quarter', 'Last 90 days']];
function periodOf(p: Period): [string, string] {
  const t = localDay(), wk = mondayOf(t), m0 = `${t.slice(0, 8)}01`;
  const lm = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)) - 2, 1);
  const lm0 = `${lm.getFullYear()}-${String(lm.getMonth() + 1).padStart(2, '0')}-01`;
  return p === 'week' ? [wk, t] : p === 'lastweek' ? [plus(wk, -7), plus(wk, -1)] : p === 'month' ? [m0, t] : p === 'lastmonth' ? [lm0, plus(m0, -1)] : [plus(t, -89), t];
}

export function UtilisationTab() {
  const [p, setP] = useState<Period>('month');
  const [from, to] = periodOf(p);
  const { data, error } = useLoad(async () => {
    const [rows, detail, policy] = await Promise.all([api.utilisation(from, to), api.timeByPerson(from, to), api.timePolicy()]);
    return { rows, detail, policy };
  }, [from, to]);
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  const target = data.policy?.utilisationTarget ?? 70;
  const tot: UtilisationRow = { userId: '', who: 'The team', capacity: sum(data.rows, (r) => r.capacity), timeOff: sum(data.rows, (r) => r.timeOff), worked: sum(data.rows, (r) => r.worked),
    billable: sum(data.rows, (r) => r.billable), familyHours: sum(data.rows, (r) => r.familyHours), firmHours: sum(data.rows, (r) => r.firmHours) };
  const ot = sum(data.detail, (d) => d.overtime);
  return (
    <div className="stack">
      <div className="ho-bar">
        <div className="seg" role="group" aria-label="Period">{PERIODS.map(([k, n]) => <button key={k} className={p === k ? 'on' : ''} aria-pressed={p === k} onClick={() => setP(k)}>{n}</button>)}</div>
        <span className="muted small">{span(from, to)}</span>
      </div>
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={`${pct(tot.worked, tot.capacity)}%`} label="of capacity worked" sub={`${fmtH(tot.worked)} of ${fmtH(tot.capacity)} h`} />
        <Kpi n={`${pct(tot.billable, tot.capacity)}%`} label="billable" sub={`target ${target}%`} warn={pct(tot.billable, tot.capacity) < target * 0.8} />
        <Kpi n={`${pct(tot.familyHours, tot.worked)}%`} label="of time for families" sub={`${fmtH(tot.firmHours)} h for the firm`} />
        <Kpi n={fmtH(ot)} label="hours of overtime" sub={`${fmtH(tot.timeOff)} h away`} warn={ot > 0} />
      </section>
      <section className="card">
        <div className="ho-scroll keep-table"><table className="grid ho-tbl ho-util">
          <thead><tr><th>Person</th><th className="num">Capacity</th><th className="num">Away</th><th className="num">Worked</th><th className="num">Families</th><th className="num">Firm</th><th className="num">Billable</th><th>Billable against target</th></tr></thead>
          <tbody>
            {data.rows.map((r) => {
              const b = pct(r.billable, r.capacity), rows = data.detail.filter((d) => d.userId === r.userId).sort((a, z) => z.worked - a.worked);
              return (
                <Fragment key={r.userId}>
                  <tr>
                    <td><button className="link" aria-expanded={open === r.userId} onClick={() => setOpen(open === r.userId ? null : r.userId)}>{r.who}</button></td>
                    <td className="num">{fmtH(r.capacity)}</td><td className="num">{r.timeOff ? fmtH(r.timeOff) : '–'}</td><td className="num">{fmtH(r.worked)}</td>
                    <td className="num">{fmtH(r.familyHours)}</td><td className="num">{fmtH(r.firmHours)}</td><td className="num"><b>{b}%</b></td>
                    <td><TargetBar value={b} target={target} /></td>
                  </tr>
                  {open === r.userId && (
                    <tr className="hr-open"><td colSpan={8}>
                      {rows.length === 0 ? <p className="muted small">Nothing logged in this period.</p> : (
                        <ul className="ho-split">{rows.map((d) => (
                          <li key={`${d.familyId ?? ''}${d.internal ?? ''}`}><span>{d.familyName ?? firmName(d.internal)}</span><span className="bar"><i style={{ width: `${pct(d.worked, r.worked)}%` }} /></span>
                            <b>{fmtH(d.worked)}</b><small className="muted">{d.familyId ? `${fmtH(d.billable)} billable` : 'firm'}{d.overtime ? ` · ${fmtH(d.overtime)} overtime` : ''}</small></li>))}
                        </ul>
                      )}
                    </td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot><tr><th>The team</th><th className="num">{fmtH(tot.capacity)}</th><th className="num">{fmtH(tot.timeOff)}</th><th className="num">{fmtH(tot.worked)}</th><th className="num">{fmtH(tot.familyHours)}</th><th className="num">{fmtH(tot.firmHours)}</th><th className="num">{pct(tot.billable, tot.capacity)}%</th><th /></tr></tfoot>
        </table></div>
        <p className="muted small">Capacity is working days in the period less approved time off, at each person’s hours a week. Billable is family time marked billable. Select a name for where their time went.</p>
      </section>
    </div>
  );
}

function TargetBar({ value, target }: { value: number; target: number }) {
  return (
    <div className="ho-tbar" role="img" aria-label={`${value}% against a target of ${target}%`}>
      <i className={value >= target ? 'ok' : value >= target * 0.8 ? 'near' : 'low'} style={{ width: `${Math.min(100, value)}%` }} />
      <em style={{ left: `${Math.min(100, target)}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------- forecast

export function ForecastTab() {
  const [months, setMonths] = useState(6);
  const { data, error } = useLoad(() => api.utilisationForecast(months), [months]);
  if (!data) return <Loading error={error} />;
  const ms = [...new Set(data.map((f) => f.month))], people = [...new Map(data.map((f) => [f.userId, f.who])).entries()];
  const cell = (uid: string, m: string) => data.find((f) => f.userId === uid && f.month === m);
  const cls = (p: number) => (p > 100 ? 'over' : p >= 85 ? 'full' : p >= 50 ? 'mid' : 'low');
  const mName = (m: string) => DAY(m).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
  const overs = data.filter((f) => f.capacity > 0 && f.booked + f.connections > f.capacity);
  return (
    <div className="stack">
      <div className="ho-bar">
        <div className="seg" role="group" aria-label="Months ahead">{[3, 6, 12].map((n) => <button key={n} className={months === n ? 'on' : ''} aria-pressed={months === n} onClick={() => setMonths(n)}>{n} months</button>)}</div>
        <span className="ho-legend small"><i className="low" />under half <i className="mid" />half or more <i className="full" />85% or more <i className="over" />over capacity</span>
      </div>
      <section className="card">
        <div className="ho-scroll keep-table">
          <table className="grid ho-tbl ho-fc">
            <thead><tr><th>Person</th>{ms.map((m) => <th key={m} className="num">{mName(m)}</th>)}</tr></thead>
            <tbody>{people.map(([uid, who]) => (
              <tr key={uid}><td>{who}</td>{ms.map((m) => {
                const c = cell(uid, m); const b = c ? c.booked + c.connections : 0, p = c ? pct(b, c.capacity) : 0;
                return <td key={m} className={`num ho-c ${cls(p)}`} title={c ? `${fmtH(c.booked)} h booked, ${fmtH(c.connections)} h of connections, ${fmtH(c.capacity)} h capacity` : ''}><b>{p}%</b><small>{fmtH(b)} / {fmtH(c?.capacity ?? 0)}</small></td>;
              })}</tr>))}
            </tbody>
            <tfoot><tr><th>The team</th>{ms.map((m) => {
              const xs = data.filter((f) => f.month === m), b = sum(xs, (f) => f.booked + f.connections), c = sum(xs, (f) => f.capacity);
              return <th key={m} className="num">{pct(b, c)}%<small className="muted"> {fmtH(c - b)} h free</small></th>;
            })}</tr></tfoot>
          </table>
        </div>
        <p className="muted small">Booked is time set aside on the Bookings tab plus scheduled family connections. Capacity is working days less approved time off. {overs.length ? `${overs.length} ${overs.length === 1 ? 'month is' : 'person-months are'} over capacity.` : 'Nobody is over capacity.'}</p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- bookings

export function BookingsTab() {
  const today = localDay();
  const { data, error, reload } = useLoad(async () => {
    const [bookings, policy] = await Promise.all([api.bookings(today, plus(today, 365)), api.timePolicy()]);
    return { bookings, policy };
  }, []);
  const fams = useTargets();
  const [who, setWho] = useState('all');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [err, setErr] = useState('');
  if (!data || !fams.data) return <Loading error={error ?? fams.error} />;
  const people = data.policy?.people ?? [];
  const shown = data.bookings.filter((b) => who === 'all' || b.userId === who);
  const groups = people.map((p) => ({ p, bs: shown.filter((b) => b.userId === p.userId) })).filter((g) => g.bs.length);
  const total = (b: Booking) => b.hoursDay * workdays(b.starts > today ? b.starts : today, b.ends);
  const remove = async (b: Booking) => {
    if (!confirm(`Remove ${first(b.who)}’s booking for ${b.familyName ?? firmName(b.internal)}?`)) return;
    try { await api.deleteBooking(b.id); reload(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <div className="stack">
      <div className="ho-bar">
        <label className="ho-inline">Person<select value={who} onChange={(e) => setWho(e.target.value)}><option value="all">Everyone</option>{people.map((p) => <option key={p.userId} value={p.userId}>{p.name}</option>)}</select></label>
        {editing !== 'new' && <button className="btn sm" onClick={() => setEditing('new')}>Book time</button>}
      </div>
      {editing === 'new' && <BookingForm people={people} families={fams.data} defaultWho={who === 'all' ? undefined : who} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} />}
      {err && <p className="err" role="alert">{err}</p>}
      {groups.length === 0 ? <section className="card"><p className="muted">Nothing booked ahead{who !== 'all' ? ' for this person' : ''}. Book time to plan work for a family or the firm; it shows on the Forecast tab.</p></section> : groups.map(({ p, bs }) => (
        <section key={p.userId} className="card">
          <div className="hr-head"><h2>{p.name}</h2><span className="muted small">{fmtH(sum(bs, total))} h booked from today</span></div>
          <ul className="ho-list">{bs.map((b) => editing === b.id
            ? <li key={b.id}><BookingForm booking={b} people={people} families={fams.data!} onDone={() => { setEditing(null); reload(); }} onCancel={() => setEditing(null)} /></li>
            : (
              <li key={b.id} className="ho-item">
                <div className="ho-main">
                  <b><span className={`tt-dot ${b.familyId ? 'fam' : 'firm'}`} aria-hidden="true" /> {b.familyName ? `${b.familyName}${b.item ? ` · ${b.item}` : ''}` : firmName(b.internal)}</b>
                  <span>{span(b.starts, b.ends)} · {fmtH(b.hoursDay)} h a day</span>
                  {b.note && <span className="muted small">{b.note}</span>}
                </div>
                <b className="ho-h">{fmtH(total(b))} h</b>
                <div className="ho-btns"><button className="link" onClick={() => setEditing(b.id)}>Edit</button><button className="link danger" onClick={() => remove(b)}>Remove</button></div>
              </li>
            ))}</ul>
        </section>
      ))}
    </div>
  );
}

function BookingForm({ booking, people, families, defaultWho, onDone, onCancel }: {
  booking?: Booking; people: { userId: string; name: string }[]; families: { id: string; name: string }[]; defaultWho?: string; onDone: () => void; onCancel: () => void;
}) {
  const today = localDay();
  const [target, setTarget] = useState<TimeTarget>(booking ? { familyId: booking.familyId, internal: booking.internal, lineId: booking.lineId } : {});
  const [f, setF] = useState({ userId: booking?.userId ?? defaultWho ?? people[0]?.userId ?? '', starts: booking?.starts ?? today, ends: booking?.ends ?? plus(today, 13), hoursDay: String(booking?.hoursDay ?? 2), note: booking?.note ?? '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!target.familyId && !target.internal) return setErr('Choose a family, or the kind of work for the firm.');
    setBusy(true);
    try { await api.saveBooking(booking?.id ?? null, { ...target, userId: f.userId, starts: f.starts, ends: f.ends, hoursDay: Number(f.hoursDay), note: f.note }); onDone(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const h = Number(f.hoursDay) * (f.ends >= f.starts ? workdays(f.starts, f.ends) : 0);
  return (
    <form className="card ho-form" onSubmit={save}>
      <p className="lbl">{booking ? 'Change booking' : 'Book time ahead'}</p>
      <div className="hr-row">
        <label>Person<select required value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}>{people.map((p) => <option key={p.userId} value={p.userId}>{p.name}</option>)}</select></label>
        <TargetPicker value={target} onChange={setTarget} families={families} prospect={false} />
      </div>
      <div className="hr-row">
        <label>From<DateInput required value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value, ends: e.target.value > f.ends ? e.target.value : f.ends })} /></label>
        <label>To<DateInput required min={f.starts} value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
        <label>Hours a day<input type="number" min="0.25" max="12" step="0.25" required value={f.hoursDay} onChange={(e) => setF({ ...f, hoursDay: e.target.value })} /></label>
        <label className="hr-w">Note<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Discovery report and presentation" /></label>
      </div>
      <p className="muted small">{fmtH(h)} hours over {workdays(f.starts, f.ends >= f.starts ? f.ends : f.starts)} working days.</p>
      <div className="cal-btns"><BusyButton busy={busy}>{booking ? 'Save' : 'Book'}</BusyButton><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

// ---------------------------------------------------------------- invoices

export function InvoicesTab({ forFamily, onChange }: { forFamily?: string; onChange: () => void }) {
  const { data, error, reload } = useLoad(async () => {
    const [invoices, budgets] = await Promise.all([api.invoices(), api.hoursBudgets()]);
    return { invoices, budgets };
  }, []);
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(!!forFamily);
  if (!data) return <Loading error={error} />;
  const drafts = data.invoices.filter((i) => i.status === 'draft'), issued = data.invoices.filter((i) => i.status === 'issued');
  const unpaid = issued.filter((i) => !i.paidAt);
  const done = () => { reload(); onChange(); };
  return (
    <div className="stack">
      <p className="muted small ho-note">Draft an invoice from a family’s billable hours, choose the entries, add any fixed fees or other charges, then raise it in the accounts system and issue it here with its number. Amounts follow each plan line’s rate (set under Finance, Budgets). Download issued invoices as a file for the accounts system, and mark them paid here.</p>
      {creating
        ? <NewDraft budgets={data.budgets} forFamily={forFamily} onDone={(id) => { setCreating(false); setOpen(id); done(); }} onCancel={() => setCreating(false)} />
        : <div className="ho-bar"><button className="btn sm" onClick={() => setCreating(true)}>New draft</button></div>}
      <section className="card">
        <div className="hr-head"><h2>Drafts</h2><span className="muted small">{drafts.length ? `${fmtH(sum(drafts, (i) => i.hours))} h across ${drafts.length}` : 'None'}</span></div>
        {drafts.length === 0 ? <p className="muted">No drafts.</p> : <ul className="ho-list">{drafts.map((i) => <InvoiceItem key={i.id} i={i} open={open === i.id} toggle={() => setOpen(open === i.id ? null : i.id)} onDone={done} />)}</ul>}
      </section>
      <section className="card">
        <div className="hr-head"><h2>Issued</h2><span className="muted small">{issued.length} in all{unpaid.length > 0 && ` · ${unpaid.length} unpaid`}</span>{issued.length > 0 && <button className="link" onClick={() => exportCsv(issued)}>Download for the accounts system</button>}</div>
        {issued.length === 0 ? <p className="muted">Nothing issued yet.</p> : (
          <div className="ho-scroll keep-table"><table className="grid ho-tbl">
            <thead><tr><th>Number</th><th>Family</th><th>Period</th><th className="num">Hours</th><th className="num">Amount</th><th>Issued</th><th>Due</th><th>Paid</th></tr></thead>
            <tbody>{issued.map((i) => (
              <Fragment key={i.id}>
                <tr><td><button className="link" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>{i.ref}</button></td><td>{i.familyName}</td><td>{span(i.periodFrom, i.periodTo)}</td><td className="num">{fmtH(i.hours)}</td>
                  <td className="num">{i.amount !== undefined ? money(i.amount, i.currency ?? BASE_CURRENCY) : ''}</td><td>{i.issuedAt ? fmtDate(i.issuedAt.slice(0, 10)) : ''}</td>
                  <td className={!i.paidAt && i.dueOn && i.dueOn < localDay() ? 'warn' : ''}>{i.dueOn ? fmtDate(i.dueOn) : ''}</td>
                  <td><PaidCell i={i} onDone={done} /></td></tr>
                {open === i.id && <tr className="hr-open"><td colSpan={8}><Lines i={i} onDone={done} /><InvoiceMoney i={i} onDone={done} />{i.note && <p className="small muted">{i.note}</p>}</td></tr>}
              </Fragment>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}

function NewDraft({ budgets, forFamily, onDone, onCancel }: { budgets: { familyId: string; familyName: string; unbilled: number }[]; forFamily?: string; onDone: (id: string) => void; onCancel: () => void }) {
  const today = localDay();
  const ready = budgets.filter((b) => b.unbilled > 0).sort((a, b) => a.familyName.localeCompare(b.familyName));
  const [f, setF] = useState({ familyId: forFamily ?? ready[0]?.familyId ?? '', from: plus(today, -365), to: today });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { onDone(await api.createInvoiceDraft(f.familyId, f.from, f.to)); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  if (ready.length === 0) return <section className="card"><p className="muted">No family has billable hours waiting to be invoiced.</p><button className="btn secondary sm" onClick={onCancel}>Close</button></section>;
  return (
    <form className="card ho-form" onSubmit={save}>
      <p className="lbl">New draft</p>
      <div className="hr-row">
        <label className="hr-w">Family<select required value={f.familyId} onChange={(e) => setF({ ...f, familyId: e.target.value })}>{ready.map((b) => <option key={b.familyId} value={b.familyId}>{b.familyName} · {fmtH(b.unbilled)} h to invoice</option>)}</select></label>
        <label>Work from<DateInput required value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label>to<DateInput required min={f.from} max={today} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
      </div>
      <p className="muted small">Every billable entry in the period not already invoiced or in another draft goes in; you can take entries out next.</p>
      <div className="cal-btns"><BusyButton busy={busy}>Create draft</BusyButton><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

function InvoiceItem({ i, open, toggle, onDone }: { i: InvoiceRow; open: boolean; toggle: () => void; onDone: () => void }) {
  const [f, setF] = useState({ ref: '', note: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const issue = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (!confirm(`Issue ${f.ref} for ${i.familyName}? The hours are then marked invoiced and cannot be changed.`)) return;
    setBusy(true);
    try { await api.issueInvoice(i.id, f.ref, f.note); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`Delete this draft for ${i.familyName}? Its hours go back to “to invoice”.`)) return;
    try { await api.deleteInvoiceDraft(i.id); onDone(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <li className="ho-item ho-inv">
      <div className="ho-main">
        <b>{i.familyName}</b>
        <span>{span(i.periodFrom, i.periodTo)} · {i.entries} {i.entries === 1 ? 'entry' : 'entries'}</span>
        <span className="muted small">Drafted {fmtDate(i.createdAt.slice(0, 10))}</span>
      </div>
      <b className="ho-h">{fmtH(i.hours)} h{i.amount !== undefined && <small className="muted"> · {money(i.amount, i.currency ?? BASE_CURRENCY)}</small>}</b>
      <div className="ho-btns"><button className="link" aria-expanded={open} onClick={toggle}>{open ? 'Close' : 'Open'}</button><button className="link danger" onClick={remove}>Delete</button></div>
      {open && (
        <div className="ho-full">
          <Lines i={i} onDone={onDone} />
          <InvoiceMoney i={i} onDone={onDone} />
          <form className="hr-row ho-issue" onSubmit={issue}>
            <label>Invoice number<input required maxLength={60} value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} placeholder="INV-2027-001" /></label>
            <label className="hr-w">Note (team only)<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
            <BusyButton busy={busy} disabled={i.entries === 0}>Issue</BusyButton>
          </form>
        </div>
      )}
      {err && <p className="err ho-full" role="alert">{err}</p>}
    </li>
  );
}

function Lines({ i, onDone }: { i: InvoiceRow; onDone: () => void }) {
  const { data, error, reload } = useLoad(() => api.invoiceLines(i.id), [i.id, i.hours]);
  const [err, setErr] = useState('');
  const draft = i.status === 'draft';
  const byStage = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of (data ?? []).filter((x) => x.included)) m.set(l.stage ? stageName(l.stage).replace(/^Stage \d+: /, '') : 'Other', (m.get(l.stage ? stageName(l.stage).replace(/^Stage \d+: /, '') : 'Other') ?? 0) + l.hours);
    return [...m.entries()];
  }, [data]);
  if (!data) return <Loading error={error} />;
  const flip = async (id: string, on: boolean) => { setErr(''); try { await api.invoiceEntry(i.id, id, on); reload(); onDone(); } catch (x) { setErr(errText(x)); } };
  return (
    <div className="ho-lines">
      {byStage.length > 0 && <p className="small">{byStage.map(([s, h]) => `${s} ${fmtH(h)} h`).join(' · ')}</p>}
      <table className="grid ho-tbl ho-mini">
        <thead><tr>{draft && <th><span className="sr-only">Include</span></th>}<th>Date</th><th>Who</th><th>Work</th><th className="num">Hours</th></tr></thead>
        <tbody>{data.map((l) => (
          <tr key={l.id} className={l.included ? '' : 'ho-out'}>
            {draft && <td><input type="checkbox" aria-label={`Include ${fmtDate(l.workedOn)}, ${fmtH(l.hours)} hours`} checked={l.included} onChange={(e) => flip(l.id, e.target.checked)} /></td>}
            <td>{fmtDate(l.workedOn)}</td><td>{first(l.who)}</td><td>{l.item ?? <span className="muted">Other</span>}{l.note && <span className="muted small"> · {l.note}</span>}</td><td className="num">{fmtH(l.hours)}</td>
          </tr>))}</tbody>
        <tfoot><tr>{draft && <th />}<th colSpan={3}>Included</th><th className="num">{fmtH(sum(data.filter((l) => l.included), (l) => l.hours))}</th></tr></tfoot>
      </table>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

function PaidCell({ i, onDone }: { i: InvoiceRow; onDone: () => void }) {
  const [ref, setRef] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const mark = async (r: string | null) => { setErr(''); try { await api.markInvoicePaid(i.id, r); setRef(null); onDone(); } catch (x) { setErr(errText(x)); } };
  if (i.paidAt) return <span>{fmtDate(i.paidAt.slice(0, 10))} <button className="link small" onClick={() => { if (confirm(`Mark ${i.ref} as not paid?`)) mark(null); }}>Undo</button></span>;
  if (ref === null) return <button className="link" onClick={() => setRef('')}>Mark paid</button>;
  return (
    <form className="ho-paid" onSubmit={(e) => { e.preventDefault(); mark(ref); }}>
      <input aria-label="Payment reference" maxLength={120} value={ref} placeholder="Payment reference" onChange={(e) => setRef(e.target.value)} />
      <button className="link">Save</button> <button type="button" className="link" onClick={() => setRef(null)}>Cancel</button>
      {err && <span className="err small"> {err}</span>}
    </form>
  );
}

/** Amounts on one invoice: time at each line's rate, fixed fees and other charges, and sales tax when the firm charges it. */
function InvoiceMoney({ i, onDone }: { i: InvoiceRow; onDone: () => void }) {
  const { data, error, reload } = useLoad(() => api.invoiceDetail(i.id), [i.id, i.hours, i.amount]);
  const [f, setF] = useState({ description: '', amount: 0, lineId: '' });
  const [err, setErr] = useState('');
  if (!data) return error ? <Loading error={error} /> : null;
  const draft = i.status === 'draft', cur = data.currency;
  const timeTotal = round2(sum(data.time, (t) => t.amount));
  const extras = round2(sum(data.extras, (x) => x.amount));
  const net = round2(timeTotal + extras), vat = round2((net * data.vatRate) / 100);
  const byRate = new Map<number, number>();
  for (const t of data.time) byRate.set(t.rate, (byRate.get(t.rate) ?? 0) + t.hours);
  const run = async (fn: () => Promise<unknown>) => { setErr(''); try { await fn(); reload(); onDone(); } catch (x) { setErr(errText(x)); } };
  const fixedLeft = data.fixed.filter((x) => x.invoiced < x.fixedAmount);
  return (
    <div className="ho-money">
      <table className="grid ho-tbl ho-mini">
        <tbody>
          {[...byRate.entries()].sort((a, b) => b[0] - a[0]).map(([rate, h]) => (
            <tr key={rate}><td>{rate > 0 ? `Time at ${money(rate, cur)} an hour` : 'Time inside a fixed fee'}</td><td className="num">{fmtH(h)} h</td><td className="num">{money(round2(rate * h), cur)}</td></tr>))}
          {data.extras.map((x) => (
            <tr key={x.id}><td>{x.description}</td><td />
              <td className="num">{money(x.amount, cur)}{draft && <> <button className="link small danger" onClick={() => run(() => api.deleteInvoiceExtra(x.id))}>Remove</button></>}</td></tr>))}
        </tbody>
        <tfoot>
          {data.vatRate > 0 && <>
            <tr><th colSpan={2}>Before sales tax</th><th className="num">{money(net, cur)}</th></tr>
            <tr><th colSpan={2}>Sales tax at {data.vatRate}%</th><th className="num">{money(vat, cur)}</th></tr>
          </>}
          <tr><th colSpan={2}>Total</th><th className="num">{money(round2(net + vat), cur)}</th></tr>
        </tfoot>
      </table>
      {draft && (
        <form className="hr-row ho-extra" onSubmit={(e) => { e.preventDefault(); run(() => api.saveInvoiceExtra(i.id, { description: f.description, amount: f.amount, lineId: f.lineId || undefined })).then(() => setF({ description: '', amount: 0, lineId: '' })); }}>
          {fixedLeft.length > 0 && (
            <label>Fixed fee<select value={f.lineId} onChange={(e) => {
              const l = data.fixed.find((x) => x.lineId === e.target.value);
              setF(l ? { lineId: l.lineId, description: `${stageName(l.stage).replace(/^Stage \d+: /, '')}: ${l.item}`, amount: round2(l.fixedAmount - l.invoiced) } : { description: '', amount: 0, lineId: '' });
            }}><option value="">Other charge</option>{fixedLeft.map((x) => <option key={x.lineId} value={x.lineId}>{x.item} · {money(x.fixedAmount - x.invoiced, cur)} left</option>)}</select></label>
          )}
          <label className="hr-w">Description<input required maxLength={200} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
          <label>Amount<input type="number" required step={0.01} value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value })} /></label>
          <button className="btn sm secondary">Add</button>
        </form>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

async function exportCsv(issued: InvoiceRow[]) {
  const rows: Parameters<typeof invoicesCsv>[0] = [];
  const details = await Promise.all(issued.map((i) => api.invoiceDetail(i.id)));
  issued.forEach((i, n) => {
    const d: InvoiceDetail | null = details[n];
    if (!d) return;
    const base = { ref: i.ref ?? '', contact: i.familyName, date: (i.issuedAt ?? '').slice(0, 10), due: d.dueOn ?? '', vat: d.vatRate };
    const byRate = new Map<number, number>();
    for (const t of d.time) if (t.rate > 0) byRate.set(t.rate, (byRate.get(t.rate) ?? 0) + t.hours);
    for (const [rate, h] of byRate) rows.push({ ...base, description: `Advisory time ${span(i.periodFrom, i.periodTo)}`, quantity: round2(h), unit: rate });
    for (const x of d.extras) rows.push({ ...base, description: x.description, quantity: 1, unit: x.amount });
  });
  const url = URL.createObjectURL(new Blob([invoicesCsv(rows)], { type: 'text/csv' }));
  const a = document.createElement('a'); a.href = url; a.download = `invoices-${localDay()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------------------------------------------------------------- policy

export function PolicyTab() {
  const { data, error, reload } = useLoad(() => api.timePolicy(), []);
  if (!data) return <Loading error={error} />;
  return (
    <div className="ho-two ho-pol">
      <PolicyForm p={data} onDone={reload} />
      <section className="card">
        <div className="hr-head"><h2>People</h2><span className="muted small">Blank uses the firm’s default.</span></div>
        <div className="ho-scroll keep-table"><table className="grid ho-tbl ho-people">
          <thead><tr><th>Person</th><th className="num">Hours a week</th><th className="num">Holiday days</th><th>Tracks time</th><th>Overtime</th><th /></tr></thead>
          <tbody>{(data.people ?? []).map((p) => <PersonRow key={p.userId} p={p} d={data} onDone={reload} />)}</tbody>
        </table></div>
        <p className="muted small">Someone who does not track time is left out of utilisation and the forecast. Overtime lets them log past the daily maximum, marked as overtime.</p>
      </section>
    </div>
  );
}

function PolicyForm({ p, onDone }: { p: TimePolicy; onDone: () => void }) {
  const [f, setF] = useState({ lockMode: p.lockMode, lockGraceDays: p.lockGraceDays, lockedBefore: p.lockedBefore ?? '', maxHoursDay: p.maxHoursDay, allowWeekends: p.allowWeekends,
    requireNote: p.requireNote, weekHours: p.weekHours, leaveDays: p.leaveDays, utilisationTarget: p.utilisationTarget });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk(''); setBusy(true);
    try { await api.saveTimePolicy({ ...f, lockedBefore: f.lockedBefore || undefined }); setOk('Saved. It applies to the whole team at once.'); onDone(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const n = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) });
  return (
    <form className="card ho-form ho-policy" onSubmit={save}>
      <h2>Time policy</h2>
      <fieldset><legend>Locking</legend>
        <div className="hr-row">
          <label>Lock time<select value={f.lockMode} onChange={(e) => setF({ ...f, lockMode: e.target.value as TimePolicy['lockMode'] })}><option value="none">Never</option><option value="weekly">Each week</option><option value="monthly">Each month</option></select></label>
          {f.lockMode !== 'none' && <label>Days of grace<input type="number" min="0" max="31" required value={f.lockGraceDays} onChange={n('lockGraceDays')} /></label>}
          <label>Lock all before<DateInput value={f.lockedBefore} onChange={(e) => setF({ ...f, lockedBefore: e.target.value })} /></label>
        </div>
        <p className="muted small">{p.lockDate ? `Today, time before ${fmtDate(p.lockDate)} is locked.` : 'Nothing is locked today.'} Locked time can only be changed by you. Invoiced time is always locked.</p>
      </fieldset>
      <fieldset><legend>Logging</legend>
        <div className="hr-row">
          <label>Most hours in a day<input type="number" min="1" max="24" step="0.5" required value={f.maxHoursDay} onChange={n('maxHoursDay')} /></label>
          <label className="tt-chk"><input type="checkbox" checked={f.allowWeekends} onChange={(e) => setF({ ...f, allowWeekends: e.target.checked })} /> Weekends allowed</label>
          <label className="tt-chk"><input type="checkbox" checked={f.requireNote} onChange={(e) => setF({ ...f, requireNote: e.target.checked })} /> A note on every entry</label>
        </div>
      </fieldset>
      <fieldset><legend>Defaults for everyone</legend>
        <div className="hr-row">
          <label>Hours a week<input type="number" min="1" max="60" step="0.5" required value={f.weekHours} onChange={n('weekHours')} /></label>
          <label>Holiday days a year<input type="number" min="0" max="60" step="0.5" required value={f.leaveDays} onChange={n('leaveDays')} /></label>
          <label>Billable target %<input type="number" min="0" max="100" required value={f.utilisationTarget} onChange={n('utilisationTarget')} /></label>
        </div>
      </fieldset>
      <div className="cal-btns"><BusyButton busy={busy}>Save policy</BusyButton></div>
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="ok" role="status">{ok}</p>}
    </form>
  );
}

function PersonRow({ p, d, onDone }: { p: NonNullable<TimePolicy['people']>[number]; d: TimePolicy; onDone: () => void }) {
  const [f, setF] = useState({ weekHours: p.weekHours == null ? '' : String(p.weekHours), leaveDays: p.leaveDays == null ? '' : String(p.leaveDays), tracks: p.tracks, overtime: p.overtime });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const dirty = f.weekHours !== (p.weekHours == null ? '' : String(p.weekHours)) || f.leaveDays !== (p.leaveDays == null ? '' : String(p.leaveDays)) || f.tracks !== p.tracks || f.overtime !== p.overtime;
  const save = async () => {
    setErr(''); setBusy(true);
    try { await api.saveTimePerson(p.userId, { weekHours: f.weekHours === '' ? undefined : Number(f.weekHours), leaveDays: f.leaveDays === '' ? undefined : Number(f.leaveDays), tracks: f.tracks, overtime: f.overtime }); onDone(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <tr>
      <td>{p.name}{err && <span className="err small"> {err}</span>}</td>
      <td className="num"><input className="ho-num" type="number" min="1" max="60" step="0.5" aria-label={`${p.name}, hours a week`} placeholder={String(d.weekHours)} value={f.weekHours} onChange={(e) => setF({ ...f, weekHours: e.target.value })} /></td>
      <td className="num"><input className="ho-num" type="number" min="0" max="60" step="0.5" aria-label={`${p.name}, holiday days`} placeholder={String(d.leaveDays)} value={f.leaveDays} onChange={(e) => setF({ ...f, leaveDays: e.target.value })} /></td>
      <td><input type="checkbox" aria-label={`${p.name} tracks time`} checked={f.tracks} onChange={(e) => setF({ ...f, tracks: e.target.checked })} /></td>
      <td><input type="checkbox" aria-label={`${p.name} may log overtime`} checked={f.overtime} onChange={(e) => setF({ ...f, overtime: e.target.checked })} /></td>
      <td>{dirty && <BusyButton busy={busy} className="btn sm" type="button" onClick={save}>Save</BusyButton>}</td>
    </tr>
  );
}
