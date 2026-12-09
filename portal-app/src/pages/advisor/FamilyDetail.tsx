import { Status } from '../../ui/motion';
import { FamilyHours } from './Hours';
import { FamilyUsage } from '../../ui/usage';
import { useEffect, useState, type FormEvent } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import { AREAS, QUESTIONS, STAGES } from '../../content';
import type { Doc, Family, Invitation, Stage, User } from '../../data/types';
import { useUser } from '../../auth/AuthContext';
import TaskBoard from '../../ui/TaskBoard';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StageTrack } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';
import { ACTION_LABEL } from '../../ui/audit';
import Thread from '../../ui/Thread';
import GivingWorkspace from './Giving';
import AdvisorDiscovery from './Discovery';
import { openNewTask, useTasksChanged } from '../../ui/team';

type Tab = 'people' | 'usage' | 'discovery' | 'hours' | 'answers' | 'documents' | 'tasks' | 'giving' | 'academy' | 'messages' | 'activity';
const TABS: [Tab, string][] = [
  ['people', 'People'], ['usage', 'Usage'], ['discovery', 'Discovery'], ['answers', 'Snapshot answers'], ['hours', 'Hours'], ['documents', 'Documents'], ['tasks', 'Tasks'], ['giving', 'Giving'],
  ['academy', 'Academy'], ['messages', 'Messages'], ['activity', 'Activity'],
];

interface Core {
  family: Family;
  members: User[];
  counts: Record<string, number>;
  invites: (Invitation & { user: User })[];
}

export default function FamilyDetail() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const asked = TABS.some(([t]) => t === params.get('tab')) ? (params.get('tab') as Tab) : null;
  const [tab, setTab] = useState<Tab>(asked ?? 'people');
  useEffect(() => { if (asked) setTab(asked); }, [asked, id]); // the command menu can jump straight to a tab
  const { data, error, reload } = useLoad(async (): Promise<Core> => {
    const [family, members, counts, invites] = await Promise.all([api.family(id), api.familyMembers(id), api.answerCounts(id), api.invitations(id)]);
    return { family, members, counts, invites };
  }, [id]);
  if (!data) return <Loading error={error} />;
  const { family, members } = data;

  return (
    <>
      <PageHead label="Family" title={family.name} />
      <section className="card">
        <div className="between">
          <label className="inl">Stage
            <select value={family.stage} onChange={async (e) => { await api.setStage(id, e.target.value as Stage); reload(); }}>
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <span className="muted small">Moving stage creates that stage’s tasks, opens its Academy course, and updates HubSpot.</span>
        </div>
        <StageTrack stage={family.stage} showAll />
      </section>
      <div className="tabs wide scrollx" role="tablist">
        {TABS.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      {tab === 'people' && <People core={data} reload={reload} />}
      {tab === 'usage' && <Usage familyId={id} members={members} />}
      {tab === 'discovery' && <AdvisorDiscovery family={family} members={members} reload={reload} />}
      {tab === 'hours' && <FamilyHours familyId={id} />}
      {tab === 'answers' && <Answers familyId={id} members={members} />}
      {tab === 'documents' && <Docs familyId={id} members={members} />}
      {tab === 'tasks' && <Tasks familyId={id} members={members} stage={data.family.stage} />}
      {tab === 'giving' && <GivingWorkspace familyId={id} />}
      {tab === 'academy' && <AcademyProgress familyId={id} members={members} />}
      {tab === 'messages' && <Messages familyId={id} members={members} />}
      {tab === 'activity' && <Activity familyId={id} />}
    </>
  );
}

function People({ core, reload }: { core: Core; reload: () => void }) {
  const [f, setF] = useState({ name: '', email: '', relation: '' });
  const [err, setErr] = useState('');
  const [code, setCode] = useState('');
  async function invite(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const inv = await api.inviteMember(core.family.id, f.name, f.email, f.relation);
      setCode(inv.code);
      setF({ name: '', email: '', relation: '' });
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="grid2">
      <section className="card">
        <p className="lbl">Members</p>
        {core.members.map((m) => {
          const inv = core.invites.find((i) => i.userId === m.id && !i.acceptedAt);
          return (
            <div key={m.id} className="row">
              <div style={{ flex: 1 }}><b>{m.name}</b> <span className="muted small">{m.relation} · {m.email}</span></div>
              {m.status === 'invited'
                ? <Status tone="amber">Invited{inv ? ` · ${inv.code}` : ''}</Status>
                : <span className="pill p-done">{core.counts[m.id] ?? 0}/{QUESTIONS.length} answered</span>}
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
        {code && <p className="ok small">Invitation created. Until email is connected, send them this code; they enter it under “Accept your invitation” on the sign-in page:<br /><code>{code}</code></p>}
      </form>
    </div>
  );
}

function Answers({ familyId, members }: { familyId: string; members: User[] }) {
  const [who, setWho] = useState(members[0]?.id ?? '');
  const { data, error } = useLoad(async () => ({ answers: await api.answers(familyId), ratings: await api.ratings(familyId) }), [familyId]);
  if (!data) return <Loading error={error} />;
  const mine = data.answers.filter((a) => a.userId === who);
  const rs = data.ratings.filter((r) => r.userId === who);
  return (
    <>
      <div className="card slim">
        <label className="inl">Member
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <span className="muted small">Opening this tab is recorded and shown to the family.</span>
      </div>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Fifteen questions</p>
          {QUESTIONS.map((q) => {
            const a = mine.find((x) => x.questionId === q.id);
            return (
              <div key={q.id} className="ans">
                <b>{q.text}</b> {a && <span className={'pill ' + (a.sharedWith === 'family' ? 'p-later' : 'p-next')}>{a.sharedWith === 'family' ? 'Shared with family' : 'Only you and them'}</span>}
                <p className={a?.text ? '' : 'muted'}>{a?.text || 'Not answered yet, or kept private.'}</p>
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

function Docs({ familyId, members }: { familyId: string; members: User[] }) {
  const blank = { title: '', body: '', kind: 'snapshot' as Doc['kind'] };
  const [d, setD] = useState<Partial<Doc> & typeof blank>(blank);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [hist, setHist] = useState<string | null>(null);
  const { data, error, reload } = useLoad(async () => ({ docs: await api.documents(familyId), log: await api.activity(familyId) }), [familyId]);
  if (!data) return <Loading error={error} />;
  const nameOf = (uid: string) => members.find((m) => m.id === uid)?.name ?? 'Advisor';

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (!d.title.trim()) return setErr('Give the document a title.');
    try {
      await api.saveDocument({ ...d, familyId, file: file ? await readFile(file) : d.file });
      setD(blank);
      setFile(null);
      (e.target as HTMLFormElement).reset();
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  const advisorDocs = data.docs.filter((x) => x.status !== 'submitted');
  const submissions = data.docs.filter((x) => x.status === 'submitted');
  const history = (docId: string) => data.log.filter((e) => e.targetId === docId);
  const histRow = (x: Doc) => hist === x.id && (
    <div className="hist">
      {x.file && <FileView file={x.file} />}
      {history(x.id).map((e) => <div key={e.id} className="small">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · <b>{e.actorName}</b> {ACTION_LABEL[e.action]}</div>)}
      {history(x.id).length === 0 && <p className="muted small">No activity yet.</p>}
    </div>
  );

  return (
    <div className="grid2">
      <div className="stack">
        <section className="card">
          <p className="lbl">Your documents for this family</p>
          {advisorDocs.map((x) => (
            <div key={x.id}>
              <div className="row">
                <div style={{ flex: 1 }}><b>{x.title}</b> <span className="muted small">{x.kind} · {x.forUserId ? `for ${nameOf(x.forUserId)} only` : 'for the whole family'} · {x.status === 'published' ? `published ${fmtDate(x.publishedAt)}` : 'draft, not visible to the family'}{x.file ? ' · file attached' : ''}</span></div>
                <button className="link" onClick={() => setHist(hist === x.id ? null : x.id)}>History</button>
                {x.status === 'draft' && <button className="link" onClick={() => setD(x)}>Edit</button>}
                {x.status === 'draft' && <PublishButton to={x.forUserId ? nameOf(x.forUserId) : undefined} onPublish={async () => { await api.publishDocument(x.id); reload(); }} />}
              </div>
              {histRow(x)}
            </div>
          ))}
        </section>
        <section className="card">
          <p className="lbl">Sent by the family</p>
          {submissions.length === 0 && <p className="muted small">Nothing uploaded yet.</p>}
          {submissions.map((x) => (
            <div key={x.id}>
              <div className="row">
                <div style={{ flex: 1 }}><b>{x.title}</b> <span className="muted small">{nameOf(x.authorId)} · {fmtDate(x.createdAt)} · {x.audience === 'family' ? 'shared with family' : 'private to you'}</span></div>
                <button className="link" onClick={async () => { if (hist === x.id) return setHist(null); setHist(x.id); await api.recordDocumentView(x.id); reload(); }}>Open</button>
              </div>
              {histRow(x)}
            </div>
          ))}
        </section>
      </div>
      <form className="card" onSubmit={save}>
        <p className="lbl">{d.id ? 'Edit draft' : 'New draft'}</p>
        <label>Title<input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
        <label>Type
          <select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Doc['kind'] })}>
            <option value="snapshot">Snapshot</option><option value="discovery">Discovery</option><option value="blueprint">Blueprint</option>
            <option value="agreement">Agreement</option><option value="other">Other</option>
          </select>
        </label>
        <label>For
          <select value={d.forUserId ?? ''} onChange={(e) => setD({ ...d, forUserId: e.target.value || undefined })}>
            <option value="">The whole family</option>
            {members.filter((m) => m.role === 'family').map((m) => <option key={m.id} value={m.id}>{m.name} only</option>)}
          </select>
        </label>
        <label>Content<textarea rows={8} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} /></label>
        <label>Attach a file (optional)<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <p className="err" role="alert">{err}</p>
        <div className="qrow"><button className="btn">Save draft</button>{d.id && <button type="button" className="link" onClick={() => setD(blank)}>Cancel</button>}</div>
        <p className="muted small">Drafts stay with you. Publishing shows the document to {d.forUserId ? `${nameOf(d.forUserId)} only` : 'the whole family'}. A Discovery Report is for the person it is written about.</p>
      </form>
    </div>
  );
}

/** Two clicks to publish: publishing shows a document to the whole family, or to the one person it is for. */
function PublishButton({ onPublish, to }: { onPublish: () => void; to?: string }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <span className="qrow">
      <button className="btn" onClick={onPublish}>{to ? `Show to ${to} only` : 'Show to whole family'}</button>
      <button className="link" onClick={() => setArmed(false)}>Cancel</button>
    </span>
  ) : (
    <button className="btn ghost" onClick={() => setArmed(true)}>Publish…</button>
  );
}

function Tasks({ familyId, members, stage }: { familyId: string; members: User[]; stage: Stage }) {
  const me = useUser();
  const { data, error, reload } = useLoad(() => api.tasks(familyId), [familyId]);
  useTasksChanged(reload);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10, gap: 10, flexWrap: 'wrap' }}>
        <p className="muted small" style={{ margin: 0 }}>Each stage’s standard tasks are created automatically when you move the family on. Team-only tasks (🔒) are never shown to the family, and tasks for a later stage stay hidden until the family reaches it.</p>
        <button className="lx-btn primary" onClick={() => openNewTask({ familyId })}>New task</button>
      </div>
      <TaskBoard tasks={data} me={me} membersOf={() => members} onChange={reload} familyStage={stage} />
    </>
  );
}

function AcademyProgress({ familyId, members }: { familyId: string; members: User[] }) {
  const { data, error } = useLoad(async () => {
    const courses = await api.courses();
    const [lessons, progress] = await Promise.all([Promise.all(courses.map((c) => api.lessons(c.id))), api.progress(familyId)]);
    return { courses, lessons, progress };
  }, [familyId]);
  if (!data) return <Loading error={error} />;
  const active = members.filter((m) => m.status === 'active');
  return (
    <>
      {data.courses.map((c, i) => (
        <section key={c.id} className="card">
          <p className="lbl">{STAGES.find((s) => s.id === c.stage)?.name}</p>
          <h3>{c.title}</h3>
          <div className="scroll">
            <table className="grid">
              <thead><tr><th>Lesson</th>{active.map((m) => <th key={m.id}>{m.name.split(' ')[0]}</th>)}</tr></thead>
              <tbody>
                {data.lessons[i].map((l) => (
                  <tr key={l.id}>
                    <td>{l.title} <span className="muted small">{l.kind}</span></td>
                    {active.map((m) => {
                      const p = data.progress.find((x) => x.lessonId === l.id && x.userId === m.id);
                      return (
                        <td key={m.id}>
                          {p ? <span className="pill p-done">Done</span> : <span className="muted">–</span>}
                          {p?.response && <details><summary className="small">Response</summary><p className="small">{p.response}</p></details>}
                          {p?.file && <FileView file={p.file} />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}

function Messages({ familyId, members }: { familyId: string; members: User[] }) {
  const [thread, setThread] = useState('');
  const active = members.filter((m) => m.status === 'active');
  return (
    <>
      <div className="tabs wide scrollx" role="tablist">
        <button role="tab" aria-selected={thread === ''} className={thread === '' ? 'on' : ''} onClick={() => setThread('')}>Family thread</button>
        {active.map((m) => (
          <button key={m.id} role="tab" aria-selected={thread === m.id} className={thread === m.id ? 'on' : ''} onClick={() => setThread(m.id)}>{m.name.split(' ')[0]} (private)</button>
        ))}
      </div>
      <Thread
        key={thread || 'family'}
        familyId={familyId}
        privateTo={thread || undefined}
        note={thread ? `Private between you and ${members.find((m) => m.id === thread)?.name}. Nobody else in the family sees this.` : 'The whole family reads this thread.'}
      />
    </>
  );
}

function Usage({ familyId, members }: { familyId: string; members: User[] }) {
  const { data, error } = useLoad(() => api.usage(familyId), [familyId]);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <p className="muted small" style={{ margin: 0 }}>When each person opens the portal and which sections they use. Only the section and the time are kept, never what they typed or read, for 12 months. The family is told this on their Security page.</p>
      <FamilyUsage events={data} members={members} />
    </>
  );
}

function Activity({ familyId }: { familyId: string }) {
  const { data, error } = useLoad(() => api.activity(familyId), [familyId]);
  if (!data) return <Loading error={error} />;
  return (
    <section className="card">
      <p className="lbl">Activity</p>
      <p className="muted small" style={{ margin: 0 }}>Every sign-in, view and change for this family. Families see the entries made by Entruvant staff.</p>
      {data.map((e) => (
        <div key={e.id} className="row small">
          <span style={{ flex: 1 }}><b>{e.actorName}</b> {ACTION_LABEL[e.action]}{e.target ? `: ${e.target}` : ''}</span>
          <span className="muted">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
        </div>
      ))}
    </section>
  );
}
