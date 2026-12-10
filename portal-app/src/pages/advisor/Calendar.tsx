import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { EventDraft, EventKind, EventReplyRow, Family, TeamEvent } from '../../data/types';
import { dateRange, dayNum, monShort, monthKey, monthLabel } from '../../calendar';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { MonthGrid, inMonth, onDay, type GridEvent } from '../../ui/MonthGrid';
import { localDay } from '../../ui/hooks';
import { DateInput } from '../../ui/DateField';

type Filter = 'all' | 'live' | 'draft' | 'family';
const FILTERS: [Filter, string][] = [['all', 'Everything'], ['live', 'On families’ calendars'], ['draft', 'Not published'], ['family', 'Family dates']];
const KIND: Record<EventKind, string> = { gathering: 'Gathering', entruvant: 'Entruvant event', family: 'Family date' };
const TIER: Record<number, string> = { 1: 'Tier 1, attend', 2: 'Tier 2, if budget allows', 3: 'Tier 3, relationship only' };

/** The team's calendar: Lawrence's gathering plan with its planning notes, publishing, and who has replied. */
export default function AdvisorCalendar() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const [events, families] = await Promise.all([api.teamEvents(), api.myFamilies()]);
    return { events, families };
  }, [me.id]);
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState<'month' | 'list'>('month');
  const [month, setMonth] = useState(() => localDay().slice(0, 7));
  const [day, setDay] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;

  const shown = data.events.filter((e) =>
    filter === 'all' ? true : filter === 'family' ? e.kind === 'family' : e.kind !== 'family' && e.published === (filter === 'live'));
  const months = [...new Set(shown.map((e) => monthKey(e.starts)))];
  const grid: GridEvent[] = shown.map((e) => ({ id: e.id, title: e.kind === 'family' && e.familyName ? `${e.familyName}: ${e.title}` : e.title, starts: e.starts, ends: e.ends, kind: e.kind, estimate: e.dateStatus === 'estimate', muted: e.kind !== 'family' && !e.published }));
  const picked = shown.filter((e) => { const g = grid.find((x) => x.id === e.id)!; return day ? onDay(g, day) : inMonth(g, month); });
  const row = (e: TeamEvent) => <TeamRow key={e.id} e={e} families={data.families} open={open === e.id} toggle={() => setOpen(open === e.id ? null : e.id)} reload={reload} />;
  const live = data.events.filter((e) => e.kind !== 'family' && e.published).length;

  return (
    <>
      <PageHead label="Your day" title="Gatherings and events">
        Every gathering in the plan, with the team’s notes. Families see an event only once it is published, and never the notes: only the title, dates, place, the short description and how many Entruvant families are going.
      </PageHead>

      <div className="cal-bar">
        <div className="tabs wide" role="tablist">
          {FILTERS.map(([k, l]) => <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}
        </div>
        <div className="cal-act">
          <span className="small muted">{live} published</span>
          <div className="choice" role="group" aria-label="View">
            <button type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>Month</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          </div>
          <button className="btn" onClick={() => { setCreating(!creating); setOpen(null); }} aria-expanded={creating}>New event</button>
        </div>
      </div>

      {creating && <EventForm families={data.families} onDone={() => { setCreating(false); reload(); }} />}
      {view === 'month' && (
        <>
          <MonthGrid month={month} events={grid} selected={day} onSelect={setDay} onMonth={setMonth} />
          <section className="cal-month">
            <h2>{day ? fmtDate(day) : `All of ${monthLabel(`${month}-01`)}`}</h2>
            {picked.length === 0 && <p className="muted">{day ? 'Nothing on this day.' : 'Nothing this month.'}</p>}
            {picked.map(row)}
          </section>
        </>
      )}

      {view === 'list' && shown.length === 0 && <p className="muted">Nothing here.</p>}
      {view === 'list' && months.map((m) => (
        <section key={m} className="cal-month">
          <h2>{monthLabel(`${m}-01`)}</h2>
          {shown.filter((e) => monthKey(e.starts) === m).map(row)}
        </section>
      ))}
    </>
  );
}

function TeamRow({ e, families, open, toggle, reload }: { e: TeamEvent; families: Family[]; open: boolean; toggle: () => void; reload: () => void }) {
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const { data: replies } = useLoad<EventReplyRow[]>(async () => (open && e.kind !== 'family' ? api.eventReplies(e.id) : []), [open, e.id, e.going, e.notGoing]);
  const publish = async () => {
    if (!e.published && !confirm(`Publish “${e.title}” to every family’s calendar? They see the title, dates, place and description, never the notes.`)) return;
    try { await api.publishEvent(e.id, !e.published); reload(); } catch (x) { setErr((x as Error).message); }
  };
  const remove = async () => {
    if (!confirm(`Delete “${e.title}”${e.going + e.notGoing ? ` and its ${e.going + e.notGoing} replies` : ''}?`)) return;
    try { await api.deleteEvent(e.id); reload(); } catch (x) { setErr((x as Error).message); }
  };

  return (
    <article className={`cal-ev k-${e.kind} team${open ? ' open' : ''}`}>
      <div className="cal-date" aria-hidden="true">
        {e.dateStatus === 'estimate' ? <><b>~</b><span>{monShort(e.starts)}</span></> : <><b>{dayNum(e.starts)}</b><span>{monShort(e.starts)}</span></>}
      </div>
      <div className="cal-body">
        <p className="cal-kind">
          {e.kind === 'family' ? e.familyName : KIND[e.kind]}
          {e.tier && <span className="pill p-later">{TIER[e.tier]}</span>}
          {e.kind !== 'family' && <span className={`pill ${e.published ? 'p-done' : 'p-later'}`}>{e.published ? 'Published' : 'Not published'}</span>}
          {e.dateStatus === 'estimate' && <span className="pill p-next">Estimated date</span>}
        </p>
        <h3><button className="cal-title" onClick={toggle} aria-expanded={open}>{e.title}</button></h3>
        <p className="cal-when">{dateRange(e.starts, e.ends, e.dateStatus === 'estimate')}{e.place && <> · {e.place}</>}</p>
        {e.kind !== 'family' && (e.going > 0 || e.notGoing > 0) && <p className="small">{e.going} going · {e.notGoing} not going</p>}

        {open && !editing && (
          <div className="cal-intel">
            {e.summary && <div><dt>Families read</dt><dd>{e.summary}</dd></div>}
            {e.lead && <div><dt>Who goes</dt><dd>{e.lead}</dd></div>}
            {e.room && <div><dt>The room</dt><dd>{e.room === 'relationship' ? 'Relationship room: no pitching, build trust' : 'Open room: can introduce Entruvant'}</dd></div>}
            {e.access && <div><dt>Access</dt><dd>{e.access}</dd></div>}
            {e.cost && <div><dt>Cost</dt><dd>{e.cost}</dd></div>}
            {e.replyBy && <div><dt>Reply by</dt><dd>{fmtDate(e.replyBy)}</dd></div>}
            {e.notes && <div className="wide"><dt>Team notes</dt><dd>{e.notes}</dd></div>}
            {replies && replies.length > 0 && (
              <div className="wide"><dt>Replies</dt><dd>
                <ul className="cal-replies">{replies.map((r, i) => <li key={i}><b>{r.name}</b>, {r.familyName}: {r.going ? 'going' : 'not going'} <span className="muted small">({fmtDate(r.updatedAt)})</span></li>)}</ul>
              </dd></div>
            )}
          </div>
        )}
        {open && editing && <EventForm e={e} families={families} onDone={() => { setEditing(false); reload(); }} />}

        {open && !editing && (
          <div className="cal-btns">
            {e.kind !== 'family' && <button className={e.published ? 'btn secondary' : 'btn'} onClick={publish}>{e.published ? 'Take off families’ calendars' : 'Publish to families'}</button>}
            <button className="btn secondary" onClick={() => setEditing(true)}>Edit</button>
            <button className="link danger" onClick={remove}>Delete</button>
          </div>
        )}
        {err && <p className="err" role="alert">{err}</p>}
      </div>
    </article>
  );
}

function EventForm({ e, families, onDone }: { e?: TeamEvent; families: Family[]; onDone: () => void }) {
  const [f, setF] = useState<EventDraft>(e ? { ...e } : { kind: 'gathering', title: '', starts: '', dateStatus: 'confirmed' });
  const [err, setErr] = useState('');
  const set = <K extends keyof EventDraft>(k: K) => (ev: { target: { value: string } }) => setF({ ...f, [k]: ev.target.value || undefined });
  const save = async (ev: FormEvent) => {
    ev.preventDefault(); setErr('');
    if (f.ends && f.ends < f.starts) return setErr('The end date is before the start.');
    if (f.kind === 'family' && !f.familyId) return setErr('Choose the family.');
    try { await api.saveEvent(e?.id ?? null, { ...f, tier: f.tier ? (Number(f.tier) as 1 | 2 | 3) : undefined }); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="card cal-add" onSubmit={save}>
      <p className="lbl">{e ? 'Edit event' : 'New event'}</p>
      <div className="cal-two">
        <label>Kind
          <select value={f.kind} onChange={set('kind')} disabled={!!e}>
            <option value="gathering">Gathering (outside event)</option><option value="entruvant">Hosted by Entruvant</option><option value="family">One family’s date or call</option>
          </select>
        </label>
        {f.kind === 'family' ? (
          <label>Family
            <select value={f.familyId ?? ''} onChange={set('familyId')} disabled={!!e}>
              <option value="">Choose…</option>{families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        ) : (
          <label>Tier
            <select value={f.tier ?? ''} onChange={set('tier')}><option value="">None</option><option value="1">{TIER[1]}</option><option value="2">{TIER[2]}</option><option value="3">{TIER[3]}</option></select>
          </label>
        )}
      </div>
      <label>Title<input required minLength={2} maxLength={120} value={f.title} onChange={set('title')} /></label>
      <div className="cal-three">
        <label>From<DateInput required value={f.starts} onChange={set('starts')} /></label>
        <label>To<DateInput value={f.ends ?? ''} min={f.starts} onChange={set('ends')} /></label>
        <label>Dates
          <select value={f.dateStatus ?? 'confirmed'} onChange={set('dateStatus')}><option value="confirmed">Confirmed</option><option value="estimate">Estimate (families see the month only)</option></select>
        </label>
      </div>
      <div className="cal-two">
        <label>Place<input maxLength={160} value={f.place ?? ''} onChange={set('place')} /></label>
        <label>Families reply by<DateInput value={f.replyBy ?? ''} onChange={set('replyBy')} /></label>
      </div>
      <label>What families read<textarea rows={3} maxLength={1000} value={f.summary ?? ''} onChange={set('summary')} /></label>
      {f.kind !== 'family' && (
        <fieldset className="cal-team">
          <legend>For the team only</legend>
          <div className="cal-two">
            <label>Who goes<input value={f.lead ?? ''} onChange={set('lead')} /></label>
            <label>The room
              <select value={f.room ?? ''} onChange={set('room')}><option value="">Not set</option><option value="relationship">Relationship room (no pitching)</option><option value="open">Open room</option></select>
            </label>
          </div>
          <div className="cal-two">
            <label>Access<input value={f.access ?? ''} onChange={set('access')} /></label>
            <label>Cost<input value={f.cost ?? ''} onChange={set('cost')} /></label>
          </div>
          <label>Notes<textarea rows={4} maxLength={4000} value={f.notes ?? ''} onChange={set('notes')} /></label>
        </fieldset>
      )}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="cal-btns"><button className="btn">{e ? 'Save' : 'Add event'}</button><button type="button" className="btn secondary" onClick={onDone}>Cancel</button></div>
    </form>
  );
}
