import { useState } from 'react';
import RateIt from '../ui/RateIt';
import { Link } from 'react-router-dom';
import { api } from '../data';
import { useUser } from '../auth/AuthContext';
import { useLoad, fmtDate } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';
import type { RequestStatus } from '../data/types';

export const REQUEST_STATUS: Record<RequestStatus, [string, string]> = {
  new: ['Received', 'p-later'], considering: ['Considering', 'p-next'], planned: ['Planned', 'p-now'], done: ['Done', 'p-done'], not_now: ['Not for now', 'p-later'],
};

/** Suggest a feature: anyone with an account. Only the Entruvant team reads suggestions. */
export default function Suggest() {
  const me = useUser();
  const { data, error, reload } = useLoad(() => api.myFeatureRequests(), []);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg('');
    try { await api.submitFeatureRequest(title, body); setTitle(''); setBody(''); setMsg('Thank you. The team will read it and reply here.'); reload(); }
    catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <PageHead label="Your ideas" title="Suggest a feature">
        Something you wish the portal did? Tell us. {me.role === 'family' || me.role === 'partner' ? <>To back something already planned, open it on the <Link to="/roadmap">roadmap</Link>.</> : null}
      </PageHead>
      <RateIt kind="portal" title="the portal" question="How are you finding the portal?" who="the Entruvant team" />
      <div className="sg">
        <form className="card sg-form" onSubmit={send}>
          <label>What would you like?
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required minLength={3} placeholder="For example: a shared family calendar" />
          </label>
          <label><span>What would it help you do? <span className="muted">(optional)</span></span>
            <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="A sentence or two is plenty." />
          </label>
          <div className="sg-do">
            <button className="btn" disabled={busy || title.trim().length < 3}>Send suggestion</button>
            <span className="small muted">Only the Entruvant team reads this.</span>
          </div>
          {msg && <p className="small" role="status">{msg}</p>}
        </form>
        <section className="sg-list">
          <p className="lbl">Your suggestions</p>
          {!data ? <Loading error={error} /> : data.length === 0 ? <p className="muted">None yet.</p> : (
            <ul>
              {data.map((r) => (
                <li key={r.id}>
                  <div className="between"><b>{r.title}</b><span className={`pill ${REQUEST_STATUS[r.status][1]}`}>{REQUEST_STATUS[r.status][0]}</span></div>
                  <span className="small muted">Sent {fmtDate(r.at)}{r.roadmapItem && me.role !== 'charity' ? <> · <Link to={`/roadmap?item=${encodeURIComponent(r.roadmapItem)}`}>on the roadmap</Link></> : null}</span>
                  {r.body && <p className="small">{r.body}</p>}
                  {r.reply && <blockquote className="sg-reply"><p>{r.reply}</p><cite>Entruvant{r.repliedAt ? `, ${fmtDate(r.repliedAt)}` : ''}</cite></blockquote>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
