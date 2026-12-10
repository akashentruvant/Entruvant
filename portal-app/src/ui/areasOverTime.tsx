import { useMemo, useState } from 'react';
import { AREAS } from '../content';
import type { RatingCheckIn } from '../data/types';
import { fmtDate } from './hooks';
import { LineChart } from './charts';

/** B5: one person's ten areas over time. The first check-in against the latest, and whether last year's hope came true. */

const DAY = 86400000;
const month = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

export interface AreaTrendRow { area: string; first?: RatingCheckIn; latest?: RatingCheckIn; yearAgo?: RatingCheckIn; points: RatingCheckIn[] }

export function trends(history: RatingCheckIn[], userId: string): AreaTrendRow[] {
  const mine = history.filter((h) => h.userId === userId).sort((a, b) => a.day.localeCompare(b.day));
  return AREAS.map((area) => {
    const points = mine.filter((h) => h.area === area);
    const latest = points[points.length - 1];
    // The check-in nearest to a year before the latest, at least nine months earlier.
    const yearAgo = latest ? points.filter((p) => Date.parse(latest.day) - Date.parse(p.day) >= 270 * DAY)
      .sort((a, b) => Math.abs(Date.parse(latest.day) - Date.parse(a.day) - 365 * DAY) - Math.abs(Date.parse(latest.day) - Date.parse(b.day) - 365 * DAY))[0] : undefined;
    return { area, first: points[0], latest, yearAgo, points };
  });
}

function Spark({ points }: { points: RatingCheckIn[] }) {
  if (points.length < 2) return <span className="ot-spark none" aria-hidden="true" />;
  const W = 96, H = 26, x = (i: number) => 3 + (i * (W - 6)) / (points.length - 1), y = (v: number) => H - 3 - ((v - 1) / 9) * (H - 6);
  return (
    <svg className="ot-spark" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <polyline points={points.map((p, i) => `${x(i)},${y(p.hope)}`).join(' ')} className="hope" pathLength={1} />
      <polyline points={points.map((p, i) => `${x(i)},${y(p.now)}`).join(' ')} className="now" pathLength={1} />
      <circle cx={x(points.length - 1)} cy={y(points[points.length - 1].now)} r="2.6" className="now" />
    </svg>
  );
}

/** The table: each area's first and latest rating, the change, and last year's hope. Then one area's line over time. */
export function AreasOverTime({ history, userId, you = true }: { history: RatingCheckIn[]; userId: string; you?: boolean }) {
  const rows = useMemo(() => trends(history, userId), [history, userId]);
  const rated = rows.filter((r) => r.latest);
  const withPast = rated.filter((r) => r.points.length > 1);
  const [pick, setPick] = useState<string>(() => withPast.sort((a, b) => Math.abs(b.latest!.now - b.first!.now) - Math.abs(a.latest!.now - a.first!.now))[0]?.area ?? rated[0]?.area ?? AREAS[0]);
  if (rated.length === 0) return <p className="muted">{you ? 'Rate an area below and it will show here.' : 'No ratings yet.'}</p>;
  const since = rated.map((r) => r.first!.day).sort()[0];
  const last = rated.map((r) => r.latest!.day).sort().pop()!;
  const sel = rows.find((r) => r.area === pick)!;
  const reached = rated.filter((r) => r.yearAgo && r.latest!.now >= r.yearAgo.hope).length, judged = rated.filter((r) => r.yearAgo).length;
  return (
    <div className="ot">
      <dl className="ot-facts">
        <div><dt>First check-in</dt><dd>{fmtDate(since)}</dd></div>
        <div><dt>Latest</dt><dd>{fmtDate(last)}</dd></div>
        <div><dt>Areas up since then</dt><dd>{withPast.filter((r) => r.latest!.now > r.first!.now).length} of {withPast.length || rated.length}</dd></div>
        <div><dt>Hopes reached from a year ago</dt><dd>{judged ? `${reached} of ${judged}` : 'In a year'}</dd></div>
      </dl>
      <div className="ot-scroll">
        <table className="ot-tbl">
          <thead><tr><th>Area</th><th className="num">First</th><th className="num">Now</th><th className="num">Change</th><th>Trend</th><th>Hoped for a year ago</th></tr></thead>
          <tbody>{rows.map((r) => {
            const d = r.latest && r.first ? r.latest.now - r.first.now : 0;
            return (
              <tr key={r.area} className={pick === r.area ? 'on' : ''}>
                <th scope="row"><button className="link" onClick={() => setPick(r.area)} aria-pressed={pick === r.area}>{r.area}</button></th>
                <td className="num">{r.first ? r.first.now : '–'}</td>
                <td className="num"><b>{r.latest ? r.latest.now : '–'}</b></td>
                <td className={`num ot-d ${d > 0 ? 'up' : d < 0 ? 'down' : ''}`}>{r.points.length > 1 ? (d > 0 ? `+${d}` : d < 0 ? `${d}` : 'same') : ''}</td>
                <td><Spark points={r.points} /></td>
                <td>{r.yearAgo ? (r.latest!.now >= r.yearAgo.hope ? <span className="ot-yes">Reached {r.yearAgo.hope}</span> : <span className="ot-no">Hoped {r.yearAgo.hope}, {r.yearAgo.hope - r.latest!.now} to go</span>) : <span className="muted small">{r.latest ? `Hoping for ${r.latest.hope} by ${month(new Date(Date.parse(r.latest.day) + 365 * DAY).toISOString().slice(0, 10))}` : ''}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {sel.points.length > 1 ? (
        <LineChart title={`${sel.area} over time`} yMax={10} labels={sel.points.map((p) => month(p.day))} total={`${sel.latest!.now} today`}
          series={[{ name: 'Today, as rated then', values: sel.points.map((p) => p.now), area: true }, { name: 'Hoped for in a year', values: sel.points.map((p) => p.hope) }]} />
      ) : <p className="muted small">{sel.area}: one check-in so far. The line appears from the second.</p>}
    </div>
  );
}
