import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../data';
import { AREAS, QUESTIONS, STAGES } from '../../content';
import type { Answer, Doc, Family, Invitation, Rating, Stage, Task, User } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import Thread from '../../ui/Thread';

type Tab = 'people' | 'answers' | 'documents' | 'tasks' | 'messages';

export default function FamilyDetail() {
  const { id = '' } = useParams();
  const [tab, setTab] = useState<Tab>('people');
  const { data, error, reload } = useLoad(async () => {
    const [family, members, answers, ratings, docs, tasks, invites] = await Promise.all([
      api.family(id), api.familyMembers(id), api.answers(id), api.ratings(id), api.documents(id), api.tasks(id), api.invitations(id),
    ]);
    return { family, members, answers, ratings, docs, tasks, invites };
  }, [id]);
  if (!data) return <Loading error={error} />;
  const { family, members } = data;

  return (
    <>
      <PageHead label="Family" title={family.name} />
      <div className="between card slim">
        <label className="inl">Stage
          <select value={family.stage} onChange={async (e) => { await api.setStage(id, e.target.value as Stage); reload(); }}>
            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <span className="muted small">Changing the stage updates every member’s journey and the partner’s totals.</span>
      </div>
      <div className="tabs wide" role="tablist">
        {(['people', 'answers', 'documents', 'tasks', 'messages'] as Tab[]).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>
      {tab === 'people' && <People data={data} familyId={id} reload={reload} />}
      {tab === 'answers' && <Answers members={members} answers={data.answers} ratings={data.ratings} />}
      {tab === 'documents' && <Docs familyId={id} docs={data.docs} reload={reload} />}
      {tab === 'tasks' && <Tasks familyId={id} members={members} tasks={data.tasks} reload={reload} />}
      {tab === 'messages' && <Thread familyId={id} />}
    </>
  );
}

interface Data {
  family: Family;
  members: User[];
  answers: Answer[];
  ratings: Rating[];
  docs: Doc[];
  tasks: Task[];
  invites: (Invitation & { user: User })[];
}

function People({ data, familyId, reload }: { data: Data; familyId: string; reload: () => void }) {
  const [f, setF] = useState({ name: '', email: '', relation: '' });
  const [err, setErr] = useState('');
  const [link, setLink] = useState('');
  async function invite(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const inv = await api.inviteMember(familyId, f.name, f.email, f.relation);
      setLink(inv.code);
      setF({ name: '', email: '', relation: '' });
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  const answered = (uid: string) => data.answers.filter((a) => a.userId === uid && a.text.trim()).length;
  return (
    <div className="grid2">
      <section className="card">
        <p className="lbl">Members</p>
        {data.members.map((m) => {
          const inv = data.invites.find((i) => i.userId === m.id && !i.acceptedAt);
          return (
            <div key={m.id} className="row">
              <div style={{ flex: 1 }}><b>{m.name}</b> <span className="muted small">{m.relation} · {m.email}</span></div>
              {m.status === 'invited'
                ? <span className="pill p-next" title={inv ? `Code ${inv.code}` : ''}>Invited{inv ? ` · ${inv.code}` : ''}</span>
                : <span className="pill p-done">{answered(m.id)}/{QUESTIONS.length} answered</span>}
            </div>
          );
        })}
      </section>
      <form className="card" onSubmit={invite}>
        <p className="lbl">Invite a family member</p>
        <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label>Relation<input value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })} placeholder="Son, Daughter, Parent…" /></label>
        <p className="err" role="alert">{err}</p>
        <button className="btn">Create invitation</button>
        {link && <p className="ok small">Invitation created. Until email is connected, send them this code; they enter it under “Accept your invitation” on the sign-in page:<br /><code>{link}</code></p>}
      </form>
    </div>
  );
}

function Answers({ members, answers, ratings }: { members: User[]; answers: Data['answers']; ratings: Data['ratings'] }) {
  const [who, setWho] = useState(members[0]?.id ?? '');
  const mine = answers.filter((a) => a.userId === who);
  const rs = ratings.filter((r) => r.userId === who);
  return (
    <>
      <div className="card slim">
        <label className="inl">Member
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <span className="muted small">Visible to you as their advisor. Items marked private are not visible to the rest of the family.</span>
      </div>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Fifteen questions</p>
          {QUESTIONS.map((q) => {
            const a = mine.find((x) => x.questionId === q.id);
            return (
              <div key={q.id} className="ans">
                <b>{q.text}</b> {a && <span className={'pill ' + (a.shareWithFamily ? 'p-later' : 'p-next')}>{a.shareWithFamily ? 'Shared with family' : 'Private'}</span>}
                <p className={a?.text ? '' : 'muted'}>{a?.text || 'Not answered yet.'}</p>
              </div>
            );
          })}
        </section>
        <section className="card">
          <p className="lbl">Ten areas (today → in a year)</p>
          {AREAS.map((area) => {
            const r = rs.find((x) => x.area === area);
            return (
              <div key={area} className="row">
                <span style={{ flex: 1 }}>{area}</span>
                <b>{r ? `${r.now} → ${r.hope}` : '–'}</b>
              </div>
            );
          })}
        </section>
      </div>
    </>
  );
}

function Docs({ familyId, docs, reload }: { familyId: string; docs: Doc[]; reload: () => void }) {
  const blank = { title: '', body: '', kind: 'snapshot' as Doc['kind'] };
  const [d, setD] = useState<Partial<Doc> & typeof blank>(blank);
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!d.title.trim()) return setErr('Give the document a title.');
    await api.saveDocument({ ...d, familyId });
    setD(blank);
    setErr('');
    reload();
  }
  return (
    <div className="grid2">
      <section className="card">
        <p className="lbl">Documents</p>
        {docs.map((x) => (
          <div key={x.id} className="row">
            <div style={{ flex: 1 }}><b>{x.title}</b> <span className="muted small">{x.kind} · {x.status === 'published' ? `published ${fmtDate(x.publishedAt)}` : 'draft, not visible to family'}</span></div>
            <button className="link" onClick={() => setD(x)}>Edit</button>
            {x.status === 'draft' && <PublishButton onPublish={async () => { await api.publishDocument(x.id); reload(); }} />}
          </div>
        ))}
      </section>
      <form className="card" onSubmit={save}>
        <p className="lbl">{d.id ? 'Edit document' : 'New draft'}</p>
        <label>Title<input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
        <label>Type
          <select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Doc['kind'] })}>
            <option value="snapshot">Snapshot</option><option value="blueprint">Blueprint</option><option value="agreement">Agreement</option><option value="other">Other</option>
          </select>
        </label>
        <label>Content<textarea rows={10} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} /></label>
        <p className="err" role="alert">{err}</p>
        <div className="qrow"><button className="btn">Save draft</button>{d.id && <button type="button" className="link" onClick={() => setD(blank)}>Cancel</button>}</div>
      </form>
    </div>
  );
}

function Tasks({ familyId, members, tasks, reload }: { familyId: string; members: User[]; tasks: Data['tasks']; reload: () => void }) {
  const [t, setT] = useState({ title: '', assignee: '', due: '' });
  const nameOf = (id?: string) => (id ? members.find((m) => m.id === id)?.name : 'Whole family');
  return (
    <div className="grid2">
      <section className="card">
        <p className="lbl">Tasks</p>
        {tasks.map((x) => (
          <div key={x.id} className="row">
            <span style={{ flex: 1 }} className={x.done ? 'struck' : ''}>{x.title}</span>
            <span className="muted small">{nameOf(x.assigneeId)}{x.due ? ` · due ${fmtDate(x.due)}` : ''}</span>
          </div>
        ))}
      </section>
      <form className="card" onSubmit={async (e) => { e.preventDefault(); if (!t.title.trim()) return; await api.addTask(familyId, t.title, t.assignee, t.due); setT({ title: '', assignee: '', due: '' }); reload(); }}>
        <p className="lbl">Add a task</p>
        <label>Task<input value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} /></label>
        <label>For
          <select value={t.assignee} onChange={(e) => setT({ ...t, assignee: e.target.value })}>
            <option value="">Whole family</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label>Due<input type="date" value={t.due} onChange={(e) => setT({ ...t, due: e.target.value })} /></label>
        <button className="btn">Add task</button>
      </form>
    </div>
  );
}

/** Two clicks to publish: publishing shows a document to the whole family. */
function PublishButton({ onPublish }: { onPublish: () => void }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <span className="qrow">
      <button className="btn" onClick={onPublish}>Show to whole family</button>
      <button className="link" onClick={() => setArmed(false)}>Cancel</button>
    </span>
  ) : (
    <button className="btn ghost" onClick={() => setArmed(true)}>Publish…</button>
  );
}
