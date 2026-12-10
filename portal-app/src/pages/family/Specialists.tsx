import { useState, type FormEvent } from 'react';
import { api } from '../../data';
import { Link } from 'react-router-dom';
import type { Specialist } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AREA, AREA_GROUP, AREA_GROUPS, REQ_STATUS, checkedLabel } from '../../ui/specialists';

/** D5 "Trusted partners": firms Entruvant has met and checked. Asking for an introduction goes to our operations team. */
export default function Specialists() {
  const { data, error, reload } = useLoad(async () => ({ firms: await api.specialists(), mine: await api.specialistRequests() }), []);
  const [area, setArea] = useState<string>('all');
  const [asking, setAsking] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  // Filter by group (seven), not by each of the thirty areas.
  const areas = AREA_GROUPS.map((g) => g.group).filter((g) => data.firms.some((f) => AREA_GROUP[f.area] === g));
  const shown = data.firms.filter((f) => area === 'all' || AREA_GROUP[f.area] === area);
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
        <div className="sp-areas" role="group" aria-label="Kind of help">
          <button className={area === 'all' ? 'on' : ''} onClick={() => setArea('all')}>All</button>
          {areas.map((a) => <button key={a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{a}</button>)}
        </div>
      )}
      {data.firms.length === 0 ? <ComingSoon /> : (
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
                : <button className="btn secondary" onClick={() => setAsking(f.id)}>Ask for an introduction</button>}
            </section>
          ))}
        </div>
      )}

      <details className="card sp-cover">
        <summary><span className="lbl">Everything we can help you find</span><small className="muted">{AREA_GROUPS.reduce((n, g) => n + g.areas.length, 0) - 1} areas</small></summary>
        <p className="muted small" style={{ margin: 0 }}>If you need someone in an area with no firm listed yet, ask your advisor. We introduce only people we have met and checked, and we tell you first about any commercial relationship.</p>
        <div className="sp-groups">
          {AREA_GROUPS.filter((g) => g.group !== 'Other').map((g) => (
            <div key={g.group}>
              <p className="sp-sub">{g.group}</p>
              <ul className="sp-glist">{g.areas.map(([k, l, h]) => <li key={k}><b>{l}</b><span>{h}</span></li>)}</ul>
            </div>
          ))}
        </div>
        <Link className="btn secondary" to="/family/messages">Ask your advisor</Link>
      </details>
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

/** Before the first firms are added: what the page will hold, how firms are chosen, and help in the meantime. */
function ComingSoon() {
  return (
    <div className="stack sp-soon">
      <section className="sp-hero">
        <p className="lbl">Coming soon</p>
        <h2>We are welcoming our first trusted partners</h2>
        <p>Over the coming weeks we will add the specialists we have met, checked and would send our own families to. Each comes with what families most often ask them for, and any relationship we have with them, stated plainly.</p>
        <Link className="btn secondary" to="/family/messages">Need someone now? Ask your advisor</Link>
      </section>

      <div className="sp-steps">
        <div><span>1</span><h3>Met in person</h3><p>We meet every firm and the people who would look after you, not just the website.</p></div>
        <div><span>2</span><h3>Checked</h3><p>Regulation, references from families we know, and how they handle discretion.</p></div>
        <div><span>3</span><h3>Open about money</h3><p>If we have any commercial relationship with a firm, you see it before you ask.</p></div>
        <div><span>4</span><h3>Your say</h3><p>Nothing about your family is passed on until you ask for an introduction.</p></div>
      </div>

      <section className="card">
        <p className="lbl">What you will find here</p>
        <div className="sp-soon-grid">
          {AREA_GROUPS.map((g) => (
            <div key={g.group}>
              <h3>{g.group}</h3>
              <ul className="sp-list">{g.areas.slice(0, 4).map(([k, label]) => <li key={k}>{label}</li>)}{g.areas.length > 4 && <li className="muted">and {g.areas.length - 4} more</li>}</ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
