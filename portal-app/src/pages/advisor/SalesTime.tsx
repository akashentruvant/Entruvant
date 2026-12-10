import { useState } from 'react';
import { api } from '../../data';
import { SALES_STEPS, type PipelineDeal, type SalesStep, type SalesTimeRow } from '../../data/types';
import { fmtH } from '../../hours';
import { useLoad, localDay, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Kpi } from './HoursOps';
import { plus } from './Time';

/**
 * Time to convert (0054). Sales time is logged against a prospect (a HubSpot deal or an introduction) and a step.
 * A prospect has converted when its deal belongs to a family in the portal, or its introduction is marked joined.
 * "Weeks" is first to last day of sales time: when the work started and when it stopped, not the contract date.
 * Hours only, never amounts. You see your own; the Ops lead sees everyone's.
 */
type Status = 'joined' | 'open' | 'declined' | 'closed' | 'general';
const STATUS: Record<Status, string> = { joined: 'Joined', open: 'Open', declined: 'Declined', closed: 'Not in the pipeline', general: 'No prospect' };
const STEP_IDS: (SalesStep | 'other')[] = [...SALES_STEPS.map((s) => s.id), 'other'];
const stepLabel = (k: string) => SALES_STEPS.find((s) => s.id === k)?.name ?? 'Not set';
const DAY = (d: string) => new Date(`${d}T12:00:00`).getTime();
const weeks = (a: string, b: string) => Math.max(1, Math.round((DAY(b) - DAY(a)) / (7 * 864e5)));
const median = (xs: number[]) => { if (!xs.length) return undefined; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clean = (n?: string) => (n ?? '').replace(/: journey$/, '');

function statusOf(r: SalesTimeRow, deals: PipelineDeal[] | null): Status {
  if (r.dealRef) {
    if (!deals) return 'open';
    const d = deals.find((x) => x.id === r.dealRef);
    return !d ? 'closed' : d.familyId ? 'joined' : 'open';
  }
  if (r.introId) return r.introStatus === 'joined' ? 'joined' : r.introStatus === 'declined' ? 'declined' : 'open';
  return 'general';
}

export function SalesTimeReport({ everyone }: { everyone?: boolean }) {
  const [months, setMonths] = useState(12);
  const to = localDay(), from = plus(to, -Math.round(months * 30.4));
  const { data, error } = useLoad(async () => {
    const [rows, deals] = await Promise.all([api.salesTime(from, to), api.pipeline().then((p) => p.deals).catch(() => null)]);
    return { rows, deals };
  }, [months]);
  const [show, setShow] = useState<'all' | 'open' | 'joined'>('all');
  if (!data) return <Loading error={error} />;
  const rows = data.rows.map((r) => ({ ...r, status: statusOf(r, data.deals), name: clean(r.dealName) || r.introName || 'General sales work' }));
  const won = rows.filter((r) => r.status === 'joined');
  const total = rows.reduce((n, r) => n + r.hours, 0), general = rows.filter((r) => r.status === 'general').reduce((n, r) => n + r.hours, 0);
  const mh = median(won.map((r) => r.hours)), mw = median(won.map((r) => weeks(r.firstDay, r.lastDay)));
  const open = rows.filter((r) => r.status === 'open');
  const shown = rows.filter((r) => r.status !== 'general' && (show === 'all' || r.status === show));
  // Where the time goes on the ones that joined: the share of each step.
  const wonSteps = STEP_IDS.map((k) => ({ k, h: won.reduce((n, r) => n + (r.steps[k] ?? 0), 0) })).filter((x) => x.h > 0);
  const wonTotal = wonSteps.reduce((n, x) => n + x.h, 0);
  return (
    <div className="stack">
      <section className="ho-kpis" aria-label="Headlines">
        <Kpi n={won.length} label="joined" sub={`with sales time in the last ${months} months`} />
        <Kpi n={mh == null ? '–' : fmtH(mh)} label="hours to convert" sub="median, per family that joined" />
        <Kpi n={mw == null ? '–' : mw} label="weeks to convert" sub="median, first to last sales time" />
        <Kpi n={fmtH(open.reduce((n, r) => n + r.hours, 0))} label="hours on open prospects" sub={`${open.length} prospect${open.length === 1 ? '' : 's'}`} />
      </section>
      {wonTotal > 0 && (
        <section className="card">
          <p className="lbl">Where the time goes before someone joins</p>
          <StepBar steps={Object.fromEntries(wonSteps.map((x) => [x.k, x.h]))} total={wonTotal} tall />
          <ul className="sx-legend">{wonSteps.map((x) => <li key={x.k}><i className={`sx-${x.k}`} />{stepLabel(x.k)} <b>{Math.round((x.h / wonTotal) * 100)}%</b></li>)}</ul>
        </section>
      )}
      <section className="card">
        <div className="ho-bar">
          <div className="seg" role="group" aria-label="Show">
            {([['all', 'All'], ['open', 'Open'], ['joined', 'Joined']] as const).map(([k, n]) => <button key={k} className={show === k ? 'on' : ''} aria-pressed={show === k} onClick={() => setShow(k)}>{n}</button>)}
          </div>
          <div className="seg" role="group" aria-label="Period">
            {[3, 6, 12, 24].map((m) => <button key={m} className={months === m ? 'on' : ''} aria-pressed={months === m} onClick={() => setMonths(m)}>{m} months</button>)}
          </div>
        </div>
        {shown.length === 0 ? <p className="muted">No sales time against a prospect yet. When you log sales time, choose the deal or introduction it was for.</p> : (
          <div className="keep-table"><table className="grid ho-tbl sx-tbl">
            <thead><tr><th>Prospect</th><th>Status</th><th className="num">Hours</th><th>Where the time went</th><th>Worked</th><th className="num">Weeks</th>{everyone && <th>Who</th>}</tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={`${r.dealRef ?? ''}|${r.introId ?? ''}`}>
                <td><b>{r.name}</b><small className="muted sx-src">{r.dealRef ? 'Deal in HubSpot' : 'Introduction'}</small></td>
                <td><span className={`sx-st ${r.status}`}>{STATUS[r.status]}</span></td>
                <td className="num">{fmtH(r.hours)}</td>
                <td><StepBar steps={r.steps} total={r.hours} /></td>
                <td className="sx-when">{r.firstDay === r.lastDay ? fmtDate(r.firstDay) : `${fmtDate(r.firstDay)} to ${fmtDate(r.lastDay)}`}</td>
                <td className="num">{weeks(r.firstDay, r.lastDay)}</td>
                {everyone && <td>{r.people.join(', ')}</td>}
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {total > 0 && general / total > 0.25 && <p className="muted small">{Math.round((general / total) * 100)}% of sales time ({fmtH(general)} hours) names no prospect. Choose the deal or introduction when you log it, and the time to convert gets more accurate.</p>}
      </section>
    </div>
  );
}

function StepBar({ steps, total, tall }: { steps: SalesTimeRow['steps']; total: number; tall?: boolean }) {
  const parts = STEP_IDS.map((k) => ({ k, h: steps[k] ?? 0 })).filter((x) => x.h > 0);
  const label = parts.map((x) => `${stepLabel(x.k)} ${fmtH(x.h)}h`).join(', ');
  return (
    <div className={`sx-bar${tall ? ' tall' : ''}`} role="img" aria-label={label} title={label}>
      {parts.map((x) => <span key={x.k} className={`sx-${x.k}`} style={{ width: `${(x.h / (total || 1)) * 100}%` }} />)}
    </div>
  );
}
