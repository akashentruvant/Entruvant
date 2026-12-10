import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import type { Connection, ConnectionProgress, StaffConnection, TeamMember, User } from '../data/types';
import { fmtDate, useLoad } from './hooks';
import { Loading } from './bits';
import { DateTimeInput } from './DateField';

// The Academy's monthly connection: a standing appointment for each participant, scheduled for the year.
// Before it, the participant notes what has moved, what has stalled and where they want help. Afterwards,
// whoever ran it records progress. A year of records is the evidence for The Mantle review.

export const PROGRESS: Record<ConnectionProgress, string> = { on_track: 'On track', some_progress: 'Some progress', stalled: 'Stalled' };
const PROGRESS_PILL: Record<ConnectionProgress, string> = { on_track: 'p-done', some_progress: 'p-next', stalled: 'p-warn' };
export const DEVELOPMENT = ['Course', 'Training', 'Experience', 'Specialised coaching', 'University'];

export const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
const month = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const isPast = (c: Connection) => c.status === 'held' || c.status === 'missed';

export function ProgressPill({ p }: { p?: ConnectionProgress }) {
  return p ? <span className={`pill ${PROGRESS_PILL[p]}`}>{PROGRESS[p]}</span> : null;
}

/** The year at a glance: held, missed and to come; progress in order. */
export function YearSummary({ cs }: { cs: Connection[] }) {
  const live = cs.filter((c) => c.status !== 'cancelled');
  const held = live.filter((c) => c.status === 'held');
  const missed = live.filter((c) => c.status === 'missed').length;
  const ahead = live.filter((c) => c.status === 'scheduled').length;
  return (
    <div className="cn-year">
      <p className="small muted" style={{ margin: 0 }}>{held.length} held{missed ? ` · ${missed} missed` : ''} · {ahead} to come</p>
      <div className="cn-dots" aria-label="Progress month by month">
        {live.map((c) => (
          <i key={c.id} title={`${month(c.startsAt)}: ${c.status === 'held' ? (c.progress ? PROGRESS[c.progress] : 'Held') : c.status === 'missed' ? 'Missed' : 'To come'}`}
            className={c.status === 'held' ? `d-${c.progress ?? 'held'}` : c.status === 'missed' ? 'd-missed' : ''} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the participant

/** Top of the family Academy: your next connection, your preparation, and your year. */
export function MyConnections() {
  const { data, error, reload } = useLoad(() => api.myConnections(), []);
  if (!data) return error ? <Loading error={error} /> : null;
  if (data.length === 0) {
    return (
      <section className="cn-hero cn-empty">
        <p className="lbl">Your monthly connection</p>
        <p className="muted" style={{ margin: 0 }}>Once your family reaches the Academy, your advisor schedules a standing monthly appointment in your name for the year, with an agenda built around the actions you own.</p>
      </section>
    );
  }
  const next = data.find((c) => c.status === 'scheduled');
  const past = data.filter(isPast).reverse();
  return (
    <>
      {next && <NextConnection c={next} onSaved={reload} />}
      {past.length > 0 && (
        <section className="card cn-past">
          <div className="between">
            <div><p className="lbl">Your year</p><h3 style={{ margin: '4px 0 0' }}>The record of your connections</h3></div>
            <YearSummary cs={data} />
          </div>
          {past.map((c) => (
            <article key={c.id} className="cn-rec">
              <div className="between">
                <p className="small" style={{ margin: 0 }}><b>{month(c.startsAt)}</b> <span className="muted">· with {c.runnerName}</span></p>
                {c.status === 'missed' ? <span className="pill p-later">Missed</span> : <ProgressPill p={c.progress} />}
              </div>
              {c.sharedNotes && <p>{c.sharedNotes}</p>}
              {c.nextSteps && <p className="small"><span className="muted">Before next time:</span> {c.nextSteps}</p>}
              {c.development && <p className="small"><span className="muted">Development:</span> {c.development}</p>}
            </article>
          ))}
          <p className="small muted" style={{ margin: '12px 0 0' }}>Your year of records is what your Mantle review rests on. Only you and your advisor see it.</p>
        </section>
      )}
    </>
  );
}

function NextConnection({ c, onSaved }: { c: Connection; onSaved: () => void }) {
  const [moved, setMoved] = useState(c.prepMoved);
  const [stalled, setStalled] = useState(c.prepStalled);
  const [help, setHelp] = useState(c.prepHelp);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      await api.saveConnectionPrep(c.id, moved.trim(), stalled.trim(), help.trim());
      setMsg(`Saved. ${c.runnerName.split(' ')[0]} will read it before you meet.`);
      setOpen(false);
      onSaved();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <section className="cn-hero">
      <div className="cn-hero-top">
        <div>
          <p className="lbl">Your next monthly connection</p>
          <h2>{when(c.startsAt)}</h2>
          <p className="small cn-sub">With {c.runnerName} · {c.minutes} minutes{c.place ? ` · ${c.place}` : ''}</p>
        </div>
        {c.joinUrl && <a className="btn" href={c.joinUrl} target="_blank" rel="noreferrer">Join</a>}
      </div>
      {c.agenda.length > 0 && (
        <div className="cn-agenda">
          <p className="lbl">Agenda</p>
          <ol>{c.agenda.map((a, i) => <li key={i}>{a}</li>)}</ol>
        </div>
      )}
      {!open && (
        <div className="cn-prep-state">
          {c.prepAt
            ? <p className="small" style={{ margin: 0 }}>You prepared on {fmtDate(c.prepAt)}.</p>
            : <p className="small" style={{ margin: 0 }}>A few minutes before you meet: what has moved, what has stalled, and where you would like help.</p>}
          <button className="btn secondary" onClick={() => setOpen(true)}>{c.prepAt ? 'Change your preparation' : 'Prepare'}</button>
        </div>
      )}
      {msg && <p className="small" role="status">{msg}</p>}
      {open && (
        <form className="cn-prep" onSubmit={save}>
          <label>What has moved since last time<textarea rows={3} maxLength={2000} value={moved} onChange={(e) => setMoved(e.target.value)} /></label>
          <label>What has stalled<span className="small cn-hint">Saying so early is the point. Nothing here is judged.</span><textarea rows={3} maxLength={2000} value={stalled} onChange={(e) => setStalled(e.target.value)} /></label>
          <label>Where you would like help<textarea rows={2} maxLength={2000} value={help} onChange={(e) => setHelp(e.target.value)} /></label>
          <p className="err" role="alert">{err}</p>
          <div className="qrow">
            <span className="small cn-sub">Seen only by you and {c.runnerName}.</span>
            <span><button type="button" className="btn secondary" onClick={() => setOpen(false)}>Cancel</button> <button className="btn">Save</button></span>
          </div>
        </form>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- staff

/** Every connection the caller runs or advises on in the next five weeks, across families. */
export function UpcomingConnections() {
  const { data, error } = useLoad(() => api.staffConnections(), []);
  if (!data) return error ? <Loading error={error} /> : null;
  const soon = Date.now() + 35 * 864e5;
  const rows = data.filter((c) => c.status === 'scheduled' && new Date(c.startsAt).getTime() < soon);
  const toRecord = data.filter((c) => c.status === 'scheduled' && new Date(c.startsAt).getTime() < Date.now() - 2 * 3600e3);
  return (
    <section className="card">
      <div className="between">
        <div><p className="lbl">Monthly connections</p><h3 style={{ margin: '4px 0 0' }}>The next five weeks</h3></div>
        {toRecord.length > 0 && <span className="pill p-warn">{toRecord.length} to record</span>}
      </div>
      {rows.length === 0 ? <p className="muted">None scheduled. Schedule a participant’s year from their family’s Academy tab.</p> : (
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>When</th><th>Participant</th><th>Run by</th><th>Prepared</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>{new Date(c.startsAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</td>
                  <td>{c.memberName} <span className="muted small">· {c.familyName}</span></td>
                  <td>{c.runnerName}</td>
                  <td>{c.prepAt ? <span className="pill p-done">Prepared</span> : <span className="muted small">Not yet</span>}</td>
                  <td><Link className="link small" to={`/advisor/families/${c.familyId}?tab=academy`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** In a family's Academy tab: each participant's year. The family's advisor schedules; whoever runs it records. */
export function FamilyConnections({ familyId, members, isAdvisor }: { familyId: string; members: User[]; isAdvisor: boolean }) {
  const { data, error, reload } = useLoad(async () => {
    const [cs, team] = await Promise.all([api.staffConnections(familyId), api.team().catch(() => [] as TeamMember[])]);
    return { cs, team };
  }, [familyId]);
  if (!data) return <Loading error={error} />;
  const people = members.filter((m) => m.role === 'family' && m.status !== 'disabled');
  const others = data.cs.filter((c) => !people.some((m) => m.id === c.memberId));
  return (
    <section className="card">
      <div className="between">
        <div><p className="lbl">Monthly connections</p><h3 style={{ margin: '4px 0 0' }}>A standing appointment for each participant</h3></div>
        <span className="small muted">Private notes are for the team only</span>
      </div>
      {people.map((m) => (
        <Participant key={m.id} member={m} cs={data.cs.filter((c) => c.memberId === m.id)} team={data.team} canSchedule={isAdvisor} onDone={reload} />
      ))}
      {others.length > 0 && <p className="small muted">{others.length} more for people no longer in the family.</p>}
    </section>
  );
}

function Participant({ member, cs, team, canSchedule, onDone }: { member: User; cs: StaffConnection[]; team: TeamMember[]; canSchedule: boolean; onDone: () => void }) {
  const [open, setOpen] = useState('');
  const [scheduling, setScheduling] = useState(false);
  const [all, setAll] = useState(false);
  const live = cs.filter((c) => c.status !== 'cancelled');
  // The months behind, and the next three; the rest of the year on request.
  const firstAhead = live.findIndex((c) => c.status === 'scheduled');
  const cut = firstAhead < 0 ? live.length : firstAhead + 3;
  const shown = all ? live : live.slice(0, cut);
  const next = live.find((c) => c.status === 'scheduled');
  const ahead = live.filter((c) => c.status === 'scheduled').length;
  return (
    <div className="cn-person">
      <div className="between">
        <div>
          <p style={{ margin: 0 }}><b>{member.name}</b> <span className="muted small">{member.relation}</span></p>
          {next ? <p className="small muted" style={{ margin: '2px 0 0' }}>Next: {when(next.startsAt)} with {next.runnerName}{next.prepAt ? ' · prepared' : ''}</p>
            : <p className="small muted" style={{ margin: '2px 0 0' }}>No connections to come.</p>}
        </div>
        {live.length > 0 && <YearSummary cs={live} />}
      </div>
      {live.length > 0 && (
        <ul className="plain cn-list">
          {shown.map((c) => (
            <li key={c.id}>
              <button className="cn-row" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? '' : c.id)}>
                <span>{month(c.startsAt)}</span>
                <span className="muted small">{new Date(c.startsAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
                <span>{c.status === 'held' ? (c.progress ? <ProgressPill p={c.progress} /> : <span className="pill p-done">Held</span>)
                  : c.status === 'missed' ? <span className="pill p-later">Missed</span>
                  : new Date(c.startsAt).getTime() < Date.now() ? <span className="pill p-warn">To record</span>
                  : c.prepAt ? <span className="pill p-done">Prepared</span> : <span className="muted small">Scheduled</span>}</span>
              </button>
              {open === c.id && <ConnectionDetail c={c} team={team} onDone={() => { onDone(); }} />}
            </li>
          ))}
        </ul>
      )}
      {live.length > shown.length && <button className="link small" onClick={() => setAll(true)}>Show the rest of the year ({live.length - shown.length})</button>}
      {canSchedule && member.status === 'active' && (ahead === 0 || scheduling) && (
        scheduling ? <ScheduleYear member={member} team={team} onDone={() => { setScheduling(false); onDone(); }} onCancel={() => setScheduling(false)} />
          : <button className="link" onClick={() => setScheduling(true)}>{live.length ? 'Schedule the next year' : 'Schedule the year'}</button>
      )}
    </div>
  );
}

function ScheduleYear({ member, team, onDone, onCancel }: { member: User; team: TeamMember[]; onDone: () => void; onCancel: () => void }) {
  const [first, setFirst] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [place, setPlace] = useState('');
  const [link, setLink] = useState('');
  const [runner, setRunner] = useState('');
  const [count, setCount] = useState(12);
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.scheduleConnections({ memberId: member.id, firstAt: new Date(first).toISOString(), minutes, place: place.trim(), joinUrl: link.trim(), runnerId: runner || undefined, count });
      onDone();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="cn-form" onSubmit={save}>
      <p className="small muted" style={{ margin: 0 }}>The same day and time each month, in {member.name.split(' ')[0]}’s name. Each one can be moved later.</p>
      <div className="cn-fields">
        <label>First connection<DateTimeInput required value={first} onChange={(e) => setFirst(e.target.value)} /></label>
        <label>Months<select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[12, 6, 3, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label>Minutes<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[30, 45, 60, 90].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
        <label>Run by<select value={runner} onChange={(e) => setRunner(e.target.value)}><option value="">The family’s advisor</option>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Where<input value={place} maxLength={200} placeholder="Video call, or a place" onChange={(e) => setPlace(e.target.value)} /></label>
        <label>Joining link<input value={link} placeholder="https://" onChange={(e) => setLink(e.target.value)} /></label>
      </div>
      <p className="err" role="alert">{err}</p>
      <div className="qrow"><span /><span><button type="button" className="btn secondary" onClick={onCancel}>Cancel</button> <button className="btn" disabled={!first}>Schedule</button></span></div>
    </form>
  );
}

const localInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

function ConnectionDetail({ c, team, onDone }: { c: StaffConnection; team: TeamMember[]; onDone: () => void }) {
  const past = new Date(c.startsAt).getTime() < Date.now() + 864e5 && c.status !== 'cancelled';
  const [mode, setMode] = useState<'view' | 'edit' | 'record'>(c.status === 'scheduled' && new Date(c.startsAt).getTime() < Date.now() ? 'record' : 'view');
  return (
    <div className="cn-detail">
      {(c.prepAt || c.status === 'scheduled') && (
        <div className="cn-prepread">
          <p className="lbl">{c.memberName.split(' ')[0]}’s preparation</p>
          {c.prepAt ? (
            <dl>
              <dt>Moved</dt><dd>{c.prepMoved || '–'}</dd>
              <dt>Stalled</dt><dd>{c.prepStalled || '–'}</dd>
              <dt>Help wanted</dt><dd>{c.prepHelp || '–'}</dd>
            </dl>
          ) : <p className="small muted">Not prepared yet. They are reminded the day before.</p>}
        </div>
      )}
      {mode === 'view' && (
        <>
          {c.agenda.length > 0 && <><p className="lbl">Agenda</p><ol className="small">{c.agenda.map((a, i) => <li key={i}>{a}</li>)}</ol></>}
          {c.recordedAt && (
            <div className="small">
              {c.sharedNotes && <p><span className="muted">For {c.memberName.split(' ')[0]}:</span> {c.sharedNotes}</p>}
              {c.nextSteps && <p><span className="muted">Before next time:</span> {c.nextSteps}</p>}
              {c.development && <p><span className="muted">Development:</span> {c.development}</p>}
              {c.privateNotes && <p><span className="muted">Team only:</span> {c.privateNotes}</p>}
            </div>
          )}
          <div className="qrow">
            <span className="small muted">Run by {c.runnerName}{c.place ? ` · ${c.place}` : ''}</span>
            <span>
              {c.status === 'scheduled' && <button className="link" onClick={() => setMode('edit')}>Move or set the agenda</button>}
              {past && <> <button className="link" onClick={() => setMode('record')}>{c.recordedAt ? 'Change the record' : 'Record'}</button></>}
            </span>
          </div>
        </>
      )}
      {mode === 'edit' && <EditConnection c={c} team={team} onDone={onDone} onCancel={() => setMode('view')} />}
      {mode === 'record' && <RecordConnection c={c} onDone={onDone} onCancel={() => setMode('view')} />}
    </div>
  );
}

function EditConnection({ c, team, onDone, onCancel }: { c: StaffConnection; team: TeamMember[]; onDone: () => void; onCancel: () => void }) {
  const [at, setAt] = useState(localInput(c.startsAt));
  const [place, setPlace] = useState(c.place);
  const [link, setLink] = useState(c.joinUrl);
  const [runner, setRunner] = useState(c.runnerId ?? '');
  const [agenda, setAgenda] = useState(c.agenda.join('\n'));
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.updateConnection(c.id, { startsAt: new Date(at).toISOString(), place: place.trim(), joinUrl: link.trim(), runnerId: runner || null, agenda: agenda.split('\n') });
      onDone();
    } catch (x) { setErr((x as Error).message); }
  }
  async function cancel() {
    if (!confirm(`Cancel ${c.memberName.split(' ')[0]}’s connection on ${when(c.startsAt)}? They will be told.`)) return;
    try { await api.updateConnection(c.id, { status: 'cancelled' }); onDone(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="cn-form" onSubmit={save}>
      <div className="cn-fields">
        <label>When<DateTimeInput required value={at} onChange={(e) => setAt(e.target.value)} /></label>
        <label>Run by<select value={runner} onChange={(e) => setRunner(e.target.value)}><option value="">The family’s advisor</option>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <label>Where<input value={place} maxLength={200} onChange={(e) => setPlace(e.target.value)} /></label>
        <label>Joining link<input value={link} placeholder="https://" onChange={(e) => setLink(e.target.value)} /></label>
      </div>
      <label>Agenda<span className="small muted"> One item per line, up to eight. Built around the actions they own.</span><textarea rows={4} value={agenda} onChange={(e) => setAgenda(e.target.value)} /></label>
      <p className="err" role="alert">{err}</p>
      <div className="qrow">
        <button type="button" className="link danger" onClick={cancel}>Cancel this connection</button>
        <span><button type="button" className="link" onClick={onCancel}>Back</button> <button className="btn">Save</button></span>
      </div>
    </form>
  );
}

function RecordConnection({ c, onDone, onCancel }: { c: StaffConnection; onDone: () => void; onCancel: () => void }) {
  const [status, setStatus] = useState<'held' | 'missed'>(c.status === 'missed' ? 'missed' : 'held');
  const [progress, setProgress] = useState<ConnectionProgress | ''>(c.progress ?? '');
  const [shared, setShared] = useState(c.sharedNotes);
  const [priv, setPriv] = useState(c.privateNotes);
  const [next, setNext] = useState(c.nextSteps);
  const [dev, setDev] = useState(c.development);
  const [err, setErr] = useState('');
  const first = c.memberName.split(' ')[0];
  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.recordConnection(c.id, { status, progress: status === 'held' ? (progress || undefined) : undefined, sharedNotes: shared.trim(), privateNotes: priv.trim(), nextSteps: next.trim(), development: dev.trim() });
      onDone();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="cn-form" onSubmit={save}>
      <div className="cn-fields">
        <label>It was<select value={status} onChange={(e) => setStatus(e.target.value as 'held' | 'missed')}><option value="held">Held</option><option value="missed">Missed</option></select></label>
        {status === 'held' && (
          <label>Progress on their actions<select value={progress} onChange={(e) => setProgress(e.target.value as ConnectionProgress)}>
            <option value="">Choose</option>{(Object.keys(PROGRESS) as ConnectionProgress[]).map((p) => <option key={p} value={p}>{PROGRESS[p]}</option>)}
          </select></label>
        )}
        <label>Development chosen<input list="cn-dev" value={dev} maxLength={500} placeholder="Course, training, experience, coaching" onChange={(e) => setDev(e.target.value)} /></label>
        <datalist id="cn-dev">{DEVELOPMENT.map((d) => <option key={d} value={`${d}: `} />)}</datalist>
      </div>
      <label>Notes for {first}<span className="small muted"> {first} reads these.</span><textarea rows={3} maxLength={4000} value={shared} onChange={(e) => setShared(e.target.value)} /></label>
      <label>Before next time<textarea rows={2} maxLength={2000} value={next} onChange={(e) => setNext(e.target.value)} /></label>
      <label>Team only<span className="small muted"> The family’s advisor and whoever runs the connection. Never {first}.</span><textarea rows={2} maxLength={4000} value={priv} onChange={(e) => setPriv(e.target.value)} /></label>
      <p className="err" role="alert">{err}</p>
      <div className="qrow"><span /><span><button type="button" className="link" onClick={onCancel}>Back</button> <button className="btn" disabled={status === 'held' && !progress}>Save the record</button></span></div>
    </form>
  );
}
