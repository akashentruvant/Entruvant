import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../data';
import type { FormAnswers, FormAnswerValue, MyForm } from '../../data/types';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AnswerText, FormField, isAnswered } from '../../ui/forms';

// Forms sent to this person. Each answers on their own; only they and their advisor see the answers.

const STATUS = { waiting: 'To answer', started: 'Started', submitted: 'Sent' } as const;

export default function Forms() {
  const { data, error } = useLoad(() => api.myForms(), []);
  if (!data) return <Loading error={error} />;
  const open = data.filter((f) => f.status !== 'submitted' && !f.closed);
  const done = data.filter((f) => f.status === 'submitted' || f.closed);
  return (
    <>
      <PageHead label="Forms" title="Questions for you">
        Short forms from your advisers. You answer on your own; only you and your advisor see what you write.
      </PageHead>
      {data.length === 0 && <p className="muted">Nothing has been sent to you yet.</p>}
      {open.length > 0 && (
        <div className="fm-list">
          {open.map((f) => <FormCard key={f.id} f={f} />)}
        </div>
      )}
      {done.length > 0 && (
        <>
          <h2 className="fm-h2">Answered</h2>
          <div className="fm-list">{done.map((f) => <FormCard key={f.id} f={f} />)}</div>
        </>
      )}
    </>
  );
}

function FormCard({ f }: { f: MyForm }) {
  const answered = f.questions.filter((q) => isAnswered(q, f.answers[q.id])).length;
  const late = f.due && f.status !== 'submitted' && f.due < localDay();
  return (
    <Link to={`/family/forms/${f.id}`} className={`fm-card ${f.status}`}>
      <span className="fm-card-top">
        <span className={`pill ${f.status === 'submitted' ? 'p-done' : f.status === 'started' ? 'p-next' : 'p-now'}`}>{f.closed && f.status !== 'submitted' ? 'Closed' : STATUS[f.status]}</span>
        {f.due && f.status !== 'submitted' && <small className={late ? 'late' : 'muted'}>Due {fmtDate(f.due)}</small>}
      </span>
      <b>{f.title}</b>
      <small className="muted">From {f.sentByName} · {f.questions.length} question{f.questions.length === 1 ? '' : 's'}</small>
      {f.status !== 'submitted' && <span className="bar"><i style={{ width: `${Math.round((answered / Math.max(1, f.questions.length)) * 100)}%` }} /></span>}
      <span className="fm-go">{f.status === 'submitted' ? `Sent ${fmtDate(f.submittedAt)}` : f.status === 'started' ? 'Continue' : 'Begin'} →</span>
    </Link>
  );
}

export function FormFill() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { data, error, reload } = useLoad(async () => (await api.myForms()).find((f) => f.id === id) ?? null, [id]);
  const [ans, setAns] = useState<FormAnswers>({});
  const [saved, setSaved] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number>();
  const dirty = useRef(false);

  useEffect(() => { if (data) setAns(data.answers); }, [data?.id]);
  // Saves as you go: a second after you stop typing.
  useEffect(() => {
    if (!dirty.current || !data || data.status === 'submitted' || data.closed) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try { await api.saveFormAnswers(id, ans, false); setSaved(`Saved ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`); dirty.current = false; }
      catch (x) { setErr((x as Error).message); }
    }, 1000);
    return () => window.clearTimeout(timer.current);
  }, [ans]);

  if (data === null) return <p className="err">This form is not available to you.</p>;
  if (!data) return <Loading error={error} />;
  const f = data;
  const locked = f.status === 'submitted' || f.closed;
  const total = f.questions.length;
  const answered = f.questions.filter((q) => isAnswered(q, ans[q.id])).length;
  const missing = f.questions.filter((q) => q.required && !isAnswered(q, ans[q.id])).length;
  const set = (qid: string, v: FormAnswerValue | undefined) => {
    dirty.current = true;
    setAns((a) => { const n = { ...a }; if (v === undefined) delete n[qid]; else n[qid] = v; return n; });
  };

  async function submit() {
    setErr('');
    if (missing) { setErr(`${missing} required question${missing === 1 ? ' is' : 's are'} still to answer.`); return; }
    if (!confirm('Send your answers? You will not be able to change them afterwards.')) return;
    setBusy(true);
    try { window.clearTimeout(timer.current); await api.saveFormAnswers(id, ans, true); reload(); nav('/family/forms'); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  return (
    <div className="fm-fill">
      <p className="small"><Link to="/family/forms">‹ Your forms</Link></p>
      <header className="fm-head">
        <p className="lbl">From {f.sentByName}{f.due && !locked ? ` · due ${fmtDate(f.due)}` : ''}</p>
        <h1>{f.title}</h1>
        {f.intro && <p className="lead muted">{f.intro}</p>}
        {f.message && <blockquote className="fm-msg">{f.message}<cite>{f.sentByName}</cite></blockquote>}
        <p className="fm-private">Only you and your advisor will see your answers. {locked ? '' : 'They save as you write; send them when you are ready.'}</p>
      </header>

      {locked ? (
        <section className="card fm-read">
          <p className="lbl">{f.status === 'submitted' ? `Your answers, sent ${fmtDate(f.submittedAt)}` : 'This form is closed'}</p>
          {f.questions.map((q, i) => (
            <div key={q.id} className="fm-qa"><p className="fm-q"><span className="fq-n">{i + 1}</span>{q.label}</p><p className="fm-a"><AnswerText q={q} v={ans[q.id]} /></p></div>
          ))}
        </section>
      ) : (
        <>
          <div className="fm-qs">
            {f.questions.map((q, i) => <FormField key={q.id} q={q} n={i + 1} value={ans[q.id]} onChange={(v) => set(q.id, v)} />)}
          </div>
          <div className="fm-bar">
            <span className="fm-prog"><span className="bar"><i style={{ width: `${Math.round((answered / Math.max(1, total)) * 100)}%` }} /></span><small>{answered} of {total} answered{saved ? ` · ${saved}` : ''}</small></span>
            <p className="err small" role="alert">{err}</p>
            <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Sending…' : 'Send my answers'}</button>
          </div>
        </>
      )}
    </div>
  );
}
