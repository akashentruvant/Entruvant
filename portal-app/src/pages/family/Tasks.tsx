import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { STAGES, stageIndex } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

export default function Tasks() {
  const me = useUser();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [err, setErr] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const f = await api.myFamily();
    const [tasks, members] = await Promise.all([api.tasks(f.id), api.familyMembers(f.id)]);
    return { f, tasks, members };
  }, []);
  if (!data) return <Loading error={error} />;
  const nameOf = (id?: string) => (!id ? 'Whole family' : id === me.id ? 'You' : data.members.find((m) => m.id === id)?.name ?? '');
  const mine = data.tasks.filter((t) => !t.assigneeId || t.assigneeId === me.id);
  const others = data.tasks.filter((t) => t.assigneeId && t.assigneeId !== me.id);
  const byStage = STAGES.slice(0, stageIndex(data.f.stage) + 1).reverse()
    .map((s) => ({ s, items: mine.filter((t) => (t.stage ?? 'snapshot') === s.id) }))
    .filter((g) => g.items.length);

  async function add(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.addOwnTask(title, due);
      setTitle('');
      setDue('');
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <>
      <PageHead label="Tasks" title="What needs doing">Tasks from your advisor, tasks for the whole family, and anything you add for yourself.</PageHead>
      <div className="grid2">
        <div className="stack">
          {byStage.map(({ s, items }) => (
            <section key={s.id} className="card">
              <p className="lbl">{s.name}</p>
              {items.map((t) => (
                <label key={t.id} className="todo">
                  <input type="checkbox" checked={t.done} onChange={async () => { await api.setTaskDone(t.id, !t.done); reload(); }} />
                  <span className={t.done ? 'struck' : ''}>{t.title}</span>
                  <small className="muted">{nameOf(t.assigneeId)}{t.due ? ` · due ${fmtDate(t.due)}` : ''}</small>
                </label>
              ))}
            </section>
          ))}
          {others.length > 0 && (
            <section className="card">
              <p className="lbl">Others in your family</p>
              {others.map((t) => (
                <div key={t.id} className="row small">
                  <span style={{ flex: 1 }} className={t.done ? 'struck' : ''}>{t.title}</span>
                  <span className="muted">{nameOf(t.assigneeId)}</span>
                </div>
              ))}
            </section>
          )}
        </div>
        <form className="card" onSubmit={add}>
          <p className="lbl">Add a task for yourself</p>
          <label>Task<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Call the accountant" /></label>
          <label>Due (optional)<input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <p className="err" role="alert">{err}</p>
          <button className="btn">Add task</button>
        </form>
      </div>
    </>
  );
}
