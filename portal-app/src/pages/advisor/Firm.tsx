import { Link } from 'react-router-dom';
import { api } from '../../data';
import { stageName } from '../../content';
import { fmtH } from '../../hours';
import { useLoad, localDay, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { LineChart, Ring } from '../../ui/charts';
import { TEAM_ROLE, type TeamRole, type UtilisationRow } from '../../data/types';
import { mondayOf, plus, offKind } from './Time';

const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);
const shortDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const monthName = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });

/** The Ops lead's home: how the firm stands. Hours and counts only; money arrives with the Finance module. */
export default function FirmView() {
  const today = localDay(), monthStart = `${today.slice(0, 8)}01`, wk = mondayOf(today);
  const weeks = Array.from({ length: 12 }, (_, i) => plus(wk, (i - 11) * 7));
  const { data, error } = useLoad(async () => {
    const [dash, month, trend, budgets, forecast, policy, off, sheets] = await Promise.all([
      api.teamDashboard(), api.utilisation(monthStart, today),
      Promise.all(weeks.map((w) => api.utilisation(w, w === wk ? today : plus(w, 6)))),
      api.hoursBudgets(), api.utilisationForecast(4), api.timePolicy(), api.timeOff(today, plus(today, 30)), api.timesheetWeeks(plus(wk, -28), today),
    ]);
    return { dash, month, trend, budgets, forecast, policy, off, sheets };
  }, []);
  if (!data) return <Loading error={error} />;
  const { dash, month, trend, budgets, forecast, policy, off, sheets } = data;
  const target = policy?.utilisationTarget ?? 70;
  const cap = sum(month, (r) => r.capacity), worked = sum(month, (r) => r.worked), bill = sum(month, (r) => r.billable);
  const unbilled = sum(budgets, (b) => b.unbilled), inDraft = sum(budgets, (b) => b.inDraft);
  const waiting = sheets.filter((s) => s.status === 'submitted').length + off.filter((o) => o.status === 'requested').length;
  const months = [...new Set(forecast.map((f) => f.month))];
  const byRole = groupRoles(month);
  const over = budgets.filter((b) => b.allocatedMax > 0 && b.used > b.allocatedMax);

  return (
    <div className="stack bi">
      <section className="bi-tiles" aria-label="Headlines">
        <Tile n={dash.families} label="families" sub={`${dash.introductions.joinedLast90Days} joined in 90 days`} to="/advisor/families" />
        <Tile n={`${pct(worked, cap)}%`} label="of capacity used" sub="this month" />
        <Tile n={`${pct(bill, cap)}%`} label="billable" sub={`target ${target}%`} warn={pct(bill, cap) < target * 0.8} />
        <Tile n={fmtH(unbilled)} label="hours to invoice" sub={inDraft ? `${fmtH(inDraft)} in drafts` : 'none in drafts'} to="/advisor/hours" />
        <Tile n={waiting} label="waiting for you" sub="timesheets and time off" to="/advisor/hours?tab=approvals" warn={waiting > 0} />
        <Tile n={dash.needsAttention.length} label="families past their stage time" sub={`${dash.tasksOverdue} family tasks overdue`} warn={dash.needsAttention.length > 0} />
      </section>

      <section className="card">
        <div className="hr-head"><h2>Team this month</h2><span className="muted small">Capacity is working days less approved time off, at each person’s hours a week. The mark on each ring is the {target}% billable target.</span></div>
        <div className="rings bi-rings">
          {month.map((r) => (
            <Ring key={r.userId} value={r.worked} of={r.capacity} size={112} target={target} label={r.who.split(' ')[0]}
              sub={`${fmtH(r.worked)} of ${fmtH(r.capacity)} h · ${pct(r.billable, r.capacity)}% billable`} />
          ))}
        </div>
        <table className="grid bi-tbl">
          <thead><tr><th>Role</th><th className="num">Capacity</th><th className="num">Worked</th><th className="num">Billable</th><th className="num">For families</th><th className="num">For the firm</th><th className="num">Billable %</th></tr></thead>
          <tbody>{byRole.map((r) => (
            <tr key={r.role}><td>{r.role}</td><td className="num">{fmtH(r.capacity)}</td><td className="num">{fmtH(r.worked)}</td><td className="num">{fmtH(r.billable)}</td>
              <td className="num">{fmtH(r.familyHours)}</td><td className="num">{fmtH(r.firmHours)}</td><td className="num"><b>{pct(r.billable, r.capacity)}%</b></td></tr>))}
          </tbody>
        </table>
      </section>

      <div className="db-grid db-two">
        <section className="card">
          <LineChart title="Utilisation, last twelve weeks" unit="%" yMax={100} target={target} targetLabel="Billable target"
            total={`${pct(sum(trend.flat(), (r) => r.billable), sum(trend.flat(), (r) => r.capacity))}% billable`}
            labels={weeks.map(shortDate)}
            series={[
              { name: 'Worked', values: trend.map((t) => (sum(t, (r) => r.capacity) ? pct(sum(t, (r) => r.worked), sum(t, (r) => r.capacity)) : null)), area: true },
              { name: 'Billable', values: trend.map((t) => (sum(t, (r) => r.capacity) ? pct(sum(t, (r) => r.billable), sum(t, (r) => r.capacity)) : null)) },
            ]} />
        </section>
        <section className="card">
          <LineChart title="Next four months: booked against capacity" unit=" h" curve="step"
            total={`${pct(sum(forecast, (f) => f.booked + f.connections), sum(forecast, (f) => f.capacity))}% booked`}
            labels={months.map(monthName)}
            series={[
              { name: 'Capacity', values: months.map((m) => sum(forecast.filter((f) => f.month === m), (f) => f.capacity)) },
              { name: 'Booked', values: months.map((m) => sum(forecast.filter((f) => f.month === m), (f) => f.booked + f.connections)), area: true },
            ]} />
          <p className="muted small">Booked is time planned ahead plus scheduled family connections. Book time on the Hours page.</p>
        </section>
      </div>

      <section className="card">
        <div className="hr-head"><h2>Hours budgets</h2><span className="muted small">One-off work in each family’s plan against hours used. {over.length ? `${over.length} over the top of the range.` : 'None over.'}</span></div>
        <table className="grid bi-tbl">
          <thead><tr><th /><th>Family</th><th>Stage</th><th className="num">Plan</th><th className="num">Used</th><th className="num">A year (used)</th><th className="num">To invoice</th></tr></thead>
          <tbody>{budgets.map((b) => (
            <tr key={b.familyId}>
              <td className="bi-ringcell">{b.allocatedMax > 0 ? <Ring value={b.used} of={b.allocatedMax} size={40} stroke={5} /> : <span className="muted small">No plan</span>}</td>
              <td><Link to={`/advisor/families/${b.familyId}`}>{b.familyName}</Link></td>
              <td>{stageName(b.stage)}</td>
              <td className="num">{b.allocatedMax ? `${fmtH(b.allocated)}${b.allocatedMax !== b.allocated ? `–${fmtH(b.allocatedMax)}` : ''}` : '–'}</td>
              <td className={`num${b.allocatedMax && b.used > b.allocatedMax ? ' hr-over' : ''}`}>{fmtH(b.used)}</td>
              <td className="num">{b.yearly ? `${fmtH(b.yearly)} (${fmtH(b.usedThisYear)})` : '–'}</td>
              <td className="num">{b.unbilled ? <b>{fmtH(b.unbilled)}</b> : '–'}</td>
            </tr>))}
          </tbody>
        </table>
      </section>

      <div className="db-grid db-two">
        <section className="card">
          <h2>Pipeline</h2>
          <ul className="plain bi-funnel">
            {dash.stages.map((s) => {
              const max = Math.max(1, ...dash.stages.map((x) => x.families));
              return (
                <li key={s.stage}>
                  <span>{stageName(s.stage).replace(/^Stage \d+: /, '')}</span>
                  <span className="bar"><i style={{ width: `${(s.families / max) * 100}%` }} /></span>
                  <b>{s.families}</b>
                  <span className="muted small">{s.medianDays != null ? `${s.medianDays} days typical` : ''}</span>
                </li>
              );
            })}
          </ul>
          <p className="muted small">Introductions: {dash.introductions.received} waiting, {dash.introductions.contacted} contacted, {dash.introductions.joinedLast90Days} joined in 90 days.</p>
        </section>
        <section className="card">
          <h2>Away in the next 30 days</h2>
          {off.length === 0 ? <p className="muted">Nobody.</p> : (
            <ul className="plain db-list">{off.map((o) => (
              <li key={o.id}><b>{o.who.split(' ')[0]}</b><span className="muted">{offKind(o.kind)} · {fmtDate(o.starts)}{o.ends !== o.starts ? ` to ${fmtDate(o.ends)}` : ''}{o.status === 'requested' ? ' · waiting for you' : ''}</span></li>))}
            </ul>
          )}
          <h3 className="bi-h3">Academy this week</h3>
          <p className="small">{dash.lessonsThisWeek} lessons completed · {dash.membersAnsweringThisWeek} members answering Discovery · {dash.connections.held} of {dash.connections.thisMonth} connections held this month</p>
          <h3 className="bi-h3">Giving</h3>
          <p className="small">{dash.giving.strategiesFinal} strategies final, {dash.giving.strategiesShared} shared, {dash.giving.strategiesDraft} in draft · {dash.giving.dueDiligenceOpen} due diligence open</p>
        </section>
      </div>
      <p className="muted small">Hours and counts only. Revenue, profitability and forecast revenue come with the Finance module (roadmap G).</p>
    </div>
  );
}

function Tile({ n, label, sub, to, warn }: { n: React.ReactNode; label: string; sub?: string; to?: string; warn?: boolean }) {
  const body = <><b className={warn ? 'warn' : ''}>{n}</b><span>{label}</span>{sub && <small>{sub}</small>}</>;
  return to ? <Link className="bi-tile" to={to}>{body}</Link> : <div className="bi-tile">{body}</div>;
}

function groupRoles(rows: UtilisationRow[]) {
  const m = new Map<string, Omit<UtilisationRow, 'userId' | 'who' | 'teamRole'> & { role: string }>();
  for (const r of rows) {
    const role = r.teamRole ? TEAM_ROLE[r.teamRole as TeamRole] : 'Team';
    const x = m.get(role) ?? { role, capacity: 0, timeOff: 0, worked: 0, billable: 0, familyHours: 0, firmHours: 0 };
    x.capacity += r.capacity; x.timeOff += r.timeOff; x.worked += r.worked; x.billable += r.billable; x.familyHours += r.familyHours; x.firmHours += r.firmHours;
    m.set(role, x);
  }
  return [...m.values()].sort((a, b) => a.role.localeCompare(b.role));
}
