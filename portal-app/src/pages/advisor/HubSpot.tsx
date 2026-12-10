import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DealBody } from './Deal';
import { Peek, Seg, Toolbar, useListKeys } from '../../ui/lin';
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
    <div className="rm">
      <PageHead label="Families" title="Pipeline">Read-only, live from HubSpot.</PageHead>
      {pipe.data ? <Board p={pipe.data} onRefresh={() => setN(n + 1)} onPick={setPid} /> : <Loading error={pipe.error} />}
      <details className="card">
        <summary className="lbl" style={{ cursor: 'pointer' }}>Sent from the portal to HubSpot</summary>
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
      </details>
    </div>
  );
}

const CLOSED = /closed|lost|won|paused/i;

function Board({ p, onRefresh, onPick }: { p: Pipeline; onRefresh: () => void; onPick: (id: string) => void }) {
  const [view, setView] = useState<'board' | 'list'>(() => (localStorage.getItem('pipe_view') as 'board' | 'list') || 'board');
  const [hideClosed, setHideClosed] = useState(true);
  const [peek, setPeek] = useState<string | null>(null);
  const closedIds = new Set(p.stages.filter((s) => CLOSED.test(s.label)).map((s) => s.id));
  const open = p.deals.filter((d) => !closedIds.has(d.stageId));
  const total = open.reduce((a, d) => a + (d.amount ?? 0), 0);
  const stages = p.stages.filter((s) => !hideClosed || !closedIds.has(s.id));
  const groups = stages.map((s) => ({ s, deals: p.deals.filter((d) => d.stageId === s.id) }));
  const flat = groups.flatMap((g) => g.deals);
  const [cursor, setCursor] = useListKeys(flat.length, (i) => flat[i] && setPeek(flat[i].id), {
    onEscape: () => setPeek(null), onMove: (i) => peek && flat[i] && setPeek(flat[i].id),
  });
  const pick = (id: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey) return; // let a new tab open the full page
    e.preventDefault();
    setCursor(flat.findIndex((d) => d.id === id));
    setPeek(id);
  };
  const setV = (v: 'board' | 'list') => { setView(v); localStorage.setItem('pipe_view', v); };
  const current = p.deals.find((d) => d.id === peek);

  return (
    <>
      <Toolbar>
        <Seg label="View" value={view} onChange={setV} options={[['board', 'Board'], ['list', 'List']]} />
        {p.pipelines.length > 1 && (
          <select className="lx-select" value={p.pipelineId} onChange={(e) => onPick(e.target.value)} aria-label="Pipeline">
            {p.pipelines.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.count})</option>)}
          </select>
        )}
        <label className="lx-toggle"><input type="checkbox" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} /> Hide closed</label>
        <span className="lx-stat"><b>{open.length}</b>&nbsp;open</span>
        {total > 0 && <span className="lx-stat"><b>{money(total)}</b>&nbsp;open value</span>}
        <span className="small muted">Live from HubSpot {new Date(p.fetchedAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}</span>
        <button className="btn secondary sm" onClick={onRefresh}>Refresh</button>
        <a className="btn secondary sm" href={`https://app.hubspot.com/contacts/52372476/objects/0-3/views/all/board?pipeline=${p.pipelineId}`} target="_blank" rel="noreferrer">HubSpot ↗</a>
      </Toolbar>

      {view === 'board' ? (
        <div className="rm-board lx-pipe" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(220px, 1fr))` }}>
          {groups.map(({ s, deals }) => (
            <section key={s.id} className="rm-col">
              <header><b>{s.label}</b><span className="rm-count">{deals.length}</span></header>
              {deals.map((d) => {
                const i = flat.indexOf(d);
                return (
                  <a key={d.id} href={`/advisor/hubspot/${d.id}`} onClick={pick(d.id)} className={`rm-card ${i === cursor ? 'cur' : ''} ${peek === d.id ? 'sel' : ''}`}>
                    <span className="rm-title">{d.name.replace(/: journey$/, '')}</span>
                    <span className="rm-meta">
                      {d.amount ? <span className="lx-stat">{money(d.amount)}</span> : null}
                      {d.familyId && <span className="rm-tag t-family">In portal</span>}
                      <span className="rm-date">{fmtDate(d.updated)}</span>
                    </span>
                  </a>
                );
              })}
              {deals.length === 0 && <p className="rm-empty">No deals.</p>}
            </section>
          ))}
        </div>
      ) : (
        <div className="rm-list">
          {groups.filter((g) => g.deals.length).map(({ s, deals }) => (
            <section key={s.id} className="rm-group">
              <header><b>{s.label}</b><span className="rm-count">{deals.length}</span>
                {deals.some((d) => d.amount) && <span className="rm-sub">{money(deals.reduce((a, d) => a + (d.amount ?? 0), 0))}</span>}</header>
              {deals.map((d) => {
                const i = flat.indexOf(d);
                return (
                  <a key={d.id} data-i={i} href={`/advisor/hubspot/${d.id}`} onClick={pick(d.id)} onMouseMove={() => i !== cursor && setCursor(i)}
                    className={`rm-row ${i === cursor ? 'cur' : ''} ${peek === d.id ? 'sel' : ''}`}>
                    <span className="rm-title">{d.name.replace(/: journey$/, '')}</span>
                    <span className="rm-meta">
                      {d.familyId && <span className="rm-tag t-family">In portal</span>}
                      {d.owner && <span className="small muted">{d.owner}</span>}
                      {d.amount ? <span className="lx-stat">{money(d.amount)}</span> : null}
                      <span className="rm-date">{fmtDate(d.updated)}</span>
                    </span>
                  </a>
                );
              })}
            </section>
          ))}
        </div>
      )}
      {!p.ownersShown && <p className="small muted">Deal owners are hidden: the portal’s HubSpot key does not have permission to read owner names.</p>}

      {current && (
        <Peek label={`Deal · ${p.stages.find((s) => s.id === current.stageId)?.label ?? ''}`} onClose={() => setPeek(null)} wide>
          <div className="lx-actions">
            <Link className="btn secondary sm" to={`/advisor/hubspot/${current.id}`}>Open full page</Link>
            <a className="btn secondary sm" href={current.url} target="_blank" rel="noreferrer">HubSpot ↗</a>
            {current.familyId ? <Link className="btn sm" to={`/advisor/families/${current.familyId}`}>Open family</Link> : <SendAccess deal={current} onDone={onRefresh} />}
          </div>
          <DealBody dealId={current.id} />
        </Peek>
      )}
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
      <button className="btn secondary" style={{ padding: '4px 10px', fontSize: 13, opacity: 0.35, pointerEvents: 'none' }} disabled aria-disabled="true">Send access</button>
      <span className="small muted" style={{ marginLeft: 6 }}>Live · offline</span>
    </span>
  );
  if (msg) return <p className="small" role="status">{msg}</p>;
  if (!p) return (
    <>
      <button className="btn secondary" style={{ padding: '4px 10px', fontSize: 13 }} onClick={open} disabled={busy}>{busy ? 'Checking…' : 'Send access'}</button>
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
