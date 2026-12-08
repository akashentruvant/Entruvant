import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import TaskBoard from '../../ui/TaskBoard';
import { myFamiliesWithMembers } from './staff';

const soon = (d?: string) => !!d && d <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

export default function AllTasks() {
  const me = useUser();
  const [filter, setFilter] = useState<'soon' | 'open' | 'all'>('soon');
  const { data, error, reload } = useLoad(async () => {
    const [ctx, tasks] = await Promise.all([myFamiliesWithMembers(), api.allTasks()]);
    return { ...ctx, tasks };
  }, []);
  if (!data) return <Loading error={error} />;
  const tasks = data.tasks.filter((t) => filter === 'all' || (!t.done && (filter === 'open' || soon(t.due))));
  return (
    <>
      <PageHead label="Advisor console" title="Tasks">Every task across the families you look after. Open one to move it, comment or add to its checklist.</PageHead>
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <button className={filter === 'soon' ? 'btn' : 'btn ghost'} onClick={() => setFilter('soon')} aria-pressed={filter === 'soon'}>Overdue or due this week</button>
        <button className={filter === 'open' ? 'btn' : 'btn ghost'} onClick={() => setFilter('open')} aria-pressed={filter === 'open'}>All open</button>
        <button className={filter === 'all' ? 'btn' : 'btn ghost'} onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>Everything</button>
      </div>
      <TaskBoard key={filter} tasks={tasks} me={me} membersOf={data.membersOf} familyName={data.familyName} onChange={reload} view="list" />
    </>
  );
}
