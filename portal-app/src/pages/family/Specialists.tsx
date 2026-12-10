import { useRef, useState, type FormEvent } from 'react';
import { api } from '../../data';
import { Link } from 'react-router-dom';
import type { Specialist, SpecialistArea } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AREA, AREA_GROUP, AREA_GROUPS, REQ_STATUS, checkedLabel } from '../../ui/specialists';

/** D5 "Trusted partners": firms Entruvant has met and checked. Asking for an introduction goes to our operations team.
 *  The page opens on a finder: search, six kinds of help, then the areas in one of them, each showing our firms or a way to ask us. */
export default function Specialists() {
  const { data, error, reload } = useLoad(async () => ({ firms: await api.specialists(), mine: await api.specialistRequests() }), []);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const [pick, setPick] = useState<SpecialistArea | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  if (!data) return <Loading error={error} />;
  const count = (a: SpecialistArea) => data.firms.filter((f) => f.area === a).length;
  const groups = AREA_GROUPS.filter((g) => g.group !== 'Other');
  const term = q.trim().toLowerCase();
  const found = term ? groups.flatMap((g) => g.areas.filter(([, l, h]) => `${l} ${h} ${g.group}`.toLowerCase().includes(term))) : [];
  const current = groups.find((g) => g.group === group);
  const choose = (a: SpecialistArea) => { setPick(a); requestAnimationFrame(() => list.current?.scrollIntoView({ block: 'start' })); };
  const shown = data.firms.filter((f) => (pick ? f.area === pick : group ? AREA_GROUP[f.area] === group : true));
  const open = new Set(data.mine.filter((r) => r.status === 'requested').map((r) => r.specialistId));
  const scope = pick ? AREA[pick] : group;

  const areaCard = ([k, l, h]: [SpecialistArea, string, string]) => {
    const n = count(k);
    return (
      <li key={k} className={`sp-area${pick === k ? ' on' : ''}`}>
        <b>{l}</b>
        <span>{h}</span>
        {n > 0
          ? <button type="button" className="btn secondary sm" onClick={() => choose(k)}>{n === 1 ? 'See our trusted firm' : `See our ${n} trusted firms`}</button>
          : <Link className="link" to={`/family/messages?ask=${encodeURIComponent(l)}`}>Ask us to find someone</Link>}
      </li>
    );
  };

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

      {data.firms.length === 0 && <ComingSoon />}

      <section className="card sp-centre" aria-labelledby="sp-find">
        <div className="sp-find">
          <div>
            <p className="lbl">Find the right help</p>
            <h2 id="sp-find">What do you need help with?</h2>
          </div>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPick(null); }} placeholder="For example: school, yacht, trusts, security"
            aria-label="Search the kinds of help" />
        </div>

        {term ? (
          found.length ? <ul className="sp-areas-grid" aria-label="Matching areas">{found.map(areaCard)}</ul>
            : <p className="muted">Nothing matches “{q.trim()}”. <Link to={`/family/messages?ask=${encodeURIComponent(q.trim())}`}>Ask your advisor</Link> and we will look for you.</p>
        ) : (
          <>
            <div className="sp-tiles" role="group" aria-label="Kinds of help">
              {groups.map((g) => {
                const firms = g.areas.reduce((n, [k]) => n + count(k), 0);
                const on = group === g.group;
                return (
                  <button key={g.group} type="button" className={`sp-tile${on ? ' on' : ''}`} aria-pressed={on}
                    onClick={() => { setGroup(on ? null : g.group); setPick(null); if (!on) requestAnimationFrame(() => document.querySelector('.sp-areas-grid')?.scrollIntoView({ block: 'nearest' })); }}>
                    <b>{g.group}</b>
                    <span>{g.areas.length} areas{firms > 0 ? ` · ${firms === 1 ? '1 trusted firm' : `${firms} trusted firms`}` : ''}</span>
                    <small>{g.areas.slice(0, 3).map(([, l]) => l).join(' · ')}</small>
                  </button>
                );
              })}
            </div>
            {current && <ul className="sp-areas-grid" aria-label={current.group}>{current.areas.map(areaCard)}</ul>}
          </>
        )}
        <p className="muted small sp-foot">We introduce only people we have met and checked, and we tell you first about any commercial relationship. Anything not listed? <Link to="/family/messages?ask=something%20not%20listed">Ask your advisor</Link>.</p>
      </section>

      {data.firms.length > 0 && (
        <div ref={list} className="sp-results">
          <div className="sp-results-h">
            <h2>{scope ? `Trusted partners: ${scope}` : 'All our trusted partners'}</h2>
            {scope && <button type="button" className="link" onClick={() => { setPick(null); setGroup(null); }}>Show all</button>}
          </div>
          {shown.length === 0 ? <p className="muted">No firm listed here yet. <Link to={`/family/messages?ask=${encodeURIComponent(scope ?? '')}`}>Ask us to find someone</Link>.</p> : (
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

/** Before the first firms are added: what the page will hold, how firms are chosen, and help in the meantime. */
function ComingSoon() {
  return (
    <div className="stack sp-soon">
      <section className="sp-hero">
        <p className="lbl">Coming soon</p>
        <h2>We are welcoming our first trusted partners</h2>
        <p>Over the coming weeks we will add the specialists we have met, checked and would send our own families to. Each comes with what families most often ask them for, and any relationship we have with them, stated plainly.</p>
        <Link className="btn secondary" to="/family/messages?ask=someone%20we%20need%20now">Need someone now? Ask your advisor</Link>
      </section>

      <div className="sp-steps">
        <div><span>1</span><h3>Met in person</h3><p>We meet every firm and the people who would look after you, not just the website.</p></div>
        <div><span>2</span><h3>Checked</h3><p>Regulation, references from families we know, and how they handle discretion.</p></div>
        <div><span>3</span><h3>Open about money</h3><p>If we have any commercial relationship with a firm, you see it before you ask.</p></div>
        <div><span>4</span><h3>Your say</h3><p>Nothing about your family is passed on until you ask for an introduction.</p></div>
      </div>

    </div>
  );
}
