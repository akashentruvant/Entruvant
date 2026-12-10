import { useState, type FormEvent } from 'react';
import { api } from '../../data';
import type { TravelDetails, TravelRequest } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { TRAVEL, TRAVEL_STATUS, travelSummary } from '../../ui/travel';
import { DateInput } from '../../ui/DateField';
import { AirportField } from '../../ui/AirportField';

const BLANK: TravelDetails = { from_city: '', airport: '', arrive: '', depart: '', cabin: 'business', seat: 'none', loyalty: '', transfer: 'car', room: 'king', sharing: '', dietary: [], allergy: 'none', dietary_note: '', access: 'none', access_note: '', note: '' };

/** Each person's travel and dietary preferences for a gathering. Sent to Entruvant Ops, who books it. */
export default function Travel() {
  const { data, error, reload } = useLoad(() => api.myTravel(), []);
  const [editing, setEditing] = useState<TravelRequest | 'new' | null>(null);
  if (!data) return <Loading error={error} />;
  const form = editing ?? (data.length === 0 ? 'new' : null);
  return (
    <>
      <PageHead label="Travel" title="Your travel preferences">
        Tell us how you would like to travel and what you need while you are with us. Our operations team arranges everything and confirms it with you here. We never ask for passport details in the portal.
      </PageHead>
      {form ? (
        <TravelForm existing={form === 'new' ? undefined : form} onCancel={data.length ? () => setEditing(null) : undefined}
          onSaved={() => { setEditing(null); reload(); }} />
      ) : (
        <div className="stack">
          {data.map((r) => (
            <section key={r.id} className="card tv-card">
              <div className="between">
                <div>
                  <p className="lbl">{r.trip}</p>
                  <h3 style={{ margin: '2px 0 4px' }}>{TRAVEL_STATUS[r.status].family}</h3>
                  <p className="muted small">Sent {fmtDate(r.createdAt)}{r.updatedAt !== r.createdAt ? ` · last changed ${fmtDate(r.updatedAt)}` : ''}</p>
                </div>
                {(r.status === 'submitted' || r.status === 'in_hand') && <button className="btn secondary" onClick={() => setEditing(r)}>Change</button>}
              </div>
              <dl className="tv-sum">{travelSummary(r.details).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {r.opsNote && r.status !== 'submitted' && <p className="tv-note"><b>From our team:</b> {r.opsNote}</p>}
              {r.status === 'booked' && <p className="muted small">To change a booked trip, send us a message.</p>}
            </section>
          ))}
          <button className="btn secondary" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing('new')}>Preferences for another trip</button>
        </div>
      )}
    </>
  );
}

function TravelForm({ existing, onSaved, onCancel }: { existing?: TravelRequest; onSaved: () => void; onCancel?: () => void }) {
  const [trip, setTrip] = useState(existing?.trip ?? 'Cornerstone');
  const [d, setD] = useState<TravelDetails>({ ...BLANK, ...existing?.details });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof TravelDetails>(k: K, v: TravelDetails[K]) => setD({ ...d, [k]: v });
  const diet = new Set(d.dietary ?? []);
  const toggle = (k: NonNullable<TravelDetails['dietary']>[number]) => { diet.has(k) ? diet.delete(k) : diet.add(k); set('dietary', [...diet]); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      // Send only what applies, so nothing empty or irrelevant is stored.
      const clean = Object.fromEntries(Object.entries(d).filter(([, v]) => !(v === '' || (Array.isArray(v) && v.length === 0)))) as unknown as TravelDetails;
      await api.submitTravel(existing?.id ?? null, trip, clean);
      onSaved();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const choose = <K extends keyof typeof TRAVEL>(k: K & keyof TravelDetails, label: string) => (
    <label>{label}
      <select value={(d[k] as string) ?? ''} onChange={(e) => set(k, e.target.value as TravelDetails[typeof k])}>
        {Object.entries(TRAVEL[k]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  return (
    <form className="card tv-form" onSubmit={submit}>
      <fieldset>
        <legend>The trip</legend>
        <label>Which gathering
          <select value={trip} onChange={(e) => setTrip(e.target.value)}>
            {['Cornerstone', 'The Mantle', 'A family gathering', 'Another trip'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <div className="tv-two">
          <label>Travelling from (city)<input value={d.from_city} onChange={(e) => set('from_city', e.target.value)} required maxLength={120} placeholder="e.g. Toronto" /></label>
          <label>Preferred airport (optional)<AirportField value={d.airport ?? ''} onChange={(v) => set('airport', v)} /></label>
          <label>Arriving<DateInput value={d.arrive} onChange={(e) => set('arrive', e.target.value)} required /></label>
          <label>Leaving<DateInput value={d.depart} min={d.arrive || undefined} onChange={(e) => set('depart', e.target.value)} required /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Flights and transfers</legend>
        <div className="tv-two">
          {choose('cabin', 'How you would like to fly')}
          {choose('seat', 'Seat')}
          {choose('transfer', 'From the airport')}
          <label>Airline programmes (optional)<input value={d.loyalty} onChange={(e) => set('loyalty', e.target.value)} maxLength={300} placeholder="e.g. Aeroplan, BA Executive Club" /></label>
        </div>
        <p className="muted small">Programme names only. We will ask for membership numbers when we book, never here.</p>
      </fieldset>
      <fieldset>
        <legend>Where you stay</legend>
        <div className="tv-two">
          {choose('room', 'Room')}
          <label>Sharing with (optional)<input value={d.sharing} onChange={(e) => set('sharing', e.target.value)} maxLength={200} placeholder="e.g. my husband, David" /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Food</legend>
        <div className="tv-checks">
          {Object.entries(TRAVEL.dietary).map(([k, l]) => (
            <label key={k} className="chk"><input type="checkbox" checked={diet.has(k as never)} onChange={() => toggle(k as never)} /> {l}</label>
          ))}
        </div>
        <div className="tv-two">
          {choose('allergy', 'Any allergy, how serious')}
          <label>Anything the kitchen should know (optional)<input value={d.dietary_note} onChange={(e) => set('dietary_note', e.target.value)} maxLength={500} placeholder="e.g. coeliac; no shellfish at all" /></label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Getting around</legend>
        <div className="tv-two">
          {choose('access', 'Access needs')}
          <label>Tell us more (optional)<input value={d.access_note} onChange={(e) => set('access_note', e.target.value)} maxLength={500} /></label>
        </div>
      </fieldset>
      <label>Anything else (optional)<textarea rows={3} value={d.note} onChange={(e) => set('note', e.target.value)} maxLength={1000} /></label>
      <p className="muted small">Only you and our operations team see this. Not your advisor, and not the rest of your family.</p>
      <p className="err" role="alert">{err}</p>
      <div className="qrow">
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : existing ? 'Send the changes' : 'Send to our team'}</button>
        {onCancel && <button type="button" className="link" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
