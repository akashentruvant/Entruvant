import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DealBody } from './Deal';
import { Peek, Seg, useListKeys } from '../../ui/lin';
import { Face } from '../../ui/people';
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
    <div className="rm pk">
      <PageHead label="Families" title="Pipeline">Every deal, live from HubSpot. Read-only here: change a deal in HubSpot and it shows on refresh.</PageHead>
      {pipe.data ? <Board p={pipe.data} onRefresh={() => setN(n + 1)} onPick={setPid} /> : <Loading error={pipe.error} />}
      <details className="pk-log">
        <summary><span>Sync log</span><small className="muted">What the portal sent to HubSpot</small></summary>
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
                    <td><span className={'pill ' + (e.status === 'sent' ? 'p-done' : 'p-next')}>{e.status === 'pending' ? 'Waiting' : e.status === 'sent' ? 'Sent' : 'Failed'}</span></td>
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

const STALE_DAYS = 14;
const daysSince = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
const since = (iso: string) => { const d = daysSince(iso); return d === 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : fmtDate(iso); };
const dealName = (d: PipelineDeal) => d.name.replace(/: journey$/, '');

function Board({ p, onRefresh, onPick }: { p: Pipeline; onRefresh: () => void; onPick: (id: string) => void }) {
  const [view, setView] = useState<'board' | 'list'>(() => (localStorage.getItem('pipe_view') as 'board' | 'list') || 'board');
  const [hideClosed, setHideClosed] = useState(true);
  const [find, setFind] = useState('');
  const [peek, setPeek] = useState<string | null>(null);
  const closedIds = new Set(p.stages.filter((s) => CLOSED.test(s.label)).map((s) => s.id));
  const open = p.deals.filter((d) => !closedIds.has(d.stageId));
  const total = open.reduce((a, d) => a + (d.amount ?? 0), 0);
  const stale = open.filter((d) => daysSince(d.updated) >= STALE_DAYS).length;
  const inPortal = open.filter((d) => d.familyId).length;
  const q = find.trim().toLowerCase();
  const stages = p.stages.filter((s) => !hideClosed || !closedIds.has(s.id));
  const groups = stages.map((s) => ({ s, deals: p.deals.filter((d) => d.stageId === s.id && (!q || d.name.toLowerCase().includes(q) || (d.owner ?? '').toLowerCase().includes(q))) }));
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
  const jump = (sid: string) => document.getElementById(`pk-${sid}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  const openStages = p.stages.filter((s) => !closedIds.has(s.id));
  const most = Math.max(1, ...openStages.map((s) => p.deals.filter((d) => d.stageId === s.id).length));

  return (
    <>
      <div className="pk-kpis">
        <div className="pk-kpi"><b>{open.length}</b><span>open deal{open.length === 1 ? '' : 's'}</span></div>
        {total > 0 && <div className="pk-kpi"><b>{money(total)}</b><span>open value</span></div>}
        <div className="pk-kpi"><b>{inPortal}</b><span>already in the portal</span></div>
        <div className={`pk-kpi${stale ? ' warn' : ''}`}><b>{stale}</b><span>not moved in {STALE_DAYS} days</span></div>
      </div>

      <div className="pk-funnel" role="list" aria-label="Open deals by stage">
        {openStages.map((s) => {
          const c = p.deals.filter((d) => d.stageId === s.id).length;
          return (
            <button key={s.id} role="listitem" className={`pk-step${c ? '' : ' none'}`} onClick={() => { if (view !== 'board') setV('board'); setTimeout(() => jump(s.id), 30); }}
              title={`${s.label}: ${c} deal${c === 1 ? '' : 's'}`}>
              <span className="pk-step-bar"><i style={{ height: `${Math.round((c / most) * 100)}%` }} /></span>
              <b>{c}</b><span>{s.label}</span>
            </button>
          );
        })}
      </div>

      <div className="pk-bar">
        <Seg label="View" value={view} onChange={setV} options={[['board', 'Board'], ['list', 'List']]} />
        {p.pipelines.length > 1 && (
          <select className="lx-select" value={p.pipelineId} onChange={(e) => onPick(e.target.value)} aria-label="Pipeline">
            {p.pipelines.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.count})</option>)}
          </select>
        )}
        <label className="pk-find"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a family" aria-label="Find a family" /></label>
        <button type="button" className={`pk-chip${hideClosed ? ' on' : ''}`} aria-pressed={hideClosed} onClick={() => setHideClosed(!hideClosed)}>Hide closed</button>
        <span className="pk-right">
          <span className="small muted">Updated {new Date(p.fetchedAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}</span>
          <button className="btn quiet icon sm" onClick={onRefresh} aria-label="Refresh from HubSpot" title="Refresh from HubSpot">
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2.5V5h-2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <a className="btn secondary sm" href={`https://app.hubspot.com/contacts/52372476/objects/0-3/views/all/board?pipeline=${p.pipelineId}`} target="_blank" rel="noreferrer">Open in HubSpot ↗</a>
        </span>
      </div>

      {view === 'board' ? (
        <div className="pk-board">
          {groups.map(({ s, deals }, gi) => {
            const value = deals.reduce((a, d) => a + (d.amount ?? 0), 0);
            if (deals.length === 0) return (
              <section key={s.id} id={`pk-${s.id}`} className="pk-col empty" aria-label={`${s.label}: no deals`}>
                <span className="pk-col-v">{s.label}</span><span className="pk-n">0</span>
              </section>
            );
            return (
              <section key={s.id} id={`pk-${s.id}`} className="pk-col" style={{ ['--pk-step' as string]: String(gi / Math.max(1, groups.length - 1)) }}>
                <header>
                  <b>{s.label}</b><span className="pk-n">{deals.length}</span>
                  {value > 0 && <span className="pk-val">{money(value)}</span>}
                </header>
                {deals.map((d) => {
                  const i = flat.indexOf(d);
                  const old = daysSince(d.updated) >= STALE_DAYS && !closedIds.has(d.stageId);
                  return (
                    <a key={d.id} href={`/advisor/hubspot/${d.id}`} onClick={pick(d.id)} className={`pk-card${i === cursor ? ' cur' : ''}${peek === d.id ? ' sel' : ''}`}>
                      <span className="pk-card-top">
                        <span className="pk-name">{dealName(d)}</span>
                        {d.owner && <Face name={d.owner} size={24} />}
                      </span>
                      {d.amount ? <span className="pk-amt">{money(d.amount)}</span> : null}
                      <span className="pk-card-foot">
                        {d.familyId && <span className="pk-tag">In portal</span>}
                        {old && <span className="pk-tag warn">Quiet {daysSince(d.updated)} days</span>}
                        <span className="pk-when">Updated {since(d.updated)}</span>
                      </span>
                    </a>
                  );
                })}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="pk-table" role="table" aria-label="Deals">
          <div className="pk-tr pk-th" role="row"><span role="columnheader">Family</span><span role="columnheader">Stage</span><span role="columnheader">Owner</span><span role="columnheader" className="r">Value</span><span role="columnheader" className="r">Updated</span></div>
          {flat.length === 0 && <p className="muted pk-none">No deals match.</p>}
          {flat.map((d, i) => {
            const old = daysSince(d.updated) >= STALE_DAYS && !closedIds.has(d.stageId);
            return (
              <a key={d.id} role="row" href={`/advisor/hubspot/${d.id}`} onClick={pick(d.id)} onMouseMove={() => i !== cursor && setCursor(i)}
                className={`pk-tr${i === cursor ? ' cur' : ''}${peek === d.id ? ' sel' : ''}`}>
                <span role="cell" className="pk-name">{dealName(d)}{d.familyId && <span className="pk-tag">In portal</span>}</span>
                <span role="cell"><span className="pk-stage">{p.stages.find((x) => x.id === d.stageId)?.label}</span></span>
                <span role="cell" className="pk-own">{d.owner ? <><Face name={d.owner} size={22} />{d.owner}</> : <span className="muted">–</span>}</span>
                <span role="cell" className="r pk-amt">{d.amount ? money(d.amount) : <span className="muted">–</span>}</span>
                <span role="cell" className={`r small${old ? ' pk-old' : ' muted'}`}>{since(d.updated)}</span>
              </a>
            );
          })}
        </div>
      )}
      {!p.ownersShown && <p className="small muted">Deal owners are hidden: the portal’s HubSpot key does not have permission to read owner names.</p>}
      <p className="pk-keys small muted" aria-hidden="true"><kbd>j</kbd><kbd>k</kbd> move · <kbd>↵</kbd> open · <kbd>esc</kbd> close</p>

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
