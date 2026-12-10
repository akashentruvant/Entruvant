import { useState, type FormEvent } from 'react';
import { api } from '../../data';
import type { Specialist, SpecialistArea } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AREA, REQ_STATUS, checkedLabel } from '../../ui/specialists';

/** D5 "Trusted partners": firms Entruvant has met and checked. Asking for an introduction goes to our operations team. */
export default function Specialists() {
  const { data, error, reload } = useLoad(async () => ({ firms: await api.specialists(), mine: await api.specialistRequests() }), []);
  const [area, setArea] = useState<SpecialistArea | 'all'>('all');
  const [asking, setAsking] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  const areas = [...new Set(data.firms.map((f) => f.area))];
  const shown = data.firms.filter((f) => area === 'all' || f.area === area);
  const open = new Set(data.mine.filter((r) => r.status === 'requested').map((r) => r.specialistId));
  return (
    <>
      <PageHead label="Trusted partners" title="Specialists we know and trust">
        Firms we have met and checked, and what families most often ask them for. Ask us for an introduction and we make it personally. We tell you before you ask if we have any commercial relationship with a firm, and nothing about your journey is passed on unless you say so.
      </PageHead>
      {data.mine.length > 0 && (
        <section className="card sp-mine">
          <p className="lbl">Your introductions</p>
          {data.mine.map((r) => (
            <div key={r.id} className="row">
              <span style={{ flex: 1 }}><b>{r.specialistName}</b> <span className="muted small">asked {fmtDate(r.createdAt)}</span>
                {r.opsNote && r.status !== 'requested' && <><br /><span className="small">{r.opsNote}</span></>}</span>
              <span className={`tv-pill sp-${r.status}`}>{REQ_STATUS[r.status].family}</span>
            </div>
          ))}
        </section>
      )}
      {areas.length > 1 && (
        <div className="sp-areas" role="group" aria-label="Area">
          <button className={area === 'all' ? 'on' : ''} onClick={() => setArea('all')}>All</button>
          {areas.map((a) => <button key={a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{AREA[a]}</button>)}
        </div>
      )}
      {data.firms.length === 0 ? <p className="muted">Our list of trusted partners is being prepared. Message your advisor if you need someone now.</p> : (
        <div className="sp-grid">
          {shown.map((f) => (
            <section key={f.id} className="card sp-card">
              <p className="lbl">{AREA[f.area]}</p>
              <h3 style={{ margin: 0 }}>{f.name}</h3>
              {f.location && <p className="muted small" style={{ margin: 0 }}>{f.location}</p>}
              {f.summary && <p style={{ margin: 0 }}>{f.summary}</p>}
              {f.askedFor.length > 0 && <div><p className="sp-sub">Often asked for</p><ul className="sp-list">{f.askedFor.map((a) => <li key={a}>{a}</li>)}</ul></div>}
              {f.commercial ? <p className="sp-disc"><b>Our relationship:</b> {f.commercial}</p> : <p className="muted small" style={{ margin: 0 }}>Entruvant has no commercial relationship with this firm.</p>}
              <p className="muted small" style={{ margin: 0 }}>{checkedLabel(f.checkedOn)}</p>
              {asking === f.id ? <Ask firm={f} onCancel={() => setAsking(null)} onDone={() => { setAsking(null); reload(); }} />
                : open.has(f.id) ? <p className="small"><b>You have asked for this introduction.</b> We will be in touch.</p>
                : <button className="btn ghost" onClick={() => setAsking(f.id)}>Ask for an introduction</button>}
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function Ask({ firm, onDone, onCancel }: { firm: Specialist; onDone: () => void; onCancel: () => void }) {
  const [need, setNeed] = useState('');
  const [share, setShare] = useState(false);
  const [read, setRead] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await api.requestSpecialist(firm.id, need, share, read ? firm.commercial ?? '' : ''); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <form className="sp-ask" onSubmit={send}>
      <label>What would you like help with?
        <textarea rows={3} required maxLength={1000} value={need} onChange={(e) => setNeed(e.target.value)} placeholder="A sentence or two is enough." />
      </label>
      {firm.commercial && (
        <label className="chk"><input type="checkbox" checked={read} required onChange={(e) => setRead(e.target.checked)} /> I have read how Entruvant works with {firm.name}.</label>
      )}
      <label className="chk"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> {firm.name} may be told where our family is in its journey with Entruvant.</label>
      <p className="muted small" style={{ margin: 0 }}>Our operations team and your advisor see this request. The rest of your family does not.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="qrow" style={{ justifyContent: 'flex-start' }}>
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Ask for the introduction'}</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
