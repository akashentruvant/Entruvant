import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import { QUESTIONS, STAGES } from '../../content';
import type { Family, Task, User } from '../../data/types';
import { localDay, fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StagePill, StageTrack } from '../../ui/bits';
import { Avatar, Peek, TaskIcon, Toolbar, typing, useListKeys } from '../../ui/lin';
import { ago } from './staff';

type Row = { f: Family; members: User[]; answers: number; tasks: Task[] };

export default function Families() {
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const [creating, setCreating] = useState(params.get('new') === '1');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [n, setN] = useState(0);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const { data, error } = useLoad(async () => {
    const fams = await api.myFamilies();
    const rows: Row[] = await Promise.all(fams.map(async (f) => {
      const [members, counts, tasks] = await Promise.all([api.familyMembers(f.id), api.answerCounts(f.id), api.tasks(f.id)]);
      return { f, members, answers: Object.values(counts).reduce((a, b) => a + b, 0), tasks };
    }));
    return { rows, requests: (await api.deletionRequests()).filter((r) => r.status === 'open') };
  }, [n]);

  const shown = (data?.rows ?? []).filter((r) => r.f.name.toLowerCase().includes(q.toLowerCase()));
  const groups = STAGES.map((s) => ({ s, rows: shown.filter((r) => r.f.stage === s.id) })).filter((g) => g.rows.length);
  const flat = groups.flatMap((g) => g.rows);
  const [cursor, setCursor] = useListKeys(flat.length, (i) => flat[i] && setOpen(flat[i].f.id), {
    onEscape: () => setOpen(null), onMove: (i) => open && flat[i] && setOpen(flat[i].f.id),
  });

  // "c" creates a family, as in most fast trackers.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (!typing(e) && e.key === 'c' && !document.querySelector('.cmdk')) { e.preventDefault(); setCreating(true); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  useEffect(() => { if (creating) input.current?.focus(); }, [creating]);

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      const f = await api.createFamily(name);
      nav(`/advisor/families/${f.id}`);
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  async function close(id: string, status: 'done' | 'withdrawn') {
    await api.closeDeletionRequest(id, status);
    setN(n + 1);
  }

  if (!data) return <Loading error={error} />;
  const famName = (id?: string) => data.rows.find((x) => x.f.id === id)?.f.name ?? '';
  const current = data.rows.find((r) => r.f.id === open);

  return (
    <div className="rm">
      <PageHead title="Families" actions={<button className="btn" onClick={() => { setCreating(true); setParams({}); }}>New family <kbd>c</kbd></button>}>
        {data.rows.length} {data.rows.length === 1 ? 'family' : 'families'}
      </PageHead>

      {data.requests.length > 0 && (
        <section className="lx-alert">
          <b>Deletion requests</b>
          <span className="small muted">Confirm with the person first, carry out the deletion (README, “Deleting a member”), then mark it done.</span>
          {data.requests.map((r) => (
            <div key={r.id} className="lx-alert-row">
              <span style={{ flex: 1 }}><b>{r.requesterName}</b>, {famName(r.familyId)}: {r.scope === 'family' ? 'the whole family' : 'their own information'} · {fmtDate(r.createdAt)}{r.note && <> · “{r.note}”</>}</span>
              <button className="btn secondary sm" onClick={() => close(r.id, 'done')}>Mark done</button>
              <button className="link small" onClick={() => close(r.id, 'withdrawn')}>Withdrawn</button>
            </div>
          ))}
        </section>
      )}

      <Toolbar>
        <input className="lx-filter" value={q} onChange={(e) => { setQ(e.target.value); setCursor(0); }} placeholder="Filter families…" aria-label="Filter families" />
      </Toolbar>

      {creating && (
        <form className="lx-create" onSubmit={create}>
          <input ref={input} value={name} onChange={(e) => setName(e.target.value)} placeholder="Family name, for example The Smith family" aria-label="Family name"
            onKeyDown={(e) => e.key === 'Escape' && setCreating(false)} />
          <button className="btn sm" disabled={!name.trim()}>Create</button>
          <button type="button" className="link small" onClick={() => setCreating(false)}>Cancel</button>
          {err && <p className="err small" role="alert">{err}</p>}
        </form>
      )}

      <div className="rm-list">
        {groups.map((g) => (
          <section key={g.s.id} className="rm-group">
            <header><b>{g.s.name}</b><span className="rm-count">{g.rows.length}</span><span className="rm-sub">{g.s.step}</span></header>
            {g.rows.map((r) => {
              const i = flat.indexOf(r);
              const open_ = r.tasks.filter((t) => !t.done);
              const late = open_.filter((t) => t.due && t.due < localDay()).length;
              const active = r.members.filter((m) => m.status === 'active');
              return (
                <button key={r.f.id} data-i={i} className={`rm-row ${i === cursor ? 'cur' : ''} ${open === r.f.id ? 'sel' : ''}`}
                  onClick={() => { setCursor(i); setOpen(r.f.id); }} onDoubleClick={() => nav(`/advisor/families/${r.f.id}`)} onMouseMove={() => i !== cursor && setCursor(i)}>
                  <span className="rm-title">{r.f.name}</span>
                  <span className="rm-meta">
                    {late > 0 && <span className="rm-tag lx-late">{late} overdue</span>}
                    <span className="lx-stat" title="Open tasks"><TaskIcon s="todo" />{open_.length}</span>
                    <span className="lx-stat" title="Answers">✎ {r.answers}</span>
                    <span className="lx-stack">{active.slice(0, 4).map((m) => <Avatar key={m.id} id={m.id} name={m.name} />)}</span>
                    <span className="rm-date">{fmtDate(r.f.createdAt)}</span>
                  </span>
                </button>
              );
            })}
          </section>
        ))}
        {flat.length === 0 && <p className="lx-empty">{q ? 'No family matches.' : 'No families yet. Press c to add one.'}</p>}
      </div>

      {current && <FamilyPeek r={current} onClose={() => setOpen(null)} />}
    </div>
  );
}

function FamilyPeek({ r, onClose }: { r: Row; onClose: () => void }) {
  const { f, members, tasks } = r;
  const msgs = useLoad(() => api.messages(f.id), [f.id]);
  const last = msgs.data?.slice(-1)[0];
  const lastFrom = last && members.find((m) => m.id === last.fromUserId);
  const todo = tasks.filter((t) => !t.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).slice(0, 5);
  const tab = (t: string) => `/advisor/families/${f.id}?tab=${t}`;
  return (
    <Peek label="Family" onClose={onClose}>
      <h2>{f.name}</h2>
      <div className="lx-row"><StagePill stage={f.stage} /><span className="small muted">Since {fmtDate(f.createdAt)}</span></div>
      <div className="lx-actions">
        <Link className="btn sm" to={`/advisor/families/${f.id}`}>Open family</Link>
        <Link className="btn secondary sm" to={tab('messages')}>Message</Link>
        <Link className="btn secondary sm" to={tab('tasks')}>Tasks</Link>
        <Link className="btn secondary sm" to={tab('giving')}>Giving</Link>
      </div>
      <StageTrack stage={f.stage} showAll vertical />
      <dl className="rm-props">
        <dt>Members</dt>
        <dd style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          {members.length === 0 && <span className="muted">Nobody invited yet</span>}
          {members.map((m) => <span key={m.id} className="lx-row"><Avatar id={m.id} name={m.name} /> <Link to={`/people/${m.id}`}>{m.name}</Link> <span className="small muted">{m.relation}{m.status === 'invited' ? ' · invited' : ''}</span></span>)}
        </dd>
        <dt>Answers</dt><dd>{r.answers} of {members.filter((m) => m.status === 'active').length * QUESTIONS.length}</dd>
        <dt>Last message</dt>
        <dd style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
          {!msgs.data ? <span className="muted">…</span> : !last ? <span className="muted">None yet</span> : (
            <><span className="small muted">{lastFrom?.name ?? 'Entruvant'} · {ago(last.at)}</span><span className="lx-quote">{last.body.length > 180 ? last.body.slice(0, 180) + '…' : last.body}</span></>
          )}
        </dd>
      </dl>
      <div>
        <p className="lbl">Open tasks</p>
        {todo.length === 0 && <p className="small muted">Nothing open.</p>}
        {todo.map((t) => (
          <Link key={t.id} to={tab('tasks')} className="lx-mini">
            <TaskIcon s={t.status} /><span style={{ flex: 1 }}>{t.title}</span><span className="small muted">{t.due ? fmtDate(t.due) : ''}</span>
          </Link>
        ))}
      </div>
    </Peek>
  );
}
