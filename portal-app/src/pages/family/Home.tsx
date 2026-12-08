import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { QUESTIONS, stageName } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StageTrack } from '../../ui/bits';

export default function FamilyHome() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const family = await api.myFamily();
    const [tasks, answers, docs] = await Promise.all([api.tasks(family.id), api.answers(family.id), api.documents(family.id)]);
    return { family, tasks, mine: answers.filter((a) => a.userId === me.id && a.text.trim()), docs };
  }, [me.id]);
  if (!data) return <Loading error={error} />;
  const { family, tasks, mine, docs } = data;
  const myTasks = tasks.filter((t) => !t.assigneeId || t.assigneeId === me.id);
  const pct = Math.round((mine.length / QUESTIONS.length) * 100);

  return (
    <>
      <PageHead label={family.name} title={`Welcome back, ${me.name.split(' ')[0]}.`}>
        You are in {stageName(family.stage)}. Here is what is next for you.
      </PageHead>
      <section className="card">
        <p className="lbl">Your journey</p>
        <StageTrack stage={family.stage} />
      </section>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Your tasks</p>
          {myTasks.length === 0 && <p className="muted">Nothing waiting on you.</p>}
          {myTasks.map((t) => (
            <label key={t.id} className="todo">
              <input type="checkbox" checked={t.done} onChange={async () => { await api.setTaskDone(t.id, !t.done); reload(); }} />
              <span className={t.done ? 'struck' : ''}>{t.title}</span>
              {t.due && <small className="muted">Due {fmtDate(t.due)}</small>}
            </label>
          ))}
        </section>
        <section className="card">
          <p className="lbl">Your fifteen questions</p>
          <h3>{mine.length} of {QUESTIONS.length} answered</h3>
          <div className="bar"><i style={{ width: pct + '%' }} /></div>
          <Link className="btn ghost" to="/family/questions">{mine.length ? 'Continue' : 'Begin'}</Link>
          <p className="lbl" style={{ marginTop: 12 }}>Latest documents</p>
          {docs.slice(-2).map((d) => <Link key={d.id} to="/family/documents">{d.title}</Link>)}
          {docs.length === 0 && <p className="muted">Your advisor will publish your Snapshot here.</p>}
        </section>
      </div>
    </>
  );
}
