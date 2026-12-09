import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { DdItemKind, FileRef } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';
import { ANON, DD_KIND, DD_STATUS, GIFT_KIND, GIFT_STATUS, slotWhen } from '../../ui/charity';

/** The charity's overview: gifts and pledges from families giving through Entruvant. No amounts are kept in the portal. */
export function CharityHome() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => ({ gifts: await api.giftList(), updates: await api.charityUpdates(), rota: await api.volunteerRota() }), []);
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const families = data.gifts.length;
  const upcoming = data.rota.filter((s) => new Date(s.endsAt) > new Date());
  const act = async (id: string, s: 'received' | 'thanked') => { setErr(''); try { await api.setGiftStatus(id, s); reload(); } catch (x) { setErr((x as Error).message); } };
  return (
    <>
      <PageHead label="Charity portal" title={me.name}>
        Gifts and pledges from families who give through Entruvant. A family’s name appears only if they chose to share it. Amounts are agreed with you directly and are not kept here.
      </PageHead>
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
            {(g.status === 'pledged' || g.status === 'sent') && <button className="btn ghost" onClick={() => act(g.id, 'received')}>Mark received</button>}
            {g.status === 'received' && <button className="btn ghost" onClick={() => act(g.id, 'thanked')}>Say thank you</button>}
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
              <button className="link small" onClick={async () => { if (confirm('Remove this update?')) { await api.deleteCharityUpdate(u.id); reload(); } }}>Remove</button></div>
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
          <label>Day<input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label>From<input type="time" required value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
          <label>To<input type="time" required value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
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
            <button className="link small" onClick={async () => { if (confirm('Remove this time? Anyone signed up loses their place.')) { await api.deleteVolunteerSlot(s.id); reload(); } }}>Remove</button>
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
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (!data) return <Loading error={error} />;
  async function save(e: FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.saveDdItem(null, item, title, file, link, note); setTitle(''); setFile(null); setLink(''); setNote(''); reload(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <>
      <PageHead label="Charity portal" title="Due diligence">
        The documents Entruvant’s Giving team reviews before recommending you to families: registration, accounts, safeguarding and governance. Files are private to you and our Giving team.
      </PageHead>
      <form className="card tv-form" onSubmit={save}>
        <div className="tv-two">
          <label>Which document<select value={item} onChange={(e) => setItem(e.target.value as DdItemKind)}>{Object.entries(DD_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Title<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Accounts for 2025" /></label>
          <label>File (PDF, up to 2 MB)<input type="file" accept="application/pdf,.pdf,.doc,.docx" onChange={async (e) => setFile(e.target.files?.[0] ? await readFile(e.target.files[0]) : null)} /></label>
          <label>Or a link (https)<input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" /></label>
        </div>
        <label>Note (optional)<input maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send to Entruvant'}</button>
      </form>
      <div className="stack" style={{ marginTop: 20 }}>
        {data.map((d) => (
          <section key={d.id} className="card">
            <div className="between"><div><p className="lbl">{DD_KIND[d.item]}</p><h3 style={{ margin: '4px 0 0' }}>{d.title}</h3><p className="muted small" style={{ margin: 0 }}>{fmtDate(d.updatedAt)}</p></div>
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
  const { data, error, reload } = useLoad(async () => ({ gifts: await api.giftList(), updates: await api.charityUpdates(), rota: await api.volunteerRota() }), []);
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const run = async (f: () => Promise<void>) => { setErr(''); try { await f(); reload(); } catch (x) { setErr((x as Error).message); } };
  const upcoming = data.rota.filter((s) => new Date(s.endsAt) > new Date());
  return (
    <>
      <PageHead label="Giving" title="The charities you give to">
        Gifts your Giving advisor has recorded, what the charities tell you, and times you could help in person. Each charity sees “{ANON}” unless you choose to share your family’s name.
      </PageHead>
      {err && <p className="err" role="alert">{err}</p>}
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
              ? <button className="btn ghost" onClick={() => run(() => api.volunteer(s.id, false))}>Withdraw</button>
              : <button className="btn ghost" disabled={s.taken >= s.spots} onClick={() => run(() => api.volunteer(s.id, true))}>Sign up</button>}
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
