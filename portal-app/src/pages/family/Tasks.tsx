import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import TaskBoard from '../../ui/TaskBoard';
import { DateInput } from '../../ui/DateField';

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
      <PageHead label="Tasks" title="What needs doing">Tasks from your advisor, tasks for the whole family, and anything you add for yourself. Open a task for its checklist and comments.</PageHead>
      <TaskBoard tasks={data.tasks} me={me} membersOf={() => data.members} onChange={reload} />
      <form className="card inline" onSubmit={add} style={{ marginTop: 16 }}>
        <p className="lbl">Add a task for yourself</p>
        <div className="qrow">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Call the accountant" aria-label="Task" />
          <DateInput value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due (optional)" style={{ maxWidth: 170 }} />
          <button className="btn">Add task</button>
        </div>
        <p className="err" role="alert">{err}</p>
      </form>
    </>
  );
}
