import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StagePill } from '../../ui/bits';

export default function Families() {
  const nav = useNavigate();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const { data, error } = useLoad(async () => {
    const fams = await api.myFamilies();
    return Promise.all(fams.map(async (f) => ({ f, members: await api.familyMembers(f.id), counts: await api.answerCounts(f.id), tasks: await api.tasks(f.id) })));
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      const f = await api.createFamily(name);
      nav(`/advisor/families/${f.id}`);
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Advisor console" title="Your families">Families assigned to you. Other advisors’ families are not visible here.</PageHead>
      <section className="card">
        <div className="tbl">
          <div className="th"><span>Family</span><span>Stage</span><span>Members</span><span>Answers · open tasks</span><span>Since</span></div>
          {data.map(({ f, members, counts, tasks }) => (
            <Link key={f.id} to={`/advisor/families/${f.id}`} className="tr">
              <span><b>{f.name}</b></span>
              <span><StagePill stage={f.stage} /></span>
              <span>{members.filter((m) => m.status === 'active').length} active · {members.filter((m) => m.status === 'invited').length} invited</span>
              <span>{Object.values(counts).reduce((a, b) => a + b, 0)} · {tasks.filter((t) => !t.done).length}</span>
              <span>{fmtDate(f.createdAt)}</span>
            </Link>
          ))}
          {data.length === 0 && <p className="muted">No families yet.</p>}
        </div>
      </section>
      <form className="card inline" onSubmit={create}>
        <p className="lbl">Add a family</p>
        <div className="qrow">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="The Smith family" aria-label="Family name" />
          <button className="btn">Create</button>
        </div>
        <p className="err" role="alert">{err}</p>
      </form>
    </>
  );
}
