import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { CalendarEvent, EventKind, User } from '../../data/types';
import { KIND_LABEL, dateRange, dayNum, downloadIcs, monShort, monthKey, monthLabel } from '../../calendar';
import { localDay, useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { MonthGrid, inMonth, onDay, type GridEvent } from '../../ui/MonthGrid';
import { DateInput } from '../../ui/DateField';

type Filter = 'all' | EventKind;
const FILTERS: [Filter, string][] = [['all', 'Everything'], ['gathering', 'Gatherings'], ['entruvant', 'Entruvant'], ['family', 'Your family']];
const today = () => localDay();

/** The family calendar: gatherings the team has chosen, Entruvant's own events, and the family's dates and calls. */
export default function Calendar() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const f = await api.myFamily();
    const [events, members, visits, conns] = await Promise.all([api.myCalendar(), api.familyMembers(f.id), api.visits().catch(() => []), api.myConnections().catch(() => [])]);
    // Calendar events are whole days (YYYY-MM-DD); connections and visits carry a time, shown in the summary instead.
    const day = (ts: string) => { const x = new Date(ts); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    const time = (ts: string) => new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    // Your own monthly connections (the Academy), seen only by you.
    const connEvents: CalendarEvent[] = conns.filter((c) => c.status === 'scheduled').map((c) => ({
      id: `conn-${c.id}`, kind: 'family', title: 'Your monthly connection', starts: day(c.startsAt),
      place: c.place, dateStatus: 'confirmed', summary: `${time(c.startsAt)} for ${c.minutes} minutes, with ${c.runnerName}. Prepare in the Academy.`, mine: false, familiesGoing: 0, replies: [] }));
    // Confirmed visits to a charity appear as family dates (they are not stored in the calendar itself).
    const visitEvents: CalendarEvent[] = visits.filter((v) => v.status === 'confirmed' && v.startsAt).map((v) => ({
      id: `visit-${v.id}`, kind: 'family', title: `Giving in person: ${v.charityName}`, starts: day(v.startsAt!), place: v.place, dateStatus: 'confirmed',
      summary: [time(v.startsAt!), v.attendees.join(', '), v.arrival && `On arrival: ${v.arrival}`].filter(Boolean).join(' · '), mine: false, familiesGoing: 0, replies: [] }));
    return { events: [...events, ...visitEvents, ...connEvents].sort((a, b) => a.starts.localeCompare(b.starts)), members: members.filter((m) => m.status === 'active') };
  }, [me.id]);
  const [filter, setFilter] = useState<Filter>('all');
  const [past, setPast] = useState(false);
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<'month' | 'list'>('month');
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const now = today();
  const filtered = data.events.filter((e) => filter === 'all' || e.kind === filter);
  const grid: GridEvent[] = filtered.map((e) => ({ id: e.id, title: e.title, starts: e.starts, ends: e.ends, kind: e.kind, estimate: e.dateStatus === 'estimate', muted: (e.ends ?? e.starts) < now }));
  const picked = filtered.filter((e) => { const g = grid.find((x) => x.id === e.id)!; return day ? onDay(g, day) : inMonth(g, month); });
  const shown = filtered
    .filter((e) => (past ? (e.ends ?? e.starts) < now : (e.ends ?? e.starts) >= now));
  if (past) shown.reverse();
  const months = [...new Set(shown.map((e) => monthKey(e.starts)))];
  const invites = data.events.filter((e) => e.kind !== 'family' && (e.ends ?? e.starts) >= now && !e.replies.some((r) => r.userId === me.id));

  return (
    <>
      <PageHead label="Calendar" title="Your calendar">
        Gatherings we would be glad to see you at, evenings Entruvant hosts, and your family's own dates and calls, in one place. Each of you answers for yourself.
      </PageHead>

      {invites.length > 0 && !past && (
        <p className="cal-note">{invites.length === 1 ? 'One invitation is' : `${invites.length} invitations are`} waiting for your answer.</p>
      )}

      <div className="cal-bar">
        <div className="tabs wide" role="tablist">
          {FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
        <div className="cal-act">
          <div className="choice" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          </div>
          {view === 'list' && <button className="btn secondary" onClick={() => setPast(!past)}>{past ? 'Upcoming' : 'Past'}</button>}
          <button className="btn" onClick={() => setAdding(!adding)} aria-expanded={adding}>Add a date</button>
        </div>
      </div>

      {adding && <AddDate onDone={() => { setAdding(false); reload(); }} />}

      {view === 'month' && (
        <>
          <MonthGrid month={month} events={grid} selected={day} onSelect={setDay} onMonth={setMonth} />
          <section className="cal-month">
            <h2>{day ? fmtDate(day) : `All of ${monthLabel(`${month}-01`)}`}</h2>
            {picked.length === 0 && <p className="muted">{day ? 'Nothing on this day.' : 'Nothing this month.'}</p>}
            {picked.map((e) => <EventCard key={e.id} e={e} me={me} members={data.members} past={(e.ends ?? e.starts) < now} reload={reload} />)}
          </section>
        </>
      )}

      {view === 'list' && shown.length === 0 && <p className="muted">{past ? 'Nothing here yet.' : 'Nothing coming up here yet. When the team invites families to a gathering, it appears here.'}</p>}

      {view === 'list' && months.map((m) => (
        <section key={m} className="cal-month">
          <h2>{monthLabel(`${m}-01`)}</h2>
          {shown.filter((e) => monthKey(e.starts) === m).map((e) => (
            <EventCard key={e.id} e={e} me={me} members={data.members} past={past} reload={reload} />
          ))}
        </section>
      ))}
    </>
  );
}

function EventCard({ e, me, members, past, reload }: { e: CalendarEvent; me: User; members: User[]; past: boolean; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const mine = e.replies.find((r) => r.userId === me.id);
  const answer = async (going: boolean | null) => {
    setBusy(true); setErr('');
    try { await api.replyEvent(e.id, going); reload(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!confirm(`Remove “${e.title}” from your family's calendar?`)) return;
    try { await api.deleteEvent(e.id); reload(); } catch (x) { setErr((x as Error).message); }
  };
  const invite = e.kind !== 'family';
  const others = e.familiesGoing - (e.replies.some((r) => r.going) ? 1 : 0);

  return (
    <article className={`cal-ev k-${e.kind}`}>
      <div className="cal-date" aria-hidden="true">
        {e.dateStatus === 'estimate' ? <><b>~</b><span>{monShort(e.starts)}</span></> : <><b>{dayNum(e.starts)}</b><span>{monShort(e.starts)}</span></>}
      </div>
      <div className="cal-body">
        <p className="cal-kind">{KIND_LABEL[e.kind]}{e.dateStatus === 'estimate' && <span className="pill p-later">Date to be confirmed</span>}</p>
        <h3>{e.title}</h3>
        <p className="cal-when">{dateRange(e.starts, e.ends, e.dateStatus === 'estimate')}{e.place && <> · {e.place}</>}</p>
        {e.summary && <p className="cal-sum">{e.summary}</p>}

        {invite && (
          <>
            <ul className="cal-who" aria-label="Your family's answers">
              {members.map((m) => {
                const r = e.replies.find((x) => x.userId === m.id);
                return <li key={m.id} className={r ? (r.going ? 'go' : 'no') : ''}>{m.id === me.id ? 'You' : m.name.split(' ')[0]}<span>{r ? (r.going ? 'Going' : 'Not going') : 'No answer yet'}</span></li>;
              })}
            </ul>
            <p className="small muted cal-meta">
              {others > 0 && <>{others === 1 ? 'One other Entruvant family is going' : `${others} other Entruvant families are going`}. </>}
              {e.replyBy && !past && <>Please answer by {fmtDate(e.replyBy)}.</>}
            </p>
          </>
        )}

        <div className="cal-btns">
          {invite && !past && (
            mine ? (
              <>
                <span className="cal-mine">{mine.going ? 'You are going' : 'You are not going'}</span>
                <button className="btn secondary" disabled={busy} onClick={() => answer(!mine.going)}>{mine.going ? 'I can no longer go' : 'I can go after all'}</button>
              </>
            ) : (
              <>
                <button className="btn" disabled={busy} onClick={() => answer(true)}>I will go</button>
                <button className="btn secondary" disabled={busy} onClick={() => answer(false)}>I can't go</button>
              </>
            )
          )}
          {!past && e.dateStatus !== 'estimate' && <button className="btn secondary" onClick={() => downloadIcs(e)}>Add to my calendar</button>}
          {e.mine && <button className="link danger" onClick={remove}>Remove</button>}
        </div>
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </article>
  );
}

function AddDate({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ title: '', starts: '', ends: '', place: '', note: '' });
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value });
  const save = async (ev: FormEvent) => {
    ev.preventDefault(); setErr('');
    if (f.ends && f.ends < f.starts) return setErr('The end date is before the start.');
    try { await api.addFamilyEvent(f.title, f.starts, f.ends || undefined, f.place, f.note); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="card cal-add" onSubmit={save}>
      <p className="lbl">A date for your family</p>
      <p className="small muted">Your family and your advisers see it, so we can plan around it. Nobody else does.</p>
      <label>What<input required minLength={2} maxLength={120} value={f.title} onChange={set('title')} placeholder="A graduation, a board meeting, a family holiday" /></label>
      <div className="cal-two">
        <label>From<DateInput required value={f.starts} onChange={set('starts')} /></label>
        <label>To (optional)<DateInput value={f.ends} min={f.starts} onChange={set('ends')} /></label>
      </div>
      <label>Where (optional)<input maxLength={160} value={f.place} onChange={set('place')} /></label>
      <label>A note (optional)<textarea rows={2} maxLength={1000} value={f.note} onChange={set('note')} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="cal-btns"><button className="btn">Add to the calendar</button><button type="button" className="btn secondary" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
