import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import type { Family, FormDef, FormQuestion, FormQuestionKind, FormSend, User } from '../../data/types';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AnswerText, FormField, KIND_LABEL } from '../../ui/forms';
import { DateInput } from '../../ui/DateField';
import { Face } from '../../ui/people';

// Forms (0049) for the team: write a form once, send it to a family or chosen members, follow who has answered,
// and read the answers (opening them is recorded in the family's access log).

const STATUS = { waiting: 'Not started', started: 'Started', submitted: 'Answered' } as const;

type Seed = { title: string; intro: string; questions: FormQuestion[] };
const q = (id: string, kind: FormQuestionKind, label: string, options: string[] = [], required = false, help = ''): FormQuestion => ({ id, kind, label, help, options, required });

/** Starting points: each opens the builder with questions already written, to change before saving. */
const TEMPLATES: (Seed & { blurb: string })[] = [
  {
    title: 'Before your session', blurb: 'What each person hopes for, ahead of time',
    intro: 'A few questions so we can shape the time around you. It takes about five minutes.',
    questions: [
      q('t1', 'long', 'What would make this session worthwhile for you?', [], true),
      q('t2', 'choice', 'How are you feeling about the conversation ahead?', ['Looking forward to it', 'Open but unsure', 'A little anxious']),
      q('t3', 'long', 'Is there anything you would rather we did not raise in front of the whole family?', [], false, 'Only your advisor sees this answer.'),
    ],
  },
  {
    title: 'Family values check-in', blurb: 'Where each person stands today',
    intro: 'There are no right answers. Each person answers on their own.',
    questions: [
      q('t1', 'scale', 'How well does the family talk about money and purpose today?', [], true),
      q('t2', 'multi', 'Which of these matter most to you?', ['Faith', 'Generosity', 'Hard work', 'Education', 'Family time', 'Service']),
      q('t3', 'long', 'One thing you would like the next generation to carry on'),
    ],
  },
  {
    title: 'Gathering attendance', blurb: 'Who is coming, and what they need',
    intro: 'Let us know if you can join us, so we can prepare.',
    questions: [
      q('t1', 'yesno', 'Will you be joining us?', [], true),
      q('t2', 'short', 'Dietary needs or allergies'),
      q('t3', 'short', 'Anything else we should know'),
    ],
  },
  {
    title: 'After your session', blurb: 'How it went, while it is fresh',
    intro: 'Thank you for your time. Your answers help us do better for your family.',
    questions: [
      q('t1', 'scale', 'How useful was the session?', [], true),
      q('t2', 'long', 'What stayed with you?'),
      q('t3', 'long', 'What would you change next time?'),
    ],
  },
];

const FormGlyph = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1" /><path d="M9 12.5l2 2 4-4.5" />
  </svg>
);

export default function Forms() {
  const [params, setParams] = useSearchParams();
  const tab = (['sent', 'archived'] as const).find((t) => params.get('tab') === t) ?? 'forms';
  const { data, error, reload } = useLoad(async () => {
    const [forms, sends, families] = await Promise.all([api.staffForms(), api.formSends(), api.myFamilies()]);
    return { forms, sends, families };
  }, []);
  const [editing, setEditing] = useState<FormDef | Seed | 'new' | null>(null);
  const [sending, setSending] = useState<FormDef | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('entruvant-forms-view') === 'list' ? 'list' : 'grid'));

  if (!data) return <Loading error={error} />;
  const { forms, sends, families } = data;
  if (editing) {
    const def = editing !== 'new' && 'id' in editing ? editing : null;
    const seed = editing !== 'new' && !('id' in editing) ? editing : null;
    return <Builder form={def} seed={seed} onDone={() => { setEditing(null); reload(); }} />;
  }
  if (reading) return <Responses sendId={reading} onBack={() => { setReading(null); reload(); }} />;

  const go = (t: 'forms' | 'sent' | 'archived') => setParams(t === 'forms' ? {} : { tab: t }, { replace: true });
  const setV = (v: 'grid' | 'list') => { setView(v); try { localStorage.setItem('entruvant-forms-view', v); } catch { /* private mode */ } };
  const match = (t: string) => t.toLowerCase().includes(find.trim().toLowerCase());
  const shown = forms.filter((f) => (tab === 'archived' ? f.archived : !f.archived) && match(f.title)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const sentShown = sends.filter((x) => match(x.title) || match(x.familyName));
  const waiting = sends.reduce((n, x) => n + (x.closed ? 0 : x.recipients.filter((r) => r.status !== 'submitted').length), 0);
  const duplicate = async (f: FormDef) => { await api.saveForm(null, `${f.title} (copy)`.slice(0, 140), f.intro, f.questions); reload(); };

  return (
    <>
      <PageHead label="Your day" title="Forms" actions={<button className="btn" onClick={() => setEditing('new')}>＋ Blank form</button>}>
        Write a form once and send it to a family, or to chosen members of one. Each person answers on their own.
      </PageHead>

      <section className="fx-start" aria-label="Start from a template">
        <p className="fx-k">Start from a template</p>
        <div className="fx-tpls">
          {TEMPLATES.map((t) => (
            <button key={t.title} className="fx-tpl" onClick={() => setEditing({ title: t.title, intro: t.intro, questions: t.questions.map((x, i) => ({ ...x, id: blank(i).id })) })}>
              <b>{t.title}</b><span>{t.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="fx-bar">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'forms'} className={tab === 'forms' ? 'on' : ''} onClick={() => go('forms')}>Forms ({forms.filter((f) => !f.archived).length})</button>
          <button role="tab" aria-selected={tab === 'sent'} className={tab === 'sent' ? 'on' : ''} onClick={() => go('sent')}>Sent ({sends.length}){waiting > 0 && <span className="fx-wait" title={`${waiting} answers still to come`}>{waiting}</span>}</button>
          <button role="tab" aria-selected={tab === 'archived'} className={tab === 'archived' ? 'on' : ''} onClick={() => go('archived')}>Archived</button>
        </div>
        <div className="fx-tools">
          <label className="fx-find"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder={tab === 'sent' ? 'Search by form or family' : 'Search forms'} aria-label="Search forms" /></label>
          {tab !== 'sent' && (
            <div className="fx-view" role="group" aria-label="Show as">
              <button className={view === 'grid' ? 'on' : ''} aria-pressed={view === 'grid'} onClick={() => setV('grid')} title="Cards" aria-label="Cards"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg></button>
              <button className={view === 'list' ? 'on' : ''} aria-pressed={view === 'list'} onClick={() => setV('list')} title="List" aria-label="List"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M2.5 8h11M2.5 12h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></button>
            </div>
          )}
        </div>
      </div>

      {sending && <SendPanel form={sending} families={families} onClose={(sent) => { setSending(null); if (sent) { reload(); go('sent'); } }} />}

      {tab === 'sent' && (
        <div className="fm-sends">
          {sentShown.length === 0 && <p className="muted">{find ? 'Nothing sent matches.' : 'Nothing sent yet. Open a form and press Send.'}</p>}
          {sentShown.map((x) => <SentRow key={x.id} s={x} onOpen={() => setReading(x.id)} />)}
        </div>
      )}

      {tab !== 'sent' && (shown.length === 0
        ? <p className="muted fx-empty">{find ? 'No form matches.' : tab === 'archived' ? 'Nothing archived.' : 'No forms yet. Start from a template or a blank form.'}</p>
        : (
          <ul className={view === 'grid' ? 'fx-grid' : 'fx-list'}>
            {shown.map((f) => (
              <li key={f.id} className={`fx-card${f.archived ? ' archived' : ''}`}>
                {view === 'grid' && (
                  <button className="fx-cover" onClick={() => setEditing(f)} aria-label={`Open ${f.title}`}>
                    <span className="fx-ic lg"><FormGlyph size={24} /></span>
                    <span className="fx-qs" aria-hidden="true">{f.questions.slice(0, 3).map((x) => <i key={x.id}>{x.label}</i>)}</span>
                  </button>
                )}
                <div className="fx-meta">
                  {view === 'list' && <span className="fx-ic"><FormGlyph size={18} /></span>}
                  <div className="fx-txt">
                    <button className="fx-title" onClick={() => setEditing(f)}>{f.title}</button>
                    <small className="muted">{f.questions.length} question{f.questions.length === 1 ? '' : 's'} · {f.sent === 0 ? 'not sent yet' : f.sent === 1 ? 'sent once' : `sent ${f.sent} times`}</small>
                    <small className="muted">Updated {fmtDate(f.updatedAt)} by {f.createdByName.split(' ')[0]}</small>
                  </div>
                  <Face name={f.createdByName} size={26} />
                </div>
                <div className="fx-acts">
                  {!f.archived && <button className="btn sm" onClick={() => setSending(f)}>Send</button>}
                  <button className="btn secondary sm" onClick={() => setEditing(f)}>Edit</button>
                  <span className="fx-acts-r">
                    <button className="btn quiet icon sm" onClick={() => duplicate(f)} aria-label={`Duplicate ${f.title}`} title="Duplicate">
                      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="8.5" height="8.5" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3 10.5V3.8C3 3.4 3.4 3 3.8 3h6.7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
                    </button>
                    <button className="btn quiet icon sm" onClick={async () => { await api.archiveForm(f.id, !f.archived); reload(); }} aria-label={`${f.archived ? 'Restore' : 'Archive'} ${f.title}`} title={f.archived ? 'Restore' : 'Archive'}>
                      <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">{f.archived
                        ? <path d="M3 8a5 5 0 1 0 1.5-3.5M3 3v2.5h2.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        : <><rect x="2.5" y="3" width="11" height="3" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M3.5 6v6.5c0 .3.2.5.5.5h8c.3 0 .5-.2.5-.5V6M6.5 8.5h3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></>}</svg>
                    </button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ))}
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
      <PageHead crumbs={[{ label: 'Forms', onClick: onBack }, { label: s.title }]} label={`${s.familyName} · sent ${fmtDate(s.sentAt)} by ${s.sentByName}`} title={s.title}>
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

function Builder({ form, seed, onDone }: { form: FormDef | null; seed?: Seed | null; onDone: () => void }) {
  const [title, setTitle] = useState(form?.title ?? seed?.title ?? '');
  const [intro, setIntro] = useState(form?.intro ?? seed?.intro ?? '');
  const [qs, setQs] = useState<FormQuestion[]>(form?.questions ?? seed?.questions ?? [blank(0)]);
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
      <PageHead label={form ? 'Edit form' : seed ? 'New form from a template' : 'New form'} title={title || 'Untitled form'}>
        {form && form.sent > 0 ? 'Changes apply to future sends. Forms already sent keep the questions they were sent with.' : 'Write the questions once; send the form to any family.'}
      </PageHead>
      <div className="inl" style={{ marginBottom: 14 }}>
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={!preview} className={!preview ? 'on' : ''} onClick={() => setPreview(false)}>Build</button>
          <button role="tab" aria-selected={preview} className={preview ? 'on' : ''} onClick={() => setPreview(true)}>Preview</button>
        </div>
      </div>
      {preview ? (
        <div className="fm-fill fx-preview">
          <p className="small muted fx-pv-note">As the family sees it. Nothing here is saved.</p>
          <img className="fx-pv-mark" src={`${import.meta.env.BASE_URL}favicon-64.png`} alt="" width={44} height={44} />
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
          <button className="btn secondary" onClick={() => setQs([...qs, blank(qs.length)])} disabled={qs.length >= 60}>Add a question</button>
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
