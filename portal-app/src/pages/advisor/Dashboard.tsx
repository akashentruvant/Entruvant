import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { stageName } from '../../content';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

/** F8: the Monday page. Counts only, never content or amounts; a family is named only to someone who can open it. */
export default function Dashboard() {
  const { data: d, error } = useLoad(() => api.teamDashboard(), []);
  if (!d) return <Loading error={error} />;
  const hrs = (n: number) => `${Math.round(n * 10) / 10} h`;
  return (
    <>
      <PageHead label="Management" title="This week">
        The numbers for the Monday meeting. Counts only: nothing anyone wrote, and no amounts.
      </PageHead>

      <section className="card">
        <div className="stats db-four">
          <div><b>{d.families}</b><span>families</span></div>
          <div><b>{d.newThisWeek}</b><span>new this week</span></div>
          <div><b>{d.movedThisWeek}</b><span>moved stage this week</span></div>
          <div><b>{d.needsAttention.length}</b><span>longer than usual in a stage</span></div>
        </div>
      </section>

      <section className="card">
        <h2>Where families are</h2>
        <table className="db-stages">
          <thead><tr><th>Stage</th><th>Families</th><th>Typical time in stage</th><th>Flagged after</th></tr></thead>
          <tbody>
            {d.stages.map((s) => (
              <tr key={s.stage}>
                <td>{stageName(s.stage)}</td>
                <td>{s.families}</td>
                <td>{s.medianDays === null ? '—' : `${s.medianDays} days`}</td>
                <td className="muted">{s.alertDays === null ? 'not flagged' : `${s.alertDays} days`}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">Stage moves are recorded from 10 December 2026. For a family that has not moved since then, the time counts from its last move we know of, or from when it joined the portal.</p>
      </section>

      {d.needsAttention.length > 0 && (
        <section className="card">
          <h2>Longer than usual in a stage</h2>
          <ul className="plain db-list">
            {d.needsAttention.map((f, i) => (
              <li key={f.familyId ?? `x${i}`}>
                <span>{f.familyId ? <Link to={`/advisor/families/${f.familyId}`}>{f.name}</Link> : <span className="muted">A family you do not advise</span>}</span>
                <span className="muted">{stageName(f.stage)} · {f.days} days</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="db-grid">
        <Block title="Academy" to="/advisor/academy" rows={[
          ['Monthly connections this month', d.connections.thisMonth],
          ['Held so far', d.connections.held],
          ['Missed so far', d.connections.missed],
          ['Still to record', d.connections.toRecord],
          ['Lessons completed this week', d.lessonsThisWeek],
        ]} />
        <Block title="Discovery and tasks" rows={[
          ['Members who answered questions this week', d.membersAnsweringThisWeek],
          ['Family tasks overdue', d.tasksOverdue],
        ]} />
        <Block title="Giving" to="/advisor/giving" rows={[
          ['Giving strategies in draft', d.giving.strategiesDraft],
          ['Shared with the family', d.giving.strategiesShared],
          ['Final', d.giving.strategiesFinal],
          ['Due diligence under way', d.giving.dueDiligenceOpen],
        ]} />
        <Block title="Partner introductions" to="/advisor/partners" rows={[
          ['Waiting to be contacted', d.introductions.received],
          ['Contacted', d.introductions.contacted],
          ['Joined in the last 90 days', d.introductions.joinedLast90Days],
        ]} />
        <Block title="Trusted partners" to="/advisor/specialists" rows={[['Introduction requests waiting', d.specialistRequestsWaiting]]} />
        {d.hours && <Block title="Hours" to="/advisor/hours" rows={[['Logged in the last seven days', hrs(d.hours.loggedThisWeek)], ['Billable, not yet invoiced', hrs(d.hours.billableNotInvoiced)]]} />}
      </div>

      <p className="muted small">Pipeline and conversion (enquiries to Snapshot to signed families) come with our own records (F3), so they do not rely on HubSpot’s reports. The “flagged after” days are a first guess until the team sets them.</p>
    </>
  );
}

function Block({ title, to, rows }: { title: string; to?: string; rows: [string, ReactNode][] }) {
  return (
    <section className="card db-block">
      <h3>{to ? <Link to={to}>{title}</Link> : title}</h3>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </section>
  );
}
