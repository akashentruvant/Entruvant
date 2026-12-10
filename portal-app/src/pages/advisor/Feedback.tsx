import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import type { FeedbackKind, FeedbackStatus, TeamFeedback } from '../../data/types';
import { STAGES } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { BusyButton, RATING_WORDS, Stars } from '../../ui/stars';

const KIND: Record<FeedbackKind, string> = { course: 'Course', document: 'Document', stage: 'Stage', portal: 'The portal' };
const STATUS: Record<FeedbackStatus, [string, string]> = { new: ['To read', 'p-next'], in_hand: ['In hand', 'p-now'], closed: ['Closed', 'p-done'] };
const avg = (xs: TeamFeedback[]) => (xs.length ? xs.reduce((s, f) => s + f.rating, 0) / xs.length : 0);
const one = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nameOf = (f: TeamFeedback) => (f.kind === 'stage' ? STAGES.find((s) => s.id === f.target)?.name ?? f.targetTitle : f.targetTitle);

/** Feedback: every rating the caller may read. Operations sees all of it; an adviser sees their own families'. */
export default function Feedback() {
  const me = useUser();
  const ops = me.teamRole === 'ops';
  const { data, error, reload } = useLoad(() => api.teamRatings(), []);
  const [show, setShow] = useState<FeedbackStatus | 'all'>('new');
  const [kind, setKind] = useState<FeedbackKind | ''>('');
  const [low, setLow] = useState(false);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const stats = useMemo(() => (data ? summarise(data) : null), [data]);
  if (!data || !stats) return <Loading error={error} />;

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = data.filter((f) => (show === 'all' || f.status === show) && (!kind || f.kind === kind) && (!low || f.rating <= 3)
    && words.every((w) => `${f.name} ${f.familyName ?? ''} ${nameOf(f)} ${f.comment}`.toLowerCase().includes(w)));
  const count = (s: FeedbackStatus) => data.filter((f) => f.status === s).length;

  return (
    <div className="fb">
      <PageHead label="The firm" title="Feedback">
        What families tell us about the courses, documents and stages we deliver, and the portal itself. {ops ? 'You see everything, from every family.' : 'You see feedback from the families you advise.'} Families are told their advisor and Operations read it.
      </PageHead>

      {data.length === 0 ? (
        <section className="card fb-empty">
          <h2>No feedback yet</h2>
          <p className="muted">Families are asked how a course went, whether a document was useful and how each stage felt, once they reach the end of it. Anyone can rate the portal from Suggest a feature. Ratings appear here as they arrive, and Operations is told each time.</p>
        </section>
      ) : (
        <>
          <div className="fb-tiles">
            <div className="bi-tile fb-score">
              <small>Average rating</small>
              <b>{one(stats.all)}</b>
              <Stars value={stats.all} size={15} />
              <small>{data.length} {data.length === 1 ? 'rating' : 'ratings'}{stats.recentN > 0 && stats.olderN > 0 ? ` · ${stats.recent >= stats.older ? 'up' : 'down'} ${one(Math.abs(stats.recent - stats.older))} on the 90 days before` : ''}</small>
            </div>
            <div className="bi-tile"><small>Four or five stars</small><b>{Math.round(stats.happy * 100)}%</b><small>of every rating</small></div>
            <div className="bi-tile"><small>Three stars or fewer</small><b className={stats.lowOpen ? 'warn' : ''}>{stats.lowN}</b><small>{stats.lowOpen} not yet closed</small></div>
            <button className="bi-tile fb-tilebtn" onClick={() => { setShow('new'); setKind(''); setLow(false); setQ(''); }}>
              <small>To read</small><b className={count('new') ? 'warn' : ''}>{count('new')}</b><small>{count('in_hand')} in hand</small>
            </button>
          </div>

          <div className="fb-cols">
            <section className="fb-main" aria-label="Feedback received">
              <div className="fb-tools">
                <div className="seg" role="group" aria-label="Show">
                  {(['new', 'in_hand', 'closed', 'all'] as const).map((s) => (
                    <button key={s} className={show === s ? 'on' : ''} aria-pressed={show === s} onClick={() => setShow(s)}>
                      {s === 'all' ? `All (${data.length})` : `${STATUS[s][0]} (${count(s)})`}
                    </button>
                  ))}
                </div>
                <select value={kind} onChange={(e) => setKind(e.target.value as FeedbackKind | '')} aria-label="What was rated">
                  <option value="">Everything rated</option>
                  {(Object.keys(KIND) as FeedbackKind[]).map((k) => <option key={k} value={k}>{KIND[k]}</option>)}
                </select>
                <label className="fb-check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} /> 3 stars or fewer</label>
                <input type="search" className="fb-q" placeholder="Search names and comments" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search feedback" />
              </div>
              {list.length === 0
                ? <p className="fb-none">{show === 'new' && !kind && !low && !q ? 'Nothing new to read. Well done.' : 'Nothing matches. Try another filter.'}</p>
                : <ul className="fb-list">{list.map((f) => <Item key={f.id} f={f} open={open === f.id} onToggle={() => setOpen(open === f.id ? null : f.id)} onDone={reload} />)}</ul>}
            </section>

            <aside className="fb-side">
              <section className="card">
                <p className="lbl">How ratings spread</p>
                <ul className="fb-spread">
                  {[5, 4, 3, 2, 1].map((n) => {
                    const c = data.filter((f) => f.rating === n).length;
                    return (
                      <li key={n}>
                        <span className="fb-sn">{n} <span aria-hidden="true">★</span><span className="sr-only">stars</span></span>
                        <span className="fb-bar"><i style={{ width: `${(c / data.length) * 100}%` }} className={n <= 2 ? 'lo' : n === 3 ? 'mid' : ''} /></span>
                        <span className="fb-c">{c}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section className="card">
                <p className="lbl">By what was rated</p>
                <table className="fb-by">
                  <tbody>
                    {(Object.keys(KIND) as FeedbackKind[]).map((k) => {
                      const xs = data.filter((f) => f.kind === k);
                      return (
                        <tr key={k}>
                          <th scope="row"><button className="link" onClick={() => { setKind(k); setShow('all'); }}>{KIND[k]}</button></th>
                          <td>{xs.length ? <Stars value={avg(xs)} size={13} /> : <span className="muted small">None yet</span>}</td>
                          <td className="num">{xs.length ? one(avg(xs)) : ''}</td>
                          <td className="num muted">{xs.length || ''}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
              {stats.worst.length > 0 && (
                <section className="card">
                  <p className="lbl">Lowest rated</p>
                  <ol className="fb-worst">
                    {stats.worst.map((w) => (
                      <li key={w.key}><span><b>{w.name}</b><small>{KIND[w.kind]} · {w.n} {w.n === 1 ? 'rating' : 'ratings'}</small></span><span className="fb-wv">{one(w.avg)}</span></li>
                    ))}
                  </ol>
                </section>
              )}
            </aside>
          </div>

        </>
      )}
    </div>
  );
}

function Item({ f, open, onToggle, onDone }: { f: TeamFeedback; open: boolean; onToggle: () => void; onDone: () => void }) {
  const [note, setNote] = useState(f.note);
  const [busy, setBusy] = useState<FeedbackStatus | null>(null);
  const [err, setErr] = useState('');
  const set = async (s: FeedbackStatus) => {
    setBusy(s); setErr('');
    try { await api.handleFeedback(f.id, s, note); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(null); }
  };
  return (
    <li className={`fb-item fb-${f.status}${f.rating <= 2 ? ' fb-lo' : ''}`}>
      <button className="fb-head" onClick={onToggle} aria-expanded={open}>
        <span className="fb-rate"><Stars value={f.rating} size={14} /><small>{RATING_WORDS[f.rating]}</small></span>
        <span className="fb-what">
          <span className="lbl">{KIND[f.kind]}</span>
          <b>{nameOf(f)}</b>
          {f.comment ? <span className="fb-said">“{f.comment}”</span> : <span className="muted small">No comment, stars only</span>}
          <small className="muted">{f.name}{f.familyName ? `, ${f.familyName}` : f.role !== 'family' ? ` (${f.role})` : ''} · {fmtDate(f.updatedAt)}{f.updatedAt !== f.createdAt ? ' (changed)' : ''}</small>
        </span>
        <span className={`pill ${STATUS[f.status][1]}`}>{STATUS[f.status][0]}</span>
      </button>
      {open && (
        <div className="fb-body">
          <label><span>Note for the team <span className="muted small">· never shown to the family</span></span>
            <textarea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What you did about it, or will do." />
          </label>
          {f.handledByName && <p className="muted small">Last handled by {f.handledByName}{f.handledAt ? ` on ${fmtDate(f.handledAt)}` : ''}.</p>}
          <div className="fb-acts">
            {f.status !== 'in_hand' && <BusyButton busy={busy === 'in_hand'} className="btn secondary" onClick={() => set('in_hand')}>Mark in hand</BusyButton>}
            {f.status !== 'closed' && <BusyButton busy={busy === 'closed'} onClick={() => set('closed')}>Close</BusyButton>}
            {f.status === 'closed' && <BusyButton busy={busy === 'new'} className="btn secondary" onClick={() => set('new')}>Reopen</BusyButton>}
            {f.status === 'closed' && note !== f.note && <BusyButton busy={busy === 'closed'} onClick={() => set('closed')}>Save note</BusyButton>}
            {f.familyId && <Link className="fb-reply" to={`/advisor/families/${f.familyId}?tab=messages`}>Message {f.name.split(' ')[0]} →</Link>}
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      )}
    </li>
  );
}

function summarise(data: TeamFeedback[]) {
  const now = Date.now(), d90 = 90 * 86_400_000;
  const recentXs = data.filter((f) => now - Date.parse(f.updatedAt) <= d90);
  const olderXs = data.filter((f) => { const a = now - Date.parse(f.updatedAt); return a > d90 && a <= 2 * d90; });
  const lowXs = data.filter((f) => f.rating <= 3);
  // Group by thing rated, worst first; at most four.
  const groups = new Map<string, { key: string; name: string; kind: FeedbackKind; sum: number; n: number }>();
  for (const f of data) {
    const key = `${f.kind}:${f.target}`;
    const g = groups.get(key) ?? { key, name: nameOf(f), kind: f.kind, sum: 0, n: 0 };
    g.sum += f.rating; g.n += 1; groups.set(key, g);
  }
  const worst = [...groups.values()].map((g) => ({ ...g, avg: g.sum / g.n })).filter((g) => g.avg < 4).sort((a, b) => a.avg - b.avg || b.n - a.n).slice(0, 4);
  return {
    all: avg(data), happy: data.filter((f) => f.rating >= 4).length / data.length,
    recent: avg(recentXs), recentN: recentXs.length, older: avg(olderXs), olderN: olderXs.length,
    lowN: lowXs.length, lowOpen: lowXs.filter((f) => f.status !== 'closed').length, worst,
  };
}
