import { useState, type FormEvent } from 'react';
import { api } from '../../data';
import { STAGES, stageName } from '../../content';
import type { Course, Lesson, Stage } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const blankLesson = { title: '', kind: 'reading' as Lesson['kind'], body: '', videoUrl: '', minutes: 0 };

export default function AdvisorAcademy() {
  const [sel, setSel] = useState<string>('');
  const [c, setC] = useState({ title: '', summary: '', stage: 'snapshot' as Stage });
  const [l, setL] = useState<Partial<Lesson> & typeof blankLesson>(blankLesson);
  const [err, setErr] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const courses = await api.courses();
    return { courses, lessons: await Promise.all(courses.map((x) => api.lessons(x.id))) };
  }, []);
  if (!data) return <Loading error={error} />;
  const i = data.courses.findIndex((x) => x.id === sel);
  const course: Course | undefined = data.courses[i];

  async function addCourse(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const x = await api.saveCourse(c);
      setC({ title: '', summary: '', stage: 'snapshot' });
      setSel(x.id);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  async function saveLesson(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.saveLesson({ ...l, courseId: sel, minutes: Number(l.minutes) || undefined });
      setL(blankLesson);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <>
      <PageHead label="Advisor console" title="Academy">Courses open to each family when it reaches the course’s stage. Changes apply to every family.</PageHead>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Courses</p>
          {data.courses.map((x, j) => (
            <button key={x.id} className={'row pick' + (x.id === sel ? ' on' : '')} onClick={() => { setSel(x.id); setL(blankLesson); }}>
              <span style={{ flex: 1, textAlign: 'left' }}><b>{x.title}</b> <span className="muted small">{x.program ? `${x.program} · Business track` : stageName(x.stage)}</span></span>
              <span className="muted small">{data.lessons[j].length} lessons</span>
            </button>
          ))}
        </section>
        <form className="card" onSubmit={addCourse}>
          <p className="lbl">New course</p>
          <label>Title<input value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /></label>
          <label>Summary<textarea rows={2} value={c.summary} onChange={(e) => setC({ ...c, summary: e.target.value })} /></label>
          <label>Opens at stage
            <select value={c.stage} onChange={(e) => setC({ ...c, stage: e.target.value as Stage })}>
              {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <button className="btn">Create course</button>
        </form>
      </div>
      {course && (
        <div className="grid2">
          <section className="card">
            <p className="lbl">{course.program ? `${course.program} · Business track · opens at ${stageName(course.stage)}` : stageName(course.stage)}</p>
            <h2>{course.title}</h2>
            {data.lessons[i].map((x) => (
              <div key={x.id} className="row">
                <span style={{ flex: 1 }}>{x.order}. <b>{x.title}</b> <span className="muted small">{x.kind}{x.minutes ? ` · ${x.minutes} min` : ''}</span></span>
                <button className="link" onClick={() => setL({ ...blankLesson, ...x, videoUrl: x.videoUrl ?? '', minutes: x.minutes ?? 0 })}>Edit</button>
              </div>
            ))}
            {data.lessons[i].length === 0 && <p className="muted small">No lessons yet.</p>}
          </section>
          <form className="card" onSubmit={saveLesson}>
            <p className="lbl">{l.id ? 'Edit lesson' : 'Add a lesson'}</p>
            <label>Title<input value={l.title} onChange={(e) => setL({ ...l, title: e.target.value })} /></label>
            <label>Type
              <select value={l.kind} onChange={(e) => setL({ ...l, kind: e.target.value as Lesson['kind'] })}>
                <option value="reading">Reading</option><option value="video">Video</option><option value="assignment">Assignment</option>
              </select>
            </label>
            {l.kind === 'video' && <label>Video link<input value={l.videoUrl} onChange={(e) => setL({ ...l, videoUrl: e.target.value })} placeholder="https://…" /></label>}
            <label>{l.kind === 'assignment' ? 'Instructions' : 'Text'}<textarea rows={6} value={l.body} onChange={(e) => setL({ ...l, body: e.target.value })} /></label>
            <label>Minutes (optional)<input type="number" min={0} value={l.minutes || ''} onChange={(e) => setL({ ...l, minutes: Number(e.target.value) })} /></label>
            <p className="err" role="alert">{err}</p>
            <div className="qrow"><button className="btn">{l.id ? 'Save lesson' : 'Add lesson'}</button>{l.id && <button type="button" className="link" onClick={() => setL(blankLesson)}>Cancel</button>}</div>
          </form>
        </div>
      )}
    </>
  );
}
