import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Specialist, SpecialistArea, SpecialistRequest, SpecialistRequestStatus } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { AREA, AREA_GROUPS, AREA_HINT, REQ_STATUS, checkedLabel, listing } from '../../ui/specialists';
import { DateInput } from '../../ui/DateField';

const STATUSES: SpecialistRequestStatus[] = ['requested', 'introduced', 'declined', 'closed'];

/** Staff: introduction requests (Operations acts; an advisor sees their families') and the directory (Operations edits). */
export default function SpecialistsConsole() {
  const me = useUser();
  const ops = me.teamRole === 'ops';
  const [tab, setTab] = useState<'requests' | 'directory'>('requests');
  const { data, error, reload } = useLoad(async () => ({ firms: await api.specialists(), reqs: await api.specialistRequests() }), []);
  if (!data) return <Loading error={error} />;
  const waiting = data.reqs.filter((r) => r.status === 'requested').length;
  return (
    <>
      <PageHead label="Trusted partners" title="Specialists">
        {ops ? 'Introduction requests come to you. Families see a firm’s commercial relationship with us before they ask; each request records the wording they saw and whether they let us share where they are in the journey.'
          : 'Introduction requests from your families. Operations makes the introduction.'}
      </PageHead>
      <div className="seg" role="tablist" style={{ marginBottom: 16 }}>
        <button role="tab" aria-selected={tab === 'requests'} className={tab === 'requests' ? 'on' : ''} onClick={() => setTab('requests')}>Requests{waiting ? ` (${waiting})` : ''}</button>
        <button role="tab" aria-selected={tab === 'directory'} className={tab === 'directory' ? 'on' : ''} onClick={() => setTab('directory')}>Directory ({data.firms.length})</button>
      </div>
      {tab === 'requests'
        ? (data.reqs.length === 0 ? <p className="muted">No introduction requests yet.</p> : <div className="stack">{data.reqs.map((r) => <Req key={r.id} r={r} ops={ops} onDone={reload} />)}</div>)
        : <Directory firms={data.firms} ops={ops} onDone={reload} />}
    </>
  );
}

function Req({ r, ops, onDone }: { r: SpecialistRequest; ops: boolean; onDone: () => void }) {
  const [status, setStatus] = useState(r.status);
  const [note, setNote] = useState(r.opsNote);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true); setErr('');
    try { await api.setSpecialistRequest(r.id, status, note); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <section className="card tv-card">
      <div className="between">
        <div>
          <p className="lbl">{AREA[r.area]} · {r.specialistName}</p>
          <h3 style={{ margin: '2px 0 4px' }}>{r.userName}</h3>
          <p className="muted small" style={{ margin: 0 }}><Link to={`/advisor/families/${r.familyId}`}>{r.familyName}</Link> · asked {fmtDate(r.createdAt)}</p>
        </div>
        <span className={`tv-pill sp-${r.status}`}>{REQ_STATUS[r.status].team}</span>
      </div>
      <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{r.need}</p>
      <p className="small" style={{ margin: 0 }}>
        {r.shareJourney ? <b>May share where the family is in its journey.</b> : <b>Do not share anything about the journey.</b>}
        {r.commercialSeen && <span className="muted"> · Saw the disclosure: “{r.commercialSeen}”</span>}
      </p>
      {ops ? (
        <div className="tv-ops">
          <label>Status
            <select value={status} onChange={(e) => setStatus(e.target.value as SpecialistRequestStatus)}>
              {STATUSES.map((s) => <option key={s} value={s}>{REQ_STATUS[s].team}</option>)}
            </select>
          </label>
          <label>Note to them (optional)<input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Introduced by email to their senior partner." /></label>
          <button className="btn" disabled={busy || (status === r.status && note === r.opsNote)} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      ) : r.opsNote ? <p className="tv-note">{r.opsNote}</p> : null}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

function Directory({ firms, ops, onDone }: { firms: Specialist[]; ops: boolean; onDone: () => void }) {
  const [editing, setEditing] = useState<Specialist | 'new' | null>(null);
  if (editing) return <Edit firm={editing === 'new' ? undefined : editing} onDone={() => { setEditing(null); onDone(); }} onCancel={() => setEditing(null)} />;
  return (
    <div className="stack">
      {ops && <button className="btn" onClick={() => setEditing('new')}>Add a firm</button>}
      {firms.length === 0 && <p className="muted">No firms yet.</p>}
      {firms.map((f) => (
        <div key={f.id} className="row">
          <span style={{ flex: 1 }}>
            <b>{f.name}</b> <span className="muted small">{AREA[f.area]}{f.location ? ` · ${f.location}` : ''}</span>
            {listing(f).note && <span className="tv-pill" style={{ marginLeft: 8 }}>{listing(f).note}</span>}
            {f.commercial && <><br /><span className="small">Commercial: {f.commercial}</span></>}
            <br /><span className="muted small">{checkedLabel(f.checkedOn) || 'Not yet checked'}</span>
          </span>
          {ops && <button className="link" onClick={() => setEditing(f)}>Edit</button>}
        </div>
      ))}
    </div>
  );
}

function Edit({ firm, onDone, onCancel }: { firm?: Specialist; onDone: () => void; onCancel: () => void }) {
  const [f, setF] = useState<Omit<Specialist, 'id'> & { id?: string }>(firm ?? { name: '', area: 'legal', summary: '', askedFor: [], location: '', website: '', commercial: null, checkedOn: '', active: true });
  const [asked, setAsked] = useState((firm?.askedFor ?? []).join('\n'));
  const [rel, setRel] = useState(firm?.commercial ?? '');
  const [err, setErr] = useState('');
  const set = <K extends keyof Specialist>(k: K, v: Specialist[K]) => setF({ ...f, [k]: v });
  async function save(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.saveSpecialist({ ...f, askedFor: asked.split('\n').map((x) => x.trim()).filter(Boolean) }); onDone(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="card tv-form" onSubmit={save}>
      <div className="tv-two">
        <label>Firm<input required maxLength={120} value={f.name} onChange={(e) => set('name', e.target.value)} /></label>
        <label>Area<select value={f.area} onChange={(e) => set('area', e.target.value as SpecialistArea)}>{AREA_GROUPS.map((g) => <optgroup key={g.group} label={g.group}>{g.areas.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</optgroup>)}</select><small className="muted">{AREA_HINT[f.area]}</small></label>
        <label>Where<input maxLength={120} value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. London and remote" /></label>
        <label>Checked by us on<DateInput max={new Date().toISOString().slice(0, 10)} value={f.checkedOn ?? ''} onChange={(e) => set('checkedOn', e.target.value)} /></label>
      </div>
      <label>What they do (shown to families)<textarea rows={2} maxLength={600} value={f.summary} onChange={(e) => set('summary', e.target.value)} /></label>
      <label>Often asked for (one per line, up to eight)<textarea rows={3} value={asked} onChange={(e) => setAsked(e.target.value)} /></label>
      <fieldset className="sp-rel">
        <legend>Our commercial relationship with this firm</legend>
        <label className="chk"><input type="radio" name="rel" checked={f.commercial === ''} onChange={() => set('commercial', '')} /> We have none: no fee, payment or other benefit either way</label>
        <label className="chk"><input type="radio" name="rel" checked={f.commercial !== null && f.commercial !== ''} onChange={() => set('commercial', rel || ' ')} /> We have one, described below</label>
        {f.commercial !== null && f.commercial !== '' && (
          <textarea rows={2} maxLength={400} required value={f.commercial.trimStart()} onChange={(e) => { setRel(e.target.value); set('commercial', e.target.value || ' '); }}
            placeholder="e.g. Entruvant receives a referral fee when an introduction becomes an engagement. It does not change what you pay them." />
        )}
        <p className="muted small" style={{ margin: 0 }}>Families read this before they ask, and must confirm they have. Until you choose, the firm is not shown to families.</p>
      </fieldset>
      <label className="chk"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /> Show to families</label>
      {(() => { const l = listing(f); return f.active && !l.shown ? <p className="muted small" style={{ margin: 0 }}>{l.note}. Families will not see it until that is put right.</p> : null; })()}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="qrow" style={{ justifyContent: 'flex-start' }}>
        <button className="btn">Save</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
