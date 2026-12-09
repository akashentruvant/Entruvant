import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { CharityGift, DdItem } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView } from '../../ui/files';
import { ANON, DD_KIND, DD_STATUS, GIFT_KIND, GIFT_STATUS } from '../../ui/charity';

const givingTeam = (r?: string) => r === 'ops' || r === 'giving';

/** Staff: charities families give to through Entruvant. */
export function CharitiesList() {
  const { data, error } = useLoad(() => api.staffCharities(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Charities" title="Charities">
        Gifts recorded for your families, and each charity’s due diligence. The Giving team and Operations review documents.
      </PageHead>
      <section className="card">
        {data.length === 0 && <p className="muted">No charities yet. Add one in the admin console.</p>}
        {data.map((c) => (
          <div key={c.id} className="row">
            <span style={{ flex: 1 }}><Link to={`/advisor/charities/${c.id}`}><b>{c.name}</b></Link>
              <span className="muted small"> · {c.gifts} {c.gifts === 1 ? 'gift' : 'gifts'} from {c.families} {c.families === 1 ? 'family' : 'families'}{c.toReview ? ` · ${c.toReview} to review` : ''}</span></span>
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
    const [list, gifts, families, dd] = await Promise.all([api.staffCharities(), api.giftList(), api.myFamilies(), givingTeam(me.teamRole) ? api.ddItems(id) : Promise.resolve([] as DdItem[])]);
    return { charity: list.find((c) => c.id === id), gifts: gifts.filter((g) => g.charityId === id), families, dd };
  }, [id]);
  const [f, setF] = useState({ family: '', kind: 'gift' as CharityGift['kind'], purpose: '', date: '' });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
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
      <p className="small"><Link to="/advisor/charities">← Charities</Link></p>
      <PageHead label="Charity" title={data.charity.name}>
        The charity sees “{ANON}” for each gift unless the family chooses to share their name. No amounts are kept in the portal.
      </PageHead>
      {err && <p className="err" role="alert">{err}</p>}
      <form className="card tv-form" onSubmit={record}>
        <p className="lbl">Record a gift</p>
        <div className="tv-two">
          <label>Family<select required value={f.family} onChange={(e) => setF({ ...f, family: e.target.value })}><option value="">Choose…</option>{data.families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label>Kind<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as CharityGift['kind'] })}>{Object.entries(GIFT_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label>Purpose (optional)<input maxLength={200} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} placeholder="e.g. Winter shelter" /></label>
          <label>Date (optional)<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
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
            {g.status === 'pledged' && <button className="btn ghost" onClick={() => run(() => api.setGiftStatus(g.id, 'sent'))}>Mark sent</button>}
          </div>
        ))}
      </section>
      {givingTeam(me.teamRole) && (
        <section className="card" style={{ marginTop: 20 }}>
          <p className="lbl">Due diligence</p>
          {data.dd.length === 0 && <p className="muted">The charity has not sent anything yet.</p>}
          {data.dd.map((d) => (
            <div key={d.id} style={{ borderTop: '1px solid var(--line)', padding: '12px 0' }}>
              <div className="between"><span><b>{d.title}</b> <span className="muted small">{DD_KIND[d.item]} · {fmtDate(d.updatedAt)}</span></span><span className={`tv-pill dd-${d.status}`}>{DD_STATUS[d.status]}</span></div>
              {d.note && <p className="small" style={{ margin: '6px 0' }}>{d.note}</p>}
              {d.link && <a href={d.link} target="_blank" rel="noopener noreferrer">{d.link}</a>}
              {d.file && <FileView file={d.file} />}
              <div className="row" style={{ borderTop: 0 }}>
                <input style={{ flex: 1 }} maxLength={2000} placeholder="Note to the charity (optional)" value={notes[d.id] ?? d.reviewNote} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} />
                <button className="btn ghost" onClick={() => run(() => api.reviewDdItem(d.id, 'reviewed', notes[d.id] ?? d.reviewNote))}>Reviewed</button>
                <button className="btn ghost" onClick={() => run(() => api.reviewDdItem(d.id, 'questions', notes[d.id] ?? d.reviewNote))}>Ask questions</button>
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
