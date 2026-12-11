import type { ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import FirmView from './Firm';
import { api } from '../../data';
import { stageName } from '../../content';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Chart, Greeting } from '../../ui/motion';
import { useUser } from '../../auth/AuthContext';
import { TEAM_ROLE } from '../../data/types';
import { TodayDesk } from './Today';

/** F8: the Monday page. Counts only, never content or amounts; a family is named only to someone who can open it. */
export default function Dashboard() {
  const me = useUser();
  const [sp, setSp] = useSearchParams();
  if (me.teamRole !== 'ops') return <MondayPage />;
  const view = sp.get('view') === 'day' ? 'day' : 'firm';
  return (
    <>
      <PageHead label={TEAM_ROLE.ops} title={<Greeting name={me.name.split(' ')[0]} staff />}>
        How the firm stands: people, time, families and the pipeline. Hours and counts only.
      </PageHead>
      <div className="tabs bi-tabs" role="tablist" aria-label="View">
        <button role="tab" aria-selected={view === 'firm'} className={view === 'firm' ? 'on' : ''} onClick={() => setSp({}, { replace: true })}>The firm</button>
        <button role="tab" aria-selected={view === 'day'} className={view === 'day' ? 'on' : ''} onClick={() => setSp({ view: 'day' }, { replace: true })}>Your day and this week</button>
      </div>
      {view === 'firm' ? <FirmView /> : <MondayPage bare />}
    </>
  );
}

function MondayPage({ bare = false }: { bare?: boolean }) {
  const me = useUser();
  const { data: d, error } = useLoad(() => api.teamDashboard(), []);
  if (!d) return <Loading error={error} />;
  const hrs = (n: number) => `${Math.round(n * 10) / 10} h`;
  const timed = d.stages.filter((s) => s.alertDays !== null);
  const limitOf = (st: string) => d.stages.find((x) => x.stage === st)?.alertDays ?? 1;
  // Families on the books at the end of each week, counted back from today's total.
  const cumulative = d.weeks.map((_, i) => d.families - d.weeks.slice(i + 1).reduce((a, w) => a + w.newFamilies, 0));
  const strategies = d.giving.strategiesDraft + d.giving.strategiesShared + d.giving.strategiesFinal;
  return (
    <>
      {!bare && <PageHead label={me.teamRole ? TEAM_ROLE[me.teamRole] : 'Advisor console'} title={<Greeting name={me.name.split(' ')[0]} staff />}>
        What needs you today, and how the firm stands this week. Counts only: nothing anyone wrote, and no amounts.
      </PageHead>}

      <TodayDesk />

      <h2 className="db-h">This week</h2>
      <section className="card">
        <div className="stats db-four">
          <Stat n={d.families} label="families" spark={cumulative} />
          <Stat n={d.newThisWeek} label="new this week" was={d.lastWeek.newFamilies} spark={d.weeks.map((w) => w.newFamilies)} />
          <Stat n={d.movedThisWeek} label="moved stage this week" was={d.lastWeek.moved} spark={d.weeks.map((w) => w.moves)} />
          <Stat n={d.needsAttention.length} label="longer than usual in a stage" warn />
        </div>
      </section>

      <section className="card">
        <h2>The last eight weeks</h2>
        {d.weeks.every((w) => !w.lessons && !w.answering && !w.held && !w.moves) ? (
          <p className="ch-empty">Nothing recorded in the last eight weeks yet. Lessons completed, members answering Discovery, connections held and stage moves will show here week by week.</p>
        ) : <Chart type="line" title="Activity in the last eight weeks" height={220}
          labels={d.weeks.map((w) => new Date(`${w.week}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}
          series={[
            { name: 'Lessons completed', values: d.weeks.map((w) => w.lessons) },
            { name: 'Members answering Discovery', values: d.weeks.map((w) => w.answering), colour: '#C8871F' },
            { name: 'Connections held', values: d.weeks.map((w) => w.held), colour: '#1E5631' },
            { name: 'Stage moves', values: d.weeks.map((w) => w.moves), colour: '#6F8FB8' },
          ]} />}
        <p className="muted small">Weeks start on Monday. Stage moves are recorded from 10 December 2026.</p>
      </section>

      <div className="db-grid db-two">
        <section className="card">
          <h2>Where families are</h2>
          <Chart type="hbar" title="Families by stage" legend={false}
            data={d.stages.map((s) => ({ label: short(stageName(s.stage)), value: s.families }))} />
        </section>
        <section className="card">
          <h2>Time in stage</h2>
          <Chart type="bar" title="Typical days in stage against the point a family is flagged" height={220}
            labels={timed.map((s) => short(stageName(s.stage)))}
            series={[
              { name: 'Typical days now', values: timed.map((s) => s.medianDays ?? 0) },
              { name: 'Flagged after', values: timed.map((s) => s.alertDays ?? 0), colour: '#E3DBCD' },
            ]} />
          <p className="muted small">Moves are recorded from 10 December 2026; before that, time counts from the last move we know of or from when the family joined. Academy and Cadence run for a year or more and are not flagged.</p>
        </section>
      </div>

      {d.needsAttention.length > 0 && (
        <section className="card">
          <h2>Longer than usual in a stage</h2>
          <ul className="plain db-list">
            {d.needsAttention.map((f, i) => (
              <li key={f.familyId ?? `x${i}`}>
                <span className="db-who">{f.familyId ? <Link to={`/advisor/families/${f.familyId}`}>{f.name}</Link> : <span className="muted">A family you do not advise</span>}</span>
                <Overrun days={f.days} limit={limitOf(f.stage)} />
                <span className="muted db-when">{stageName(f.stage)} · {f.days} days</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="db-grid">
        <section className="card db-block">
          <h3><Link to="/advisor/academy">Monthly connections this month</Link></h3>
          {d.connections.thisMonth === 0 ? <p className="muted">None scheduled this month.</p> : (
            <Chart type="donut" title="Monthly connections this month" centre={String(d.connections.thisMonth)} centreLabel="this month"
              data={[{ label: 'Held', value: d.connections.held, colour: '#1E5631' }, { label: 'Missed', value: d.connections.missed, colour: '#9B2C2C' },
                { label: 'Still ahead', value: Math.max(0, d.connections.thisMonth - d.connections.held - d.connections.missed), colour: '#6F8FB8' }]} />
          )}
          <dl><div><dt>Past, still to record</dt><dd>{d.connections.toRecord}</dd></div></dl>
        </section>
        <section className="card db-block">
          <h3><Link to="/advisor/giving">Giving strategies</Link></h3>
          {strategies === 0 ? <p className="muted">No giving strategies yet.</p> : (
            <Chart type="donut" title="Giving strategies by status" centre={String(strategies)} centreLabel="families"
              data={[{ label: 'Draft', value: d.giving.strategiesDraft, colour: '#E0A845' }, { label: 'Shared with the family', value: d.giving.strategiesShared, colour: '#6F8FB8' },
                { label: 'Final', value: d.giving.strategiesFinal, colour: '#1E5631' }]} />
          )}
          <dl><div><dt>Due diligence under way</dt><dd>{d.giving.dueDiligenceOpen}</dd></div></dl>
        </section>
        <section className="card db-block">
          <h3><Link to="/advisor/partners">Partner introductions</Link></h3>
          <Chart type="hbar" title="Partner introductions" legend={false}
            data={[{ label: 'Waiting', value: d.introductions.received, colour: '#E0A845' }, { label: 'Contacted', value: d.introductions.contacted, colour: '#6F8FB8' },
              { label: 'Joined (90 days)', value: d.introductions.joinedLast90Days, colour: '#1E5631' }]} />
        </section>
      </div>

      <section className="card">
        <div className={`stats ${d.hours ? 'db-six' : 'db-four'}`}>
          <Stat n={d.lessonsThisWeek} label="lessons completed this week" />
          <Stat n={d.membersAnsweringThisWeek} label="members answered Discovery questions" />
          <Stat n={d.tasksOverdue} label="family tasks overdue" warn />
          <Stat n={d.specialistRequestsWaiting} label="trusted-partner requests waiting" to="/advisor/specialists" warn />
          {d.hours && <Stat n={hrs(d.hours.loggedThisWeek)} label="hours logged, last seven days" to="/advisor/hours" />}
          {d.hours && <Stat n={hrs(d.hours.billableNotInvoiced)} label="billable hours not invoiced" to="/advisor/hours" />}
        </div>
      </section>

      <p className="muted small">Pipeline and conversion (enquiries to Snapshot to signed families) come with our own records (F3), so they do not rely on HubSpot’s reports. The “flagged after” days are a first guess until the team sets them.</p>
    </>
  );
}

/** "Stage 1: Legacy Snapshot" style names, shortened for chart labels. */
const short = (n: string) => n.replace(/^Stage \d+: /, '').replace(/^(The Entruvant |The |Entruvant )/, '');

function Stat({ n, label, to, warn, was, spark }: { n: ReactNode; label: string; to?: string; warn?: boolean; was?: number; spark?: number[] }) {
  const delta = typeof n === 'number' && was !== undefined ? n - was : null;
  const body = (
    <>
      <b className={warn && n !== 0 ? 'db-warn' : ''}>{n}</b>
      <span>{label}</span>
      {delta !== null && <small className={`db-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}>{delta === 0 ? 'same as last week' : `${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} on last week`}</small>}
      {spark && spark.some((v) => v > 0) && <Spark values={spark} />}
    </>
  );
  return <div>{to ? <Link to={to} className="db-stat-link">{body}</Link> : body}</div>;
}

/** Eight weeks in a line, no axes: the shape, not the figures. */
function Spark({ values }: { values: number[] }) {
  const max = Math.max(...values, 1), w = 120, h = 28;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 2 - (v / max) * (h - 4)}`).join(' ');
  return <svg className="db-spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><polyline points={pts} pathLength={1} fill="none" stroke="var(--gold)" strokeWidth="1.5" /></svg>;
}

/** Days in the stage against the point it is flagged: the part past the limit in red. */
function Overrun({ days, limit }: { days: number; limit: number }) {
  const scale = Math.max(days, limit * 1.5);
  return (
    <span className="db-over" role="img" aria-label={`${days} days against ${limit}`}>
      <i style={{ width: `${(Math.min(days, limit) / scale) * 100}%` }} />
      <i className="past" style={{ left: `${(limit / scale) * 100}%`, width: `${(Math.max(0, days - limit) / scale) * 100}%` }} />
      <em style={{ left: `${(limit / scale) * 100}%` }} />
    </span>
  );
}

