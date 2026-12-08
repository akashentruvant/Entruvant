import { useState, type FormEvent } from 'react';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const blank = { familyName: '', contactName: '', contactEmail: '', note: '', cohortId: '' };

export default function PartnerIntros() {
  const [f, setF] = useState(blank);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const { data, error, reload } = useLoad(async () => ({ intros: await api.introductions(), cohorts: await api.cohortSummaries() }), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.submitIntroduction({ ...f, cohortId: f.cohortId || undefined });
      setOk(`Thank you. Entruvant will contact ${f.contactName} within two working days.`);
      setF(blank);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  if (!data) return <Loading error={error} />;
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <PageHead label="Partner portal" title="Introductions">Introduce a family with their permission. Entruvant makes contact; you see the status.</PageHead>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Your introductions</p>
          {data.intros.map((i) => (
            <div key={i.id} className="row">
              <span style={{ flex: 1 }}><b>{i.familyName}</b> <span className="muted small">{i.contactName} · {fmtDate(i.createdAt)}</span></span>
              <span className={'pill ' + (i.status === 'joined' ? 'p-done' : i.status === 'declined' ? 'p-later' : 'p-next')}>{i.status}</span>
            </div>
          ))}
          {data.intros.length === 0 && <p className="muted">None yet.</p>}
        </section>
        <form className="card" onSubmit={submit}>
          <p className="lbl">Introduce a family</p>
          <label>Family<input value={f.familyName} onChange={set('familyName')} placeholder="The Smith family" /></label>
          <label>Contact name<input value={f.contactName} onChange={set('contactName')} /></label>
          <label>Contact email<input type="email" value={f.contactEmail} onChange={set('contactEmail')} /></label>
          <label>Cohort
            <select value={f.cohortId} onChange={set('cohortId')}>
              <option value="">No cohort, private Discovery</option>
              {data.cohorts.map((c) => <option key={c.cohort.id} value={c.cohort.id}>{c.cohort.name} · {c.cohort.season}</option>)}
            </select>
          </label>
          <label>Note for Entruvant<textarea rows={3} value={f.note} onChange={set('note')} /></label>
          <p className="err" role="alert">{err}</p>
          {ok && <p className="ok">{ok}</p>}
          <button className="btn">Send introduction</button>
          <p className="muted small">Only introduce families who have agreed to be contacted.</p>
        </form>
      </div>
    </>
  );
}
