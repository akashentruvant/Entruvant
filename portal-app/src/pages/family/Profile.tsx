import { useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Badge, Course, ProfileCard, ProfileCardFields, User } from '../../data/types';
import { STAGES } from '../../content';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Face, localTime, profilePath, refreshPhotos, roleLine, shrinkPhoto, useMinute, allZones, STATUS_PRESETS } from '../../ui/people';
import { DateInput } from '../../ui/DateField';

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

const until = (d?: string) => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';

/** Anyone's profile (B22): photograph, title, status, local time, how to reach them, in their own words; badges for family members. */
export default function Profile() {
  const me = useUser();
  const { id = me.id } = useParams();
  const own = id === me.id;
  const { data, error, reload } = useLoad(async () => {
    const card = await api.profileCard(id);
    const [members, courses] = await Promise.all([
      card.familyId && (me.role === 'advisor' || me.familyId === card.familyId) ? api.familyMembers(card.familyId) : Promise.resolve([] as User[]),
      own && me.role === 'family' ? api.courses() : Promise.resolve([] as Course[]),
    ]);
    return { card, members: members.filter((m) => m.status === 'active'), courses };
  }, [id]);
  const [editing, setEditing] = useState(false);
  const now = useMinute();
  if (!data) return <Loading error={error} />;
  const { card: c } = data;
  const lt = localTime(c.timezone, now);
  const toEarn = data.courses.filter((k) => !c.badges.some((b) => b.courseId === k.id));
  const who = own ? 'you' : c.name.split(/\s+/)[0];
  const seenBy = c.role === 'family'
    ? (c.public ? 'Your family, the Entruvant team and other Entruvant families can see your name, photograph, title, this line and your badges.' : 'Only your family and the Entruvant team can see this page.')
    : c.role === 'advisor' ? 'Everyone in the portal can see your name, photograph, title, status, working hours and email. Your phone and place are for the families you advise and the team.'
    : 'Your organisation and the Entruvant team can see this page.';

  return (
    <div className="pp">
      <header className="pp-head">
        <div className="pp-face">
          <Face id={c.id} name={c.name} size={132} key={c.photo ?? 'none'} />
        </div>
        <div className="pp-id">
          <p className="lbl">{own ? 'Your profile' : 'Profile'}</p>
          <h1>{c.name}{c.pronouns && <small className="pp-pro"> ({c.pronouns})</small>}</h1>
          {c.title && <p className="pp-title">{c.title}</p>}
          {roleLine(c) && <p className="pp-org">{roleLine(c)}</p>}
          <div className="pp-now">
            {c.status && <span className="pf-status">{c.status}{c.statusUntil && <> until {until(c.statusUntil)}</>}</span>}
            {lt && <span className="pp-time"><ClockIcon />{lt.time} for {who}{lt.day && `, ${lt.day}`}<span className="muted"> · {lt.city}</span></span>}
          </div>
        </div>
        <div className="pp-acts">
          {own && !editing && <button className="btn" onClick={() => setEditing(true)}>Edit profile</button>}
          {!own && c.email && <a className="btn secondary" href={`mailto:${c.email}`}>Email</a>}
          {!own && me.role === 'family' && c.role === 'advisor' && <Link className="btn secondary" to="/family/messages">Message</Link>}
        </div>
      </header>

      {own && editing && <EditCard c={c} isFamily={me.role === 'family'} onDone={() => { setEditing(false); reload(); }} />}

      <div className="pp-grid">
        <section className="pp-main">
          <h2 className="pp-h">About</h2>
          <p className="pp-about">{c.about || <span className="muted">{own ? 'Nothing yet. A line about yourself helps people know who they are working with.' : 'Nothing yet.'}</span>}</p>

          {c.role === 'family' && (
            <section className="pf-badges">
              <div className="pf-head">
                <h2 className="pp-h">Badges</h2>
                <span className="small muted">{c.badges.length === 1 ? 'One course completed' : `${c.badges.length} courses completed`}</span>
              </div>
              {c.badges.length === 0 && <p className="muted">{own ? 'Complete every lesson of a course in the Academy to earn its badge.' : 'No badges yet.'}</p>}
              <div className="badges">
                {c.badges.map((b: Badge) => <BadgeSeal key={b.courseId} title={b.title} stage={b.stage} earnedAt={b.earnedAt} />)}
              </div>
              {own && toEarn.length > 0 && (
                <>
                  <h3 className="pf-sub">Still to earn</h3>
                  <div className="badges">
                    {toEarn.map((k) => <Link key={k.id} to={`/family/academy/${k.id}`} className="badge-link"><BadgeSeal title={k.title} stage={k.stage} locked /></Link>)}
                  </div>
                </>
              )}
            </section>
          )}

          {data.members.length > 1 && (
            <section>
              <h2 className="pp-h">{me.familyId === c.familyId ? 'Your family' : c.org}</h2>
              <ul className="plain pp-people">
                {data.members.map((m) => (
                  <li key={m.id}>
                    <Link to={profilePath(me.role, m.id, me.id)} className={m.id === id ? 'cur' : ''} aria-current={m.id === id ? 'page' : undefined}>
                      <Face id={m.id} name={m.name} size={40} />
                      <span className="pp-pt"><b>{m.id === me.id ? 'You' : m.name}</b>{m.relation && <small>{m.relation}</small>}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </section>

        <aside className="pp-side">
          <dl className="pp-dl">
            {c.email && <><dt>Email</dt><dd><a href={`mailto:${c.email}`}>{c.email}</a></dd></>}
            {c.phone && <><dt>Phone</dt><dd><a href={`tel:${c.phone.replace(/\s+/g, '')}`}>{c.phone}</a></dd></>}
            {c.location && <><dt>Based in</dt><dd>{c.location}</dd></>}
            {c.timezone && <><dt>Time zone</dt><dd>{c.timezone.replace(/_/g, ' ')}</dd></>}
            {c.workingHours && <><dt>Working hours</dt><dd>{c.workingHours}</dd></>}
            {c.relation && <><dt>In the family</dt><dd>{c.relation}</dd></>}
            {c.advises !== undefined && <><dt>Advises</dt><dd>{c.advises === 1 ? 'One family' : `${c.advises} families`}</dd></>}
            {c.openTasks !== undefined && <><dt>Open tasks</dt><dd><Link to="/advisor/tasks">{c.openTasks}</Link></dd></>}
          </dl>
          {own && <p className="small muted pp-seen">{seenBy}</p>}
        </aside>
      </div>
    </div>
  );
}

function ClockIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 4.6V8l2.3 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>;
}

function EditCard({ c, isFamily, onDone }: { c: ProfileCard; isFamily: boolean; onDone: () => void }) {
  const [f, setF] = useState<ProfileCardFields>({ title: c.title, about: c.about, pronouns: c.pronouns, location: c.location, timezone: c.timezone,
    workingHours: c.workingHours, phone: c.phone, status: c.status, statusUntil: c.statusUntil ?? '', public: !!c.public });
  const set = (p: Partial<ProfileCardFields>) => setF((x) => ({ ...x, ...p }));
  const [photo, setPhoto] = useState<string | null | undefined>(undefined); // undefined: unchanged
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const zones = allZones();
  const guess = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const pick = async (fl?: File) => {
    if (!fl) return;
    setErr('');
    try { setPhoto(await shrinkPhoto(fl)); } catch (x) { setErr((x as Error).message); }
  };
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (photo !== undefined) { await api.setMyPhoto(photo); refreshPhotos(); }
      await api.saveMyCard(f);
      onDone();
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const shown = photo === undefined ? c.photo : photo;

  return (
    <form className="card pp-edit" onSubmit={save}>
      <div className="pp-photo">
        {shown ? <img src={shown} alt="Your photograph" className="face" style={{ width: 96, height: 96 }} /> : <Face name={c.name} size={96} />}
        <div className="pp-photo-acts">
          <p className="fm-k">Photograph</p>
          <p className="small muted">A clear photograph of your face helps families and colleagues know who they are speaking to. It is cropped to a square and its hidden details, such as where it was taken, are removed before it leaves your device.</p>
          <div className="fm-bq-act">
            <button type="button" className="btn secondary" onClick={() => file.current?.click()}>{shown ? 'Change photograph' : 'Add a photograph'}</button>
            {shown && <button type="button" className="link small" onClick={() => setPhoto(null)}>Remove</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </div>

      <div className="pp-form">
        <label>Title<input value={f.title} maxLength={80} onChange={(e) => set({ title: e.target.value })} placeholder={isFamily ? 'Grandmother of five' : 'Head of Giving'} /></label>
        <label>Pronouns (optional)<input value={f.pronouns} maxLength={30} onChange={(e) => set({ pronouns: e.target.value })} placeholder="she/her" /></label>
        <label className="pp-wide">A line about you<textarea rows={3} maxLength={280} value={f.about} onChange={(e) => set({ about: e.target.value })} placeholder={isFamily ? 'Learning to listen.' : 'What you do, and what you love about it.'} />
          <small className="muted">{280 - f.about.length} characters left</small></label>
        <label>Based in<input value={f.location} maxLength={80} onChange={(e) => set({ location: e.target.value })} placeholder="London" /></label>
        <label>Time zone
          <select value={f.timezone} onChange={(e) => set({ timezone: e.target.value })}>
            <option value="">Not shown</option>
            {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}{z === guess ? ' (this device)' : ''}</option>)}
          </select>
        </label>
        <label>Working hours<input value={f.workingHours} maxLength={80} onChange={(e) => set({ workingHours: e.target.value })} placeholder="Monday to Thursday, 9 to 5" /></label>
        <label>Phone<input type="tel" value={f.phone} maxLength={40} onChange={(e) => set({ phone: e.target.value })} placeholder="+44 …" />
          <small className="muted">{isFamily ? 'Shown only to your family and the Entruvant team.' : 'Shown only to the team, the families you advise and your own organisation.'}</small></label>
      </div>

      <fieldset className="pp-statusset">
        <legend className="fm-k">Status</legend>
        <div className="pp-chips">
          {STATUS_PRESETS.map((s) => <button type="button" key={s} className={`fq-opt${f.status === s ? ' on' : ''}`} aria-pressed={f.status === s} onClick={() => set({ status: f.status === s ? '' : s })}>{s}</button>)}
        </div>
        <div className="pp-form">
          <label>Or in your own words<input value={f.status} maxLength={60} onChange={(e) => set({ status: e.target.value })} placeholder="Back on the 6th" /></label>
          <label>Until (optional)<DateInput value={f.statusUntil ?? ''} disabled={!f.status.trim()} onChange={(e) => set({ statusUntil: e.target.value })} />
            <small className="muted">It clears itself after this day.</small></label>
        </div>
      </fieldset>

      {isFamily && (
        <label className="chk pf-pub"><input type="checkbox" checked={!!f.public} onChange={(e) => set({ public: e.target.checked })} />
          <span>Let other Entruvant families see my name, photograph, title, this line and my badges. Never your phone, where you live, your answers or anything else.</span></label>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="fm-bq-act"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button><button type="button" className="btn secondary" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
