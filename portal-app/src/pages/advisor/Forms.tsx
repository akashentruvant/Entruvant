import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import type { Family, FormDef, FormQuestion, FormQuestionKind, FormSend, User } from '../../data/types';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AnswerText, FormField, KIND_LABEL } from '../../ui/forms';
import { DateInput } from '../../ui/DateField';

// Forms (0049) for the team: write a form once, send it to a family or chosen members, follow who has answered,
// and read the answers (opening them is recorded in the family's access log).

const STATUS = { waiting: 'Not started', started: 'Started', submitted: 'Answered' } as const;

export default function Forms() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'forms' ? 'forms' : 'sent';
  const { data, error, reload } = useLoad(async () => {
    const [forms, sends, families] = await Promise.all([api.staffForms(), api.formSends(), api.myFamilies()]);
    return { forms, sends, families };
  }, []);
  const [editing, setEditing] = useState<FormDef | 'new' | null>(null);
  const [sending, setSending] = useState<FormDef | null>(null);
  const [reading, setReading] = useState<string | null>(null);

  if (!data) return <Loading error={error} />;
  const { forms, sends, families } = data;
  if (editing) return <Builder form={editing === 'new' ? null : editing} onDone={() => { setEditing(null); reload(); }} />;
  if (reading) return <Responses sendId={reading} onBack={() => { setReading(null); reload(); }} />;

  const go = (t: 'sent' | 'forms') => setParams(t === 'sent' ? {} : { tab: t }, { replace: true });
  return (
    <>
      <PageHead label="Forms" title="Forms and questionnaires">
        Write a form once and send it to a family, or to chosen members of one. Each person answers on their own; you see who has answered, and their answers once sent.
      </PageHead>
      <div className="between" style={{ alignItems: 'center' }}>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'sent'} className={tab === 'sent' ? 'on' : ''} onClick={() => go('sent')}>Sent ({sends.length})</button>
          <button role="tab" aria-selected={tab === 'forms'} className={tab === 'forms' ? 'on' : ''} onClick={() => go('forms')}>Forms ({forms.filter((f) => !f.archived).length})</button>
        </div>
        <button className="btn" onClick={() => setEditing('new')}>New form</button>
      </div>

      {sending && <SendPanel form={sending} families={families} onClose={(sent) => { setSending(null); if (sent) { reload(); go('sent'); } }} />}

      {tab === 'sent' && (
        <div className="fm-sends">
          {sends.length === 0 && <p className="muted">Nothing sent yet. Open Forms to send one.</p>}
          {sends.map((s) => <SentRow key={s.id} s={s} onOpen={() => setReading(s.id)} />)}
        </div>
      )}

      {tab === 'forms' && (
        <div className="fm-lib">
          {forms.map((f) => (
            <section key={f.id} className={`card fm-def${f.archived ? ' archived' : ''}`}>
              <div className="between">
                <div>
                  <h3 style={{ margin: 0 }}>{f.title}</h3>
                  <p className="small muted" style={{ margin: '4px 0 0' }}>{f.questions.length} question{f.questions.length === 1 ? '' : 's'} · sent {f.sent} time{f.sent === 1 ? '' : 's'} · by {f.createdByName}, updated {fmtDate(f.updatedAt)}{f.archived ? ' · archived' : ''}</p>
                </div>
                <div className="fm-bq-act">
                  {!f.archived && <button className="btn" onClick={() => setSending(f)}>Send</button>}
                  <button className="btn ghost" onClick={() => setEditing(f)}>Edit</button>
                  <button className="link small" onClick={async () => { await api.archiveForm(f.id, !f.archived); reload(); }}>{f.archived ? 'Restore' : 'Archive'}</button>
                </div>
              </div>
              {f.intro && <p className="small" style={{ margin: 0 }}>{f.intro}</p>}
              <ol className="fm-qlist">{f.questions.map((q) => <li key={q.id}>{q.label}<small> · {KIND_LABEL[q.kind]}{q.required ? ' · required' : ''}</small></li>)}</ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}

function SentRow({ s, onOpen }: { s: FormSend; onOpen: () => void }) {
  const done = s.recipients.filter((r) => r.status === 'submitted').length;
  const late = s.due && s.due < localDay() && done < s.recipients.length;
  return (
    <button className="fm-sent" onClick={onOpen}>
      <span className="fm-sent-main">
        <b>{s.title}</b>
        <small className="muted">{s.familyName} · sent {fmtDate(s.sentAt)} by {s.sentByName}{s.due ? ' · ' : ''}{s.due && <span className={late ? 'late' : ''}>due {fmtDate(s.due)}</span>}{s.closed ? ' · closed' : ''}</small>
      </span>
      <span className="fm-who">
        {s.recipients.map((r) => <span key={r.userId} className={`fm-chip ${r.status}`} title={`${r.name}: ${STATUS[r.status]}`}>{r.name.split(' ')[0]}</span>)}
      </span>
      <span className="fm-count"><b>{done}</b>/{s.recipients.length}<small>answered</small></span>
    </button>
  );
}

function Responses({ sendId, onBack }: { sendId: string; onBack: () => void }) {
  const [show, setShow] = useState(false);
  const { data, error, reload } = useLoad(async () => (await api.formSends({ sendId, withAnswers: show }))[0] ?? null, [sendId, show]);
  const [by, setBy] = useState<'person' | 'question'>('person');
  if (data === null) return <p className="err">This form is not available to you.</p>;
  if (!data) return <Loading error={error} />;
  const s = data;
  const answered = s.recipients.filter((r) => r.status === 'submitted');
  return (
    <>
      <p className="small"><button className="link" onClick={onBack}>‹ Forms</button></p>
      <PageHead label={`${s.familyName} · sent ${fmtDate(s.sentAt)} by ${s.sentByName}`} title={s.title}>
        {s.due ? `Due ${fmtDate(s.due)}. ` : ''}{answered.length} of {s.recipients.length} answered.
      </PageHead>
      <div className="fm-people">
        {s.recipients.map((r) => (
          <div key={r.userId} className={`fm-person ${r.status}`}>
            <b>{r.name}</b>
            <span className={`pill ${r.status === 'submitted' ? 'p-done' : r.status === 'started' ? 'p-next' : 'p-later'}`}>{STATUS[r.status]}</span>
            <small className="muted">{r.submittedAt ? `Sent ${fmtDate(r.submittedAt)}` : r.updatedAt ? `Last saved ${fmtDate(r.updatedAt)}` : 'Not opened yet'}</small>
          </div>
        ))}
      </div>
      <div className="inl" style={{ margin: '8px 0 16px' }}>
        <button className="link small" onClick={async () => { await api.closeFormSend(s.id, !s.closed); reload(); }}>{s.closed ? 'Reopen for answers' : 'Close: no more answers'}</button>
      </div>

      {!show ? (
        <section className="card slim">
          <span style={{ flex: 1 }}>{answered.length ? 'Answers are private to each person and their advisor. Opening them is recorded in the family’s access log.' : 'Nobody has sent their answers yet. You will be told when they do.'}</span>
          {answered.length > 0 && <button className="btn" onClick={() => setShow(true)}>Read the answers</button>}
        </section>
      ) : (
        <>
          <div className="tabs" role="tablist" style={{ marginBottom: 14 }}>
            <button role="tab" aria-selected={by === 'person'} className={by === 'person' ? 'on' : ''} onClick={() => setBy('person')}>By person</button>
            <button role="tab" aria-selected={by === 'question'} className={by === 'question' ? 'on' : ''} onClick={() => setBy('question')}>By question</button>
          </div>
          {by === 'person' ? answered.map((r) => (
            <section key={r.userId} className="card fm-read">
              <p className="lbl">{r.name} · sent {fmtDate(r.submittedAt)}</p>
              {s.questions.map((q, i) => <div key={q.id} className="fm-qa"><p className="fm-q"><span className="fq-n">{i + 1}</span>{q.label}</p><p className="fm-a"><AnswerText q={q} v={r.answers?.[q.id]} /></p></div>)}
            </section>
          )) : s.questions.map((q, i) => (
            <section key={q.id} className="card fm-read">
              <p className="fm-q"><span className="fq-n">{i + 1}</span>{q.label}</p>
              {answered.map((r) => <div key={r.userId} className="fm-qa row"><b style={{ minWidth: 140 }}>{r.name}</b><span style={{ flex: 1 }}><AnswerText q={q} v={r.answers?.[q.id]} /></span></div>)}
            </section>
          ))}
        </>
      )}
    </>
  );
}

function SendPanel({ form, families, onClose }: { form: FormDef; families: Family[]; onClose: (sent: boolean) => void }) {
  const [fid, setFid] = useState(families[0]?.id ?? '');
  const [members, setMembers] = useState<User[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [due, setDue] = useState('');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!fid) return;
    api.familyMembers(fid).then((m) => { const act = m.filter((x) => x.status === 'active'); setMembers(act); setChosen(act.map((x) => x.id)); }, () => setMembers([]));
  }, [fid]);
  async function send() {
    setErr('');
    if (!chosen.length) { setErr('Choose at least one person.'); return; }
    setBusy(true);
    try { await api.sendForm(form.id, fid, chosen.length === members.length ? null : chosen, due || null, message, email); onClose(true); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <section className="card fm-send" aria-label="Send this form">
      <div className="between"><h3 style={{ margin: 0 }}>Send “{form.title}”</h3><button className="link small" onClick={() => onClose(false)}>Cancel</button></div>
      <div className="fm-send-grid">
        <label>Family<select value={fid} onChange={(e) => setFid(e.target.value)}>{families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        <label>Due by (optional)<DateInput min={localDay()} value={due} onChange={(e) => setDue(e.target.value)} /></label>
      </div>
      <div>
        <p className="fm-k">Who should answer</p>
        {members.length === 0 && <p className="muted small">Nobody in this family has accepted their invitation yet.</p>}
        <div className="fq-opts">
          {members.map((m) => {
            const on = chosen.includes(m.id);
            return <label key={m.id} className={`fq-opt${on ? ' on' : ''}`}><input type="checkbox" checked={on} onChange={() => setChosen(on ? chosen.filter((x) => x !== m.id) : [...chosen, m.id])} />{m.name}</label>;
          })}
        </div>
      </div>
      <label>A note with it (optional)<textarea rows={2} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="So we can get the weekend ready for you." /></label>
      <label className="todo"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Tell them by email (one email each, saying only that a form is waiting)</label>
      <p className="err small" role="alert">{err}</p>
      <button className="btn" disabled={busy || !fid} onClick={send}>{busy ? 'Sending…' : `Send to ${chosen.length === members.length ? 'everyone' : `${chosen.length} ${chosen.length === 1 ? 'person' : 'people'}`}`}</button>
    </section>
  );
}

const KINDS = Object.keys(KIND_LABEL) as FormQuestionKind[];
const blank = (n: number): FormQuestion => ({ id: `q${Date.now().toString(36)}${n}`, kind: 'short', label: '', help: '', options: [], required: false });

function Builder({ form, onDone }: { form: FormDef | null; onDone: () => void }) {
  const [title, setTitle] = useState(form?.title ?? '');
  const [intro, setIntro] = useState(form?.intro ?? '');
  const [qs, setQs] = useState<FormQuestion[]>(form?.questions ?? [blank(0)]);
  const [preview, setPreview] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const upd = (i: number, p: Partial<FormQuestion>) => setQs(qs.map((q, k) => (k === i ? { ...q, ...p } : q)));
  const move = (i: number, d: number) => { const n = [...qs]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setQs(n); };
  async function save() {
    setErr(''); setBusy(true);
    try { await api.saveForm(form?.id ?? null, title, intro, qs); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <>
      <p className="small"><button className="link" onClick={onDone}>‹ Forms</button></p>
      <PageHead label={form ? 'Edit form' : 'New form'} title={title || 'Untitled form'}>
        {form && form.sent > 0 ? 'Changes apply to future sends. Forms already sent keep the questions they were sent with.' : 'Write the questions once; send the form to any family.'}
      </PageHead>
      <div className="inl" style={{ marginBottom: 14 }}>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={!preview} className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>Write</button>
          <button role="tab" aria-selected={preview} className={preview ? 'on' : ''} onClick={() => setPreview(true)}>Preview as the family sees it</button>
        </div>
      </div>
      {preview ? (
        <div className="fm-fill">
          <header className="fm-head"><h1>{title || 'Untitled form'}</h1>{intro && <p className="lead muted">{intro}</p>}</header>
          <div className="fm-qs">{qs.filter((q) => q.label.trim()).map((q, i) => <FormField key={q.id} q={{ ...q, options: q.options.filter(Boolean) }} n={i + 1} value={undefined} onChange={() => {}} />)}</div>
        </div>
      ) : (
        <div className="fm-build">
          <section className="card">
            <label>Title<input value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="Before Cornerstone" /></label>
            <label>Introduction (optional)<textarea rows={2} maxLength={2000} value={intro} onChange={(e) => setIntro(e.target.value)} placeholder="What it is for, and how long it takes." /></label>
          </section>
          {qs.map((q, i) => (
            <section key={q.id} className="card fm-bq">
              <div className="fm-bq-top">
                <span className="fq-n">{i + 1}</span>
                <input aria-label={`Question ${i + 1}`} value={q.label} maxLength={400} onChange={(e) => upd(i, { label: e.target.value })} placeholder="The question" />
                <select aria-label="Kind of answer" value={q.kind} onChange={(e) => upd(i, { kind: e.target.value as FormQuestionKind })}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select>
              </div>
              <input className="fm-bq-help" value={q.help} maxLength={400} onChange={(e) => upd(i, { help: e.target.value })} placeholder="A line of help (optional)" />
              {(q.kind === 'choice' || q.kind === 'multi') && (
                <label className="small">Options, one per line<textarea rows={Math.max(3, q.options.length + 1)} value={q.options.join('\n')} onChange={(e) => upd(i, { options: e.target.value.split('\n') })} /></label>
              )}
              <div className="fm-bq-foot">
                <label className="todo"><input type="checkbox" checked={q.required} onChange={(e) => upd(i, { required: e.target.checked })} /> Required</label>
                <span className="fm-bq-act">
                  <button className="link small" disabled={i === 0} onClick={() => move(i, -1)}>Up</button>
                  <button className="link small" disabled={i === qs.length - 1} onClick={() => move(i, 1)}>Down</button>
                  <button className="link small" onClick={() => setQs([...qs.slice(0, i + 1), { ...q, id: blank(i).id }, ...qs.slice(i + 1)])}>Duplicate</button>
                  <button className="link small" disabled={qs.length === 1} onClick={() => setQs(qs.filter((_, k) => k !== i))}>Remove</button>
                </span>
              </div>
            </section>
          ))}
          <button className="btn ghost" onClick={() => setQs([...qs, blank(qs.length)])} disabled={qs.length >= 60}>Add a question</button>
        </div>
      )}
      <div className="fm-bar">
        <span className="small muted">{qs.filter((q) => q.label.trim()).length} of {qs.length} question{qs.length === 1 ? '' : 's'} written</span>
        <p className="err small" role="alert">{err}</p>
        <button className="btn" disabled={busy || !title.trim()} onClick={save}>{busy ? 'Saving…' : 'Save form'}</button>
      </div>
    </>
  );
}
