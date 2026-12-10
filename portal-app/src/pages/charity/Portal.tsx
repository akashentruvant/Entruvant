import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { CharityProfile, CharityProfileFields, DdItemKind, FileRef } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';
import { GiveInPersonForm } from './Phase2';
import { ANON, ApprovedMark, ReportCard, VisitSummary, CharityThread, DD_HINT, DD_KIND, DD_STATUS, DdChecklist, GIFT_KIND, GIFT_STATUS, ddChecklist, slotWhen } from '../../ui/charity';
import { DateInput, TimeInput } from '../../ui/DateField';

/** The charity's overview: gifts and pledges from families giving through Entruvant. No amounts are kept in the portal. */
export function CharityHome() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => ({ gifts: await api.giftList(), updates: await api.charityUpdates(), rota: await api.volunteerRota(),
    profile: await api.charityProfile(), dd: await api.ddItems() }), []);
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const steps = [
    { done: !!(data.profile.mission && data.profile.registration && data.profile.contactEmail), to: '/charity/profile', label: 'Complete your profile', why: 'Your mission, registration number and a contact. Families who give to you see the first two.' },
    { done: ddChecklist(data.dd).every((c) => c.state !== 'missing'), to: '/charity/documents', label: 'Send your due diligence documents', why: 'Five documents our Giving team reviews before recommending you to families.' },
    { done: data.updates.length > 0, to: '/charity/updates', label: 'Post your first update to donors', why: 'A few lines on what giving makes possible. Every family that gives to you sees it.' },
  ];
  const families = data.gifts.length;
  const upcoming = data.rota.filter((s) => new Date(s.endsAt) > new Date());
  const act = async (id: string, s: 'received' | 'thanked') => { setErr(''); try { await api.setGiftStatus(id, s); reload(); } catch (x) { setErr((x as Error).message); } };
  return (
    <>
      <PageHead label="Charity portal" title={me.name}>
        Gifts and pledges from families who give through Entruvant. A family’s name appears only if they chose to share it. Amounts are agreed with you directly and are not kept here.
      </PageHead>
      <p style={{ margin: '-8px 0 20px' }}><ApprovedMark approved={data.profile.approved} at={data.profile.approvedAt} /></p>
      {steps.some((x) => !x.done) && (
        <section className="card ch-start" style={{ marginBottom: 20 }}>
          <p className="lbl">Getting started · {steps.filter((x) => x.done).length} of {steps.length} done</p>
          {steps.map((x) => (
            <div key={x.to} className={`row ${x.done ? 'done' : ''}`}>
              <span className="ch-tick" aria-hidden>{x.done ? '✓' : ''}</span>
              <span style={{ flex: 1 }}><b>{x.label}</b><br /><span className="muted small">{x.why}</span></span>
              {!x.done && <Link className="btn secondary" to={x.to}>Start</Link>}
            </div>
          ))}
        </section>
      )}
      <div className="pp-kpis" style={{ marginBottom: 20 }}>
        <div><b>{families}</b><span>gifts and pledges</span></div>
        <div><b>{data.gifts.filter((g) => g.status === 'pledged' || g.status === 'sent').length}</b><span>still to arrive</span></div>
        <div><b>{data.updates.length}</b><span>updates sent to donors</span></div>
        <div><b>{upcoming.reduce((n, s) => n + s.taken, 0)}</b><span>volunteers signed up</span></div>
      </div>
      <section className="card">
        <p className="lbl">Gifts and pledges</p>
        {data.gifts.length === 0 && <p className="muted">None yet. When a family gives to you through Entruvant, it appears here.</p>}
        {data.gifts.map((g) => (
          <div key={g.id} className="row">
            <span style={{ flex: 1 }}>
              <b>{g.familyName ?? ANON}</b> <span className="muted small">{GIFT_KIND[g.kind]}{g.purpose ? ` · ${g.purpose}` : ''}{g.giftDate ? ` · ${fmtDate(g.giftDate)}` : ''}</span>
            </span>
            <span className={`tv-pill ch-${g.status}`}>{GIFT_STATUS[g.status]}</span>
            {(g.status === 'pledged' || g.status === 'sent') && <button className="btn secondary" onClick={() => act(g.id, 'received')}>Mark received</button>}
            {g.status === 'received' && <button className="btn secondary" onClick={() => act(g.id, 'thanked')}>Say thank you</button>}
          </div>
        ))}
        <p className="muted small" style={{ margin: 0 }}>“Say thank you” tells the family that you have thanked them, without passing on anything else.</p>
        {err && <p className="err" role="alert">{err}</p>}
      </section>
    </>
  );
}

export function CharityUpdates() {
  const { data, error, reload } = useLoad(() => api.charityUpdates(), []);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  async function post(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.postCharityUpdate(title, body); setTitle(''); setBody(''); reload(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <>
      <PageHead label="Charity portal" title="Updates to donors">
        Tell the families who give to you what their giving made possible. Every family that gives to you sees your updates, whether or not they chose to be named. You do not see who reads them.
      </PageHead>
      <form className="card tv-form" onSubmit={post}>
        <label>Title<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Forty beds open this winter" /></label>
        <label>Your update<textarea required rows={6} maxLength={8000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn">Send to donors</button>
      </form>
      <div className="stack" style={{ marginTop: 20 }}>
        {data.map((u) => (
          <section key={u.id} className="card">
            <div className="between"><div><p className="lbl">{fmtDate(u.createdAt)}</p><h3 style={{ margin: '4px 0 0' }}>{u.title}</h3></div>
              <button className="link small danger" onClick={async () => { if (confirm('Remove this update?')) { await api.deleteCharityUpdate(u.id); reload(); } }}>Remove</button></div>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{u.body}</p>
          </section>
        ))}
      </div>
    </>
  );
}

export function CharityRota() {
  const { data, error, reload } = useLoad(() => api.volunteerRota(), []);
  const [f, setF] = useState({ title: '', date: '', from: '18:00', to: '21:00', place: '', spots: 4, details: '' });
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  async function add(e: FormEvent) {
    e.preventDefault(); setErr('');
    try {
      await api.saveVolunteerSlot(null, { title: f.title, startsAt: new Date(`${f.date}T${f.from}`).toISOString(), endsAt: new Date(`${f.date}T${f.to}`).toISOString(), place: f.place, spots: f.spots, details: f.details });
      setF({ ...f, title: '', details: '' }); reload();
    } catch (x) { setErr((x as Error).message); }
  }
  return (
    <>
      <PageHead label="Charity portal" title="Volunteer rota">
        Post times when you would welcome help. Members of families who give to you can sign up; you see the name of each person who does, and they are told you will.
      </PageHead>
      <form className="card tv-form" onSubmit={add}>
        <div className="tv-two">
          <label>What<input required maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Serve the evening meal" /></label>
          <label>Where<input maxLength={200} value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></label>
          <label>Day<DateInput required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label>From<TimeInput required value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
          <label>To<TimeInput required value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
          <label>Places<input type="number" min={1} max={200} required value={f.spots} onChange={(e) => setF({ ...f, spots: Number(e.target.value) })} /></label>
        </div>
        <label>Anything volunteers should know (optional)<input maxLength={2000} value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn">Add to the rota</button>
      </form>
      <section className="card" style={{ marginTop: 20 }}>
        {data.length === 0 && <p className="muted">No times posted yet.</p>}
        {data.map((s) => (
          <div key={s.id} className="row">
            <span style={{ flex: 1 }}><b>{s.title}</b> <span className="muted small">{slotWhen(s)}{s.place ? ` · ${s.place}` : ''}</span>
              <br /><span className="small">{s.taken} of {s.spots} places taken{s.volunteers?.length ? `: ${s.volunteers.join(', ')}` : ''}</span></span>
            <button className="link small danger" onClick={async () => { if (confirm('Remove this time? Anyone signed up loses their place.')) { await api.deleteVolunteerSlot(s.id); reload(); } }}>Remove</button>
          </div>
        ))}
      </section>
    </>
  );
}

export function CharityDueDiligence() {
  const { data, error, reload } = useLoad(() => api.ddItems(), []);
  const [item, setItem] = useState<DdItemKind>('accounts');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<FileRef | null>(null);
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [expires, setExpires] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const profile = useLoad(() => api.charityProfile(), []);
  if (!data) return <Loading error={error} />;
  const pick = (k: DdItemKind) => { setItem(k); setTitle(DD_KIND[k]); formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.saveDdItem(null, item, title, file, link, note, expires || null); setTitle(''); setFile(null); setLink(''); setNote(''); setExpires(''); reload(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead label="Charity portal" title="Due diligence">
        The documents Entruvant’s Giving team reviews before recommending you to families. Files are private to you and our Giving team. Give the date a document stops counting and we will remind you thirty days before.
      </PageHead>
      <section className="card" style={{ marginBottom: 20 }}>
        <div className="between"><p className="lbl">What we need</p>{profile.data && <ApprovedMark approved={profile.data.approved} at={profile.data.approvedAt} />}</div>
        <DdChecklist items={data} onSend={pick} />
      </section>
      <form ref={formRef} className="card tv-form" onSubmit={save}>
        <div className="tv-two">
          <label>Which document<select value={item} onChange={(e) => setItem(e.target.value as DdItemKind)}>{Object.entries(DD_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Title<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Accounts for 2025" /></label>
          <label>File (PDF, up to 2 MB)<input type="file" accept="application/pdf,.pdf,.doc,.docx" onChange={async (e) => setFile(e.target.files?.[0] ? await readFile(e.target.files[0]) : null)} /></label>
          <label>Or a link (https)<input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></label>
          <label>Counts until (optional)<DateInput value={expires} onChange={(e) => setExpires(e.target.value)} /></label>
        </div>
        {DD_HINT[item] && <p className="muted small" style={{ margin: 0 }}>{DD_HINT[item]}</p>}
        <label>Note (optional)<input maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send to Entruvant'}</button>
      </form>
      <div className="stack" style={{ marginTop: 20 }}>
        {data.map((d) => (
          <section key={d.id} className="card">
            <div className="between"><div><p className="lbl">{DD_KIND[d.item]}</p><h3 style={{ margin: '4px 0 0' }}>{d.title}</h3><p className="muted small" style={{ margin: 0 }}>{fmtDate(d.updatedAt)}{d.expiresOn ? ` · counts until ${fmtDate(d.expiresOn)}` : ''}</p></div>
              <span className={`tv-pill dd-${d.status}`}>{DD_STATUS[d.status]}</span></div>
            {d.reviewNote && <p className="tv-note"><b>From Entruvant:</b> {d.reviewNote}</p>}
            {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer">{d.link}</a>}
            {d.file && <FileView file={d.file} />}
          </section>
        ))}
      </div>
    </>
  );
}

/** Family side, /family/giving/charities: the charities this family gives to. */
export function FamilyCharities() {
  const { data, error, reload } = useLoad(async () => ({ gifts: await api.giftList(), updates: await api.charityUpdates(), rota: await api.volunteerRota(),
    reports: await api.charityReports(), visits: await api.visits() }), []);
  const [err, setErr] = useState('');
  const [asking, setAsking] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  const run = async (f: () => Promise<void>) => { setErr(''); try { await f(); reload(); } catch (x) { setErr((x as Error).message); } };
  const upcoming = data.rota.filter((s) => new Date(s.endsAt) > new Date());
  return (
    <>
      <PageHead label="Giving" title="The charities you give to">
        Gifts your Giving advisor has recorded, what the charities tell you, and times you could help in person. Each charity sees “{ANON}” unless you choose to share your family’s name.
      </PageHead>
      {err && <p className="err" role="alert">{err}</p>}
      {[...new Set(data.gifts.map((g) => g.charityId))].length > 0 && (
        <div className="stack" style={{ marginBottom: 20 }}>{[...new Set(data.gifts.map((g) => g.charityId))].map((c) => (
          <CharityAbout key={c} charityId={c}>
            {asking === c
              ? <GiveInPersonForm charityId={c} charityName={data.gifts.find((g) => g.charityId === c)!.charityName} onDone={() => { setAsking(null); reload(); }} />
              : <button className="btn secondary" style={{ marginTop: 12 }} onClick={() => setAsking(c)}>Give in person</button>}
          </CharityAbout>
        ))}</div>
      )}
      {data.visits.length > 0 && (
        <section className="card" style={{ marginBottom: 20 }}>
          <p className="lbl">Giving in person</p>
          {data.visits.map((v) => (
            <div key={v.id} style={{ borderTop: '1px solid var(--line)', padding: '14px 0' }}>
              <VisitSummary v={v} side="family" />
              {['requested', 'proposed', 'confirmed'].includes(v.status) && (
                <button className="link small danger" style={{ marginTop: 8 }} onClick={() => confirm('Cancel this visit? Everyone involved is told.') && run(() => api.cancelVisit(v.id))}>Cancel</button>
              )}
            </div>
          ))}
        </section>
      )}
      {data.reports.length > 0 && (
        <div className="stack" style={{ marginBottom: 20 }}>
          <p className="lbl" style={{ margin: 0 }}>Impact reports</p>
          {data.reports.map((r) => <ReportCard key={r.id} r={r} showCharity />)}
        </div>
      )}
      <section className="card">
        <p className="lbl">Your gifts</p>
        {data.gifts.length === 0 && <p className="muted">None recorded yet. Your Giving advisor records gifts once they are agreed.</p>}
        {data.gifts.map((g) => (
          <div key={g.id} className="row">
            <span style={{ flex: 1 }}><b>{g.charityName}</b> <span className="muted small">{GIFT_KIND[g.kind]}{g.purpose ? ` · ${g.purpose}` : ''}{g.giftDate ? ` · ${fmtDate(g.giftDate)}` : ''}</span></span>
            <span className={`tv-pill ch-${g.status}`}>{GIFT_STATUS[g.status]}</span>
            <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input type="checkbox" checked={g.named} onChange={(e) => run(() => api.setGiftNamed(g.id, e.target.checked))} /> Let the charity see our name
            </label>
          </div>
        ))}
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <p className="lbl">Times you could help</p>
        {upcoming.length === 0 && <p className="muted">No times posted by your charities at the moment.</p>}
        {upcoming.map((s) => (
          <div key={s.id} className="row">
            <span style={{ flex: 1 }}><b>{s.title}</b> <span className="muted small">{s.charityName} · {slotWhen(s)}{s.place ? ` · ${s.place}` : ''}</span>
              {s.details && <><br /><span className="small">{s.details}</span></>}
              <br /><span className="muted small">{s.spots - s.taken} of {s.spots} places left</span></span>
            {s.mine
              ? <button className="btn secondary" onClick={() => run(() => api.volunteer(s.id, false))}>Withdraw</button>
              : <button className="btn secondary" disabled={s.taken >= s.spots} onClick={() => run(() => api.volunteer(s.id, true))}>Sign up</button>}
          </div>
        ))}
        <p className="muted small" style={{ margin: 0 }}>If you sign up, the charity sees your name so they can expect you. Nobody else in the portal outside your family and advisors does.</p>
      </section>
      <div className="stack" style={{ marginTop: 20 }}>
        {data.updates.map((u) => (
          <section key={u.id} className="card">
            <p className="lbl">{u.charityName} · {fmtDate(u.createdAt)}</p>
            <h3 style={{ margin: '4px 0 8px' }}>{u.title}</h3>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{u.body}</p>
          </section>
        ))}
      </div>
    </>
  );
}

const EMPTY: CharityProfileFields = { mission: '', registration: '', website: '', causes: '', regions: '', contactName: '', contactEmail: '' };

/** The profile form, for the charity itself or the Giving team. */
export function CharityProfileForm({ charityId, onSaved }: { charityId?: string; onSaved?: () => void }) {
  const [f, setF] = useState<CharityProfileFields | null>(null);
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);
  useEffect(() => { api.charityProfile(charityId).then((p: CharityProfile) => setF({ ...EMPTY, ...p }), (x) => setErr((x as Error).message)); }, [charityId]);
  if (!f) return <Loading error={err} />;
  const set = (k: keyof CharityProfileFields) => (e: { target: { value: string } }) => { setSaved(false); setF({ ...f, [k]: e.target.value }); };
  async function save(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.saveCharityProfile(charityId ?? null, f!); setSaved(true); onSaved?.(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <form className="card tv-form" onSubmit={save}>
      <label>Mission, in a few sentences<textarea rows={4} maxLength={2000} value={f.mission} onChange={set('mission')} placeholder="What you do, for whom, and where" /></label>
      <div className="tv-two">
        <label>Charity registration number<input maxLength={60} value={f.registration} onChange={set('registration')} /></label>
        <label>Website (https)<input maxLength={300} value={f.website} onChange={set('website')} placeholder="https://" /></label>
        <label>Causes<input maxLength={200} value={f.causes} onChange={set('causes')} placeholder="e.g. Homelessness, food" /></label>
        <label>Where you work<input maxLength={200} value={f.regions} onChange={set('regions')} placeholder="e.g. East London" /></label>
      </div>
      <fieldset>
        <legend>Your contact at the charity (Entruvant only)</legend>
        <div className="tv-two">
          <label>Name<input maxLength={120} value={f.contactName} onChange={set('contactName')} /></label>
          <label>Email<input type="email" maxLength={200} value={f.contactEmail} onChange={set('contactEmail')} /></label>
        </div>
      </fieldset>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row" style={{ borderTop: 0, padding: 0 }}><button className="btn">Save profile</button>{saved && <span className="muted small">Saved.</span>}</div>
    </form>
  );
}

export function CharityProfilePage() {
  return (
    <>
      <PageHead label="Charity portal" title="Your profile">
        Families who give to you through Entruvant see your mission, registration number, website, causes and where you work. Your contact details are for Entruvant only.
      </PageHead>
      <CharityProfileForm />
    </>
  );
}

export function CharityMessages() {
  return (
    <>
      <PageHead label="Charity portal" title="Messages">
        Write to Entruvant’s Giving team about your documents, a gift or anything else. Families do not see these messages.
      </PageHead>
      <section className="card"><CharityThread side="charity" /></section>
    </>
  );
}

/** Family side: what a charity says about itself. */
export function CharityAbout({ charityId, children }: { charityId: string; children?: ReactNode }) {
  const { data } = useLoad(() => api.charityProfile(charityId), [charityId]);
  if (!data) return null;
  return (
    <section className="card">
      <div className="between"><h3 style={{ margin: 0 }}>{data.name}</h3><ApprovedMark approved={data.approved} /></div>
      {data.mission ? <p style={{ margin: '8px 0' }}>{data.mission}</p> : <p className="muted small">The charity has not written its profile yet.</p>}
      <p className="muted small" style={{ margin: 0 }}>
        {[data.causes, data.regions, data.registration && `Registered charity ${data.registration}`].filter(Boolean).join(' · ')}
        {data.website && <> · <a href={data.website} target="_blank" rel="noopener noreferrer">Website</a></>}
      </p>
      {children}
    </section>
  );
}
