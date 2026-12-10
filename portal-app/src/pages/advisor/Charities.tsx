import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { CharityGift, DdItem, ReportRequest } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView } from '../../ui/files';
import { ANON, ApprovedMark, CharityThread, ReportCard, VisitSummary, DD_KIND, DD_STATUS, DdChecklist, GIFT_KIND, GIFT_STATUS } from '../../ui/charity';
import { CharityProfileForm } from '../charity/Portal';
import { DateInput } from '../../ui/DateField';

const givingTeam = (r?: string) => r === 'ops' || r === 'giving';

/** Staff: charities families give to through Entruvant. */
export function CharitiesList() {
  const { data, error } = useLoad(() => api.staffCharities(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Network" title="Charities">
        Gifts recorded for your families, and each charity’s due diligence. The Giving team and Operations review documents.
      </PageHead>
      <section className="card">
        {data.length === 0 && <p className="muted">No charities yet. Add one in the admin console.</p>}
        {data.map((c) => (
          <div key={c.id} className="row">
            <span style={{ flex: 1 }}><Link to={`/advisor/charities/${c.id}`}><b>{c.name}</b></Link>
              <span className="muted small"> · {c.gifts} {c.gifts === 1 ? 'gift' : 'gifts'} from {c.families} {c.families === 1 ? 'family' : 'families'}{c.toReview ? ` · ${c.toReview} to review` : ''}{c.awaitingReply ? ' · awaiting your reply' : ''}</span></span>
            <ApprovedMark approved={c.approved} />
          </div>
        ))}
      </section>
    </>
  );
}

export function CharityConsole() {
  const { id = '' } = useParams();
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const [list, gifts, families, dd, profile] = await Promise.all([api.staffCharities(), api.giftList(), api.myFamilies(), givingTeam(me.teamRole) ? api.ddItems(id) : Promise.resolve([] as DdItem[]), api.charityProfile(id)]);
    const [reports, visits, requests] = await Promise.all([api.charityReports(), api.visits(), givingTeam(me.teamRole) ? api.reportRequests(id) : Promise.resolve([] as ReportRequest[])]);
    return { charity: list.find((c) => c.id === id), gifts: gifts.filter((g) => g.charityId === id), families, dd, profile,
      reports: reports.filter((r) => r.charityId === id), visits: visits.filter((v) => v.charityId === id), requests };
  }, [id]);
  const [f, setF] = useState({ family: '', kind: 'gift' as CharityGift['kind'], purpose: '', date: '' });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const [editing, setEditing] = useState(false);
  const [rq, setRq] = useState({ title: '', due: '', note: '' });
  const [vnote, setVnote] = useState<Record<string, string>>({});
  if (!data) return <Loading error={error} />;
  if (!data.charity) return <Loading error="No such charity." />;
  const run = async (fn: () => Promise<unknown>) => { setErr(''); try { await fn(); reload(); } catch (x) { setErr((x as Error).message); } };
  async function record(e: FormEvent) {
    e.preventDefault();
    await run(() => api.recordGift(null, id, f.family, f.kind, f.purpose, f.date || null));
    setF({ ...f, purpose: '', date: '' });
  }
  return (
    <>
      <PageHead crumbs={[{ to: '/advisor/charities', label: 'Charities' }, { label: data.charity.name }]} title={data.charity.name}
        actions={givingTeam(me.teamRole) && (data.profile.approved
          ? <button className="btn secondary" onClick={() => confirm('Pause this charity’s approval? The charity is told.') && run(() => api.approveCharity(id, false))}>Pause approval</button>
          : <button className="btn" onClick={() => run(() => api.approveCharity(id, true))}>Approve</button>)}>
        The charity sees “{ANON}” for each gift unless the family chooses to share their name. No amounts are kept in the portal.
      </PageHead>
      <div className="row" style={{ borderTop: 0, padding: '0 0 16px' }}>
        <ApprovedMark approved={data.profile.approved} at={data.profile.approvedAt} />
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <section className="card" style={{ marginBottom: 20 }}>
        <div className="between"><p className="lbl">Profile</p>{givingTeam(me.teamRole) && <button className="link small" onClick={() => setEditing(!editing)}>{editing ? 'Close' : 'Edit'}</button>}</div>
        {editing ? <CharityProfileForm charityId={id} onSaved={reload} /> : (
          <>
            {data.profile.mission ? <p style={{ margin: '0 0 8px' }}>{data.profile.mission}</p> : <p className="muted">The charity has not written its profile yet.</p>}
            <p className="muted small" style={{ margin: 0 }}>
              {[data.profile.causes, data.profile.regions, data.profile.registration && `Registered ${data.profile.registration}`, data.profile.contactName && `Contact: ${data.profile.contactName}${data.profile.contactEmail ? ` <${data.profile.contactEmail}>` : ''}`].filter(Boolean).join(' · ')}
              {data.profile.website && <> · <a href={data.profile.website} target="_blank" rel="noopener noreferrer">Website</a></>}
            </p>
          </>
        )}
      </section>
      <form className="card tv-form" onSubmit={record}>
        <p className="lbl">Record a gift</p>
        <div className="tv-two">
          <label>Family<select required value={f.family} onChange={(e) => setF({ ...f, family: e.target.value })}><option value="">Choose…</option>{data.families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>Kind<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as CharityGift['kind'] })}>{Object.entries(GIFT_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Purpose (optional)<input maxLength={200} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} placeholder="e.g. Winter shelter" /></label>
          <label>Date (optional)<DateInput value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
        </div>
        <button className="btn">Record</button>
      </form>
      <section className="card" style={{ marginTop: 20 }}>
        <p className="lbl">Gifts</p>
        {data.gifts.length === 0 && <p className="muted">None recorded for your families.</p>}
        {data.gifts.map((g) => (
          <div key={g.id} className="row">
            <span style={{ flex: 1 }}><b>{g.familyName}</b> <span className="muted small">{GIFT_KIND[g.kind]}{g.purpose ? ` · ${g.purpose}` : ''}{g.giftDate ? ` · ${fmtDate(g.giftDate)}` : ''} · {g.named ? 'named to the charity' : 'anonymous to the charity'}</span></span>
            <span className={`tv-pill ch-${g.status}`}>{GIFT_STATUS[g.status]}</span>
            {g.status === 'pledged' && <button className="btn secondary" onClick={() => run(() => api.setGiftStatus(g.id, 'sent'))}>Mark sent</button>}
          </div>
        ))}
      </section>
      {givingTeam(me.teamRole) && (
        <section className="card" style={{ marginTop: 20 }}>
          <p className="lbl">Due diligence</p>
          <DdChecklist items={data.dd} />
          {data.dd.length === 0 && <p className="muted">The charity has not sent anything yet.</p>}
          {data.dd.map((d) => (
            <div key={d.id} style={{ borderTop: '1px solid var(--line)', padding: '12px 0' }}>
              <div className="between"><span><b>{d.title}</b> <span className="muted small">{DD_KIND[d.item]} · {fmtDate(d.updatedAt)}</span></span><span className={`tv-pill dd-${d.status}`}>{DD_STATUS[d.status]}</span></div>
              {d.expiresOn && <p className="small muted" style={{ margin: '4px 0' }}>Counts until {fmtDate(d.expiresOn)}</p>}
              {d.note && <p className="small" style={{ margin: '6px 0' }}>{d.note}</p>}
              {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer">{d.link}</a>}
              {d.file && <FileView file={d.file} />}
              <div className="row" style={{ borderTop: 0 }}>
                <input aria-label="Note to the charity" style={{ flex: 1 }} maxLength={2000} placeholder="Note to the charity (optional)" value={notes[d.id] ?? d.reviewNote} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} />
                <button className="btn secondary" onClick={() => run(() => api.reviewDdItem(d.id, 'reviewed', notes[d.id] ?? d.reviewNote))}>Reviewed</button>
                <button className="btn secondary" onClick={() => run(() => api.reviewDdItem(d.id, 'questions', notes[d.id] ?? d.reviewNote))}>Ask questions</button>
              </div>
            </div>
          ))}
        </section>
      )}
      <section className="card" style={{ marginTop: 20 }}>
        <p className="lbl">Giving in person</p>
        {data.visits.length === 0 && <p className="muted">No requests to give in person.</p>}
        {data.visits.map((v) => (
          <div key={v.id} style={{ borderTop: '1px solid var(--line)', padding: '14px 0' }}>
            <VisitSummary v={v} side="team" />
            {givingTeam(me.teamRole) && v.status === 'requested' && (
              <div className="row" style={{ borderTop: 0 }}>
                <input aria-label="Note to the charity" style={{ flex: 1 }} maxLength={2000} placeholder="Note to the charity (optional)" value={vnote[v.id] ?? ''} onChange={(e) => setVnote({ ...vnote, [v.id]: e.target.value })} />
                <button className="btn secondary" onClick={() => run(() => api.sendVisitToCharity(v.id, vnote[v.id] ?? ''))}>Send to the charity</button>
              </div>
            )}
            {givingTeam(me.teamRole) && ['requested', 'proposed', 'confirmed'].includes(v.status) && (
              <button className="link small danger" style={{ marginTop: 6 }} onClick={() => confirm('Cancel this visit? The family and, if it has seen it, the charity are told.') && run(() => api.cancelVisit(v.id))}>Cancel</button>
            )}
          </div>
        ))}
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <p className="lbl">Impact reports</p>
        {givingTeam(me.teamRole) && (
          <>
            {data.requests.map((r) => (
              <div key={r.id} className="row">
                <span style={{ flex: 1 }}><b>{r.title}</b> <span className="muted small">due {fmtDate(r.dueOn)}{r.note ? ` · ${r.note}` : ''}</span></span>
                <span className={`tv-pill ${r.reportId ? 'vs-done' : r.dueOn < new Date().toISOString().slice(0, 10) ? 'cs-lapsed' : 'vs-proposed'}`}>{r.reportId ? 'Received' : r.dueOn < new Date().toISOString().slice(0, 10) ? 'Overdue' : 'Asked'}</span>
                {!r.reportId && <button className="link small danger" onClick={() => run(() => api.deleteReportRequest(r.id))}>Withdraw</button>}
              </div>
            ))}
            <form className="tv-form" style={{ margin: '12px 0 16px' }} onSubmit={(e) => { e.preventDefault(); run(async () => { await api.requestCharityReport(id, rq.title, rq.due, rq.note); setRq({ title: '', due: '', note: '' }); }); }}>
              <div className="tv-two">
                <label>Ask for a report<input required maxLength={160} value={rq.title} onChange={(e) => setRq({ ...rq, title: e.target.value })} placeholder="e.g. Winter 2026 report" /></label>
                <label>Due by<DateInput required value={rq.due} onChange={(e) => setRq({ ...rq, due: e.target.value })} /></label>
                <label>What you would like covered (optional)<input maxLength={2000} value={rq.note} onChange={(e) => setRq({ ...rq, note: e.target.value })} /></label>
              </div>
              <button className="btn secondary" style={{ alignSelf: 'flex-start' }}>Ask the charity</button>
            </form>
          </>
        )}
        {data.reports.length === 0 && <p className="muted">No reports yet.</p>}
        <div className="stack">{data.reports.map((r) => <ReportCard key={r.id} r={r} />)}</div>
      </section>
      {givingTeam(me.teamRole) && (
        <section className="card" style={{ marginTop: 20 }}>
          <p className="lbl">Messages with the charity</p>
          <CharityThread charityId={id} side="team" />
        </section>
      )}
    </>
  );
}
