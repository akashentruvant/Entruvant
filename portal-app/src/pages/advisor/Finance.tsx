import { Fragment, useMemo, useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import { BILLING, type Billing, type FamilyBudget, type FinanceData, type FinanceSettings, type HourLine, type Rate, type RateDraft, type RateUnit, type Stage, type TeamRole } from '../../data/types';
import { STAGES } from '../../content';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { addMonths, analyse, forecast, margin, money, monthOf, profit, type PL } from '../../finance';
import { DateInput } from '../../ui/DateField';

// Finance (G2–G4, G6, G8). Operations only: the database refuses everyone else.

type Tab = 'overview' | 'families' | 'forecast' | 'budgets' | 'costs' | 'rates' | 'policies';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['families', 'By family'], ['forecast', 'Forecast'], ['budgets', 'Budgets'], ['costs', 'Costs'], ['rates', 'Rate card'], ['policies', 'Policies']];
const stageName = (s: Stage) => STAGES.find((x) => x.id === s)?.name ?? s;
const errText = (x: unknown) => (x as Error).message;
const monthName = (m: string) => new Date(`${m}T12:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
type Period = 'month' | 'quarter' | 'year' | '12m';
const PERIODS: [Period, string][] = [['month', 'This month'], ['quarter', 'Last 3 months'], ['year', 'This year'], ['12m', 'Last 12 months']];
function periodOf(p: Period): [string, string] {
  const today = localDay(), m = monthOf(today);
  if (p === 'month') return [m, today];
  if (p === 'quarter') return [addMonths(m, -2), today];
  if (p === 'year') return [`${today.slice(0, 4)}-01-01`, today];
  return [addMonths(m, -11), today];
}

export default function Finance() {
  const me = useUser();
  const [sp, setSp] = useSearchParams();
  const tab = (TABS.find(([t]) => t === sp.get('tab'))?.[0] ?? 'overview') as Tab;
  const { data, error, reload } = useLoad(async () => (me.teamRole === 'ops' ? api.financeData() : null), []);
  if (me.teamRole !== 'ops') return <Navigate to="/advisor" replace />;
  const go = (t: Tab) => setSp(t === 'overview' ? {} : { tab: t }, { replace: true });
  return (
    <div className="fi">
      <PageHead label="Finance" title="Finance">
        What the firm earns, what it costs, and what is still to come. Only Operations sees this page.
      </PageHead>
      <div className="tabs wide ho-tabs" role="tablist" aria-label="Finance">
        {TABS.map(([t, n]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => go(t)}>{n}</button>)}
      </div>
      {!data ? <Loading error={error} /> : (
        tab === 'overview' ? <Overview d={data} />
          : tab === 'families' ? <ByFamily d={data} />
            : tab === 'forecast' ? <ForecastTab d={data} />
              : tab === 'budgets' ? <Budgets d={data} onChange={reload} />
                : tab === 'costs' ? <Costs d={data} onChange={reload} />
                  : tab === 'rates' ? <Rates cur={data.settings.currency} />
                    : <Policies s={data.settings} onChange={reload} />
      )}
    </div>
  );
}

function Kpi({ n, label, sub, warn }: { n: string; label: string; sub?: string; warn?: boolean }) {
  return <div className="ho-kpi"><b className={warn ? 'warn' : ''}>{n}</b><span>{label}</span>{sub && <small>{sub}</small>}</div>;
}
const pct = (n?: number) => (n === undefined ? '–' : `${n.toLocaleString('en-GB', { maximumFractionDigits: 1 })}%`);

function PeriodPick({ p, setP }: { p: Period; setP: (p: Period) => void }) {
  return <div className="seg" role="group" aria-label="Period">{PERIODS.map(([k, n]) => <button key={k} className={p === k ? 'on' : ''} aria-pressed={p === k} onClick={() => setP(k)}>{n}</button>)}</div>;
}

function Warnings({ a, cur }: { a: ReturnType<typeof analyse>; cur: string }) {
  if (!a.missingCosts.length && !a.defaultRated) return null;
  return (
    <ul className="fi-warn small">
      {a.missingCosts.length > 0 && <li>No cost rate for {a.missingCosts.join(', ')}: their time counts as costing nothing. Set one under Costs.</li>}
      {a.defaultRated > 0 && <li>{a.defaultRated.toLocaleString('en-GB')} billable hours have no rate of their own and are counted at the default rate. Set rates on plan lines under Budgets, or change the default under Policies ({cur}).</li>}
    </ul>
  );
}

function Overview({ d }: { d: FinanceData }) {
  const [p, setP] = useState<Period>('year');
  const [from, to] = periodOf(p);
  const a = useMemo(() => analyse(d, from, to), [d, from, to]);
  const cur = d.settings.currency, t = a.total;
  const max = Math.max(1, ...a.months.map((m) => Math.max(a.byMonth[m].revenue, a.byMonth[m].cost + a.byMonth[m].overhead)));
  return (
    <div className="stack">
      <div className="ho-bar"><PeriodPick p={p} setP={setP} /></div>
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={money(t.revenue, cur, true)} label="earned" sub={`${t.billable.toLocaleString('en-GB')} billable hours`} />
        <Kpi n={money(t.cost, cur, true)} label="cost of time" sub={`${t.hours.toLocaleString('en-GB')} hours in all`} />
        <Kpi n={money(t.overhead, cur, true)} label="overheads" />
        <Kpi n={money(profit(t), cur, true)} label="profit" sub={`margin ${pct(margin(t))}`} warn={profit(t) < 0} />
      </section>
      <Warnings a={a} cur={cur} />
      <section className="card">
        <div className="hr-head"><h2>By month</h2><span className="muted small">Revenue is recognised as the work is done</span></div>
        <div className="ho-scroll keep-table"><table className="grid ho-tbl">
          <thead><tr><th>Month</th><th className="num">Earned</th><th className="num">Cost of time</th><th className="num">Overheads</th><th className="num">Profit</th><th className="num">Margin</th><th className="fi-barcol"><span className="sr-only">Earned against cost</span></th></tr></thead>
          <tbody>{a.months.map((m) => { const x = a.byMonth[m]; return (
            <tr key={m}><td>{monthName(m)}</td><td className="num">{money(x.revenue, cur, true)}</td><td className="num">{money(x.cost, cur, true)}</td><td className="num">{money(x.overhead, cur, true)}</td>
              <td className={`num${profit(x) < 0 ? ' warn' : ''}`}>{money(profit(x), cur, true)}</td><td className="num">{pct(margin(x))}</td>
              <td className="fi-barcol" aria-hidden><span className="fi-bar fi-rev" style={{ width: `${(x.revenue / max) * 100}%` }} /><span className="fi-bar fi-cost" style={{ width: `${((x.cost + x.overhead) / max) * 100}%` }} /></td></tr>); })}</tbody>
          <tfoot><tr><th>Total</th><th className="num">{money(t.revenue, cur, true)}</th><th className="num">{money(t.cost, cur, true)}</th><th className="num">{money(t.overhead, cur, true)}</th><th className="num">{money(profit(t), cur, true)}</th><th className="num">{pct(margin(t))}</th><th /></tr></tfoot>
        </table></div>
        <p className="muted small fi-key"><span className="fi-sw fi-rev" /> earned <span className="fi-sw fi-cost" /> cost of time and overheads</p>
      </section>
      <section className="card">
        <div className="hr-head"><h2>Time and cost by person</h2></div>
        <div className="ho-scroll"><table className="grid ho-tbl">
          <thead><tr><th>Person</th><th className="num">Hours</th><th className="num">Cost</th></tr></thead>
          <tbody>{a.byPerson.map((x) => <tr key={x.userId}><td>{x.name}{x.missingRate && <span className="pill p-warn qt-gap">No cost rate</span>}</td><td className="num">{x.hours.toLocaleString('en-GB')}</td><td className="num">{money(x.cost, cur, true)}</td></tr>)}</tbody>
        </table></div>
      </section>
    </div>
  );
}

function PLCells({ x, cur }: { x: PL; cur: string }) {
  return <><td className="num">{money(x.revenue, cur, true)}</td><td className="num">{money(x.cost, cur, true)}</td><td className="num">{money(x.overhead, cur, true)}</td>
    <td className={`num${profit(x) < 0 ? ' warn' : ''}`}>{money(profit(x), cur, true)}</td><td className="num">{pct(margin(x))}</td><td className="num">{x.hours.toLocaleString('en-GB')}</td></>;
}

function ByFamily({ d }: { d: FinanceData }) {
  const [p, setP] = useState<Period>('year');
  const [open, setOpen] = useState<string | null>(null);
  const [from, to] = periodOf(p);
  const a = useMemo(() => analyse(d, from, to), [d, from, to]);
  const cur = d.settings.currency;
  return (
    <div className="stack">
      <div className="ho-bar"><PeriodPick p={p} setP={setP} /></div>
      <Warnings a={a} cur={cur} />
      <section className="card">
        <div className="hr-head"><h2>Profit by family</h2><span className="muted small">Overheads shared by hours worked each month</span></div>
        <div className="ho-scroll keep-table"><table className="grid ho-tbl">
          <thead><tr><th>Family</th><th className="num">Earned</th><th className="num">Cost of time</th><th className="num">Overheads</th><th className="num">Profit</th><th className="num">Margin</th><th className="num">Hours</th></tr></thead>
          <tbody>
            {a.byFamily.map((f) => (
              <Fragment key={f.familyId}>
                <tr><td><button className="link" aria-expanded={open === f.familyId} onClick={() => setOpen(open === f.familyId ? null : f.familyId)}>{f.name}</button></td><PLCells x={f.total} cur={cur} /></tr>
                {open === f.familyId && STAGES.filter((s) => f.byStage[s.id]).map((s) => <tr key={s.id} className="fi-sub"><td>{s.name}</td><PLCells x={{ ...f.byStage[s.id]!, overhead: 0 }} cur={cur} /></tr>)}
              </Fragment>
            ))}
            <tr className="fi-firm"><td>The firm’s own work</td><PLCells x={a.firm} cur={cur} /></tr>
          </tbody>
        </table></div>
        <p className="muted small">Sales, admin, training and other work for the firm costs time but earns nothing directly. By stage, overheads are left out.</p>
      </section>
    </div>
  );
}

function ForecastTab({ d }: { d: FinanceData }) {
  const f = useMemo(() => forecast(d, localDay(), 6), [d]);
  const cur = d.settings.currency;
  return (
    <div className="stack">
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={money(f.remaining, cur, true)} label="agreed, still to earn" sub={f.families.length === 1 ? "1 family" : `${f.families.length} families`} />
        <Kpi n={money(f.months.slice(0, 3).reduce((n, m) => n + f.byMonth[m], 0), cur, true)} label="next three months" />
        <Kpi n={money(f.waiting.reduce((n, q) => n + q.total, 0), cur, true)} label="proposals waiting" sub={`${f.waiting.length} sent, not yet answered`} />
      </section>
      <section className="card">
        <div className="hr-head"><h2>Revenue to come</h2><span className="muted small">From accepted proposals and priced plans</span></div>
        {f.families.length === 0 ? <p className="muted">Nothing agreed is still to be earned.</p> : (
          <div className="ho-scroll keep-table"><table className="grid ho-tbl">
            <thead><tr><th>Family</th>{f.months.map((m) => <th key={m} className="num">{monthName(m)}</th>)}<th className="num">In all</th></tr></thead>
            <tbody>{f.families.map((x) => (
              <tr key={x.familyId}><td>{x.name}{!x.booked && <span className="muted small"> · spread evenly</span>}</td>{f.months.map((m) => <td key={m} className="num">{money(x.byMonth[m], cur, true)}</td>)}<td className="num">{money(x.remaining, cur, true)}</td></tr>))}</tbody>
            <tfoot><tr><th>Total</th>{f.months.map((m) => <th key={m} className="num">{money(f.byMonth[m], cur, true)}</th>)}<th className="num">{money(f.remaining, cur, true)}</th></tr></tfoot>
          </table></div>
        )}
        <p className="muted small">Where the team has booked time for a family, what is left is spread over those months; otherwise evenly over the next six. Anything still to earn after six months shows in the total only.</p>
      </section>
      {f.waiting.length > 0 && (
        <section className="card">
          <div className="hr-head"><h2>Proposals waiting for an answer</h2><span className="muted small">Not counted above</span></div>
          <ul className="ho-list">{f.waiting.map((q, i) => <li key={i} className="ho-item"><div className="ho-main"><b>{q.name}</b>{q.sentAt && <span className="muted small">Sent {fmtDate(q.sentAt.slice(0, 10))}</span>}</div><b className="ho-h">{money(q.total, cur, true)}</b></li>)}</ul>
        </section>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ budgets (G3) and line rates

function Budgets({ d, onChange }: { d: FinanceData; onChange: () => void }) {
  const { data, error, reload } = useLoad(() => api.budgets(), []);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!data) return <Loading error={error} />;
  const done = () => { reload(); onChange(); };
  const fams = [...new Set(data.map((b) => b.familyId))];
  const near = data.filter((b) => b.hours > 0 && b.used >= (b.hours * b.warnPct) / 100);
  return (
    <div className="stack">
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={String(data.length)} label="stage budgets" sub={fams.length === 1 ? "1 family" : `${fams.length} families`} />
        <Kpi n={String(near.length)} label="nearly used or over" warn={near.length > 0} />
        <Kpi n={String(data.filter((b) => b.cap).length)} label="capped" sub="no more billable time once used" />
      </section>
      <p className="muted small ho-note">A budget is set when a family accepts a proposal, one for each stage. Operations is told once a budget passes its warning. A capped budget stops more billable time being logged against that stage; only Operations can log past it.</p>
      <div className="ho-bar">{adding ? <NewBudget families={d.families} onDone={() => { setAdding(false); done(); }} onCancel={() => setAdding(false)} /> : <button className="btn sm" onClick={() => setAdding(true)}>Set a budget</button>}</div>
      {fams.map((fid) => {
        const bs = data.filter((b) => b.familyId === fid);
        return (
          <section key={fid} className="card">
            <div className="hr-head"><h2>{bs[0].familyName}</h2><button className="link" aria-expanded={open === fid} onClick={() => setOpen(open === fid ? null : fid)}>{open === fid ? 'Hide plan rates' : 'Plan rates'}</button></div>
            <div className="ho-scroll keep-table"><table className="grid ho-tbl">
              <thead><tr><th>Stage</th><th className="num">Hours</th><th className="num">Used</th><th>Of budget</th><th className="num">Amount</th><th className="num">Warn at</th><th>Cap</th><th /></tr></thead>
              <tbody>{bs.map((b) => <BudgetRow key={b.stage} b={b} onDone={done} />)}</tbody>
            </table></div>
            {open === fid && <LineRates familyId={fid} d={d} onDone={done} />}
          </section>
        );
      })}
      {data.length === 0 && <p className="muted">No budgets yet. They are set when a family accepts a proposal, or here.</p>}
    </div>
  );
}

function BudgetRow({ b, onDone }: { b: FamilyBudget; onDone: () => void }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ hours: b.hours, amount: b.amount, warnPct: b.warnPct, cap: b.cap });
  const [err, setErr] = useState('');
  const share = b.hours > 0 ? b.used / b.hours : 0;
  const save = async () => { setErr(''); try { await api.saveBudget(b.familyId, b.stage, { ...f, currency: b.currency }); setEdit(false); onDone(); } catch (x) { setErr(errText(x)); } };
  if (edit) return (
    <tr className="hr-open"><td>{stageName(b.stage)}</td>
      <td className="num"><input aria-label="Hours" type="number" min={0} step={0.5} value={f.hours} onChange={(e) => setF({ ...f, hours: +e.target.value })} /></td>
      <td className="num">{b.used.toLocaleString('en-GB')}</td><td />
      <td className="num"><input aria-label="Amount" type="number" min={0} step={100} value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value })} /></td>
      <td className="num"><input aria-label="Warn at per cent" type="number" min={10} max={100} step={5} value={f.warnPct} onChange={(e) => setF({ ...f, warnPct: +e.target.value })} /></td>
      <td><input type="checkbox" aria-label="Cap" checked={f.cap} onChange={(e) => setF({ ...f, cap: e.target.checked })} /></td>
      <td className="ho-act"><button className="link" onClick={save}>Save</button> <button className="link" onClick={() => setEdit(false)}>Cancel</button>{err && <span className="err small"> {err}</span>}</td></tr>
  );
  return (
    <tr><td>{stageName(b.stage)}</td><td className="num">{b.hours.toLocaleString('en-GB')}</td><td className={`num${share > 1 ? ' warn' : ''}`}>{b.used.toLocaleString('en-GB')}</td>
      <td><span className="fi-meter" role="img" aria-label={`${Math.round(share * 100)}% used`}><span className={share >= b.warnPct / 100 ? 'warn' : ''} style={{ width: `${Math.min(100, share * 100)}%` }} /></span></td>
      <td className="num">{money(b.amount, b.currency, true)}</td><td className="num">{b.warnPct}%</td><td>{b.cap ? 'Yes' : 'No'}</td>
      <td className="ho-act"><button className="link" onClick={() => setEdit(true)}>Edit</button> <button className="link danger" onClick={async () => { if (confirm(`Remove the ${stageName(b.stage)} budget?`)) { await api.deleteBudget(b.familyId, b.stage); onDone(); } }}>Remove</button></td></tr>
  );
}

function NewBudget({ families, onDone, onCancel }: { families: FinanceData['families']; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ familyId: families[0]?.id ?? '', stage: 'snapshot' as Stage, hours: 0, amount: 0, warnPct: 80, cap: false });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { await api.saveBudget(f.familyId, f.stage, f); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); } };
  return (
    <form className="card ho-form" onSubmit={save}>
      <div className="hr-row">
        <label className="hr-w">Family<select value={f.familyId} onChange={(e) => setF({ ...f, familyId: e.target.value })}>{families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label>Stage<select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Stage })}>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Hours<input type="number" min={0} step={0.5} value={f.hours} onChange={(e) => setF({ ...f, hours: +e.target.value })} /></label>
        <label>Amount<input type="number" min={0} step={100} value={f.amount} onChange={(e) => setF({ ...f, amount: +e.target.value })} /></label>
        <label className="hr-check"><input type="checkbox" checked={f.cap} onChange={(e) => setF({ ...f, cap: e.target.checked })} /> Cap</label>
      </div>
      <div className="cal-btns"><BusyButton busy={busy}>Save</BusyButton><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

function LineRates({ familyId, d, onDone }: { familyId: string; d: FinanceData; onDone: () => void }) {
  const { data, error } = useLoad(() => api.hourLines(familyId), [familyId]);
  if (!data) return <Loading error={error} />;
  return (
    <div className="fi-rates">
      <p className="muted small">How each line of the family’s plan is charged. Lines from an accepted proposal are set already; older lines are charged at the default rate until you set one.</p>
      <div className="ho-scroll keep-table"><table className="grid ho-tbl ho-mini">
        <thead><tr><th>Stage</th><th>Line</th><th className="num">Hours</th><th>Charged</th><th className="num">Rate</th><th className="num">Fee</th><th /></tr></thead>
        <tbody>{data.map((l) => <LineRateRow key={l.id} l={l} r={d.lines.find((x) => x.id === l.id)} onDone={onDone} />)}</tbody>
      </table></div>
    </div>
  );
}

function LineRateRow({ l, r, onDone }: { l: HourLine; r?: FinanceData['lines'][number]; onDone: () => void }) {
  const [f, setF] = useState({ billing: (r?.hasRate ? r.billing : 'tm') as Billing, rate: r?.rate ?? 0, fixedAmount: r?.fixedAmount ?? 0 });
  const [state, setState] = useState('');
  const dirty = !r?.hasRate || f.billing !== r.billing || f.rate !== (r.rate ?? 0) || f.fixedAmount !== r.fixedAmount;
  const save = async () => { setState(''); try { await api.saveLineRate(l.id, f); setState('Saved'); onDone(); } catch (x) { setState(errText(x)); } };
  return (
    <tr><td>{stageName(l.stage)}</td><td>{l.item}{!r?.hasRate && <span className="muted small"> · default rate</span>}</td><td className="num">{l.allocated}</td>
      <td><select aria-label="Charged" value={f.billing} onChange={(e) => setF({ ...f, billing: e.target.value as Billing })}>{BILLING.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></td>
      <td className="num"><input aria-label="Rate an hour" type="number" min={0} step={10} disabled={f.billing !== 'tm'} value={f.rate} onChange={(e) => setF({ ...f, rate: +e.target.value })} /></td>
      <td className="num"><input aria-label="Fixed fee" type="number" min={0} step={100} disabled={f.billing !== 'fixed'} value={f.fixedAmount} onChange={(e) => setF({ ...f, fixedAmount: +e.target.value })} /></td>
      <td className="ho-act">{dirty && <button className="link" onClick={save}>Save</button>}{state && <span className="small muted"> {state}</span>}</td></tr>
  );
}

// ------------------------------------------------------------------ costs (G4)

function Costs({ d, onChange }: { d: FinanceData; onChange: () => void }) {
  const cur = d.settings.currency;
  const [f, setF] = useState({ userId: d.people[0]?.id ?? '', from: monthOf(localDay()), costHour: 0, overtimeHour: '' as number | '' });
  const [o, setO] = useState({ month: monthOf(localDay()), amount: d.settings.overheadMonth, note: '' });
  const [err, setErr] = useState('');
  const run = async (fn: () => Promise<void>) => { setErr(''); try { await fn(); onChange(); } catch (x) { setErr(errText(x)); } };
  const today = monthOf(localDay());
  return (
    <div className="stack">
      <p className="muted small ho-note">What an hour of each person’s time costs the firm (pay, pension and the like, divided by the hours they work), and the firm’s running costs each month. Used only for profit and margin. Only Operations sees these.</p>
      <section className="card">
        <div className="hr-head"><h2>Cost an hour</h2></div>
        <div className="ho-scroll keep-table"><table className="grid ho-tbl">
          <thead><tr><th>Person</th><th>Role</th><th className="num">Now</th><th className="num">Overtime</th><th>Since</th><th>Earlier</th></tr></thead>
          <tbody>{d.people.map((p) => {
            const rs = d.costs.filter((c) => c.userId === p.id).sort((a, b) => b.from.localeCompare(a.from));
            const now = rs.find((c) => c.from <= today.slice(0, 7) + '-31');
            return (
              <tr key={p.id}><td>{p.name}</td><td>{roleName(p.teamRole)}</td><td className="num">{now ? money(now.costHour, cur) : <span className="pill p-warn">Not set</span>}</td>
                <td className="num">{now?.overtimeHour !== undefined ? money(now.overtimeHour, cur) : now ? 'Same' : ''}</td><td>{now ? fmtDate(now.from) : ''}</td>
                <td className="small">{rs.filter((c) => c !== now).map((c) => <span key={c.from} className="fi-old">{money(c.costHour, cur)} from {fmtDate(c.from)} <button className="link danger" onClick={() => run(() => api.deleteStaffCost(p.id, c.from))}>Remove</button></span>)}</td></tr>
            );
          })}</tbody>
        </table></div>
        <form className="hr-row fi-form" onSubmit={(e) => { e.preventDefault(); run(() => api.saveStaffCost(f.userId, { from: f.from, costHour: f.costHour, overtimeHour: f.overtimeHour === '' ? undefined : f.overtimeHour })); }}>
          <label className="hr-w">Person<select value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <label>From<DateInput required value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
          <label>Cost an hour<input type="number" required min={0} step={1} value={f.costHour} onChange={(e) => setF({ ...f, costHour: +e.target.value })} /></label>
          <label>Overtime an hour<input type="number" min={0} step={1} value={f.overtimeHour} placeholder="Same" onChange={(e) => setF({ ...f, overtimeHour: e.target.value === '' ? '' : +e.target.value })} /></label>
          <button className="btn sm">Save rate</button>
        </form>
      </section>
      <section className="card">
        <div className="hr-head"><h2>Overheads</h2><span className="muted small">Usually {money(d.settings.overheadMonth, cur, true)} a month (change it under Policies)</span></div>
        {d.overheads.length > 0 && <ul className="ho-list">{d.overheads.map((x) => (
          <li key={x.month} className="ho-item"><div className="ho-main"><b>{monthName(x.month)}</b>{x.note && <span className="muted small">{x.note}</span>}</div><b className="ho-h">{money(x.amount, cur, true)}</b>
            <div className="ho-btns"><button className="link" onClick={() => run(() => api.saveOverheadMonth(x.month, null, ''))}>Use the usual</button></div></li>))}</ul>}
        <form className="hr-row fi-form" onSubmit={(e) => { e.preventDefault(); run(() => api.saveOverheadMonth(o.month, o.amount, o.note)); }}>
          <label>Month<DateInput mode="month" required value={o.month.slice(0, 7)} onChange={(e) => setO({ ...o, month: `${e.target.value}-01` })} /></label>
          <label>Amount<input type="number" required min={0} step={100} value={o.amount} onChange={(e) => setO({ ...o, amount: +e.target.value })} /></label>
          <label className="hr-w">Note<input maxLength={300} value={o.note} onChange={(e) => setO({ ...o, note: e.target.value })} placeholder="Annual insurance renewed" /></label>
          <button className="btn sm">Set for the month</button>
        </form>
      </section>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
const ROLE_NAMES: Record<TeamRole, string> = { ops: 'Operations', sales: 'Sales', delivery: 'Delivery', giving: 'Giving' };
const roleName = (r?: TeamRole) => (r ? ROLE_NAMES[r] : '');

// ------------------------------------------------------------------ rate card (G2)

const UNIT: Record<RateUnit, string> = { hour: 'an hour', fixed: 'fixed fee', month: 'a month' };
function Rates({ cur }: { cur: string }) {
  const { data, error, reload } = useLoad(() => api.rateCard(), []);
  const [edit, setEdit] = useState<Rate | 'new' | null>(null);
  if (!data) return <Loading error={error} />;
  return (
    <div className="stack">
      <p className="muted small ho-note">The services and prices a quote starts from. Sales reads it when building a quote; only Operations changes it. Changing a price never changes a quote already made.</p>
      <div className="ho-bar">{!edit && <button className="btn sm" onClick={() => setEdit('new')}>Add a service</button>}</div>
      {edit && <RateForm r={edit === 'new' ? null : edit} onDone={() => { setEdit(null); reload(); }} onCancel={() => setEdit(null)} />}
      <section className="card">
        <div className="ho-scroll keep-table"><table className="grid ho-tbl">
          <thead><tr><th>Service</th><th>Stage</th><th>Charged</th><th className="num">Usual hours</th><th className="num">Price</th><th /></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.id} className={r.active ? '' : 'ho-out'}><td>{r.name}{r.note && <span className="muted small"> · {r.note}</span>}</td><td>{r.stage ? stageName(r.stage) : r.role ? `${roleName(r.role)} time` : ''}</td>
              <td>{UNIT[r.unit]}</td><td className="num">{r.hours ?? ''}</td><td className="num">{money(r.price, cur, true)}</td>
              <td className="ho-act"><button className="link" onClick={() => setEdit(r)}>Edit</button></td></tr>))}</tbody>
        </table></div>
      </section>
    </div>
  );
}

function RateForm({ r, onDone, onCancel }: { r: Rate | null; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState<RateDraft>(r ? { ...r } : { name: '', unit: 'fixed', price: 0, note: '', active: true, position: 99 });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { await api.saveRate(r?.id ?? null, f); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); } };
  return (
    <form className="card ho-form" onSubmit={save}>
      <div className="hr-row">
        <label className="hr-w">Service<input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label>Stage<select value={f.stage ?? ''} onChange={(e) => setF({ ...f, stage: (e.target.value || undefined) as Stage | undefined })}><option value="">None</option>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Charged<select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value as RateUnit })}>{(Object.keys(UNIT) as RateUnit[]).map((u) => <option key={u} value={u}>{UNIT[u]}</option>)}</select></label>
      </div>
      <div className="hr-row">
        <label>Price<input type="number" required min={0} step={50} value={f.price} onChange={(e) => setF({ ...f, price: +e.target.value })} /></label>
        <label>Usual hours<input type="number" min={0} step={0.5} value={f.hours ?? ''} onChange={(e) => setF({ ...f, hours: e.target.value === '' ? undefined : +e.target.value })} /></label>
        <label>For a role<select value={f.role ?? ''} onChange={(e) => setF({ ...f, role: (e.target.value || undefined) as TeamRole | undefined })}><option value="">None</option>{(Object.keys(ROLE_NAMES) as TeamRole[]).map((x) => <option key={x} value={x}>{ROLE_NAMES[x]}</option>)}</select></label>
        <label className="hr-check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Offered</label>
      </div>
      <label>Note (shown on a quote line)<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="cal-btns">
        <BusyButton busy={busy}>Save</BusyButton><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button>
        {r && <button type="button" className="link danger" onClick={async () => { if (confirm(`Remove ${r.name} from the rate card?`)) { await api.deleteRate(r.id); onDone(); } }}>Remove</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

// ------------------------------------------------------------------ policies (G8)

function Policies({ s, onChange }: { s: FinanceSettings; onChange: () => void }) {
  const [f, setF] = useState<FinanceSettings>({ ...s });
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setMsg(''); try { await api.saveFinanceSettings(f); setMsg('Saved.'); onChange(); } catch (x) { setMsg(errText(x)); } finally { setBusy(false); } };
  const opt = (v: number | undefined) => (v === undefined || v === null ? '' : v);
  return (
    <form className="stack" onSubmit={save}>
      <section className="card ho-form">
        <h2>Money</h2>
        <div className="hr-row">
          <label>Currency<select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}>{['USD', 'GBP', 'EUR', 'CHF'].map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Default rate an hour<input type="number" min={0} step={10} value={f.defaultRate} onChange={(e) => setF({ ...f, defaultRate: +e.target.value })} /></label>
          <label>Overheads a month<input type="number" min={0} step={100} value={f.overheadMonth} onChange={(e) => setF({ ...f, overheadMonth: +e.target.value })} /></label>
          <label>Sales tax %<input type="number" min={0} max={50} step={0.5} value={f.vatRate} onChange={(e) => setF({ ...f, vatRate: +e.target.value })} /></label>
          <label>Payment days<input type="number" min={0} max={120} step={1} value={f.paymentDays} onChange={(e) => setF({ ...f, paymentDays: +e.target.value })} /></label>
        </div>
        <p className="muted small">The default rate is for billable time on a line with no rate of its own. Payment days set an invoice’s due date.</p>
      </section>
      <section className="card ho-form">
        <h2>Approvals</h2>
        <div className="hr-row">
          <label>Sales may discount up to %<input type="number" min={0} max={100} step={1} value={f.discountNeedsOpsOver} onChange={(e) => setF({ ...f, discountNeedsOpsOver: +e.target.value })} /></label>
          <label>Warn when a budget is % used<input type="number" min={10} max={100} step={5} value={f.budgetWarnPct} onChange={(e) => setF({ ...f, budgetWarnPct: +e.target.value })} /></label>
        </div>
        <label className="hr-check"><input type="checkbox" checked={f.invoiceApprovedTimeOnly} onChange={(e) => setF({ ...f, invoiceApprovedTimeOnly: e.target.checked })} /> Only time in an approved timesheet week can go on an invoice</label>
        <div className="hr-row">
          <label>Expense claims above this need a receipt<input type="number" min={0} step={10} value={opt(f.expenseReceiptOver)} placeholder="No limit" onChange={(e) => setF({ ...f, expenseReceiptOver: e.target.value === '' ? undefined : +e.target.value })} /></label>
          <label>Approving a claim above this needs a note<input type="number" min={0} step={10} value={opt(f.expenseNoteOver)} placeholder="No limit" onChange={(e) => setF({ ...f, expenseNoteOver: e.target.value === '' ? undefined : +e.target.value })} /></label>
        </div>
        <p className="muted small">Nobody approves their own time or expenses, whatever these say. Mileage is never asked for a receipt.</p>
      </section>
      <div className="cal-btns"><BusyButton busy={busy}>Save policies</BusyButton>{msg && <span className="small muted" role="status">{msg}</span>}</div>
    </form>
  );
}
