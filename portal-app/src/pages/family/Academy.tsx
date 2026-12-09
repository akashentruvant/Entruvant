import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { STAGES, stageName } from '../../content';
import type { Course as CourseT, Lesson } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { PATHWAY_COURSES } from '../../data/pathway';
import { LEADERSHIP_QUOTES } from '../../testimonials';
import { MyConnections } from '../../ui/connections';

export default function Academy() {
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    const courses = await api.courses();
    const [progress, lessons, last] = await Promise.all([api.progress(f.id), Promise.all(courses.map((c) => api.lessons(c.id))), api.lastLesson().catch(() => null)]);
    return { f, courses, progress, lessons, last };
  }, []);
  if (!data) return <Loading error={error} />;
  const done = new Set(data.progress.map((p) => p.lessonId));
  const later = STAGES.length - 1 - STAGES.findIndex((s) => s.id === data.f.stage);
  return (
    <>
      <PageHead label="Academy" title="Learning for each of you">
        A monthly connection in your name, built around the actions you own, with courses and development chosen for the role you are growing into. What you write is seen only by you and your advisor.
      </PageHead>
      <MyConnections />
      <ContinueLearning data={data} done={done} />
      {groups(data.courses).map((g) => (
        <section key={g.name} className="ac-group">
          <div className="ac-head">
            <div><p className="lbl">{g.program ? 'Leadership Pathway' : 'Your journey'}</p><h2>{g.name}</h2></div>
            {g.program && <p className="muted small">{g.courses.length} courses · {g.hours} hours{PROGRAM_NOTE[g.name] ? ` · ${PROGRAM_NOTE[g.name]}` : ''}</p>}
          </div>
          <div className="cgrid">
            {g.courses.map((c) => {
              const ls = data.lessons[data.courses.indexOf(c)];
              const n = ls.filter((l) => done.has(l.id)).length;
              return (
                <Link key={c.id} to={`/family/academy/${c.id}`} className="card course">
                  <p className="lbl">{c.program ? `${c.hours ?? 4} hours` : stageName(c.stage)}</p>
                  <h3>{c.title}</h3>
                  <p className="muted small ac-sum">{c.summary}</p>
                  <div className="bar"><i style={{ width: (ls.length ? (n / ls.length) * 100 : 0) + '%' }} /></div>
                  <small className="muted">{n} of {ls.length} {ls.length === 1 ? 'lesson' : 'lessons'}</small>
                </Link>
              );
            })}
            {!g.program && later > 0 && (
              <div className="card course locked">
                <p className="lbl">Later</p>
                <h3>More courses</h3>
                <p className="muted small" style={{ margin: 0 }}>Further courses open as your family moves through the journey.</p>
              </div>
            )}
          </div>
        </section>
      ))}
      <PathwayPreview walksBusiness={(data.f.tracks ?? ['family']).includes('business')} open={data.courses.some((c) => c.program)} />
    </>
  );
}

/** The lesson you were last in, or the first unfinished lesson of the first course you started. */
function ContinueLearning({ data, done }: { data: { courses: CourseT[]; lessons: Lesson[][]; last: { lessonId: string; courseId: string } | null }; done: Set<string> }) {
  let ci = data.last ? data.courses.findIndex((c) => c.id === data.last!.courseId) : -1;
  if (ci < 0) ci = data.lessons.findIndex((ls) => ls.some((l) => done.has(l.id)) && ls.some((l) => !done.has(l.id)));
  if (ci < 0) ci = data.lessons.findIndex((ls) => ls.length > 0 && ls.some((l) => !done.has(l.id)));
  if (ci < 0) return null;
  const c = data.courses[ci];
  const ls = [...data.lessons[ci]].sort((a, b) => a.order - b.order);
  const here = ls.find((l) => l.id === data.last?.lessonId && !done.has(l.id)) ?? ls.find((l) => !done.has(l.id));
  if (!here) return null;
  const n = ls.filter((l) => done.has(l.id)).length;
  return (
    <Link to={`/family/academy/${c.id}?lesson=${here.id}`} className="ac-next">
      <div>
        <p className="lbl">{n ? 'Continue learning' : 'Start here'}</p>
        <h2>{here.title}</h2>
        <p className="muted small">{c.title} · lesson {ls.indexOf(here) + 1} of {ls.length}</p>
      </div>
      <div className="ac-next-r">
        <div className="bar"><i style={{ width: `${Math.round((n / ls.length) * 100)}%` }} /></div>
        <span className="btn">{n ? 'Continue' : 'Begin'}</span>
      </div>
    </Link>
  );
}

/** Before the pathway opens (or for families not on the Business track): what it is, and what people say. */
function PathwayPreview({ walksBusiness, open }: { walksBusiness: boolean; open: boolean }) {
  const [quote, setQuote] = useState(0);
  const progs = groups(PATHWAY_COURSES);
  return (
    <section className="ac-group ac-path">
      {!open && (
        <>
          <div className="ac-head">
            <div><p className="lbl">Leadership Pathway, with Eclipse College</p><h2>{walksBusiness ? 'Opens at the Academy stage' : 'For leaders of a family business'}</h2></div>
            <p className="muted small">
              {walksBusiness
                ? 'Three programs of seven courses, four hours each, for you and the leaders around you.'
                : 'Part of Business Discovery. Ask your advisor if you would like your family to walk it.'}
            </p>
          </div>
          <div className="ac-progs">
            {progs.map((g) => (
              <div key={g.name} className="card course locked">
                <p className="lbl">{g.courses.length} courses · {g.hours} hours</p>
                <h3>{g.name}</h3>
                {PROGRAM_NOTE[g.name] && <p className="muted small" style={{ margin: 0 }}>{PROGRAM_NOTE[g.name][0].toUpperCase() + PROGRAM_NOTE[g.name].slice(1)}.</p>}
                <ol className="ac-list">{g.courses.map((c) => <li key={c.id}>{c.title.replace(/^Course \d+:\s*/, '')}</li>)}</ol>
              </div>
            ))}
          </div>
        </>
      )}
      <figure className="ac-quote">
        <p className="lbl">What participants say about Leadership Advantage</p>
        <blockquote>{LEADERSHIP_QUOTES[quote]}</blockquote>
        <div className="ac-dots" role="group" aria-label="More comments">
          {LEADERSHIP_QUOTES.map((_, i) => <button key={i} aria-label={`Comment ${i + 1}`} aria-pressed={i === quote} className={i === quote ? 'on' : ''} onClick={() => setQuote(i)} />)}
        </div>
      </figure>
    </section>
  );
}

const PROGRAM_NOTE: Record<string, string> = { 'Leadership Mastery': 'by selection, certified through Eclipse College' };

/** Journey courses first, then each program of a pathway in order. */
function groups(cs: CourseT[]) {
  const out: { name: string; program: boolean; hours: number; courses: CourseT[] }[] = [];
  const journey = cs.filter((c) => !c.program);
  if (journey.length) out.push({ name: 'Courses for your family', program: false, hours: 0, courses: journey });
  for (const c of cs.filter((x) => x.program)) {
    let g = out.find((x) => x.name === c.program);
    if (!g) out.push((g = { name: c.program!, program: true, hours: 0, courses: [] }));
    g.courses.push(c); g.hours += c.hours ?? 0;
  }
  return out;
}

export { default as Course, Certificate } from './CoursePlayer';
