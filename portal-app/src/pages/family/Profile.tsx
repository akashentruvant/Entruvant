import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { TEAM_ROLE, type Badge, type Course, type ProfileCard, type ProfileCardFields, type User } from '../../data/types';
import { STAGES } from '../../content';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Face, localTime, profilePath, refreshPhotos, roleLine, shrinkPhoto, useMinute, allZones, STATUS_PRESETS } from '../../ui/people';
import { DateInput } from '../../ui/DateField';
import { atWork, cleanLabels, dayRange, DAY_SHORT, hoursText, localNow, tenure } from '../../profile';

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
const since = (d: string) => new Date(d + 'T12:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

type Section = 'intro' | 'about' | 'contact' | 'work';
type Lens = 'you' | 'team' | 'client' | 'others';

/** Who may look at your own profile, and what each of them sees. The server decides; this only previews its rules (0050, 0061). */
function lensesFor(c: ProfileCard): { id: Lens; label: string }[] {
  if (c.role === 'advisor') return [{ id: 'you', label: 'You' }, { id: 'team', label: 'A colleague' }, { id: 'client', label: 'A family you advise' }, { id: 'others', label: 'Anyone else' }];
  if (c.role === 'family') return [{ id: 'you', label: 'You' }, { id: 'team', label: 'Your family and the team' }, { id: 'others', label: 'Other families' }];
  return [];
}
function seenAs(c: ProfileCard, lens: Lens): ProfileCard | null {
  if (lens === 'you') return c;
  const v: ProfileCard = { ...c, public: undefined };
  if (c.role === 'advisor') {
    if (lens === 'team') return v;
    Object.assign(v, { reportsTo: undefined, advises: undefined, openTasks: undefined });
    if (lens === 'others') Object.assign(v, { phone: '', location: '', relation: undefined });
    return v;
  }
  if (lens === 'others') {
    if (!c.public) return null;
    return { ...v, phone: '', location: '', timezone: '', workingHours: '', workDays: [], workStart: undefined, workEnd: undefined,
      email: undefined, org: undefined, familyId: undefined, relation: undefined };
  }
  return v;
}

/** When someone outside their hours is next at work, in their own time: "back Mon at 9:00". */
function backAt(c: ProfileCard, now: Date): string {
  const n = localNow(c.timezone, now);
  if (!n || !c.workStart || !c.workDays.length) return '';
  const [h, m] = c.workStart.split(':').map(Number);
  const start = h * 60 + m;
  for (let i = 0; i < 8; i++) {
    const day = ((n.day - 1 + i) % 7) + 1;
    if (!c.workDays.includes(day)) continue;
    if (i === 0 && n.minutes >= start) continue;
    const at = c.workStart.replace(/^0/, '');
    return i === 0 ? `starts at ${at}` : i === 1 ? `back tomorrow at ${at}` : `back ${DAY_SHORT[day - 1]} at ${at}`;
  }
  return '';
}

/** Anyone's profile (B22, 0061): portrait and the moment they are in, then About, Contact and Work, each edited on its own. */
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
  const [editing, setEditing] = useState<Section | null>(null);
  const [lens, setLens] = useState<Lens>('you');
  const now = useMinute();
  useEffect(() => { setEditing(null); setLens('you'); }, [id]);
  if (!data) return <Loading error={error} />;
  const lenses = own ? lensesFor(data.card) : [];
  const c = seenAs(data.card, lens);
  const preview = lens !== 'you';
  const mine = own && !preview;
  const done = () => { setEditing(null); reload(); };

  const head = (
    <>
      {lenses.length > 0 && (
        <div className="pp-lens" role="group" aria-label="See your profile as">
          <span className="small muted">See it as</span>
          <div className="seg">
            {lenses.map((l) => <button key={l.id} type="button" className={lens === l.id ? 'on' : ''} aria-pressed={lens === l.id} onClick={() => { setLens(l.id); setEditing(null); }}>{l.label}</button>)}
          </div>
        </div>
      )}
      {preview && <p className="pp-preview small">A preview of what {lenses.find((l) => l.id === lens)?.label.toLowerCase()} can see. Nothing here can be changed while you preview.</p>}
    </>
  );
  if (!c) return (
    <div className="pp">{head}
      <div className="card pp-hidden"><p className="pp-about">Other families cannot see your profile.</p>
        <p className="muted">Turn on sharing in the first part of your profile to let them see your name, photograph, title, the line about you and your badges.</p></div>
    </div>
  );

  const lt = localTime(c.timezone, now);
  const work = atWork(c, now);
  const toEarn = data.courses.filter((k) => !c.badges.some((b) => b.courseId === k.id));
  const who = own ? 'you' : c.name.split(/\s+/)[0];
  const team = c.role === 'advisor';
  const days = dayRange(c.workDays);
  const hours = [days, hoursText(c.workStart, c.workEnd)].filter(Boolean).join(', ');
  const seenBy = c.role === 'family'
    ? (c.public ? 'Your family, the Entruvant team and other Entruvant families can see your name, photograph, title, the line about you and your badges.' : 'Only your family and the Entruvant team can see this page.')
    : team ? 'Everyone in the portal can see your name, photograph, title, status, working hours, email and expertise. Your phone and place are for the families you advise and the team; who you report to is for the team.'
    : 'Your organisation and the Entruvant team can see this page.';
  const edit = (s: Section) => mine && editing !== s && <button type="button" className="link small pp-edit-link" onClick={() => setEditing(s)}>Edit</button>;
  const editor = (s: Section) => mine && editing === s && <EditCard c={data.card} section={s} isFamily={me.role === 'family'} onDone={done} />;
  const showMembers = data.members.length > 1 && !(preview && lens === 'others');

  return (
    <div className="pp">
      {head}
      <header className="pp-head">
        <div className="pp-face"><Face id={c.id} name={c.name} size={132} key={c.photo ?? 'none'} /></div>
        <div className="pp-id">
          <p className="lbl">{mine ? 'Your profile' : 'Profile'}</p>
          <h1>{c.name}{c.pronouns && <small className="pp-pro"> ({c.pronouns})</small>}</h1>
          {c.pronunciation && <p className="pp-say"><span className="muted">Said</span> {c.pronunciation}</p>}
          {c.title && <p className="pp-title">{c.title}</p>}
          {roleLine(c) && <p className="pp-org">{roleLine(c)}</p>}
          <div className="pp-now">
            {c.status && <span className="pf-status">{c.status}{c.statusUntil && <> until {until(c.statusUntil)}</>}</span>}
            {lt && <span className="pp-time"><ClockIcon />{lt.time} for {who}{lt.day && `, ${lt.day}`}<span className="muted"> · {lt.city}</span></span>}
            {work !== null && <span className={`pp-work${work ? ' on' : ''}`}><i aria-hidden="true" />{work ? 'In working hours' : <>Outside working hours{backAt(c, now) && <span className="muted"> · {backAt(c, now)}</span>}</>}</span>}
          </div>
        </div>
        <div className="pp-acts">
          {mine && editing !== 'intro' && <button className="btn" onClick={() => setEditing('intro')}>Edit profile</button>}
          {!own && c.email && <a className="btn secondary" href={`mailto:${c.email}`}>Email</a>}
          {!own && me.role === 'family' && c.role === 'advisor' && <Link className="btn secondary" to="/family/messages">Message</Link>}
        </div>
      </header>

      {editor('intro')}

      <div className="pp-grid">
        <section className="pp-main">
          <section className="pp-sec">
            <div className="pp-sec-h"><h2 className="pp-h">About</h2>{edit('about')}</div>
            {editing === 'about' && mine ? editor('about') : <>
              <p className="pp-about">{c.about || <span className="muted">{own ? 'Nothing yet. A line about yourself helps people know who they are working with.' : 'Nothing yet.'}</span>}</p>
              {(c.expertise.length > 0 || c.languages.length > 0) && (
                <dl className="pp-tags">
                  {c.expertise.length > 0 && <div><dt>Expertise</dt><dd>{c.expertise.map((x) => <span key={x} className="pp-tag">{x}</span>)}</dd></div>}
                  {c.languages.length > 0 && <div><dt>Languages</dt><dd>{c.languages.map((x) => <span key={x} className="pp-tag lang">{x}</span>)}</dd></div>}
                </dl>
              )}
            </>}
          </section>

          {team && (
            <section className="pp-sec">
              <div className="pp-sec-h"><h2 className="pp-h">Work</h2>{edit('work')}</div>
              {editing === 'work' && mine ? editor('work') : (
                <dl className="pp-rows">
                  {c.teamRole && <div><dt>Team</dt><dd>{TEAM_ROLE[c.teamRole]}</dd></div>}
                  {c.startDate && <div><dt>With Entruvant</dt><dd>Since {since(c.startDate)}<span className="muted"> · {tenure(c.startDate, now)}</span></dd></div>}
                  {c.reportsTo && <div><dt>Reports to</dt><dd><Link to={profilePath(me.role, c.reportsTo.id, me.id)} className="pp-person"><Face id={c.reportsTo.id} name={c.reportsTo.name} size={26} />{c.reportsTo.id === me.id ? 'You' : c.reportsTo.name}</Link></dd></div>}
                  {(hours || c.workingHours) && <div><dt>Working hours</dt><dd>{hours || c.workingHours}{hours && c.workingHours && <span className="muted"> · {c.workingHours}</span>}{c.timezone && <span className="muted"> · {c.timezone.split('/').pop()!.replace(/_/g, ' ')} time</span>}</dd></div>}
                  {c.advises !== undefined && <div><dt>Advises</dt><dd>{c.advises === 1 ? 'One family' : c.advises === 0 ? 'No families yet' : `${c.advises} families`}</dd></div>}
                  {c.openTasks !== undefined && <div><dt>Open tasks</dt><dd>{preview ? c.openTasks : <Link to="/advisor/tasks">{c.openTasks}</Link>}</dd></div>}
                  {mine && !c.startDate && !hours && !c.reportsTo && <p className="muted small pp-empty">Add when you joined, who you report to and the days and hours you work, so the portal can tell people when you are away.</p>}
                </dl>
              )}
            </section>
          )}

          {c.role === 'family' && (
            <section className="pf-badges">
              <div className="pf-head">
                <h2 className="pp-h">Badges</h2>
                <span className="small muted">{c.badges.length === 1 ? 'One course completed' : `${c.badges.length} courses completed`}</span>
              </div>
              {c.badges.length === 0 && <p className="muted">{mine ? 'Complete every lesson of a course in the Academy to earn its badge.' : 'No badges yet.'}</p>}
              <div className="badges">
                {c.badges.map((b: Badge) => <BadgeSeal key={b.courseId} title={b.title} stage={b.stage} earnedAt={b.earnedAt} />)}
              </div>
              {mine && toEarn.length > 0 && (
                <>
                  <h3 className="pf-sub">Still to earn</h3>
                  <div className="badges">
                    {toEarn.map((k) => <Link key={k.id} to={`/family/academy/${k.id}`} className="badge-link"><BadgeSeal title={k.title} stage={k.stage} locked /></Link>)}
                  </div>
                </>
              )}
            </section>
          )}

          {showMembers && (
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
          <div className="pp-sec-h"><h2 className="pp-side-h">Contact</h2>{edit('contact')}</div>
          {editing === 'contact' && mine ? editor('contact') : <>
            <dl className="pp-dl">
              {c.email && <><dt>Email</dt><dd><a href={`mailto:${c.email}`}>{c.email}</a></dd></>}
              {c.phone && <><dt>Phone</dt><dd><a href={`tel:${c.phone.replace(/\s+/g, '')}`}>{c.phone}</a></dd></>}
              {c.linkedin && <><dt>LinkedIn</dt><dd><a href={c.linkedin} target="_blank" rel="noopener noreferrer">{c.linkedin.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')}</a></dd></>}
              {c.location && <><dt>Based in</dt><dd>{c.location}</dd></>}
              {c.timezone && <><dt>Time zone</dt><dd>{c.timezone.replace(/_/g, ' ')}</dd></>}
              {!team && c.workingHours && <><dt>Best times</dt><dd>{c.workingHours}</dd></>}
              {c.relation && <><dt>In the family</dt><dd>{c.relation}</dd></>}
            </dl>
            {!c.email && !c.phone && !c.location && !c.timezone && !c.linkedin && <p className="muted small">{mine ? 'Nothing yet.' : 'Nothing shared.'}</p>}
          </>}
          {mine && <p className="small muted pp-seen">{seenBy}</p>}
        </aside>
      </div>
    </div>
  );
}

function ClockIcon() {
  return <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M8 4.6V8l2.3 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>;
}

/** Short labels as chips: type and press Enter or a comma to add one. */
function TagInput({ label, value, most, onChange, placeholder, hint }: { label: string; value: string[]; most: number; onChange: (v: string[]) => void; placeholder: string; hint: string }) {
  const [t, setT] = useState('');
  const add = () => { if (t.trim()) { onChange(cleanLabels([...value, t], most)); setT(''); } };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
    else if (e.key === 'Backspace' && !t && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className="pp-wide pp-tagin">
      <span className="pp-lbl">{label}</span>
      <div className="pp-tagbox">
        {value.map((x) => <span key={x} className="pp-tag">{x}<button type="button" aria-label={`Remove ${x}`} onClick={() => onChange(value.filter((y) => y !== x))}>×</button></span>)}
        {value.length < most && <input aria-label={label} value={t} maxLength={40} onChange={(e) => setT(e.target.value)} onKeyDown={key} onBlur={add} placeholder={value.length ? '' : placeholder} />}
      </div>
      <small className="muted">{hint}</small>
    </div>
  );
}

function EditCard({ c, section, isFamily, onDone }: { c: ProfileCard; section: Section; isFamily: boolean; onDone: () => void }) {
  const [f, setF] = useState<ProfileCardFields>({ title: c.title, about: c.about, pronouns: c.pronouns, location: c.location, timezone: c.timezone,
    workingHours: c.workingHours, phone: c.phone, status: c.status, statusUntil: c.statusUntil ?? '', public: !!c.public,
    pronunciation: c.pronunciation, languages: c.languages, expertise: c.expertise, startDate: c.startDate ?? '', reportsTo: c.reportsTo?.id ?? '',
    linkedin: c.linkedin, workDays: c.workDays, workStart: c.workStart ?? '', workEnd: c.workEnd ?? '' });
  const set = (p: Partial<ProfileCardFields>) => setF((x) => ({ ...x, ...p }));
  const [photo, setPhoto] = useState<string | null | undefined>(undefined); // undefined: unchanged
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState<{ id: string; name: string }[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const zones = allZones();
  const guess = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const team = c.role === 'advisor';
  useEffect(() => { if (team && section === 'work') api.teamPeople().then((p) => setPeople(p.filter((x) => x.id !== c.id))).catch(() => setPeople([])); }, [team, section, c.id]);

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
  const toggleDay = (d: number) => set({ workDays: f.workDays.includes(d) ? f.workDays.filter((x) => x !== d) : [...f.workDays, d].sort((a, b) => a - b) });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <form className={`card pp-edit${section === 'intro' ? '' : ' pp-edit-in'}`} onSubmit={save}>
      {section === 'intro' && <>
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
          <label className="pp-wide">How to say your name (optional)<input value={f.pronunciation} maxLength={60} onChange={(e) => set({ pronunciation: e.target.value })} placeholder="MAR-guh-ret" />
            <small className="muted">Written as it sounds, so nobody has to guess.</small></label>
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
            <span>Let other Entruvant families see my name, photograph, title, the line about me and my badges. Never your phone, where you live, your answers or anything else.</span></label>
        )}
      </>}

      {section === 'about' && (
        <div className="pp-form">
          <label className="pp-wide">A line about you<textarea rows={3} maxLength={280} value={f.about} onChange={(e) => set({ about: e.target.value })} placeholder={isFamily ? 'Learning to listen.' : 'What you do, and what you love about it.'} />
            <small className="muted">{280 - f.about.length} characters left</small></label>
          {!isFamily && <TagInput label="Expertise" value={f.expertise} most={10} onChange={(v) => set({ expertise: v })} placeholder="Family governance" hint="Up to ten. Press Enter after each one." />}
          <TagInput label="Languages" value={f.languages} most={8} onChange={(v) => set({ languages: v })} placeholder="English" hint="Up to eight. Press Enter after each one." />
        </div>
      )}

      {section === 'contact' && (
        <div className="pp-form">
          <label>Phone<input type="tel" value={f.phone} maxLength={40} onChange={(e) => set({ phone: e.target.value })} placeholder="+44 …" />
            <small className="muted">{isFamily ? 'Shown only to your family and the Entruvant team.' : 'Shown only to the team, the families you advise and your own organisation.'}</small></label>
          <label>Based in<input value={f.location} maxLength={80} onChange={(e) => set({ location: e.target.value })} placeholder="London" /></label>
          <label>Time zone
            <select value={f.timezone} onChange={(e) => set({ timezone: e.target.value })}>
              <option value="">Not shown</option>
              {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}{z === guess ? ' (this device)' : ''}</option>)}
            </select>
          </label>
          {team
            ? <label>LinkedIn (optional)<input type="url" value={f.linkedin} maxLength={200} onChange={(e) => set({ linkedin: e.target.value })} placeholder="https://www.linkedin.com/in/your-name" /></label>
            : <label>Best times to reach you<input value={f.workingHours} maxLength={80} onChange={(e) => set({ workingHours: e.target.value })} placeholder="Weekday mornings" /></label>}
        </div>
      )}

      {section === 'work' && (
        <div className="pp-form">
          <fieldset className="pp-wide pp-days">
            <legend className="pp-lbl">Working days</legend>
            <div className="pp-chips">
              {DAY_SHORT.map((d, i) => <button type="button" key={d} className={`fq-opt${f.workDays.includes(i + 1) ? ' on' : ''}`} aria-pressed={f.workDays.includes(i + 1)} onClick={() => toggleDay(i + 1)}>{d}</button>)}
            </div>
          </fieldset>
          <label>Starts at<input type="time" value={f.workStart ?? ''} onChange={(e) => set({ workStart: e.target.value })} /></label>
          <label>Ends at<input type="time" value={f.workEnd ?? ''} onChange={(e) => set({ workEnd: e.target.value })} /></label>
          <p className="pp-wide small muted pp-note">{f.timezone ? `In ${f.timezone.replace(/_/g, ' ')} time. Outside these hours your profile says so, and when you are back.` : 'Set your time zone under Contact so the portal can tell when you are working.'}</p>
          <label className="pp-wide">A note on your hours (optional)<input value={f.workingHours} maxLength={80} onChange={(e) => set({ workingHours: e.target.value })} placeholder="Fridays by appointment" /></label>
          <label>Joined Entruvant<DateInput value={f.startDate ?? ''} max={today} onChange={(e) => set({ startDate: e.target.value })} /></label>
          <label>Reports to
            <select value={f.reportsTo ?? ''} onChange={(e) => set({ reportsTo: e.target.value })}>
              <option value="">Nobody</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <small className="muted">Seen by the team only.</small></label>
        </div>
      )}

      {err && <p className="err" role="alert">{err}</p>}
      <div className="fm-bq-act"><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn secondary" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
