import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import type { AccessPreview, Pipeline, PipelineDeal } from '../../data/types';

const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });

export default function HubSpot() {
  const [n, setN] = useState(0);
  const [pid, setPid] = useState<string>();
  const pipe = useLoad(() => api.pipeline(pid), [n, pid]);
  const log = useLoad(() => api.outbox(), [n]);

  return (
    <>
      <PageHead label="Advisor console" title="Pipeline">
        Live from HubSpot, read-only. Click a name for everything HubSpot holds about it. Every Entruvant team member sees every pipeline. The Family Journey pipeline also follows the portal: stages move there when an advisor moves a family.
      </PageHead>
      {pipe.data ? <Board p={pipe.data} onRefresh={() => setN(n + 1)} onPick={setPid} /> : <Loading error={pipe.error} />}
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

const CLOSED = /closed|lost|won|paused/i;

function Board({ p, onRefresh, onPick }: { p: Pipeline; onRefresh: () => void; onPick: (id: string) => void }) {
  const closedIds = new Set(p.stages.filter((s) => CLOSED.test(s.label)).map((s) => s.id));
  const open = p.deals.filter((d) => !closedIds.has(d.stageId));
  const total = open.reduce((a, d) => a + (d.amount ?? 0), 0);
  return (
    <>
      <section className="card">
        <div className="row" style={{ flexWrap: 'wrap', gap: 24 }}>
          {p.pipelines.length > 1 && (
            <label className="small">Pipeline{' '}
              <select value={p.pipelineId} onChange={(e) => onPick(e.target.value)}>
                {p.pipelines.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.count})</option>)}
              </select>
            </label>
          )}
          <span><b style={{ fontSize: 28 }}>{open.length}</b> open deals</span>
          {total > 0 && <span><b style={{ fontSize: 28 }}>{money(total)}</b> in open deals</span>}
          <span className="muted small" style={{ marginLeft: 'auto' }}>From HubSpot at {new Date(p.fetchedAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}</span>
          <button className="btn ghost" onClick={onRefresh}>Refresh</button>
          <a className="btn ghost" href={`https://app.hubspot.com/contacts/52372476/objects/0-3/views/all/board?pipeline=${p.pipelineId}`} target="_blank" rel="noreferrer">Open HubSpot</a>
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
                    <Link to={`/advisor/hubspot/${d.id}`}><b>{d.name.replace(/: journey$/, '')}</b></Link>
                    <p className="small muted" style={{ margin: '2px 0' }}>
                      {d.owner && <>{d.owner} · </>}{d.amount ? money(d.amount) + ' · ' : ''}updated {fmtDate(d.updated)} · <a href={d.url} target="_blank" rel="noreferrer">HubSpot ↗</a>
                    </p>
                    {d.familyId ? <Link className="small" to={`/advisor/families/${d.familyId}`}>Open in portal</Link> : <SendAccess deal={d} onDone={onRefresh} />}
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

/** Switched off until the team agrees who may invite from the pipeline. The server refuses too. */
const SEND_ACCESS_ON = false;

/** Create the family from this deal and email its contact an invitation, after a confirmation. */
function SendAccess({ deal, onDone }: { deal: PipelineDeal; onDone: () => void }) {
  const [p, setP] = useState<AccessPreview>();
  const [contact, setContact] = useState('');
  const [family, setFamily] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function open() {
    setBusy(true); setErr('');
    try {
      const x = await api.accessPreview(deal.id);
      setP(x); setFamily(x.familyName);
      setContact(x.contacts.find((c) => c.email && !c.hasAccount)?.id ?? '');
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function send() {
    setBusy(true); setErr('');
    try {
      const r = await api.sendAccess(deal.id, contact, family);
      setMsg(r.emailed ? `Invitation emailed to ${r.email}.` : `Created. Email not sent: give ${r.email} the code ${r.code}.`);
      setP(undefined);
      setTimeout(onDone, 2500);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  if (!SEND_ACCESS_ON) return (
    <span title="Live, but switched off for now. Nobody can send access from here yet." style={{ cursor: 'not-allowed', display: 'inline-block' }}>
      <button className="btn ghost" style={{ padding: '4px 10px', fontSize: 13, opacity: 0.35, pointerEvents: 'none' }} disabled aria-disabled="true">Send access</button>
      <span className="small muted" style={{ marginLeft: 6 }}>Live · offline</span>
    </span>
  );
  if (msg) return <p className="small" role="status">{msg}</p>;
  if (!p) return (
    <>
      <button className="btn ghost" style={{ padding: '4px 10px', fontSize: 13 }} onClick={open} disabled={busy}>{busy ? 'Checking…' : 'Send access'}</button>
      {err && <p className="err small" role="alert">{err}</p>}
    </>
  );
  const chosen = p.contacts.find((c) => c.id === contact);
  return (
    <div className="small" style={{ background: 'var(--cream, #F7F2EA)', padding: 8, borderRadius: 6, marginTop: 4 }}>
      {p.contacts.length === 0 ? <p>No contact on this deal. Add one with an email in HubSpot first.</p> : (
        <>
          <p style={{ margin: '0 0 4px' }}><b>Invite</b></p>
          {p.contacts.map((c) => (
            <label key={c.id} style={{ display: 'block' }}>
              <input type="radio" name={`c-${deal.id}`} value={c.id} checked={contact === c.id} disabled={!c.email || c.hasAccount} onChange={() => setContact(c.id)} />{' '}
              {c.name}{c.email ? ` (${c.email})` : ' (no email)'}{c.hasAccount && ' · already has an account'}
            </label>
          ))}
          <label style={{ display: 'block', marginTop: 6 }}>Family name in the portal
            <input value={family} onChange={(e) => setFamily(e.target.value)} style={{ width: '100%' }} />
          </label>
          <p className="muted" style={{ margin: '6px 0' }}>You become their advisor. The email comes from you, and the sales deal stays where it is.</p>
          <button className="btn" onClick={send} disabled={busy || !chosen || !family.trim()}>{busy ? 'Sending…' : `Email ${chosen?.name.split(' ')[0] ?? ''} their invitation`}</button>{' '}
        </>
      )}
      <button className="link" onClick={() => setP(undefined)}>Cancel</button>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
