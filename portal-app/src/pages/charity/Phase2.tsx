import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { GivingVisit, ReportOutcome, VisitKind } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { ReportCard, VISIT_KIND, VisitSummary } from '../../ui/charity';
import { DateInput, TimeInput } from '../../ui/DateField';

const today = () => new Date().toISOString().slice(0, 10);

/** The charity: requests from Entruvant, and the impact reports it has sent. */
export function CharityReports() {
  const { data, error, reload } = useLoad(async () => ({ requests: await api.reportRequests(), reports: await api.charityReports() }), []);
  const [req, setReq] = useState('');
  const [title, setTitle] = useState('');
  const [period, setPeriod] = useState('');
  const [summary, setSummary] = useState('');
  const [outcomes, setOutcomes] = useState<ReportOutcome[]>([{ label: '', value: '' }]);
  const [link, setLink] = useState('');
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const open = data.requests.filter((r) => !r.reportId);
  const setO = (i: number, k: keyof ReportOutcome, v: string) => setOutcomes(outcomes.map((o, j) => (j === i ? { ...o, [k]: v } : o)));
  async function send(e: FormEvent) {
    e.preventDefault(); setErr('');
    try {
      await api.postCharityReport(req || null, title, period, summary, outcomes.filter((o) => o.label.trim() || o.value.trim()), link);
      setReq(''); setTitle(''); setPeriod(''); setSummary(''); setOutcomes([{ label: '', value: '' }]); setLink(''); reload();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <>
      <PageHead label="Charity portal" title="Impact reports">
        Tell the families who give to you what their giving achieved, in outcomes rather than money: beds, meals, people helped. Every family that gives to you reads your reports.
      </PageHead>
      <section className="card" style={{ marginBottom: 20 }}>
        <p className="lbl">Asked for by Entruvant</p>
        {data.requests.length === 0 && <p className="muted">No requests at the moment. You can still send a report whenever you have news.</p>}
        {data.requests.map((r) => (
          <div key={r.id} className="row">
            <span style={{ flex: 1 }}><b>{r.title}</b> <span className="muted small">due {fmtDate(r.dueOn)}{r.note ? ` · ${r.note}` : ''}</span></span>
            {r.reportId ? <span className="tv-pill vs-done">Sent</span>
              : <span className={`tv-pill ${r.dueOn < today() ? 'cs-lapsed' : 'vs-proposed'}`}>{r.dueOn < today() ? 'Overdue' : 'To write'}</span>}
            {!r.reportId && <button className="btn secondary" onClick={() => { setReq(r.id); setTitle(r.title); }}>Write it</button>}
          </div>
        ))}
      </section>
      <form className="card tv-form" onSubmit={send}>
        <p className="lbl">Write a report</p>
        <div className="tv-two">
          <label>Answering<select value={req} onChange={(e) => setReq(e.target.value)}><option value="">No request: news of our own</option>{open.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
          <label>Period (optional)<input maxLength={80} value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="e.g. Winter 2026" /></label>
        </div>
        <label>Title<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <fieldset>
          <legend>Outcomes (up to eight, no amounts of money)</legend>
          {outcomes.map((o, i) => (
            <div key={i} className="ch-outcome">
              <label>What<input maxLength={80} value={o.label} onChange={(e) => setO(i, 'label', e.target.value)} placeholder="e.g. Beds provided" /></label>
              <label>How many<input maxLength={40} value={o.value} onChange={(e) => setO(i, 'value', e.target.value)} placeholder="e.g. 40" /></label>
              <button type="button" className="link small" onClick={() => setOutcomes(outcomes.length > 1 ? outcomes.filter((_, j) => j !== i) : [{ label: '', value: '' }])}>Remove</button>
            </div>
          ))}
          {outcomes.length < 8 && <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => setOutcomes([...outcomes, { label: '', value: '' }])}>Add an outcome</button>}
        </fieldset>
        <label>What happened<textarea required rows={6} maxLength={8000} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
        <label>Link to more (optional, https)<input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" style={{ alignSelf: 'flex-start' }}>Send to donor families</button>
      </form>
      <div className="stack" style={{ marginTop: 20 }}>{data.reports.map((r) => <ReportCard key={r.id} r={r} />)}</div>
    </>
  );
}

function RespondForm({ v, onDone }: { v: GivingVisit; onDone: () => void }) {
  const [day, setDay] = useState(v.startsAt?.slice(0, 10) ?? v.dates[0] ?? '');
  const [time, setTime] = useState(v.startsAt ? new Date(v.startsAt).toTimeString().slice(0, 5) : '11:00');
  const [place, setPlace] = useState(v.place);
  const [arrival, setArrival] = useState(v.arrival);
  const [note, setNote] = useState(v.charityNote);
  const [err, setErr] = useState('');
  const go = async (accept: boolean) => {
    setErr('');
    try { await api.respondVisit(v.id, accept, accept ? new Date(`${day}T${time}`).toISOString() : null, place, arrival, note); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <div className="tv-form" style={{ marginTop: 14 }}>
      <div className="tv-two">
        <label>Day<DateInput value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <label>Time<TimeInput value={time} onChange={(e) => setTime(e.target.value)} /></label>
        <label>Where<input maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} /></label>
      </div>
      <label>What they should do on arrival<input maxLength={2000} value={arrival} onChange={(e) => setArrival(e.target.value)} placeholder="e.g. Ask for Ruth at reception" /></label>
      <label>Note (optional)<input maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row" style={{ borderTop: 0, padding: 0 }}>
        <button type="button" className="btn" onClick={() => go(true)}>{v.status === 'confirmed' ? 'Update the details' : 'Confirm this time'}</button>
        {v.status === 'proposed' && <button type="button" className="btn secondary" onClick={() => go(false)}>We cannot host this</button>}
      </div>
    </div>
  );
}

/** The charity: families who would like to give in person, sent by the Giving team. */
export function CharityVisits() {
  const { data, error, reload } = useLoad(() => api.visits(), []);
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const now = new Date().toISOString();
  const waiting = data.filter((v) => v.status === 'proposed');
  const coming = data.filter((v) => v.status === 'confirmed');
  const rest = data.filter((v) => !['proposed', 'confirmed'].includes(v.status));
  return (
    <>
      <PageHead label="Charity portal" title="Giving in person">
        Families who would like to hand over a gift, visit, or serve alongside you. Entruvant’s Giving team sends each request. The family has agreed that you know their name and who is coming; please keep the visit private, and take no photographs unless the request says the family is happy to be photographed.
      </PageHead>
      {err && <p className="err" role="alert">{err}</p>}
      {data.length === 0 && <section className="card"><p className="muted">No requests yet.</p></section>}
      <div className="stack">
        {waiting.map((v) => <section key={v.id} className="card"><VisitSummary v={v} side="charity" /><RespondForm v={v} onDone={reload} /></section>)}
        {coming.map((v) => (
          <section key={v.id} className="card">
            <VisitSummary v={v} side="charity" />
            {v.startsAt! < now
              ? <button className="btn secondary" style={{ marginTop: 12 }} onClick={async () => { try { await api.completeVisit(v.id); reload(); } catch (x) { setErr((x as Error).message); } }}>Mark as done</button>
              : <details style={{ marginTop: 10 }}><summary className="small">Change the details</summary><RespondForm v={v} onDone={reload} /></details>}
          </section>
        ))}
        {rest.map((v) => <section key={v.id} className="card"><VisitSummary v={v} side="charity" /></section>)}
      </div>
    </>
  );
}

/** Family side: ask to give in person to one charity. */
export function GiveInPersonForm({ charityId, charityName, onDone }: { charityId: string; charityName: string; onDone: () => void }) {
  const me = useUser();
  const { data: members } = useLoad(async () => (await api.familyMembers(me.familyId!)).filter((m) => m.status === 'active' && m.role === 'family'), [me.familyId]);
  const [kind, setKind] = useState<VisitKind>('handover');
  const [dates, setDates] = useState(['', '', '']);
  const [who, setWho] = useState<string[]>([me.id]);
  const [needs, setNeeds] = useState('');
  const [consent, setConsent] = useState(false);
  const [photos, setPhotos] = useState(false);
  const [err, setErr] = useState('');
  async function send(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.requestVisit({ charityId, kind, dates: dates.filter(Boolean), attendeeIds: who, needs, consent, photosOk: photos }); onDone(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="tv-form" onSubmit={send} style={{ marginTop: 14 }}>
      <label>What you would like to do<select value={kind} onChange={(e) => setKind(e.target.value as VisitKind)}>{Object.entries(VISIT_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <fieldset>
        <legend>Dates that suit you (up to three)</legend>
        <div className="tv-two">{dates.map((d, i) => <label key={i}>{i === 0 ? 'First choice' : i === 1 ? 'Second' : 'Third'}<DateInput min={today()} required={i === 0} value={d} onChange={(e) => setDates(dates.map((x, j) => (j === i ? e.target.value : x)))} /></label>)}</div>
      </fieldset>
      <fieldset>
        <legend>Who is coming</legend>
        {(members ?? []).map((m) => (
          <label key={m.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, fontWeight: 400 }}>
            <input type="checkbox" checked={who.includes(m.id)} onChange={(e) => setWho(e.target.checked ? [...who, m.id] : who.filter((x) => x !== m.id))} /> {m.name}
          </label>
        ))}
      </fieldset>
      <label>Anything the charity should know (optional)<input maxLength={2000} value={needs} onChange={(e) => setNeeds(e.target.value)} placeholder="e.g. step-free access, a quiet handover" /></label>
      <label style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, fontWeight: 400 }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>We understand that {charityName} will learn our family’s name and who is coming. Nobody else outside our family, our advisor and Entruvant’s Giving team will see these details.</span>
      </label>
      <label style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, fontWeight: 400 }}>
        <input type="checkbox" checked={photos} onChange={(e) => setPhotos(e.target.checked)} />
        <span>We are happy to be photographed. Leave this unticked and the charity is asked to take no photographs and publish nothing about the visit.</span>
      </label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={!consent || who.length === 0}>Send to our Giving team</button>
      <p className="muted small" style={{ margin: 0 }}>If you will need travel arranged, add it under Travel as well and we will put the two together.</p>
    </form>
  );
}
