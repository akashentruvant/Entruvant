import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Badge, Course } from '../../data/types';
import { STAGES } from '../../content';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const stageName = (s: string) => STAGES.find((x) => x.id === s)?.name ?? '';
const initials = (t: string) => t.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !['and', 'the', 'of', 'for', 'a', 'to'].includes(w.toLowerCase())).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

/** A course badge: a seal with the course's initials. Earned badges are navy and gold; those still to earn are outlined. */
export function BadgeSeal({ title, stage, earnedAt, locked }: { title: string; stage: string; earnedAt?: string; locked?: boolean }) {
  return (
    <figure className={`badge${locked ? ' locked' : ''}`}>
      <div className="seal" aria-hidden="true"><span className="seal-st">{stageName(stage)}</span><b>{initials(title)}</b></div>
      <figcaption><span className="badge-t">{title}</span><span className="small muted">{earnedAt ? `Earned ${fmtDate(earnedAt.slice(0, 10))}` : 'Complete the course to earn it'}</span></figcaption>
    </figure>
  );
}

/** A family member's profile: who they are, a line in their own words, and the Academy badges they have earned. */
export default function Profile() {
  const me = useUser();
  const { id = me.id } = useParams();
  const own = id === me.id;
  const { data, error, reload } = useLoad(async () => {
    const [p, members, courses] = await Promise.all([
      api.memberProfile(id),
      me.familyId ? api.familyMembers(me.familyId) : Promise.resolve([]),
      own ? api.courses() : Promise.resolve([] as Course[]),
    ]);
    return { p, members: members.filter((m) => m.status === 'active'), courses };
  }, [id]);
  const [editing, setEditing] = useState(false);
  if (!data) return <Loading error={error} />;
  const { p } = data;
  const toEarn = data.courses.filter((c) => !p.badges.some((b) => b.courseId === c.id));

  return (
    <>
      <PageHead label={own ? 'Your profile' : 'Profile'} title={p.name}>
        {p.relation && <>{p.relation}. </>}
        {own ? (p.public ? 'Your family, your advisers and other Entruvant families can see this page.' : 'Only your family and your advisers can see this page.') : null}
      </PageHead>

      <div className="pf">
        <section className="card pf-about">
          <p className="lbl">In {own ? 'your' : 'their'} own words</p>
          {!editing && <p className="pf-line">{p.about || <span className="muted">{own ? 'Nothing yet. A line about yourself helps the family and your advisers know you.' : 'Nothing yet.'}</span>}</p>}
          {own && !editing && <button className="btn ghost" onClick={() => setEditing(true)}>Edit your profile</button>}
          {own && editing && <EditProfile about={p.about} isPublic={!!p.public} onDone={() => { setEditing(false); reload(); }} />}
        </section>

        <section className="pf-badges">
          <div className="pf-head">
            <h2>Badges</h2>
            <span className="small muted">{p.badges.length === 1 ? 'One course completed' : `${p.badges.length} courses completed`}</span>
          </div>
          {p.badges.length === 0 && <p className="muted">{own ? 'Complete every lesson of a course in the Academy to earn its badge.' : 'No badges yet.'}</p>}
          <div className="badges">
            {p.badges.map((b: Badge) => <BadgeSeal key={b.courseId} title={b.title} stage={b.stage} earnedAt={b.earnedAt} />)}
          </div>
          {own && toEarn.length > 0 && (
            <>
              <h3 className="pf-sub">Still to earn</h3>
              <div className="badges">
                {toEarn.map((c) => <Link key={c.id} to={`/family/academy/${c.id}`} className="badge-link"><BadgeSeal title={c.title} stage={c.stage} locked /></Link>)}
              </div>
            </>
          )}
        </section>

        {data.members.length > 1 && (
          <section className="pf-family">
            <h2>Your family</h2>
            <ul className="plain pf-people">
              {data.members.map((m) => (
                <li key={m.id}>
                  {m.id === id ? <b>{m.id === me.id ? 'You' : m.name}</b> : <Link to={m.id === me.id ? '/family/profile' : `/family/profile/${m.id}`}>{m.id === me.id ? 'You' : m.name}</Link>}
                  {m.relation && <span className="small muted">{m.relation}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

function EditProfile({ about, isPublic, onDone }: { about: string; isPublic: boolean; onDone: () => void }) {
  const [text, setText] = useState(about);
  const [pub, setPub] = useState(isPublic);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.saveMyProfile(text, pub); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <form className="pf-form" onSubmit={save}>
      <label>A line about you<textarea rows={3} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder="Grandmother of five. Learning to listen." /></label>
      <p className="small muted">{280 - text.length} characters left</p>
      <label className="chk pf-pub"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} />
        <span>Let other Entruvant families see my name, this line and my badges. Never your answers, documents or anything else.</span></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="cal-btns"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn ghost" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
