import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../data';
import { STAGES, stageName } from '../../content';
import type { Course as CourseT, Lesson, LessonProgress } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';
import { PATHWAY_COURSES } from '../../data/pathway';
import { LEADERSHIP_QUOTES } from '../../testimonials';

export default function Academy() {
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    const courses = await api.courses();
    const [progress, lessons] = await Promise.all([api.progress(f.id), Promise.all(courses.map((c) => api.lessons(c.id)))]);
    return { f, courses, progress, lessons };
  }, []);
  if (!data) return <Loading error={error} />;
  const done = new Set(data.progress.map((p) => p.lessonId));
  const later = STAGES.length - 1 - STAGES.findIndex((s) => s.id === data.f.stage);
  return (
    <>
      <PageHead label="Academy" title="Learning for each of you">
        Courses open as your family reaches each stage. Your progress and answers are seen only by you and your advisor.
      </PageHead>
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

export function Course() {
  const { id = '' } = useParams();
  const { data, error, reload } = useLoad(async () => {
    const f = await api.myFamily();
    const course = (await api.courses()).find((c) => c.id === id);
    const [lessons, progress] = await Promise.all([api.lessons(id), api.progress(f.id)]);
    return { course, lessons, progress };
  }, [id]);
  if (!data) return <Loading error={error} />;
  if (!data.course) return <Loading error="This course is not open to you yet." />;
  return (
    <>
      <p className="small"><Link to="/family/academy">← Academy</Link></p>
      <PageHead label={stageName(data.course.stage)} title={data.course.title}>{data.course.summary}</PageHead>
      {data.lessons.map((l, i) => (
        <LessonCard key={l.id} n={i + 1} l={l} p={data.progress.find((p) => p.lessonId === l.id)} onDone={reload} />
      ))}
    </>
  );
}

function LessonCard({ n, l, p, onDone }: { n: number; l: Lesson; p?: LessonProgress; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [resp, setResp] = useState(p?.response ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');

  async function complete() {
    setErr('');
    try {
      await api.completeLesson(l.id, resp, file ? await readFile(file) : undefined);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  const kind = { video: 'Video', reading: 'Reading', assignment: 'Assignment' }[l.kind];
  return (
    <section className="card">
      <div className="between">
        <div>
          <p className="lbl">{n} · {kind}{l.minutes ? ` · ${l.minutes} min` : ''}</p>
          <h3>{l.title}</h3>
        </div>
        <div className="qrow">
          {p && <span className="pill p-done">Done</span>}
          <button className="btn ghost" onClick={() => setOpen(!open)}>{open ? 'Close' : p ? 'Review' : 'Open'}</button>
        </div>
      </div>
      {open && (
        <>
          {l.kind === 'video' && (l.videoUrl
            ? <p><a href={l.videoUrl} target="_blank" rel="noopener noreferrer">Watch the video</a></p>
            : <div className="video">Video coming soon</div>)}
          <p className="doc">{l.body}</p>
          {l.kind === 'assignment' ? (
            <>
              <label>Your response<textarea rows={4} value={resp} onChange={(e) => setResp(e.target.value)} /></label>
              <label>Or attach a file<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
              {p?.file && <FileView file={p.file} />}
              <p className="err" role="alert">{err}</p>
              <button className="btn" onClick={complete}>{p ? 'Update my response' : 'Submit'}</button>
            </>
          ) : (
            !p && <button className="btn" onClick={complete}>Mark as done</button>
          )}
        </>
      )}
    </section>
  );
}
