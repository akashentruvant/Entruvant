import { useEffect, useRef, useState } from 'react';
import RateIt from '../../ui/RateIt';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import type { Course, Lesson, LessonProgress, MyCourse, QuizResult } from '../../data/types';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';
import { embedUrl, isVideoFile, KIND_LABEL, sections } from '../../academy';

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A course: contents on the left, the lesson on the right. Without ?lesson, the course overview. */
export default function CoursePlayer() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const lessonId = params.get('lesson');
  const { data, error, reload } = useLoad(async () => {
    const f = await api.myFamily();
    const course = (await api.courses()).find((c) => c.id === id);
    if (!course) return { course: undefined };
    const [lessons, progress, mine] = await Promise.all([api.lessons(id), api.progress(f.id), api.myCourse(id)]);
    return { course, lessons: [...lessons].sort((a, b) => a.order - b.order), progress, mine };
  }, [id]);

  if (!data) return <Loading error={error} />;
  if (!data.course) return <Loading error="This course is not open to you yet." />;
  const { course, lessons, progress, mine } = data as { course: Course; lessons: Lesson[]; progress: LessonProgress[]; mine: MyCourse };
  const done = new Set(progress.map((p) => p.lessonId));
  const n = lessons.filter((l) => done.has(l.id)).length;
  const pct = lessons.length ? Math.round((n / lessons.length) * 100) : 0;
  const lesson = lessons.find((l) => l.id === lessonId);
  const resume = lessons.find((l) => l.id === mine.views[0]?.lessonId && !done.has(l.id)) ?? lessons.find((l) => !done.has(l.id));
  const go = (l?: Lesson) => { setParams(l ? { lesson: l.id } : {}); window.scrollTo({ top: 0 }); };

  return (
    <div className="cp">
      <p className="small"><Link to="/family/academy">← Academy</Link></p>
      <header className="cp-head">
        <p className="lbl">{course.format === 'live' ? 'Taught live' : 'At your own pace'}{course.program ? ` · ${course.program}` : ''}</p>
        <h1>{course.title}</h1>
        <div className="cp-prog">
          <div className="bar"><i style={{ width: `${pct}%` }} /></div>
          <span>{n} of {lessons.length} complete</span>
        </div>
      </header>
      <div className="cp-grid">
        <aside className="cp-side">
          <details open>
            <summary>Course contents</summary>
            <button className={'cp-ov' + (!lesson ? ' on' : '')} onClick={() => go()}>Overview</button>
            {sections(lessons, 'Lessons').map((s) => (
              <div key={s.name} className="cp-sec">
                <p className="cp-sec-h">{s.name}</p>
                <ol>
                  {s.lessons.map((l) => (
                    <li key={l.id}>
                      <button className={l.id === lesson?.id ? 'on' : ''} onClick={() => go(l)} aria-current={l.id === lesson?.id ? 'page' : undefined}>
                        <i className={done.has(l.id) ? 'cp-tick done' : 'cp-tick'} aria-label={done.has(l.id) ? 'Complete' : 'Not started'} />
                        <span><b>{l.title}</b><small>{KIND_LABEL[l.kind]}{l.minutes ? ` · ${l.minutes} min` : ''}</small></span>
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </details>
          {mine.sessions.length > 0 && (
            <div className="cp-sessions">
              <p className="cp-sec-h">Live sessions</p>
              {mine.sessions.map((s) => (
                <div key={s.id} className="cp-session">
                  <b>{when(s.starts)}</b>
                  <span>{s.minutes} minutes{s.place ? ` · ${s.place}` : ''}</span>
                  {s.note && <span className="muted">{s.note}</span>}
                  {s.joinUrl && new Date(s.starts).getTime() + s.minutes * 60000 > Date.now() && <a href={s.joinUrl} target="_blank" rel="noopener noreferrer">Join</a>}
                </div>
              ))}
            </div>
          )}
        </aside>
        <div className="cp-main">
          {lesson ? (
            <LessonView key={lesson.id} course={course} lesson={lesson} lessons={lessons} done={done} mine={mine}
              progress={progress.find((p) => p.lessonId === lesson.id)} go={go} reload={reload} />
          ) : (
            <Overview course={course} lessons={lessons} n={n} resume={resume} go={go} />
          )}
        </div>
      </div>
    </div>
  );
}

function Overview({ course, lessons, n, resume, go }: { course: Course; lessons: Lesson[]; n: number; resume?: Lesson; go: (l?: Lesson) => void }) {
  const minutes = lessons.reduce((m, l) => m + (l.minutes ?? 0), 0);
  const complete = lessons.length > 0 && n === lessons.length;
  const outcomes = (course.outcomes ?? '').split('\n').map((x) => x.trim()).filter(Boolean);
  return (
    <section className="cp-over">
      <p className="cp-lead">{course.summary}</p>
      <dl className="cp-facts">
        <div><dt>Lessons</dt><dd>{lessons.length}</dd></div>
        {course.hours ? <div><dt>Live time</dt><dd>{course.hours} hours</dd></div> : minutes > 0 && <div><dt>Time</dt><dd>About {minutes} minutes</dd></div>}
        <div><dt>Format</dt><dd>{course.format === 'live' ? 'Live sessions, materials here' : 'At your own pace'}</dd></div>
      </dl>
      {outcomes.length > 0 && (
        <>
          <h2>What you will take away</h2>
          <ul className="cp-out">{outcomes.map((o) => <li key={o}>{o}</li>)}</ul>
        </>
      )}
      {complete ? (
        <div className="cp-done">
          <p><b>You have completed this course.</b> Your certificate is ready, and the course’s badge is on your profile.</p>
          <div className="cal-btns">
            <Link className="btn" to={`/family/academy/${course.id}/certificate`}>View your certificate</Link>
            <Link className="btn secondary" to="/family/profile">See your badges</Link>
          </div>
        </div>
      ) : null}
      {!complete && resume && (
        <button className="btn" onClick={() => go(resume)}>{n ? `Continue: ${resume.title}` : 'Start the course'}</button>
      )}
      {n > 0 && <RateIt kind="course" target={course.id} title={course.title} question={complete ? undefined : 'How is the course going so far?'} />}
    </section>
  );
}

function LessonView({ course, lesson: l, lessons, done, mine, progress: p, go, reload }: {
  course: Course; lesson: Lesson; lessons: Lesson[]; done: Set<string>; mine: MyCourse; progress?: LessonProgress;
  go: (l?: Lesson) => void; reload: () => void;
}) {
  const i = lessons.indexOf(l);
  const prev = lessons[i - 1];
  const next = lessons[i + 1];
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.touchLesson(l.id, mine.views.find((v) => v.lessonId === l.id)?.seconds ?? 0).catch(() => undefined); }, [l.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function complete(andNext: boolean) {
    setErr('');
    setBusy(true);
    try {
      if (!done.has(l.id)) await api.completeLesson(l.id);
      reload();
      if (andNext) go(next);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="cp-lesson">
      <p className="lbl">{[l.section, KIND_LABEL[l.kind], l.minutes ? `${l.minutes} min` : ''].filter(Boolean).join(' · ')}</p>
      <h2>{l.title}{done.has(l.id) && <span className="pill p-done">Complete</span>}</h2>
      {l.kind === 'video' && <Video lesson={l} start={mine.views.find((v) => v.lessonId === l.id)?.seconds ?? 0} />}
      {l.body && <div className="doc cp-body">{l.body}</div>}
      {(l.resources ?? []).length > 0 && (
        <div className="cp-res">
          <p className="cp-sec-h">Resources</p>
          <ul>{l.resources!.map((r) => <li key={r.url}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a></li>)}</ul>
        </div>
      )}
      {l.kind === 'quiz' && <Quiz lesson={l} best={mine.quiz[l.id]} onDone={reload} />}
      {l.kind === 'assignment' && <Assignment lesson={l} p={p} feedback={mine.feedback[l.id]} onDone={reload} />}
      {(l.kind === 'video' || l.kind === 'reading') && (
        <div className="cp-act">
          {!done.has(l.id) && <button className="btn" disabled={busy} onClick={() => complete(!!next)}>{next ? 'Mark complete and continue' : 'Mark complete'}</button>}
          <p className="err" role="alert">{err}</p>
        </div>
      )}
      <nav className="cp-nav" aria-label="Lessons">
        {prev ? <button className="link" onClick={() => go(prev)}>← {prev.title}</button> : <button className="link" onClick={() => go()}>← Overview</button>}
        {next && <button className="link" onClick={() => go(next)}>{next.title} →</button>}
        {!next && lessons.every((x) => done.has(x.id)) && <Link to={`/family/academy/${course.id}/certificate`}>Your certificate →</Link>}
      </nav>
      <Notes lessonId={l.id} initial={mine.notes[l.id] ?? ''} />
      <Discussion lessonId={l.id} comments={mine.comments.filter((c) => c.lessonId === l.id)} onDone={reload} />
    </article>
  );
}

/** Embedded players for YouTube, Vimeo, Loom and Cloudflare Stream; a plain video file also remembers where you stopped. */
function Video({ lesson, start }: { lesson: Lesson; start: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const last = useRef(0);
  const url = lesson.videoUrl ?? '';
  if (!url) return <div className="cp-video empty"><p>The video for this lesson is being recorded.</p></div>;
  const embed = embedUrl(url);
  if (embed) return <div className="cp-video"><iframe src={embed} title={lesson.title} allow="fullscreen; picture-in-picture; encrypted-media" allowFullScreen loading="lazy" /></div>;
  if (!isVideoFile(url)) return <p><a href={url} target="_blank" rel="noopener noreferrer">Watch the video</a></p>;
  const save = () => {
    const t = ref.current?.currentTime ?? 0;
    if (Math.abs(t - last.current) < 10) return;
    last.current = t;
    api.touchLesson(lesson.id, t).catch(() => undefined);
  };
  return (
    <div className="cp-video">
      <video ref={ref} src={url} controls preload="metadata" onLoadedMetadata={() => { if (ref.current && start > 5) ref.current.currentTime = start; }} onTimeUpdate={save} onPause={save} />
      {start > 5 && <p className="small muted">Picking up where you left off.</p>}
    </div>
  );
}

function Quiz({ lesson, best, onDone }: { lesson: Lesson; best?: number; onDone: () => void }) {
  const qs = lesson.quiz ?? [];
  const [pick, setPick] = useState<number[]>(() => qs.map(() => -1));
  const [res, setRes] = useState<QuizResult | null>(null);
  const [err, setErr] = useState('');
  async function submit() {
    setErr('');
    try {
      setRes(await api.submitQuiz(lesson.id, pick));
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  if (!qs.length) return <p className="muted">This knowledge check is being written.</p>;
  return (
    <div className="cp-quiz">
      {best != null && !res && <p className="small muted">Your best score so far: {best}%{lesson.passMark ? ` (pass mark ${lesson.passMark}%)` : ''}.</p>}
      {qs.map((q, i) => (
        <fieldset key={i} className={res ? (res.correct[i] ? 'right' : 'wrong') : ''}>
          <legend>{i + 1}. {q.q}</legend>
          {q.options.map((o, j) => (
            <label key={j} className="cp-opt">
              <input type="radio" name={`q${i}`} checked={pick[i] === j} disabled={!!res} onChange={() => setPick(pick.map((x, k) => (k === i ? j : x)))} />
              <span>{o}</span>
            </label>
          ))}
          {res && <p className="small">{res.correct[i] ? 'Correct.' : 'Not quite.'}</p>}
        </fieldset>
      ))}
      <p className="err" role="alert">{err}</p>
      {res ? (
        <div className="cp-score">
          <p><b>{res.score}%</b> {res.passed ? '· Complete.' : `· The pass mark is ${lesson.passMark}%.`}</p>
          <button className="btn secondary" onClick={() => { setRes(null); setPick(qs.map(() => -1)); }}>Try again</button>
        </div>
      ) : (
        <button className="btn" disabled={pick.some((x) => x < 0)} onClick={submit}>Check my answers</button>
      )}
    </div>
  );
}

function Assignment({ lesson, p, feedback, onDone }: { lesson: Lesson; p?: LessonProgress; feedback?: MyCourse['feedback'][string]; onDone: () => void }) {
  const [resp, setResp] = useState(p?.response ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  async function submit() {
    setErr('');
    setSaved(false);
    try {
      await api.completeLesson(lesson.id, resp, file ? await readFile(file) : undefined);
      setSaved(true);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="cp-assign">
      <label>Your response<textarea rows={6} value={resp} onChange={(e) => setResp(e.target.value)} /></label>
      <label>Or attach a file<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      {p?.file && <FileView file={p.file} />}
      <p className="err" role="alert">{err}</p>
      <div className="qrow">
        <button className="btn" onClick={submit}>{p ? 'Update my response' : 'Submit'}</button>
        {saved && <span className="small muted">Sent to your advisor.</span>}
      </div>
      <p className="small muted">Only you and your advisor see your response.</p>
      {feedback && (
        <div className="cp-fb">
          <p className="lbl">Feedback from {feedback.by} · {fmtDate(feedback.at)}</p>
          <p>{feedback.body}</p>
        </div>
      )}
    </div>
  );
}

function Notes({ lessonId, initial }: { lessonId: string; initial: string }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState('');
  async function save() {
    if (text === initial && !state) return;
    try {
      await api.saveLessonNote(lessonId, text);
      setState('Saved');
    } catch (x) {
      setState((x as Error).message);
    }
  }
  return (
    <section className="cp-notes">
      <p className="cp-sec-h">My notes <span className="muted">· only you can read these</span></p>
      <textarea aria-label="Your notes on this lesson" rows={4} value={text} onChange={(e) => { setText(e.target.value); setState(''); }} onBlur={save} placeholder="Thoughts, questions, things to bring to your advisor…" />
      <p className="small muted" aria-live="polite">{state}</p>
    </section>
  );
}

function Discussion({ lessonId, comments, onDone }: { lessonId: string; comments: MyCourse['comments']; onDone: () => void }) {
  const me = useUser();
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  async function send() {
    setErr('');
    try {
      await api.addLessonComment(lessonId, body);
      setBody('');
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  async function remove(id: string) {
    try {
      await api.deleteLessonComment(id);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <section className="cp-disc">
      <p className="cp-sec-h">Discussion <span className="muted">· your family and your advisor</span></p>
      {comments.length === 0 && <p className="small muted">No one has said anything yet.</p>}
      {comments.map((c) => (
        <div key={c.id} className="cp-c">
          <p className="small"><b>{c.by}</b> <span className="muted">{fmtDate(c.at)}</span>{c.userId === me.id && <> · <button className="link small danger" onClick={() => remove(c.id)}>Remove</button></>}</p>
          <p>{c.body}</p>
        </div>
      ))}
      <textarea aria-label="Say something to your family about this lesson" rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Say something to your family about this lesson" />
      <p className="err" role="alert">{err}</p>
      <button className="btn secondary" disabled={!body.trim()} onClick={send}>Post</button>
    </section>
  );
}

/** A printable record that a person completed a course. */
export function Certificate() {
  const { id = '' } = useParams();
  const me = useUser();
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    const course = (await api.courses()).find((c) => c.id === id);
    if (!course) return { course: undefined, lessons: [], progress: [] };
    return { course, lessons: await api.lessons(id), progress: await api.progress(f.id) };
  }, [id]);
  if (!data) return <Loading error={error} />;
  if (!data.course) return <Loading error="This course is not open to you yet." />;
  const mineDone = data.progress.filter((p) => p.userId === me.id && data.lessons.some((l) => l.id === p.lessonId));
  if (!data.lessons.length || mineDone.length < data.lessons.length) {
    return (
      <>
        <p className="small"><Link to={`/family/academy/${id}`}>← {data.course.title}</Link></p>
        <section className="card"><p>Your certificate appears when you have completed every lesson: {mineDone.length} of {data.lessons.length} so far.</p></section>
      </>
    );
  }
  const on = mineDone.map((p) => p.completedAt).sort().reverse()[0];
  return (
    <>
      <p className="small no-print"><Link to={`/family/academy/${id}`}>← {data.course.title}</Link> · <button className="link" onClick={() => window.print()}>Print or save as PDF</button></p>
      <div className="cert">
        <img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" className="cert-logo" />
        <h1 className="sr-only">Certificate: {data.course.title}</h1>
        <p className="cert-k">Entruvant Academy</p>
        <p className="cert-s">This records that</p>
        <p className="cert-name">{me.name}</p>
        <p className="cert-s">completed</p>
        <p className="cert-course">{data.course.title}</p>
        {data.course.program && <p className="cert-s">{data.course.program}</p>}
        <p className="cert-date">{fmtDate(on)}</p>
      </div>
    </>
  );
}
