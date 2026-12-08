import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../data';
import { STAGES, stageName } from '../../content';
import type { Lesson, LessonProgress } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';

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
      <div className="cgrid">
        {data.courses.map((c, i) => {
          const ls = data.lessons[i];
          const n = ls.filter((l) => done.has(l.id)).length;
          return (
            <Link key={c.id} to={`/family/academy/${c.id}`} className="card course">
              <p className="lbl">{stageName(c.stage)}</p>
              <h3>{c.title}</h3>
              <p className="muted small" style={{ margin: 0 }}>{c.summary}</p>
              <div className="bar"><i style={{ width: (ls.length ? (n / ls.length) * 100 : 0) + '%' }} /></div>
              <small className="muted">{n} of {ls.length} lessons</small>
            </Link>
          );
        })}
        {later > 0 && (
          <div className="card course locked">
            <p className="lbl">Later</p>
            <h3>More courses</h3>
            <p className="muted small" style={{ margin: 0 }}>Further courses open as your family moves through the journey.</p>
          </div>
        )}
      </div>
    </>
  );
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
