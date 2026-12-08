import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { QUESTIONS, stageName } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Greeting, Highlights, ScrollWords, type Highlight } from '../../ui/motion';
import { STAGES, STAGE_PAGE, stageIndex } from '../../content';
import { ACTION_LABEL } from '../../ui/audit';

export default function FamilyHome() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const family = await api.myFamily();
    const [tasks, answers, docs, courses, progress, log] = await Promise.all([
      api.tasks(family.id), api.answers(family.id), api.documents(family.id), api.courses(), api.progress(family.id), api.accessLog(),
    ]);
    return { family, tasks, mine: answers.filter((a) => a.userId === me.id && a.text.trim()), docs, courses, progress, log };
  }, [me.id]);
  if (!data) return <Loading error={error} />;
  const { family, tasks, mine, docs, courses, progress, log } = data;
  const open = tasks.filter((t) => !t.done && (!t.assigneeId || t.assigneeId === me.id));
  const pct = Math.round((mine.length / QUESTIONS.length) * 100);

  return (
    <>
      <PageHead label={family.name} title={<Greeting name={me.name.split(' ')[0]} />}>
        You are in {stageName(family.stage)}. Here is what is next for you.
      </PageHead>
      <section className="card">
        <p className="lbl">Your journey</p>
        <Highlights label="Your journey" items={journey(family.stage)} start={stageIndex(family.stage)} />
      </section>
      <div className="grid2">
        <section className="card">
          <div className="between"><p className="lbl">Next for you</p><Link to="/family/tasks" className="small">All tasks</Link></div>
          {open.length === 0 && <p className="muted">Nothing waiting on you.</p>}
          {open.slice(0, 5).map((t) => (
            <label key={t.id} className="todo">
              <input type="checkbox" checked={t.done} onChange={async () => { await api.setTaskDone(t.id, !t.done); reload(); }} />
              <span>{t.title}</span>
              {t.due && <small className="muted">Due {fmtDate(t.due)}</small>}
            </label>
          ))}
        </section>
        <section className="card">
          <p className="lbl">Your fifteen questions</p>
          <h3>{mine.length} of {QUESTIONS.length} answered</h3>
          <div className="bar"><i style={{ width: pct + '%' }} /></div>
          <Link className="btn ghost" to="/family/questions">{mine.length ? 'Continue' : 'Begin'}</Link>
          <p className="lbl" style={{ marginTop: 12 }}>Academy</p>
          <p className="muted small" style={{ margin: 0 }}>{courses.length} course{courses.length === 1 ? '' : 's'} open to you · {progress.length} lesson{progress.length === 1 ? '' : 's'} completed</p>
          <Link to="/family/academy">Go to the Academy</Link>
          <p className="lbl" style={{ marginTop: 12 }}>Latest documents</p>
          {docs.slice(-2).map((d) => <Link key={d.id} to="/family/documents">{d.title}</Link>)}
          {docs.length === 0 && <p className="muted small">Your advisor will publish your Snapshot here.</p>}
        </section>
      </div>
      <ScrollWords prefix="Together, we" words={['listen to your family', 'write down what matters', 'prepare the people you love', 'give with purpose', 'carry your legacy forward']} />
      <section className="card">
        <p className="lbl">Who has seen your family’s information</p>
        <p className="muted small" style={{ margin: 0 }}>Every time someone at Entruvant opens your family’s answers or documents, it is recorded here.</p>
        {log.slice(0, 6).map((e) => (
          <div key={e.id} className="row small">
            <span style={{ flex: 1 }}><b>{e.actorName}</b> {ACTION_LABEL[e.action]}{e.target ? `: ${e.target}` : ''}</span>
            <span className="muted">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </div>
        ))}
        {log.length === 0 && <p className="muted small">Nothing yet.</p>}
      </section>
    </>
  );
}

/**
 * The whole journey as highlight cards: done, where you are, what is next and what comes later.
 * Each card carries the website's description and photo, with a link to read more there.
 */
function journey(stage: Parameters<typeof stageIndex>[0]): Highlight[] {
  const at = stageIndex(stage);
  return STAGES.map((s, i) => {
    const page = STAGE_PAGE[s.id];
    const later = i > at + 1;
    return {
      id: s.id, short: s.name, title: s.name,
      kicker: i < at ? `${s.step} · Done` : i === at ? `${s.step} · You are here` : i === at + 1 ? `${s.step} · Next` : `${s.step} · Later`,
      body: later ? `${page.about} Opens when you reach it; you only ever pay for the stage you are in.` : page.about,
      mark: String(i + 1).padStart(2, '0'),
      tone: i < at ? 'green' : i === at ? 'gold' : later ? 'later' : 'navy',
      img: page.img, pos: page.pos,
      link: i === at ? { to: '/family/tasks', label: 'What is next for you' } : undefined,
      href: { url: page.url, label: 'Read more on entruvant.com' },
    };
  });
}
