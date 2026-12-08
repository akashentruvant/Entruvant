import { useCallback, useEffect, useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Task } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Drawer } from '../../ui/TaskBoard';
import { Avatar, PriorityIcon, Seg, TaskIcon, Toolbar, typing, useListKeys } from '../../ui/lin';
import { openNewTask, useTasksChanged, useTeam } from '../../ui/team';
import { myFamiliesWithMembers } from './staff';
import { STAGES, stageIndex } from '../../content';

const day = (n = 0) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
type Show = 'mine' | 'open' | 'all';

/** Every task you can see: your families', the team's, and anything given to you. Grouped by when it is due. */
export default function AllTasks() {
  const me = useUser();
  const [show, setShow] = useState<Show>(() => (localStorage.getItem('tasks_show') as Show) || 'open');
  const [fam, setFam] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const [ctx, tasks] = await Promise.all([myFamiliesWithMembers(), api.allTasks()]);
    // Tasks you hold about families you do not advise: you may see those families' names.
    const other = [...new Set(tasks.map((t) => t.familyId).filter((id): id is string => !!id && !ctx.families.some((f) => f.id === id)))];
    const extra = await Promise.all(other.map((id) => api.family(id).catch(() => null)));
    const names = new Map(extra.filter(Boolean).map((f) => [f!.id, f!.name]));
    return { ...ctx, tasks, familyName: (id?: string) => (id ? ctx.familyName(id) || names.get(id) || 'A family' : '') };
  }, []);
  useTasksChanged(useCallback(() => reload(), [reload]));
  const team = useTeam(me.id, true);
  useEffect(() => localStorage.setItem('tasks_show', show), [show]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (!typing(e) && e.key === 'c' && !document.querySelector('.cmdk, .rm-panel')) { e.preventDefault(); openNewTask(fam && fam !== 'team' ? { familyId: fam } : {}); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [fam]);

  const tasks = (data?.tasks ?? []).filter((t) => (show === 'all' || !t.done) && (show !== 'mine' || t.assigneeId === me.id)
    && (!fam || (fam === 'team' ? !t.familyId : t.familyId === fam)));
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
  const owner = (t: Task) => (t.assigneeId ? data.membersOf(t.familyId).find((m) => m.id === t.assigneeId)?.name ?? team.find((m) => m.id === t.assigneeId)?.name ?? 'Someone' : undefined);
  const current = data.tasks.find((t) => t.id === open);

  async function toggle(t: Task) {
    setBusy(t.id);
    try { await api.updateTask(t.id, { status: t.done ? 'todo' : 'done' }); reload(); } finally { setBusy(''); }
  }

  return (
    <div className="rm">
      <div className="lx-head">
        <h1>Tasks</h1>
        <span className="rm-count">{data.tasks.filter((t) => !t.done).length} open · {data.tasks.filter((t) => !t.done && t.assigneeId === me.id).length} yours</span>
        <button className="lx-btn primary" onClick={() => openNewTask(fam && fam !== 'team' ? { familyId: fam } : {})}>New task <kbd>c</kbd></button>
      </div>
      <Toolbar>
        <Seg label="Show" value={show} onChange={(v) => { setShow(v); setCursor(0); }} options={[['mine', 'Mine'], ['open', 'All open'], ['all', 'Everything']]} />
        <select className="lx-select" value={fam} onChange={(e) => { setFam(e.target.value); setCursor(0); }} aria-label="Family">
          <option value="">All families and team</option>
          <option value="team">Team tasks (no family)</option>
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
                    {t.visibility === 'team' && <span className="rm-tag t-team" title="Only the Entruvant team sees this">🔒 Team</span>}
                    {t.visibility === 'family' && t.stage && (() => { const fs = data.families.find((x) => x.id === t.familyId)?.stage; return fs && stageIndex(t.stage!) > stageIndex(fs); })()
                      && <span className="rm-tag" title="The family sees this when they reach that stage">⏳ {STAGES.find((s) => s.id === t.stage)?.name}</span>}
                    {t.familyId && <span className="rm-tag">{data.familyName(t.familyId)}</span>}
                    <Avatar name={owner(t)} />
                    <span className={`rm-date ${!t.done && t.due && t.due < day() ? 'lx-late-t' : ''}`}>{t.due ? fmtDate(t.due) : '—'}</span>
                  </span>
                </div>
              );
            })}
          </section>
        ))}
        {flat.length === 0 && <p className="lx-empty">{show === 'mine' ? 'Nothing assigned to you. Press c to create a task.' : 'Nothing open. Well done.'}</p>}
      </div>
      {current && (
        <Drawer t={current} me={me} owner={owner(current) ?? (current.visibility === 'team' ? 'Nobody yet' : 'Whole family')} members={data.membersOf(current.familyId)} family={data.familyName(current.familyId) || undefined}
          canWork canEdit advisor onClose={() => setOpen(null)} onChange={reload} />
      )}
    </div>
  );
}
