import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Task } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Drawer } from '../../ui/TaskBoard';
import { Avatar, PriorityIcon, Seg, TaskIcon, Toolbar, useListKeys } from '../../ui/lin';
import { myFamiliesWithMembers } from './staff';

const day = (n = 0) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
type Show = 'open' | 'all';

/** Every task across the families you look after, grouped by when it is due. */
export default function AllTasks() {
  const me = useUser();
  const [show, setShow] = useState<Show>('open');
  const [fam, setFam] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const [ctx, tasks] = await Promise.all([myFamiliesWithMembers(), api.allTasks()]);
    return { ...ctx, tasks };
  }, []);

  const tasks = (data?.tasks ?? []).filter((t) => (show === 'all' || !t.done) && (!fam || t.familyId === fam));
  const byDue = (a: Task, b: Task) => (a.due ?? '9').localeCompare(b.due ?? '9') || ({ high: 0, normal: 1, low: 2 }[a.priority] - { high: 0, normal: 1, low: 2 }[b.priority]);
  const groups = [
    { key: 'late', title: 'Overdue', rows: tasks.filter((t) => !t.done && t.due && t.due < day()) },
    { key: 'week', title: 'Due this week', rows: tasks.filter((t) => !t.done && t.due && t.due >= day() && t.due <= day(7)) },
    { key: 'later', title: 'Later', rows: tasks.filter((t) => !t.done && t.due && t.due > day(7)) },
    { key: 'none', title: 'No due date', rows: tasks.filter((t) => !t.done && !t.due) },
    { key: 'done', title: 'Done', rows: tasks.filter((t) => t.done) },
  ].map((g) => ({ ...g, rows: [...g.rows].sort(byDue) })).filter((g) => g.rows.length);
  const flat = groups.flatMap((g) => g.rows);
  const [cursor, setCursor] = useListKeys(flat.length, (i) => flat[i] && setOpen(flat[i].id), { onEscape: () => setOpen(null) });

  if (!data) return <Loading error={error} />;
  const owner = (t: Task) => (t.assigneeId ? data.membersOf(t.familyId).find((m) => m.id === t.assigneeId)?.name ?? 'Someone' : undefined);
  const current = data.tasks.find((t) => t.id === open);

  async function toggle(t: Task) {
    setBusy(t.id);
    try { await api.updateTask(t.id, { status: t.done ? 'todo' : 'done' }); reload(); } finally { setBusy(''); }
  }

  return (
    <div className="rm">
      <div className="lx-head">
        <h1>Tasks</h1>
        <span className="rm-count">{data.tasks.filter((t) => !t.done).length} open</span>
      </div>
      <Toolbar>
        <Seg label="Show" value={show} onChange={(v) => { setShow(v); setCursor(0); }} options={[['open', 'Open'], ['all', 'Everything']]} />
        <select className="lx-select" value={fam} onChange={(e) => { setFam(e.target.value); setCursor(0); }} aria-label="Family">
          <option value="">All families</option>
          {data.families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
      </Toolbar>
      <div className="rm-list">
        {groups.map((g) => (
          <section key={g.key} className="rm-group">
            <header><b className={g.key === 'late' ? 'lx-late-t' : ''}>{g.title}</b><span className="rm-count">{g.rows.length}</span></header>
            {g.rows.map((t) => {
              const i = flat.indexOf(t);
              return (
                <div key={t.id} data-i={i} className={`rm-row lx-task ${i === cursor ? 'cur' : ''} ${open === t.id ? 'sel' : ''}`}
                  onClick={() => { setCursor(i); setOpen(t.id); }} onMouseMove={() => i !== cursor && setCursor(i)} role="button" tabIndex={0}
                  onKeyDown={(e) => e.key === ' ' && (e.preventDefault(), toggle(t))}>
                  <PriorityIcon p={t.priority} />
                  <button className="lx-check" title={t.done ? 'Mark not done' : 'Mark done'} disabled={busy === t.id}
                    onClick={(e) => { e.stopPropagation(); toggle(t); }}><TaskIcon s={t.status} /></button>
                  <span className={`rm-title ${t.done ? 'struck' : ''}`}>{t.title}</span>
                  <span className="rm-meta">
                    {t.checklist.length > 0 && <span className="lx-stat">☑ {t.checklist.filter((x) => x.done).length}/{t.checklist.length}</span>}
                    {t.commentCount > 0 && <span className="lx-stat">💬 {t.commentCount}</span>}
                    <span className="rm-tag">{data.familyName(t.familyId)}</span>
                    <Avatar name={owner(t)} />
                    <span className={`rm-date ${!t.done && t.due && t.due < day() ? 'lx-late-t' : ''}`}>{t.due ? fmtDate(t.due) : '—'}</span>
                  </span>
                </div>
              );
            })}
          </section>
        ))}
        {flat.length === 0 && <p className="lx-empty">Nothing open. Well done.</p>}
      </div>
      {current && (
        <Drawer t={current} me={me} owner={owner(current) ?? 'Whole family'} members={data.membersOf(current.familyId)} family={data.familyName(current.familyId)}
          canWork canEdit advisor onClose={() => setOpen(null)} onChange={reload} />
      )}
    </div>
  );
}
