import { useState } from 'react';
import { api } from '../../data';
import { stageIndex, stageName } from '../../content';
import type { Course, Lesson, LessonProgress, User } from '../../data/types';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { FileView } from '../../ui/files';
import { KIND_LABEL } from '../../academy';
import { FamilyConnections } from '../../ui/connections';
import { useUser } from '../../auth/AuthContext';

/** The family's Academy for its advisor: work to review, the family's discussion, and progress by person. Never anyone's notes. */
export default function FamilyAcademy({ familyId, members }: { familyId: string; members: User[] }) {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const [family, all, progress, team, badges] = await Promise.all([api.family(familyId), api.courses(), api.progress(familyId), api.teamAcademy(familyId), api.familyBadges(familyId)]);
    const courses = all.filter((c) => stageIndex(c.stage) <= stageIndex(family.stage) && (!c.track || (family.tracks ?? ['family']).includes(c.track)));
    const lessons = (await Promise.all(courses.map((c) => api.lessons(c.id)))).map((ls) => [...ls].sort((a, b) => a.order - b.order));
    return { family, courses, lessons, progress, team, badges };
  }, [familyId]);
  if (!data) return <Loading error={error} />;
  const active = members.filter((m) => m.status === 'active' && m.role === 'family');
  const lessonById = new Map(data.lessons.flat().map((l) => [l.id, l]));
  const courseOf = (l: Lesson) => data.courses.find((c) => c.id === l.courseId);
  const fb = (uid: string, lid: string) => data.team.feedback.find((f) => f.userId === uid && f.lessonId === lid);
  const submissions = data.progress
    .filter((p) => lessonById.get(p.lessonId)?.kind === 'assignment')
    .map((p) => ({ p, l: lessonById.get(p.lessonId)!, who: active.find((m) => m.id === p.userId), f: fb(p.userId, p.lessonId) }))
    .filter((x) => x.who)
    .sort((a, b) => Number(!!a.f && a.f.at >= a.p.completedAt) - Number(!!b.f && b.f.at >= b.p.completedAt) || b.p.completedAt.localeCompare(a.p.completedAt));
  const waiting = submissions.filter((x) => !x.f || x.f.at < x.p.completedAt).length;
  const talk = new Map<string, typeof data.team.comments>();
  for (const c of data.team.comments) talk.set(c.lessonId, [...(talk.get(c.lessonId) ?? []), c]);

  return (
    <>
      <FamilyConnections familyId={familyId} members={members} isAdvisor={data.family.advisorId === me?.id} />
      <section className="card">
        <div className="between"><p className="lbl">Badges</p><span className="small muted">Earned by completing every lesson of a course</span></div>
        {data.badges.length === 0 ? <p className="muted">No badges yet.</p> : (
          <ul className="plain fa-badges">
            {active.map((m) => {
              const mine = data.badges.filter((b) => b.userId === m.id);
              return <li key={m.id}><b>{m.name}</b>{mine.length ? mine.map((b) => <span key={b.courseId} className="pill p-done" title={`Earned ${fmtDate(b.earnedAt.slice(0, 10))}`}>{b.title}</span>) : <span className="small muted">None yet</span>}</li>;
            })}
          </ul>
        )}
      </section>
      <section className="card">
        <div className="between"><p className="lbl">Assignments</p><span className="small muted">{waiting ? `${waiting} waiting for your feedback` : 'All answered'}</span></div>
        {submissions.length === 0 && <p className="muted">Nothing submitted yet.</p>}
        {submissions.map((x) => (
          <Submission key={x.p.userId + x.p.lessonId} p={x.p} lesson={x.l} course={courseOf(x.l)} who={x.who!} feedback={x.f} onDone={reload} />
        ))}
      </section>

      {talk.size > 0 && (
        <section className="card">
          <p className="lbl">The family’s discussion</p>
          {[...talk.entries()].map(([lid, cs]) => (
            <LessonTalk key={lid} familyId={familyId} lesson={lessonById.get(lid)} course={lessonById.get(lid) && courseOf(lessonById.get(lid)!)} comments={cs} onDone={reload} />
          ))}
        </section>
      )}

      {data.courses.map((c, i) => (
        <section key={c.id} className="card">
          <p className="lbl">{c.program ?? stageName(c.stage)}{c.format === 'live' ? ' · taught live' : ''}</p>
          <h3>{c.title}</h3>
          <div className="scroll">
            <table className="grid">
              <thead><tr><th>Lesson</th>{active.map((m) => <th key={m.id}>{m.name.split(' ')[0]}</th>)}</tr></thead>
              <tbody>
                {data.lessons[i].map((l) => (
                  <tr key={l.id}>
                    <td>{l.title} <span className="muted small">{KIND_LABEL[l.kind]}</span></td>
                    {active.map((m) => {
                      const p = data.progress.find((x) => x.lessonId === l.id && x.userId === m.id);
                      const q = data.team.quiz.find((x) => x.lessonId === l.id && x.userId === m.id);
                      const seen = data.team.views.find((x) => x.lessonId === l.id && x.userId === m.id);
                      return (
                        <td key={m.id}>
                          {p ? <span className="pill p-done">Done</span> : seen ? <span className="small muted">Opened {fmtDate(seen.at)}</span> : <span className="muted">–</span>}
                          {q && <span className="small"> {q.score}%</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <p className="small muted">Each person’s notes are private to them; you never see them.</p>
    </>
  );
}

function Submission({ p, lesson, course, who, feedback, onDone }: {
  p: LessonProgress; lesson: Lesson; course?: Course; who: User; feedback?: { body: string; by: string; at: string }; onDone: () => void;
}) {
  const [body, setBody] = useState('');
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const fresh = !feedback || feedback.at < p.completedAt;
  async function send() {
    setErr('');
    try {
      await api.giveFeedback(who.id, lesson.id, body);
      setBody('');
      setOpen(false);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="fa-sub">
      <p className="small"><b>{who.name}</b> · {lesson.title} <span className="muted">· {course?.title} · {fmtDate(p.completedAt)}</span>{fresh && <span className="pill p-warn" style={{ marginLeft: 8 }}>To review</span>}</p>
      {p.response && <p className="fa-resp">{p.response}</p>}
      {p.file && <FileView file={p.file} />}
      {feedback && <p className="small muted">Your feedback ({fmtDate(feedback.at)}): {feedback.body}</p>}
      {open ? (
        <>
          <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder={`Feedback for ${who.name.split(' ')[0]} only`} />
          <p className="err" role="alert">{err}</p>
          <div className="btn-row"><button className="btn" disabled={!body.trim()} onClick={send}>Send feedback</button><button className="btn secondary" onClick={() => setOpen(false)}>Cancel</button></div>
        </>
      ) : (
        <button className="link" onClick={() => { setBody(feedback?.body ?? ''); setOpen(true); }}>{feedback ? 'Change feedback' : 'Give feedback'}</button>
      )}
    </div>
  );
}

function LessonTalk({ familyId, lesson, course, comments, onDone }: {
  familyId: string; lesson?: Lesson; course?: Course; comments: { id: string; by: string; body: string; at: string }[]; onDone: () => void;
}) {
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  async function send() {
    if (!lesson) return;
    setErr('');
    try {
      await api.addLessonComment(lesson.id, body, familyId);
      setBody('');
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="fa-talk">
      <p className="small"><b>{lesson?.title ?? 'A lesson'}</b> <span className="muted">· {course?.title}</span></p>
      {comments.map((c) => <p key={c.id} className="small"><b>{c.by}</b> <span className="muted">{fmtDate(c.at)}</span><br />{c.body}</p>)}
      <div className="qrow">
        <input aria-label="Reply to the family" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Reply to the family" />
        <button className="btn secondary" disabled={!body.trim()} onClick={send}>Reply</button>
      </div>
      <p className="err" role="alert">{err}</p>
    </div>
  );
}
