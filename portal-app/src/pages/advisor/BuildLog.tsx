import { useMemo, useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { PageHead } from '../../ui/bits';
import { fmtDate } from '../../ui/hooks';
import { CHANGELOG } from '../../changelog';
import { BUILD_LOG, BUILD_STATUS_LABEL, BUILD_TOTALS, type BuildEntry, type BuildStatus } from '../../buildlog';

const REPO = 'https://github.com/akashentruvant/Entruvant/commit/';

/** Every piece of work on the portal, in detail. Ops lead only; families see the shorter What's new. */
export function BuildLogBody() {
  const [status, setStatus] = useState<'all' | BuildStatus>('all');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const areas = useMemo(() => [...new Set(BUILD_LOG.map((e) => e.area))].sort(), []);
  const shown = BUILD_LOG.filter((e) =>
    (status === 'all' || e.status === status) && (!area || e.area === area) &&
    (!q || `${e.title} ${e.ref ?? ''} ${e.detail.join(' ')} ${e.proof ?? ''} ${e.commits.join(' ')}`.toLowerCase().includes(q.toLowerCase())));
  const days = shown.reduce<Record<string, BuildEntry[]>>((m, e) => ((m[e.date] ??= []).push(e), m), {});
  const count = (s: BuildStatus) => BUILD_LOG.filter((e) => e.status === s).length;
  const t = BUILD_TOTALS;

  return (
    <>
      <dl className="bl-totals">
        {([
          [t.commits, 'commits'], [CHANGELOG.filter((r) => r.date !== 'next').length, 'releases'], [t.migrations, 'database migrations'], [t.serverFunctions, 'server functions'],
          [t.databaseChecks, 'database privacy checks'], [t.liveChecks, 'live checks'], [t.appChecks, 'app checks'], [t.screens, 'screens'],
        ] as [number, string][]).map(([n, l]) => <div key={l}><dt>{l}</dt><dd>{n.toLocaleString('en-GB')}</dd></div>)}
      </dl>
      <p className="small muted">Since {fmtDate(t.since)}, about {t.linesOfCode.toLocaleString('en-GB')} lines of code. {count('live')} pieces live, {count('built')} built and waiting, {count('blocked')} blocked.</p>

      <div className="bl-filters">
        <div className="bl-status" role="group" aria-label="Status">
          {(['all', 'live', 'built', 'blocked'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>
              {s === 'all' ? 'All' : BUILD_STATUS_LABEL[s]}<span className="n">{s === 'all' ? BUILD_LOG.length : count(s)}</span>
            </button>
          ))}
        </div>
        <label>Area
          <select value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">Every area</option>
            {areas.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label>Search<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. two-step, 0025, B7" /></label>
      </div>

      {shown.length === 0 && <p className="muted">Nothing matches.</p>}
      {Object.entries(days).map(([day, list]) => (
        <section key={day} className="bl-day">
          <h2><time dateTime={day}>{new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time><span>{list.length} {list.length === 1 ? 'entry' : 'entries'}</span></h2>
          {list.map((e) => (
            <article key={e.title} className="bl-e">
              <div className="bl-meta">
                <time>{e.time}</time>
                {e.ref && <span className="bl-ref">{e.ref}</span>}
                <span>{e.area}</span>
              </div>
              <div>
                <h3>{e.title} <span className={`bl-st s-${e.status}`}>{BUILD_STATUS_LABEL[e.status]}</span></h3>
                <ul>{e.detail.map((d, i) => <li key={i}>{d}</li>)}</ul>
                {e.proof && <p className="bl-proof"><b>Proof</b> {e.proof}</p>}
                <p className="bl-commits">{e.commits.map((c) => <a key={c} href={REPO + c} target="_blank" rel="noreferrer">{c}</a>)}</p>
              </div>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}

export default function BuildLog() {
  const me = useUser();
  if (me.role !== 'advisor' || me.teamRole !== 'ops') {
    return (
      <>
        <PageHead label="The firm" title="Build log" />
        <section className="card"><p>The build log is for the Ops lead. The shorter What’s new is under the menu.</p></section>
      </>
    );
  }
  return (
    <>
      <PageHead label="The firm" title="Build log">
        Everything built in the portal, in detail: what it does, how we know it works, and the commits behind it. Led by Akash Thakrar, Ops.
      </PageHead>
      <BuildLogBody />
    </>
  );
}
