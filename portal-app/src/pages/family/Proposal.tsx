import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import type { Proposal as P, Stage } from '../../data/types';
import { STAGES } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { money } from '../../finance';

// A proposal sent to you by name: what each stage involves, the fee, and the terms. Only you and the others it was sent to can read it.

const stageName = (s: Stage) => STAGES.find((x) => x.id === s)?.name ?? s;
const hoursText = (h: number, perYear: boolean) => (h > 0 ? `${h.toLocaleString('en-GB')} ${h === 1 ? 'hour' : 'hours'}${perYear ? ' a year' : ''}` : '');

export default function Proposal() {
  const { data, error, reload } = useLoad(() => api.myProposals(), []);
  if (!data) return <Loading error={error} />;
  const [current, ...earlier] = data;
  return (
    <div className="fp">
      <PageHead label="Your journey" title="Your proposal">
        What we propose for your family, stage by stage. Only you and the others it was sent to can read it.
      </PageHead>
      {!current ? <p className="muted">There is no proposal for you to read. Your advisor will let you know when there is.</p> : <Letter p={current} onDone={reload} />}
      {earlier.length > 0 && (
        <section className="card fp-earlier">
          <h2>Earlier proposals</h2>
          <ul>{earlier.map((p) => <li key={p.id}>{p.title} · {fmtDate(p.sentAt?.slice(0, 10))} · {p.status === 'accepted' ? 'Accepted' : p.status === 'declined' ? 'Declined' : 'Replaced'}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Letter({ p, onDone }: { p: P; onDone: () => void }) {
  const [mode, setMode] = useState<'read' | 'accept' | 'decline'>('read');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const stages = STAGES.map((s) => s.id).filter((s) => p.lines.some((l) => l.stage === s));
  const sub = p.lines.reduce((n, l) => n + (l.total ?? 0), 0);
  const expired = !!p.validUntil && p.validUntil < new Date().toISOString().slice(0, 10);
  const decide = async (accept: boolean) => {
    setBusy(true); setErr('');
    try { await api.decideProposal(p.id, accept, reason); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <article className="card fp-letter">
      <header className="fp-top">
        <p className="lbl">Proposal{p.version > 1 ? `, version ${p.version}` : ''}</p>
        <h2 className="fp-title">{p.title}</h2>
        <p className="muted small">From {p.sentByName ?? 'your advisor'}{p.sentAt ? `, ${fmtDate(p.sentAt.slice(0, 10))}` : ''}{p.validUntil ? ` · open until ${fmtDate(p.validUntil)}` : ''}</p>
      </header>
      {p.intro && <div className="fp-intro">{p.intro.split(/\n+/).map((x, i) => <p key={i}>{x}</p>)}</div>}

      {stages.map((s) => (
        <section key={s} className="fp-stage">
          <h3>{stageName(s)}</h3>
          <table className="grid fp-tbl">
            <tbody>{p.lines.filter((l) => l.stage === s).map((l, i) => (
              <tr key={i}>
                <td>{l.item}{l.note && <span className="muted small"> · {l.note}</span>}<span className="muted small fp-h">{[hoursText(l.hours, l.perYear), l.billing === 'tm' ? `${money(l.rate, p.currency, true)} an hour` : l.billing === 'nonbillable' ? 'included' : ''].filter(Boolean).join(' · ')}</span></td>
                <td className="num">{l.billing === 'nonbillable' ? 'Included' : money(l.total ?? 0, p.currency)}</td>
              </tr>))}</tbody>
          </table>
        </section>
      ))}

      <table className="grid fp-tbl fp-sum">
        <tbody>
          {p.discountPct > 0 && <><tr><td>Before your discount</td><td className="num">{money(sub, p.currency)}</td></tr><tr><td>Your discount, {p.discountPct}%</td><td className="num">−{money(sub - p.total, p.currency)}</td></tr></>}
          <tr className="fp-total"><td>Total, before any sales tax</td><td className="num">{money(p.total, p.currency)}</td></tr>
        </tbody>
      </table>
      {p.terms && <div className="fp-terms"><h3>Terms</h3>{p.terms.split(/\n+/).map((x, i) => <p key={i} className="small">{x}</p>)}</div>}

      {p.status === 'accepted' && <p className="note-ok">Accepted by {p.decidedName} on {fmtDate(p.decidedAt?.slice(0, 10))}. Your plan is in <Link to="/family/journey">My journey</Link>.</p>}
      {p.status === 'declined' && <p className="muted">Declined by {p.decidedName} on {fmtDate(p.decidedAt?.slice(0, 10))}.</p>}
      {p.status === 'sent' && (expired ? <p className="muted">This proposal has expired. Ask your advisor for a new one.</p> : (
        <div className="fp-act">
          {mode === 'read' && (
            <div className="cal-btns">
              <button className="btn" onClick={() => setMode('accept')}>Accept</button>
              <button className="btn secondary" onClick={() => setMode('decline')}>Decline</button>
              <Link className="btn secondary" to="/family/messages">Ask a question</Link>
            </div>
          )}
          {mode === 'accept' && (
            <div className="stack">
              <p>By accepting, you agree to the stages, fees and terms above on behalf of your family. Your advisor is told straight away and your plan is set up.</p>
              <div className="cal-btns"><BusyButton busy={busy} onClick={() => decide(true)}>Accept the proposal</BusyButton><button className="btn secondary" onClick={() => setMode('read')}>Back</button></div>
            </div>
          )}
          {mode === 'decline' && (
            <div className="stack">
              <label>Would you tell us why? (optional, read only by the team)<textarea rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
              <div className="cal-btns"><BusyButton busy={busy} className="btn secondary" onClick={() => decide(false)}>Decline the proposal</BusyButton><button className="btn secondary" onClick={() => setMode('read')}>Back</button></div>
            </div>
          )}
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      ))}
    </article>
  );
}
