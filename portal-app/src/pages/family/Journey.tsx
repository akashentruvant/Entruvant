import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Stage, Task } from '../../data/types';
import { QUESTIONS, STAGES, STAGE_PAGE, STAGE_TASKS, stageIndex, stageName } from '../../content';
import { familyTracks } from './Discovery';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';

const soft = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

/** B20: the seven stages in full, what each involves, what this person has done, and a link to the website. */
export default function Journey() {
  const me = useUser();
  const { data, error } = useLoad(async () => {
    const family = await api.myFamily();
    const [tasks, answers, courses, progress] = await Promise.all([
      api.tasks(family.id), soft(api.answers(family.id), []), soft(api.courses(), []), soft(api.progress(family.id), []),
    ]);
    return { family, tasks, answers: answers.filter((a) => a.userId === me.id && a.text.trim()), courses, progress };
  }, [me.id]);
  if (!data) return <Loading error={error} />;
  const { family, tasks, answers, courses, progress } = data;
  const at = stageIndex(family.stage);

  const snapshotDone = answers.filter((a) => QUESTIONS.some((q) => q.id === a.questionId)).length;
  const discoveryTotal = familyTracks(family.tracks).reduce((n, t) => n + t.areas.reduce((m, a) => m + a.questions.length, 0), 0);
  const discoveryDone = answers.filter((a) => !QUESTIONS.some((q) => q.id === a.questionId)).length;
  const lessonsDone = progress.filter((p) => p.userId === me.id).length;
  const academyCourses = courses.filter((c) => c.stage === 'academy').length;

  /** One measure per stage that has one, with where to go to continue. */
  const measure: Partial<Record<Stage, { text: string; to: string; cta: string; share?: number }>> = {
    snapshot: { text: `${snapshotDone} of ${QUESTIONS.length} questions answered`, to: '/family/questions', cta: 'Your answers', share: snapshotDone / QUESTIONS.length },
    discovery: { text: `${discoveryDone} of ${discoveryTotal} Discovery questions answered`, to: '/family/discovery', cta: 'Your Discovery', share: discoveryTotal ? discoveryDone / discoveryTotal : 0 },
    cornerstone: { text: 'Travel and dietary needs for the weekend', to: '/family/travel', cta: 'Your travel' },
    blueprint: { text: 'Your Blueprint arrives in your documents', to: '/family/documents', cta: 'Your documents' },
    academy: { text: `${lessonsDone} lesson${lessonsDone === 1 ? '' : 's'} completed${academyCourses ? ` across ${academyCourses} course${academyCourses === 1 ? '' : 's'}` : ''}`, to: '/family/academy', cta: 'The Academy' },
  };

  return (
    <>
      <header className="jy-head">
        <p className="lbl">{family.name} · {stageName(family.stage)}</p>
        <h1>Your journey</h1>
        <p className="lead muted">Seven stages, one at a time. Each is paid for before it begins, so a stage opens only when you reach it. Here is the whole road: where you have been, where you are, and what comes after.</p>
        <ol className="jy-rail" aria-label="The seven stages">
          {STAGES.map((s, i) => (
            <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''}>
              <a href={`#stage-${s.id}`}><span>{String(i + 1).padStart(2, '0')}</span>{s.name}</a>
            </li>
          ))}
        </ol>
      </header>

      <div className="jy-list">
        {STAGES.map((s, i) => {
          const page = STAGE_PAGE[s.id];
          const state = i < at ? 'done' : i === at ? 'now' : i === at + 1 ? 'next' : 'later';
          const mine = tasks.filter((t) => t.stage === s.id && (!t.assigneeId || t.assigneeId === me.id));
          const m = measure[s.id];
          return (
            <section key={s.id} id={`stage-${s.id}`} className={`jy-stage ${state}`} aria-labelledby={`jy-h-${s.id}`}>
              <div className="jy-img" style={{ backgroundImage: `url(${page.img})`, backgroundPosition: page.pos }} aria-hidden="true">
                <span className="jy-num">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="jy-body">
                <div className="jy-top">
                  <p className="lbl">{s.step}</p>
                  <span className={`pill p-${state}`}>{state === 'now' ? 'You are here' : state === 'done' ? 'Done' : state === 'next' ? 'Next' : 'Later'}</span>
                </div>
                <h2 id={`jy-h-${s.id}`}>{s.name}</h2>
                <p className="jy-about">{page.about}</p>

                <div className="jy-cols">
                  <div>
                    <p className="jy-k">What it involves for you</p>
                    <ul className="jy-ul">
                      {STAGE_TASKS[s.id].map((t) => <li key={t.key}>{t.title}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="jy-k">{state === 'later' || state === 'next' ? 'When you get here' : 'What you have done'}</p>
                    {state === 'later' || state === 'next'
                      ? <p className="muted small jy-p">{state === 'next' ? `Opens once ${stageName(family.stage)} is complete. Your advisor will talk it through with you first.` : 'Opens when you reach it. You only ever pay for the stage you are in.'}</p>
                      : <Done tasks={mine} quiet={!!m} />}
                    {m && (state === 'now' || state === 'done') && (
                      <div className="jy-m">
                        <span>{m.text}</span>
                        {m.share !== undefined && <div className="bar"><i style={{ width: `${Math.round(Math.min(1, m.share) * 100)}%` }} /></div>}
                        <Link to={m.to} className="small">{m.cta}</Link>
                      </div>
                    )}
                  </div>
                </div>

                <a className="jy-ext" href={page.url} target="_blank" rel="noreferrer">Read about {s.name} on entruvant.com<span className="sr-only"> (opens in a new tab)</span></a>
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Done({ tasks, quiet }: { tasks: Task[]; quiet?: boolean }) {
  const done = tasks.filter((t) => t.done);
  const open = tasks.length - done.length;
  if (tasks.length === 0) return quiet ? null : <p className="muted small jy-p">Nothing recorded for you at this stage.</p>;
  return (
    <>
      <ul className="jy-ul done">
        {done.slice(0, 5).map((t) => <li key={t.id}>{t.title}{t.doneAt && <small> · {fmtDate(t.doneAt)}</small>}</li>)}
      </ul>
      {done.length === 0 && <p className="muted small jy-p">Nothing finished yet.</p>}
      {open > 0 && <Link to="/family/tasks" className="small">{open === 1 ? 'One task still open' : `${open} tasks still open`}</Link>}
    </>
  );
}
