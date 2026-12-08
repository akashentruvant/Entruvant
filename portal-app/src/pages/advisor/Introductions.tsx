import { api } from '../../data';
import type { Introduction } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const STATUSES: Introduction['status'][] = ['received', 'contacted', 'joined', 'declined'];

export default function AdvisorIntros() {
  const { data, error, reload } = useLoad(() => api.allIntroductions(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Advisor console" title="Partner introductions">Families introduced by partners. The partner sees the status you set here.</PageHead>
      <section className="card">
        {data.length === 0 && <p className="muted">No introductions yet.</p>}
        {data.map((i) => (
          <div key={i.id} className="row">
            <div style={{ flex: 1 }}>
              <b>{i.familyName}</b> <span className="muted small">{i.contactName} · {i.contactEmail} · {fmtDate(i.createdAt)}</span>
              {i.note && <p className="small" style={{ margin: '4px 0 0' }}>{i.note}</p>}
            </div>
            <select value={i.status} aria-label="Status" onChange={async (e) => { await api.setIntroductionStatus(i.id, e.target.value as Introduction['status']); reload(); }}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        ))}
      </section>
    </>
  );
}
