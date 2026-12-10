import { Link } from 'react-router-dom';
import RateIt from '../../ui/RateIt';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { QUESTIONS, STAGES, STAGE_PAGE, stageIndex, stageName } from '../../content';
import { localDay, fmtDate, useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Greeting, Highlights, type Highlight } from '../../ui/motion';
import { ACTION_LABEL } from '../../ui/audit';
import { PLATFORM_CONTACT, TEAM, initials, photoOf } from '../../team';

const soft = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

export default function FamilyHome() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const family = await api.myFamily();
    const [tasks, answers, docs, courses, progress, log, members, messages, strategies, proposals, advisor, giving] = await Promise.all([
      api.tasks(family.id), api.answers(family.id), api.documents(family.id), api.courses(), api.progress(family.id), api.accessLog(),
      api.familyMembers(family.id), soft(api.messages(family.id), []), soft(api.givingStrategies(family.id), []), soft(api.myProposals(), []),
      soft(api.userName(family.advisorId), ''), family.givingAdvisorId ? soft(api.userName(family.givingAdvisorId), '') : Promise.resolve(''),
    ]);
    const forms = (await soft(api.myForms(), [])).filter((x) => x.status !== 'submitted' && !x.closed);
    const course = courses.find((c) => c.stage === family.stage) ?? courses[0];
    const lessons = course ? await soft(api.lessons(course.id), []) : [];
    return { forms, family, tasks, mine: answers.filter((a) => a.userId === me.id && a.text.trim()), docs, course, lessons, progress, log, members, messages, strategies, advisor, giving, proposal: proposals.find((p) => p.status === 'sent') };
  }, [me.id]);
  if (!data) return <Loading error={error} />;
  const { forms, family, tasks, mine, docs, course, lessons, progress, log, members, messages, strategies, advisor, giving, proposal } = data;

  const open = tasks.filter((t) => !t.done && (!t.assigneeId || t.assigneeId === me.id))
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999'));
  const at = stageIndex(family.stage);
  const next = STAGES[at + 1];
  const nameOf = (id: string) => (id === me.id ? 'You' : members.find((m) => m.id === id)?.name ?? (id === family.advisorId ? advisor : 'Entruvant'));
  const thread = messages.filter((m) => !m.privateTo).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 2);
  const shared = docs.filter((d) => d.status === 'published').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  const done = lessons.filter((l) => progress.some((p) => p.lessonId === l.id)).length;
  const strategy = [...strategies].sort((a, b) => b.version - a.version)[0];
  const advisers = [
    advisor && { name: advisor, role: TEAM[advisor]?.role ?? 'Your family advisor', to: '/family/messages' },
    giving && giving !== advisor && { name: giving, role: 'Giving', to: '/family/giving' },
  ].filter(Boolean) as { name: string; role: string; to: string }[];
  const platform = TEAM[PLATFORM_CONTACT];

  return (
    <>
      <header className="fh-head">
        <p className="lbl">{family.name} · {stageName(family.stage)}</p>
        <h1><Greeting name={me.name.split(' ')[0]} /></h1>
        <p className="muted">
          {open.length + forms.length === 0 ? 'Nothing is waiting on you.' : `${open.length + forms.length === 1 ? 'One thing' : `${words(open.length + forms.length)} things`} for you to do.`}
          {next ? ` After ${stageName(family.stage)} comes ${next.name}.` : ''}
        </p>
      </header>

      {proposal && (
        <section className="card fh-proposal" aria-label="A proposal for you">
          <div><p className="lbl">For you to look at</p><h2>{proposal.title}</h2>
            <p className="muted">{proposal.sentByName ? `${proposal.sentByName} shared a proposal with you` : 'Your advisor shared a proposal with you'}{proposal.validUntil ? `, open until ${fmtDate(proposal.validUntil)}` : ''}.</p></div>
          <Link className="btn" to="/family/proposal">Read the proposal</Link>
        </section>
      )}

      <section className="card fh-journey" id="journey">
        <div className="fh-jhead">
          <div className="fh-where">
            <p className="lbl">You are here</p>
            <h2>{stageName(family.stage)}</h2>
            <p className="muted">{STAGES[at].blurb}</p>
          </div>
          <div className="fh-jside">
            {next && <p className="fh-next"><span>Next</span>{next.name}</p>}
            <div className="fh-acts">
              <Link className="btn" to="/family/journey">See the whole journey</Link>
              <Link className="btn secondary" to="/family/messages">Ask a question</Link>
            </div>
            <Link className="fh-plan small" to="/family/plan">The time set aside for your family</Link>
          </div>
        </div>
        <Highlights label="Your journey" items={journey(family.stage)} start={at} />
      </section>

      {at > 0 && <RateIt kind="stage" target={STAGES[at - 1].id} title={STAGES[at - 1].name} onlyIfNew
        question={<>You have finished <i>{STAGES[at - 1].name}</i>. How was it for you?</>} />}

      <div className="fh-top">
        <section className="card fh-todo-card">
          <div className="between"><p className="lbl">For you to do</p><Link to="/family/tasks" className="small">All tasks</Link></div>
          {forms.map((x) => (
            <Link key={x.id} to={`/family/forms/${x.id}`} className="fh-form">
              <span className="lbl">Form from {x.sentByName.split(' ')[0]}</span>
              <b>{x.title}</b>
              <small>{x.status === 'started' ? 'Continue where you left off' : `${x.questions.length} questions`}{x.due ? ` · due ${fmtDate(x.due)}` : ''}</small>
            </Link>
          ))}
          {open.length === 0 && forms.length === 0 && <p className="muted" style={{ margin: 0 }}>You are up to date. Anything new from your advisor will appear here.</p>}
          <ol className="fh-todo">
            {open.slice(0, 3).map((t, i) => (
              <li key={t.id}>
                <span className="fh-num">{i + 1}</span>
                <div>
                  <b>{t.title}</b>
                  {t.due && <small className={t.due < localDay() ? 'late' : ''}>Due {fmtDate(t.due)}</small>}
                </div>
                <button className="btn secondary" onClick={async () => { await api.setTaskDone(t.id, true); reload(); }}>Done</button>
              </li>
            ))}
          </ol>
          {open.length > 3 && <Link to="/family/tasks" className="small">And {open.length - 3} more</Link>}
        </section>

        <section className="card fh-people">
          <p className="lbl">Your advisers</p>
          {advisers.map((a) => <Person key={a.name} name={a.name} role={a.role} action={<Link className="btn secondary" to={a.to}>Message</Link>} />)}
          {advisers.length === 0 && <p className="muted small" style={{ margin: 0 }}>Your advisor will be introduced here.</p>}
          <div className="fh-plat">
            <p className="lbl">Platform and logistics</p>
            <Person name={PLATFORM_CONTACT} role={platform.role} action={<a className="btn secondary" href={`mailto:${platform.email}`}>Email</a>} />
          </div>
        </section>
      </div>

      <div className="fh-three">
        <Mini label="Academy" to="/family/academy" cta={course ? 'Continue learning' : 'Go to the Academy'}
          title={course?.title ?? 'Learning for each of you'}
          body={course ? `${done} of ${lessons.length} lessons complete` : 'Your first course opens as your journey begins.'}>
          {course && lessons.length > 0 && <div className="bar"><i style={{ width: `${Math.round((done / lessons.length) * 100)}%` }} /></div>}
        </Mini>
        <Mini label="Giving" to="/family/giving" cta={strategy ? 'Open the strategy' : 'See giving'}
          title={strategy?.title ?? 'Your Giving Strategy'}
          body={strategy ? (strategy.status === 'final' ? 'Agreed by your family.' : `Draft ${strategy.version}, shared for your comments.`) : 'Written with you once your Giving Discovery is complete.'} />
        <Mini label="Your fifteen questions" to="/family/questions" cta={mine.length ? 'Continue' : 'Begin'}
          title={`${mine.length} of ${QUESTIONS.length} answered`} body="Your own words, shared only as you choose.">
          <div className="bar"><i style={{ width: `${Math.round((mine.length / QUESTIONS.length) * 100)}%` }} /></div>
        </Mini>
      </div>

      <div className="fh-two">
        <section className="card">
          <div className="between"><h2 className="fh-h2">What you have received</h2><Link to="/family/documents" className="small">All documents</Link></div>
          {shared.map((d) => (
            <Link key={d.id} to="/family/documents" className="fh-row">
              <span className="fh-doc" aria-hidden="true" />
              <span><b>{d.title}</b><small>{fmtDate(d.createdAt)}</small></span>
            </Link>
          ))}
          {shared.length === 0 && <p className="muted small" style={{ margin: 0 }}>Your Snapshot and reports will arrive here.</p>}
        </section>
        <section className="card">
          <div className="between"><h2 className="fh-h2">Latest messages</h2><Link to="/family/messages" className="small">All messages</Link></div>
          {thread.map((m) => {
            const n = nameOf(m.fromUserId);
            return (
              <div key={m.id} className="fh-row">
                <Face name={n === 'You' ? me.name : n} />
                <span><b>{n}</b> <small>{fmtDate(m.at)}</small><p>{m.body}</p></span>
              </div>
            );
          })}
          {thread.length === 0 && <p className="muted small" style={{ margin: 0 }}>Nothing yet. Write to {advisor || 'your advisor'} any time.</p>}
        </section>
      </div>

      <details className="card fh-log">
        <summary><span className="lbl">Who has seen your family’s information</span><small className="muted">{log.length ? `${log.length} recorded` : 'Nothing yet'}</small></summary>
        <p className="muted small" style={{ margin: 0 }}>Every time someone at Entruvant opens your family’s answers or documents, it is recorded here.</p>
        {log.slice(0, 8).map((e) => (
          <div key={e.id} className="row small">
            <span style={{ flex: 1 }}><b>{e.actorName}</b> {ACTION_LABEL[e.action]}{e.target ? `: ${e.target}` : ''}</span>
            <span className="muted">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </div>
        ))}
      </details>
    </>
  );
}

function Face({ name }: { name: string }) {
  const ph = photoOf(name);
  return <span className={`av lg${ph ? ' ph' : ''}`} aria-hidden="true">{ph ? <img src={ph} alt="" loading="lazy" /> : initials(name)}</span>;
}

function Person({ name, role, action }: { name: string; role: string; action: React.ReactNode }) {
  return (
    <div className="fh-person">
      <Face name={name} />
      <span><b>{name}</b><small>{role}</small></span>
      {action}
    </div>
  );
}

function Mini({ label, title, body, to, cta, children }: { label: string; title: string; body: string; to: string; cta: string; children?: React.ReactNode }) {
  return (
    <section className="card fh-mini">
      <p className="lbl">{label}</p>
      <h3>{title}</h3>
      <p className="muted">{body}</p>
      {children}
      <Link to={to} className="fh-cta">{cta}</Link>
    </section>
  );
}

/** The whole journey as photo cards: done, where you are, what is next and what comes later. */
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

const words = (n: number) => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'][n] ?? String(n);

