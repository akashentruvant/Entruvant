import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import { useTeam } from './team';
import { STAGES, stageIndex } from '../content';
import { localDay, fmtDate, useLoad } from './hooks';
import type { Stage, Task, TaskComment, TaskPriority, TaskStatus, User } from '../data/types';
import { DateInput } from './DateField';

// The shared task board (scoping document, Release 1): board and list, owners, due dates, priority,
// checklists, comments and drag and drop. Used by families and advisors alike; the database decides
// what each person may change, and the board only offers what it will allow:
//   advisors manage every task in their families;
//   family members move and tick their own and whole-family tasks, and fully edit only tasks they created.

export const COLUMNS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'To do' },
  { id: 'doing', label: 'In progress' },
  { id: 'done', label: 'Done' },
];
const PRIORITY: Record<TaskPriority, string> = { high: 'High', normal: 'Normal', low: 'Low' };
const today = () => localDay();
const overdue = (t: Task) => !!t.due && !t.done && t.due < today();

type Props = {
  tasks: Task[];
  me: User;
  /** Members of a task's family, for names and (advisors) assigning. */
  membersOf: (familyId?: string) => User[];
  onChange: () => void;
  /** Shown on cards when the board spans several families. */
  familyName?: (familyId?: string) => string;
  view?: 'board' | 'list';
  /** The family's current stage: tasks for later stages are marked as hidden from the family. */
  familyStage?: Stage;
};

export default function TaskBoard({ tasks, me, membersOf, onChange, familyName, view: initial = 'board', familyStage }: Props) {
  const advisor = me.role === 'advisor';
  const [view, setView] = useState<'board' | 'list'>(initial);
  const [who, setWho] = useState<'all' | 'mine'>('all');
  const [open, setOpen] = useState<string>();
  const [dragging, setDragging] = useState<string>();
  const [over, setOver] = useState<TaskStatus>();
  const [err, setErr] = useState('');

  const canWork = (t: Task) => advisor || !t.assigneeId || t.assigneeId === me.id;
  const canEdit = (t: Task) => advisor || t.createdBy === me.id;
  const team = useTeam(me.id, advisor);
  const nameOf = (t: Task) => (!t.assigneeId ? (t.visibility === 'team' ? 'Nobody yet' : 'Whole family') : t.assigneeId === me.id ? 'You'
    : membersOf(t.familyId).find((m) => m.id === t.assigneeId)?.name ?? team.find((m) => m.id === t.assigneeId)?.name ?? 'Someone');
  const shown = tasks.filter((t) => who === 'all' || (advisor ? true : !t.assigneeId || t.assigneeId === me.id));
  const inCol = (c: TaskStatus) => shown.filter((t) => t.status === c).sort((a, b) => a.position - b.position);

  async function move(t: Task, status: TaskStatus, before?: Task) {
    const col = inCol(status).filter((x) => x.id !== t.id);
    let position: number;
    if (before) {
      const i = col.findIndex((x) => x.id === before.id);
      const prev = col[i - 1]?.position ?? before.position - 1;
      position = (prev + before.position) / 2;
    } else position = (col[col.length - 1]?.position ?? 0) + 1;
    setErr('');
    try {
      await api.updateTask(t.id, { status, position });
      onChange();
    } catch (e) { setErr((e as Error).message); }
  }

  function drop(status: TaskStatus, before?: Task) {
    const t = tasks.find((x) => x.id === dragging);
    setDragging(undefined); setOver(undefined);
    if (t && canWork(t) && (t.status !== status || before?.id !== t.id)) move(t, status, before);
  }

  const openTask = tasks.find((t) => t.id === open);
  return (
    <>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <span role="group" aria-label="View">
          <button className={view === 'board' ? 'btn' : 'btn ghost'} style={SMALL} onClick={() => setView('board')} aria-pressed={view === 'board'}>Board</button>{' '}
          <button className={view === 'list' ? 'btn' : 'btn ghost'} style={SMALL} onClick={() => setView('list')} aria-pressed={view === 'list'}>List</button>
        </span>
        {!advisor && (
          <span role="group" aria-label="Whose tasks" style={{ marginLeft: 8 }}>
            <button className={who === 'all' ? 'btn' : 'btn ghost'} style={SMALL} onClick={() => setWho('all')} aria-pressed={who === 'all'}>Everyone</button>{' '}
            <button className={who === 'mine' ? 'btn' : 'btn ghost'} style={SMALL} onClick={() => setWho('mine')} aria-pressed={who === 'mine'}>Mine</button>
          </span>
        )}
        <span className="small muted" style={{ marginLeft: 'auto' }}>
          {shown.filter((t) => !t.done).length} open · {shown.filter(overdue).length} overdue
        </span>
      </div>
      {err && <p className="err" role="alert">{err}</p>}

      {view === 'board' ? (
        <div className="scroll">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(220px, 1fr))', gap: 12 }}>
            {COLUMNS.map((c) => (
              <section key={c.id} className="card" aria-label={c.label}
                style={{ margin: 0, padding: 12, minHeight: 160, outline: over === c.id ? '2px dashed var(--gold, #C08A2B)' : undefined }}
                onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(c.id); } }}
                onDragLeave={() => setOver(undefined)}
                onDrop={(e) => { e.preventDefault(); drop(c.id); }}>
                <p className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{c.label}</span><span>{inCol(c.id).length}</span></p>
                {inCol(c.id).map((t) => (
                  <Card key={t.id} t={t} owner={nameOf(t)} family={familyName?.(t.familyId)} movable={canWork(t)} ahead={advisor && !!familyStage && !!t.stage && stageIndex(t.stage) > stageIndex(familyStage)}
                    onOpen={() => setOpen(t.id)}
                    onDragStart={() => setDragging(t.id)} onDragEnd={() => { setDragging(undefined); setOver(undefined); }}
                    onDropBefore={() => drop(c.id, t)} />
                ))}
                {inCol(c.id).length === 0 && <p className="small muted">{dragging ? 'Drop here' : 'Nothing here.'}</p>}
              </section>
            ))}
          </div>
        </div>
      ) : (
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>Done</th><th>Task</th>{familyName && <th>Family</th>}<th>For</th><th>Due</th><th>Priority</th><th>Status</th><th>Checklist</th><th>Comments</th></tr></thead>
            <tbody>
              {[...shown].sort((a, b) => COLUMNS.findIndex((c) => c.id === a.status) - COLUMNS.findIndex((c) => c.id === b.status) || (a.due ?? '9').localeCompare(b.due ?? '9')).map((t) => (
                <tr key={t.id}>
                  <td><input type="checkbox" checked={t.done} disabled={!canWork(t)} aria-label={`Mark “${t.title}” done`}
                    onChange={async () => { try { await api.updateTask(t.id, { status: t.done ? 'todo' : 'done' }); onChange(); } catch (e) { setErr((e as Error).message); } }} /></td>
                  <td><button className="link" onClick={() => setOpen(t.id)}><span className={t.done ? 'struck' : ''}>{t.title}</span></button></td>
                  {familyName && <td className="small">{familyName(t.familyId)}</td>}
                  <td className="small">{nameOf(t)}</td>
                  <td className="small nowrap" style={overdue(t) ? LATE : undefined}>{fmtDate(t.due)}</td>
                  <td><Priority p={t.priority} /></td>
                  <td className="small">{COLUMNS.find((c) => c.id === t.status)?.label}</td>
                  <td className="small">{t.checklist.length ? `${t.checklist.filter((i) => i.done).length}/${t.checklist.length}` : ''}</td>
                  <td className="small">{t.commentCount || ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length === 0 && <p className="muted">No tasks yet.</p>}
        </div>
      )}
      <p className="small muted" style={{ marginTop: 8 }}>
        Drag a card to move it, or open it and choose its status. {advisor ? 'Families see every task in their family, with its checklist and comments, except tasks marked Team only.' : 'Everyone in your family and your advisor can see tasks, checklists and comments.'}
      </p>

      {openTask && (
        <Drawer t={openTask} me={me} owner={nameOf(openTask)} members={membersOf(openTask.familyId)} family={familyName?.(openTask.familyId)}
          canWork={canWork(openTask)} canEdit={canEdit(openTask)} advisor={advisor}
          onClose={() => setOpen(undefined)} onChange={onChange} />
      )}
    </>
  );
}

const SMALL = { padding: '4px 12px', fontSize: 13 } as const;
const LATE = { color: '#A33A2A', fontWeight: 600 } as const;

function Priority({ p }: { p: TaskPriority }) {
  if (p === 'normal') return <span className="small muted">Normal</span>;
  return (
    <span className="pill" style={p === 'high' ? { background: '#F6DCD5', color: '#8A2E1F' } : { background: '#ECEAE4', color: '#5A5A5A' }}>
      {PRIORITY[p]}
    </span>
  );
}

function Card({ t, owner, family, movable, ahead, onOpen, onDragStart, onDragEnd, onDropBefore }: {
  t: Task; owner: string; family?: string; movable: boolean; ahead?: boolean;
  onOpen: () => void; onDragStart: () => void; onDragEnd: () => void; onDropBefore: () => void;
}) {
  const ticked = t.checklist.filter((i) => i.done).length;
  return (
    <div draggable={movable} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.id); onDragStart(); }} onDragEnd={onDragEnd}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onDropBefore(); }}
      style={{ background: 'var(--paper, #fff)', border: '1px solid var(--line, #E3DBCD)', borderRadius: 8, padding: 10, marginBottom: 8, cursor: movable ? 'grab' : 'default' }}>
      <button className="link" onClick={onOpen} style={{ textAlign: 'left', fontWeight: 600 }}>
        <span className={t.done ? 'struck' : ''}>{t.title}</span>
      </button>
      {family && <p className="small muted" style={{ margin: '2px 0 0' }}>{family}</p>}
      {t.visibility === 'team' && <p className="small" style={{ margin: '2px 0 0', color: 'var(--goldtx)', fontWeight: 600 }}>🔒 Team only</p>}
      {ahead && t.visibility !== 'team' && <p className="small" style={{ margin: '2px 0 0', color: 'var(--mute)', fontWeight: 600 }}>⏳ Family sees this at {STAGES.find((s) => s.id === t.stage)?.name}</p>}
      <p className="small muted" style={{ margin: '4px 0 0', display: 'flex', flexWrap: 'wrap', gap: '2px 8px', alignItems: 'center' }}>
        <span>{owner}</span>
        {t.due && <span style={overdue(t) ? LATE : undefined}>{overdue(t) ? 'overdue · ' : 'due '}{fmtDate(t.due)}</span>}
        {t.priority !== 'normal' && <Priority p={t.priority} />}
        {t.checklist.length > 0 && <span title="Checklist">☑ {ticked}/{t.checklist.length}</span>}
        {t.commentCount > 0 && <span title="Comments">💬 {t.commentCount}</span>}
        {t.stage && <span>{STAGES.find((s) => s.id === t.stage)?.name}</span>}
      </p>
    </div>
  );
}

export function Drawer({ t, me, owner, members, family, canWork, canEdit, advisor, onClose, onChange }: {
  t: Task; me: User; owner: string; members: User[]; family?: string; canWork: boolean; canEdit: boolean; advisor: boolean;
  onClose: () => void; onChange: () => void;
}) {
  const [f, setF] = useState({ title: t.title, notes: t.notes, due: t.due ?? '', priority: t.priority, assigneeId: t.assigneeId ?? '' });
  const team = useTeam(me.id, advisor);
  const [item, setItem] = useState('');
  const [comment, setComment] = useState('');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState('');
  const comments = useLoad(() => api.taskComments(t.id), [t.id, t.commentCount]);
  const box = useRef<HTMLDivElement>(null);
  const dirty = f.title !== t.title || f.notes !== t.notes || f.due !== (t.due ?? '') || f.priority !== t.priority || f.assigneeId !== (t.assigneeId ?? '');

  useEffect(() => {
    box.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  async function run(fn: () => Promise<unknown>, done?: string) {
    setErr(''); setSaved('');
    try { await fn(); onChange(); if (done) setSaved(done); } catch (e) { setErr((e as Error).message); }
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    await run(() => api.updateTask(t.id, { title: f.title, notes: f.notes, due: f.due, priority: f.priority, ...(advisor ? { assigneeId: f.assigneeId } : {}) }), 'Saved.');
  }

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(20,30,50,.35)', zIndex: 50, display: 'flex', justifyContent: 'flex-end' }}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t.title} onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--cream, #FBF8F3)', width: 'min(560px, 100%)', height: '100%', overflowY: 'auto', padding: 24, boxShadow: '-8px 0 24px rgba(0,0,0,.12)', outline: 'none' }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <p className="lbl" style={{ flex: 1, margin: 0 }}>{family ? `${family} · ` : ''}{t.visibility === 'team' ? 'Team task' : 'Task'}</p>
          <button className="link" onClick={onClose}>Close</button>
        </div>

        {advisor && (t.visibility === 'team'
          ? <p className="small" style={{ background: '#FBF4E6', border: '1px solid #EBD7B0', borderRadius: 8, padding: '6px 10px', color: 'var(--goldtx)' }}>🔒 Team only. {t.familyId ? 'The family cannot see this task or its comments.' : 'Not about any family.'}</p>
          : <p className="small muted">The family can see this task, its checklist and comments.</p>)}
        <label className="small">Status
          <select value={t.status} disabled={!canWork} onChange={(e) => run(() => api.updateTask(t.id, { status: e.target.value as TaskStatus }))}>
            {COLUMNS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        {!canWork && <p className="small muted">This task is {owner === 'Whole family' ? 'for the whole family' : `for ${owner}`}; only they or your advisor can move it.</p>}

        {canEdit ? (
          <form onSubmit={save} style={{ marginTop: 12 }}>
            <label>Task<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
            <label>Notes<textarea rows={3} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Anything that helps" /></label>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              <label style={{ flex: 1 }}>Due<DateInput value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></label>
              <label style={{ flex: 1 }}>Priority
                <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as TaskPriority })}>
                  {(['high', 'normal', 'low'] as const).map((p) => <option key={p} value={p}>{PRIORITY[p]}</option>)}
                </select>
              </label>
              {advisor && (
                <label style={{ flex: 1 }}>For
                  <select value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}>
                    <option value="">{t.visibility === 'team' ? 'Nobody yet' : 'Whole family'}</option>
                    {t.visibility === 'family' && members.some((m) => m.role === 'family') && (
                      <optgroup label="Family">{members.filter((m) => m.role === 'family').map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>
                    )}
                    {team.length > 0 && <optgroup label="Entruvant team">{team.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.name} (you)` : m.name}</option>)}</optgroup>}
                  </select>
                </label>
              )}
            </div>
            <button className="btn" disabled={!dirty}>Save changes</button> <span className="small muted" role="status">{saved}</span>
          </form>
        ) : (
          <div style={{ marginTop: 12 }}>
            <h2 style={{ margin: '0 0 4px' }}>{t.title}</h2>
            <p className="small muted">{owner}{t.due ? ` · due ${fmtDate(t.due)}` : ''} · {PRIORITY[t.priority]} priority</p>
            {t.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{t.notes}</p>}
            {t.templateKey === 'corn-travel' && me.role === 'family' && <p><Link className="btn" to="/family/travel">Fill in your travel preferences</Link></p>}
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}

        <section style={{ marginTop: 20 }}>
          <p className="lbl">Checklist {t.checklist.length > 0 && `(${t.checklist.filter((i) => i.done).length}/${t.checklist.length})`}</p>
          {t.checklist.map((i) => (
            <div key={i.id} className="row">
              <label className="todo" style={{ flex: 1 }}>
                <input type="checkbox" checked={i.done} disabled={!canWork} onChange={() => run(() => api.setTaskItemDone(i.id, !i.done))} />
                <span className={i.done ? 'struck' : ''}>{i.title}</span>
              </label>
              {(advisor || i.createdBy === me.id) && <button className="link small" onClick={() => run(() => api.deleteTaskItem(i.id))} aria-label={`Remove “${i.title}”`}>Remove</button>}
            </div>
          ))}
          {t.checklist.length === 0 && !canEdit && <p className="small muted">No checklist.</p>}
          {canEdit && (
            <form className="qrow" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.addTaskItem(t.id, item); setItem(''); }); }}>
              <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Add a checklist item" aria-label="New checklist item" />
              <button className="btn ghost" disabled={!item.trim()}>Add</button>
            </form>
          )}
        </section>

        <section style={{ marginTop: 20 }}>
          <p className="lbl">Comments</p>
          {!comments.data ? <p className="small muted">{comments.error ?? 'Loading…'}</p> : comments.data.length === 0 ? <p className="small muted">No comments yet.</p> : (
            comments.data.map((c: TaskComment) => (
              <div key={c.id} style={{ borderTop: '1px solid var(--line, #E3DBCD)', padding: '8px 0' }}>
                <p className="small" style={{ margin: 0 }}><b>{c.authorId === me.id ? 'You' : c.authorName}</b> <span className="muted">· {new Date(c.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span></p>
                <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{c.body}</p>
              </div>
            ))
          )}
          <form onSubmit={(e) => { e.preventDefault(); run(async () => { await api.addTaskComment(t.id, comment); setComment(''); comments.reload(); }); }}>
            <label className="small">Add a comment<textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
            <button className="btn ghost" disabled={!comment.trim()}>Post comment</button>
            <p className="small muted">Everyone in the family and the advisor can read comments. They cannot be edited or deleted.</p>
          </form>
        </section>
      </div>
    </div>
  );
}
