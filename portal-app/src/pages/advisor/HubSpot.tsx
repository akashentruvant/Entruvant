import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import type { Pipeline } from '../../data/types';

const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

export default function HubSpot() {
  const [n, setN] = useState(0);
  const pipe = useLoad(() => api.pipeline(), [n]);
  const log = useLoad(() => api.outbox(), [n]);

  return (
    <>
      <PageHead label="Advisor console" title="Pipeline">
        The Family Journey pipeline, live from HubSpot. Every Entruvant team member sees the whole pipeline. Stages move here when an advisor moves a family in the portal.
      </PageHead>
      {pipe.data ? <Board p={pipe.data} onRefresh={() => setN(n + 1)} /> : <Loading error={pipe.error} />}
      <section className="card">
        <p className="lbl">Sent from the portal to HubSpot</p>
        <p className="small muted">Updates go out every five minutes: names, emails and journey stages only. Families named “TEST …” are never sent.</p>
        {!log.data ? <Loading error={log.error} /> : (
          <div className="scroll">
            <table className="grid">
              <thead><tr><th>When</th><th>Change</th><th>Details</th><th>Status</th></tr></thead>
              <tbody>
                {log.data.map((e) => (
                  <tr key={e.id}>
                    <td className="nowrap">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                    <td>{e.kind.replace('.', ': ').replace('_', ' ')}</td>
                    <td className="small">{Object.entries(e.payload).filter(([k]) => k !== 'family_id').map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
                    <td><span className={'pill ' + (e.status === 'sent' ? 'p-done' : e.status === 'failed' ? 'p-next' : 'p-next')}>{e.status === 'pending' ? 'Waiting' : e.status === 'sent' ? 'Sent' : 'Failed'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {log.data.length === 0 && <p className="muted">Nothing sent yet.</p>}
          </div>
        )}
      </section>
    </>
  );
}

function Board({ p, onRefresh }: { p: Pipeline; onRefresh: () => void }) {
  const open = p.deals.filter((d) => d.stageId !== p.stages[p.stages.length - 1]?.id);
  const total = open.reduce((a, d) => a + (d.amount ?? 0), 0);
  return (
    <>
      <section className="card">
        <div className="row" style={{ flexWrap: 'wrap', gap: 24 }}>
          <span><b style={{ fontSize: 28 }}>{open.length}</b> families in the journey</span>
          {total > 0 && <span><b style={{ fontSize: 28 }}>{money(total)}</b> in open deals</span>}
          <span className="muted small" style={{ marginLeft: 'auto' }}>From HubSpot at {new Date(p.fetchedAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}</span>
          <button className="btn ghost" onClick={onRefresh}>Refresh</button>
          <a className="btn ghost" href={`https://app.hubspot.com/`} target="_blank" rel="noreferrer">Open HubSpot</a>
        </div>
      </section>
      <div className="scroll">
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${p.stages.length}, minmax(170px, 1fr))`, gap: 12, marginBottom: 24 }}>
          {p.stages.map((s) => {
            const ds = p.deals.filter((d) => d.stageId === s.id);
            return (
              <section key={s.id} className="card" style={{ margin: 0, padding: 12, minHeight: 120 }}>
                <p className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{s.label}</span><span>{ds.length}</span></p>
                {ds.map((d) => (
                  <div key={d.id} style={{ borderTop: '1px solid var(--line, #E3DBCD)', padding: '8px 0' }}>
                    <a href={d.url} target="_blank" rel="noreferrer"><b>{d.name.replace(/: journey$/, '')}</b></a>
                    <p className="small muted" style={{ margin: '2px 0' }}>
                      {d.owner && <>{d.owner} · </>}{d.amount ? money(d.amount) + ' · ' : ''}updated {fmtDate(d.updated)}
                    </p>
                    {d.familyId ? <Link className="small" to={`/advisor/families/${d.familyId}`}>Open in portal</Link> : <span className="small muted">Not in the portal yet</span>}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      </div>
      {!p.ownersShown && <p className="small muted">Deal owners are hidden: the portal’s HubSpot key does not have permission to read owner names.</p>}
    </>
  );
}
