import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../../data';
import { STAGES, stageName } from '../../content';
import type { Course, CourseSession, Lesson, LessonResource, QuizQuestion, Stage } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { embedUrl, isVideoFile, KIND_LABEL, sections } from '../../academy';
import { UpcomingConnections } from '../../ui/connections';
import { DateTimeInput } from '../../ui/DateField';

type Draft = { id?: string; title: string; section: string; kind: Lesson['kind']; body: string; videoUrl: string; minutes: number; resources: LessonResource[]; quiz: QuizQuestion[]; key: number[]; passMark: number };
const blank = (section = ''): Draft => ({ title: '', section, kind: 'reading', body: '', videoUrl: '', minutes: 0, resources: [], quiz: [], key: [], passMark: 70 });
type CourseDraft = { id?: string; title: string; summary: string; stage: Stage; format: 'self' | 'live'; outcomes: string };
const blankCourse: CourseDraft = { title: '', summary: '', stage: 'snapshot', format: 'self', outcomes: '' };

/** The course builder: courses, their sections and lessons, knowledge checks, resources and live sessions. */
export default function AdvisorAcademy() {
  const [sel, setSel] = useState('');
  const [creating, setCreating] = useState(false);
  const { data, error, reload } = useLoad(async () => {
    const courses = await api.courses();
    return { courses, lessons: await Promise.all(courses.map((x) => api.lessons(x.id))) };
  }, []);
  if (!data) return <Loading error={error} />;
  const i = data.courses.findIndex((x) => x.id === sel);
  const course = data.courses[i];
  const groups = new Map<string, number[]>();
  data.courses.forEach((c, k) => { const g = c.program ?? 'Your journey'; groups.set(g, [...(groups.get(g) ?? []), k]); });

  return (
    <>
      <PageHead label="Families" title="Academy">
        Each participant’s monthly connection, and the courses that support it. Build courses in sections, with video, reading, assignments and knowledge checks; a course opens to a family when it reaches the course’s stage.
      </PageHead>
      <UpcomingConnections />
      <div className="ab-grid">
        <aside className="card ab-list">
          <div className="between"><p className="lbl">Courses</p><button className="link small" onClick={() => { setCreating(true); setSel(''); }}>New course</button></div>
          {[...groups.entries()].map(([g, ks]) => (
            <div key={g}>
              <p className="cp-sec-h" style={{ marginTop: 12 }}>{g}</p>
              {ks.map((k) => {
                const x = data.courses[k];
                return (
                  <button key={x.id} className={'row pick' + (x.id === sel ? ' on' : '')} onClick={() => { setSel(x.id); setCreating(false); }}>
                    <span style={{ flex: 1, textAlign: 'left' }}><b>{x.title}</b><br /><span className="muted small">{x.program ? 'Business track' : stageName(x.stage)} · {data.lessons[k].length} {data.lessons[k].length === 1 ? 'lesson' : 'lessons'}</span></span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>
        <div className="ab-main">
          {creating && <CourseForm initial={blankCourse} onSaved={(id) => { setCreating(false); setSel(id); reload(); }} onCancel={() => setCreating(false)} />}
          {!creating && !course && <section className="card"><p className="muted">Choose a course to edit it, or start a new one.</p></section>}
          {!creating && course && <CourseEditor key={course.id} course={course} lessons={data.lessons[i]} reload={reload} />}
        </div>
      </div>
    </>
  );
}

function CourseForm({ initial, onSaved, onCancel }: { initial: CourseDraft; onSaved: (id: string) => void; onCancel: () => void }) {
  const [c, setC] = useState(initial);
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      onSaved((await api.saveCourse(c)).id);
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <form className="card" onSubmit={save}>
      <p className="lbl">{c.id ? 'Course details' : 'New course'}</p>
      <label>Title<input value={c.title} onChange={(e) => setC({ ...c, title: e.target.value })} /></label>
      <label>Summary<textarea rows={2} value={c.summary} onChange={(e) => setC({ ...c, summary: e.target.value })} /></label>
      <label>What they will take away (one per line)<textarea rows={3} value={c.outcomes} onChange={(e) => setC({ ...c, outcomes: e.target.value })} /></label>
      <div className="grid2">
        <label>Opens at stage
          <select value={c.stage} onChange={(e) => setC({ ...c, stage: e.target.value as Stage })}>
            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label>Format
          <select value={c.format} onChange={(e) => setC({ ...c, format: e.target.value as CourseDraft['format'] })}>
            <option value="self">At their own pace</option>
            <option value="live">Taught live (sessions, with materials here)</option>
          </select>
        </label>
      </div>
      <p className="err" role="alert">{err}</p>
      <div className="btn-row"><button className="btn">{c.id ? 'Save course' : 'Create course'}</button><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function CourseEditor({ course, lessons, reload }: { course: Course; lessons: Lesson[]; reload: () => void }) {
  const [editingCourse, setEditingCourse] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [err, setErr] = useState('');
  const sorted = [...lessons].sort((a, b) => a.order - b.order);
  const names = [...new Set(sorted.map((l) => l.section ?? '').filter(Boolean))];

  async function edit(l: Lesson) {
    const key = l.kind === 'quiz' ? await api.quizKey(l.id).catch(() => [] as number[]) : [];
    setDraft({ id: l.id, title: l.title, section: l.section ?? '', kind: l.kind, body: l.body, videoUrl: l.videoUrl ?? '', minutes: l.minutes ?? 0,
      resources: l.resources ?? [], quiz: l.quiz ?? [], key: (l.quiz ?? []).map((_, k) => key[k] ?? -1), passMark: l.passMark ?? 70 });
  }
  async function act(f: () => Promise<void>) {
    setErr('');
    try { await f(); reload(); } catch (x) { setErr((x as Error).message); }
  }

  return (
    <>
      {editingCourse ? (
        <CourseForm initial={{ id: course.id, title: course.title, summary: course.summary, stage: course.stage, format: course.format ?? 'self', outcomes: course.outcomes ?? '' }}
          onSaved={() => { setEditingCourse(false); reload(); }} onCancel={() => setEditingCourse(false)} />
      ) : (
        <section className="card">
          <div className="between">
            <p className="lbl">{course.program ? `${course.program} · Business track · ` : ''}opens at {stageName(course.stage)} · {course.format === 'live' ? 'taught live' : 'at their own pace'}</p>
            <button className="link small" onClick={() => setEditingCourse(true)}>Edit details</button>
          </div>
          <h2 style={{ margin: '4px 0 6px' }}>{course.title}</h2>
          <p className="muted">{course.summary}</p>
        </section>
      )}

      <section className="card">
        <div className="between"><p className="lbl">Lessons</p><button className="link small" onClick={() => setDraft(blank(names[names.length - 1] ?? ''))}>Add a lesson</button></div>
        {sorted.length === 0 && <p className="muted small">No lessons yet.</p>}
        {sections(sorted, 'No section').map((s) => (
          <div key={s.name}>
            <p className="cp-sec-h" style={{ marginTop: 14 }}>{s.name}</p>
            {s.lessons.map((l) => {
              const k = sorted.indexOf(l);
              return (
                <div key={l.id} className={'row ab-row' + (draft?.id === l.id ? ' on' : '')}>
                  <span style={{ flex: 1 }}><b>{l.title}</b> <span className="muted small">{KIND_LABEL[l.kind]}{l.minutes ? ` · ${l.minutes} min` : ''}{l.kind === 'quiz' ? ` · ${(l.quiz ?? []).length} questions` : ''}{l.kind === 'video' && !l.videoUrl ? ' · no video yet' : ''}</span></span>
                  <button className="link small" disabled={k === 0} aria-label={`Move ${l.title} up`} onClick={() => act(() => api.moveLesson(l.id, -1))}>↑</button>
                  <button className="link small" disabled={k === sorted.length - 1} aria-label={`Move ${l.title} down`} onClick={() => act(() => api.moveLesson(l.id, 1))}>↓</button>
                  <button className="link small" onClick={() => edit(l)}>Edit</button>
                  <button className="link small danger" onClick={() => { if (confirm(`Delete “${l.title}”? Everyone’s progress on it is removed too.`)) act(() => api.deleteLesson(l.id)); }}>Delete</button>
                </div>
              );
            })}
          </div>
        ))}
        <p className="err" role="alert">{err}</p>
      </section>

      {draft && <LessonForm key={draft.id ?? 'new'} courseId={course.id} initial={draft} sectionNames={names} onDone={() => { setDraft(null); reload(); }} onCancel={() => setDraft(null)} />}
      <Sessions course={course} />
    </>
  );
}

function LessonForm({ courseId, initial, sectionNames, onDone, onCancel }: { courseId: string; initial: Draft; sectionNames: string[]; onDone: () => void; onCancel: () => void }) {
  const [l, setL] = useState(initial);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const setQ = (k: number, q: Partial<QuizQuestion>) => setL({ ...l, quiz: l.quiz.map((x, j) => (j === k ? { ...x, ...q } : x)) });

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (l.kind === 'quiz') {
      if (!l.quiz.length) return setErr('Add at least one question.');
      const bad = l.quiz.findIndex((q, k) => !q.q.trim() || q.options.filter((o) => o.trim()).length < 2 || l.key[k] < 0 || !q.options[l.key[k]]?.trim());
      if (bad >= 0) return setErr(`Question ${bad + 1} needs wording, at least two options and the right answer chosen.`);
    }
    if (l.kind === 'video' && l.videoUrl && !embedUrl(l.videoUrl) && !isVideoFile(l.videoUrl)) return setErr('Use a YouTube, Vimeo, Loom or Cloudflare Stream link, or a link to an .mp4 file.');
    setBusy(true);
    try {
      // Drop empty options, keeping each question's right answer pointing at the same option.
      const quiz = l.quiz.map((q) => ({ q: q.q, options: q.options.filter((o) => o.trim()) }));
      const key = l.quiz.map((q, k) => q.options.slice(0, l.key[k]).filter((o) => o.trim()).length);
      const saved = await api.saveLesson({ id: l.id, courseId, title: l.title, section: l.section, kind: l.kind, body: l.body, videoUrl: l.kind === 'video' ? l.videoUrl : '',
        minutes: Number(l.minutes) || undefined, resources: l.resources, quiz, passMark: l.passMark });
      if (l.kind === 'quiz') await api.saveQuizKey(saved.id, key);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card ab-form" onSubmit={save}>
      <p className="lbl">{l.id ? 'Edit lesson' : 'New lesson'}</p>
      <div className="grid2">
        <label>Title<input value={l.title} onChange={(e) => setL({ ...l, title: e.target.value })} /></label>
        <label>Section<input list="ab-sections" value={l.section} onChange={(e) => setL({ ...l, section: e.target.value })} placeholder="e.g. Before the session" /></label>
        <datalist id="ab-sections">{sectionNames.map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <div className="grid2">
        <label>Type
          <select value={l.kind} onChange={(e) => {
            const kind = e.target.value as Lesson['kind'];
            setL({ ...l, kind, quiz: kind === 'quiz' && !l.quiz.length ? [{ q: '', options: ['', ''] }] : l.quiz, key: kind === 'quiz' && !l.key.length ? [-1] : l.key });
          }}>
            {(Object.keys(KIND_LABEL) as Lesson['kind'][]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </label>
        <label>Minutes (optional)<input type="number" min={0} value={l.minutes || ''} onChange={(e) => setL({ ...l, minutes: Number(e.target.value) })} /></label>
      </div>
      {l.kind === 'video' && (
        <label>Video link
          <input value={l.videoUrl} onChange={(e) => setL({ ...l, videoUrl: e.target.value })} placeholder="https://vimeo.com/… or https://…/lesson.mp4" />
          <span className="small muted" style={{ fontWeight: 400 }}>YouTube, Vimeo, Loom or Cloudflare Stream play inside the portal. A link to an .mp4 file also remembers where each person stopped. Use unlisted or private videos.</span>
        </label>
      )}
      <label>{l.kind === 'assignment' ? 'Instructions' : l.kind === 'quiz' ? 'Introduction' : 'Text'}<textarea rows={l.kind === 'reading' ? 10 : 4} value={l.body} onChange={(e) => setL({ ...l, body: e.target.value })} /></label>

      {l.kind === 'quiz' && (
        <div className="ab-quiz">
          <p className="cp-sec-h">Questions <span className="muted">· mark the right answer; families see it only after they answer</span></p>
          {l.quiz.map((q, k) => (
            <fieldset key={k}>
              <legend>Question {k + 1}</legend>
              <input value={q.q} onChange={(e) => setQ(k, { q: e.target.value })} placeholder="The question" aria-label={`Question ${k + 1}`} />
              {q.options.map((o, j) => (
                <div key={j} className="ab-opt">
                  <input type="radio" name={`key${k}`} checked={l.key[k] === j} onChange={() => setL({ ...l, key: l.key.map((x, m) => (m === k ? j : x)) })} aria-label={`Option ${j + 1} is the right answer`} />
                  <input value={o} onChange={(e) => setQ(k, { options: q.options.map((x, m) => (m === j ? e.target.value : x)) })} placeholder={`Option ${j + 1}`} aria-label={`Question ${k + 1}, option ${j + 1}`} />
                </div>
              ))}
              <div className="qrow">
                <button type="button" className="link small" onClick={() => setQ(k, { options: [...q.options, ''] })}>Add an option</button>
                <button type="button" className="link small" onClick={() => setL({ ...l, quiz: l.quiz.filter((_, m) => m !== k), key: l.key.filter((_, m) => m !== k) })}>Remove question</button>
              </div>
            </fieldset>
          ))}
          <div className="qrow">
            <button type="button" className="btn secondary" onClick={() => setL({ ...l, quiz: [...l.quiz, { q: '', options: ['', ''] }], key: [...l.key, -1] })}>Add a question</button>
            <label className="ab-pass">Pass mark (%)<input type="number" min={0} max={100} value={l.passMark} onChange={(e) => setL({ ...l, passMark: Math.min(100, Math.max(0, Number(e.target.value))) })} /></label>
          </div>
        </div>
      )}

      <div className="ab-res">
        <p className="cp-sec-h">Resources <span className="muted">· links to worksheets, readings or recordings (https only)</span></p>
        {l.resources.map((r, k) => (
          <div key={k} className="qrow">
            <input value={r.name} placeholder="Name" aria-label={`Resource ${k + 1} name`} onChange={(e) => setL({ ...l, resources: l.resources.map((x, m) => (m === k ? { ...x, name: e.target.value } : x)) })} />
            <input value={r.url} placeholder="https://…" aria-label={`Resource ${k + 1} link`} onChange={(e) => setL({ ...l, resources: l.resources.map((x, m) => (m === k ? { ...x, url: e.target.value } : x)) })} />
            <button type="button" className="link small" onClick={() => setL({ ...l, resources: l.resources.filter((_, m) => m !== k) })}>Remove</button>
          </div>
        ))}
        <button type="button" className="link small" onClick={() => setL({ ...l, resources: [...l.resources, { name: '', url: '' }] })}>Add a resource</button>
      </div>
      <p className="err" role="alert">{err}</p>
      <div className="btn-row"><button className="btn" disabled={busy}>{l.id ? 'Save lesson' : 'Add lesson'}</button><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

function Sessions({ course }: { course: Course }) {
  const [n, setN] = useState(0);
  const [adding, setAdding] = useState(false);
  const [s, setS] = useState({ starts: '', minutes: 90, place: '', joinUrl: '', note: '', familyId: '' });
  const [err, setErr] = useState('');
  const [families, setFamilies] = useState<{ id: string; name: string }[]>([]);
  const { data } = useLoad(() => api.courseSessions(course.id), [course.id, n]);
  useEffect(() => { api.myFamilies().then((fs) => setFamilies(fs.map((f) => ({ id: f.id, name: f.name }))), () => undefined); }, []);

  async function add(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.saveCourseSession({ courseId: course.id, starts: new Date(s.starts).toISOString(), minutes: s.minutes, place: s.place, joinUrl: s.joinUrl, note: s.note, familyId: s.familyId || undefined });
      setAdding(false);
      setS({ ...s, starts: '', note: '' });
      setN(n + 1);
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  async function remove(x: CourseSession) {
    if (!confirm('Remove this session?')) return;
    try {
      await api.deleteCourseSession(x.id);
      setN(n + 1);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  const fam = (id?: string) => (id ? families.find((f) => f.id === id)?.name ?? 'One family' : 'Every family on the course');
  return (
    <section className="card">
      <div className="between"><p className="lbl">Live sessions</p>{!adding && <button className="link small" onClick={() => setAdding(true)}>Schedule a session</button>}</div>
      {data?.length === 0 && !adding && <p className="muted small">{course.format === 'live' ? 'No sessions scheduled yet.' : 'Optional for a self-paced course: a call to talk it through together.'}</p>}
      {data?.map((x) => (
        <div key={x.id} className="row">
          <span style={{ flex: 1 }}><b>{new Date(x.starts).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</b> <span className="muted small">{x.minutes} min · {x.place || 'place to be confirmed'} · {fam(x.familyId)}</span>{x.note && <><br /><span className="small">{x.note}</span></>}</span>
          <button className="link small danger" onClick={() => remove(x)}>Remove</button>
        </div>
      ))}
      {adding && (
        <form onSubmit={add}>
          <div className="grid2">
            <label>Date and time<DateTimeInput value={s.starts} onChange={(e) => setS({ ...s, starts: e.target.value })} required /></label>
            <label>Minutes<input type="number" min={5} max={600} value={s.minutes} onChange={(e) => setS({ ...s, minutes: Number(e.target.value) })} /></label>
          </div>
          <div className="grid2">
            <label>Place<input value={s.place} onChange={(e) => setS({ ...s, place: e.target.value })} placeholder="e.g. Eclipse College, or by video" /></label>
            <label>Joining link (optional)<input value={s.joinUrl} onChange={(e) => setS({ ...s, joinUrl: e.target.value })} placeholder="https://…" /></label>
          </div>
          <label>For
            <select value={s.familyId} onChange={(e) => setS({ ...s, familyId: e.target.value })}>
              <option value="">Every family the course is open to</option>
              {families.map((f) => <option key={f.id} value={f.id}>{f.name} only</option>)}
            </select>
          </label>
          <label>Note for families (optional)<input value={s.note} onChange={(e) => setS({ ...s, note: e.target.value })} placeholder="e.g. Read the first lesson before you come." /></label>
          <p className="err" role="alert">{err}</p>
          <div className="btn-row"><button className="btn">Schedule</button><button type="button" className="btn secondary" onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      )}
      {data && data.length > 0 && <p className="small muted">Families see these on the course page{data.some((x) => x.joinUrl) ? ', with a Join link until the session ends' : ''}.</p>}
      {!adding && err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
