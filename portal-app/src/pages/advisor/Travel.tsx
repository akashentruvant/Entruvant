import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { TravelRequest, TravelStatus } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { TRAVEL_STATUS, travelSummary } from '../../ui/travel';

const ORDER: TravelStatus[] = ['submitted', 'in_hand', 'booked', 'closed'];

/** Ops only: every family member's travel preferences, newest first, with status and a note back to them. */
export default function TravelRequests() {
  const me = useUser();
  const [show, setShow] = useState<'open' | 'all'>('open');
  const { data, error, reload } = useLoad(() => (me.teamRole === 'ops' ? api.travelRequests() : Promise.resolve([])), [me.id]);
  if (me.teamRole !== 'ops') return <><PageHead label="Travel" title="Travel requests" /><p className="muted">Travel requests go to Operations only.</p></>;
  if (!data) return <Loading error={error} />;
  const list = data.filter((r) => show === 'all' || r.status === 'submitted' || r.status === 'in_hand');
  const count = (s: TravelStatus) => data.filter((r) => r.status === s).length;
  return (
    <>
      <PageHead label="Operations" title="Travel requests">
        Each person's travel and dietary preferences, as they sent them. Only Operations sees these; advisors do not. Mark a request in hand or booked and the person is told, with your note.
      </PageHead>
      <div className="between" style={{ marginBottom: 14 }}>
        <p className="muted small">{count('submitted')} new · {count('in_hand')} in hand · {count('booked')} booked</p>
        <div className="seg" role="group" aria-label="Show">
          <button className={show === 'open' ? 'on' : ''} onClick={() => setShow('open')}>Open</button>
          <button className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>All</button>
        </div>
      </div>
      {list.length === 0 ? <p className="muted">{show === 'open' ? 'Nothing waiting.' : 'No travel requests yet.'}</p> : (
        <div className="stack">{list.map((r) => <Row key={r.id} r={r} onDone={reload} />)}</div>
      )}
    </>
  );
}

function Row({ r, onDone }: { r: TravelRequest; onDone: () => void }) {
  const [status, setStatus] = useState<TravelStatus>(r.status);
  const [note, setNote] = useState(r.opsNote);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const dirty = status !== r.status || note !== r.opsNote;
  async function save() {
    setBusy(true); setErr('');
    try { await api.setTravelStatus(r.id, status, note); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <section className="card tv-card">
      <div className="between">
        <div>
          <p className="lbl">{r.trip} · <Link to={`/advisor/families/${r.familyId}`}>{r.familyName}</Link></p>
          <h3 style={{ margin: '2px 0 4px' }}>{r.userName}</h3>
          <p className="muted small">{r.userEmail} · sent {fmtDate(r.createdAt)}{r.updatedAt !== r.createdAt ? ` · changed ${fmtDate(r.updatedAt)}` : ''}</p>
        </div>
        <span className={`tv-pill tv-${r.status}`}>{TRAVEL_STATUS[r.status].team}</span>
      </div>
      <dl className="tv-sum">{travelSummary(r.details).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="tv-ops">
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value as TravelStatus)}>
            {ORDER.map((s) => <option key={s} value={s}>{TRAVEL_STATUS[s].team}</option>)}
          </select>
        </label>
        <label>Note to them (optional)<input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Flights held; we will send the itinerary by email." /></label>
        <button className="btn" disabled={!dirty || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
