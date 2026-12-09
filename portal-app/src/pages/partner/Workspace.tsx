import { Link, useParams } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Agreement, CoBranded, DOC_KIND, Impact, JointPlan, PrintButton } from '../../ui/partner';

/** Partner: the opportunity and the impact, shown at the top of the overview. */
export function PartnerOpportunity() {
  const { data, error } = useLoad(async () => ({ w: await api.partnerWorkspace(), impact: await api.partnerImpact() }), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      {data.w.opportunity && (
        <section className="card pp-opp">
          <p className="lbl">The opportunity</p>
          <p className="pp-lead">{data.w.opportunity}</p>
          {data.w.leadName && <p className="muted small" style={{ margin: 0 }}>Your contact at Entruvant: {data.w.leadName}</p>}
        </section>
      )}
      <section className="card">
        <p className="lbl">Impact so far</p>
        <Impact impact={data.impact} staff={false} />
      </section>
    </>
  );
}

export function PartnerPlan() {
  const { data, error } = useLoad(() => api.partnerWorkspace(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Partner portal" title="Our joint plan">
        What {data.partnerName} and Entruvant have each agreed to do, and by when. Add an item, or tick one off; both teams see the same list.
      </PageHead>
      <section className="card"><JointPlan partnerName={data.partnerName} editor={false} partner /></section>
    </>
  );
}

export function PartnerAgreement() {
  const { data, error } = useLoad(() => api.partnerWorkspace(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Partner portal" title="The agreement, in outline">
        The main terms of our partnership in plain words. The signed agreement is the one that counts; this outline is here so everyone can see what was agreed.
      </PageHead>
      <section className="card"><Agreement w={data} />{data.updatedAt && <p className="muted small">Last changed {fmtDate(data.updatedAt)}</p>}</section>
    </>
  );
}

export function PartnerDocuments() {
  const { data, error } = useLoad(async () => ({ w: await api.partnerWorkspace(), docs: await api.partnerDocs() }), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Partner portal" title="Documents">
        Material written for {data.w.partnerName} and Entruvant together, under both names. Open one to read, print or save it as a PDF.
      </PageHead>
      {data.docs.length === 0 ? <p className="muted">Nothing here yet.</p> : (
        <section className="card">
          {data.docs.map((d) => (
            <div key={d.id} className="row">
              <span style={{ flex: 1 }}><Link to={`/partner/documents/${d.id}`}><b>{d.title}</b></Link> <span className="muted small">{DOC_KIND[d.kind]} · {fmtDate(d.updatedAt)}</span></span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function PartnerDocument() {
  const { id = '' } = useParams();
  const { data, error } = useLoad(async () => ({ w: await api.partnerWorkspace(), docs: await api.partnerDocs() }), [id]);
  if (!data) return <Loading error={error} />;
  const d = data.docs.find((x) => x.id === id);
  if (!d) return <p className="muted">This document is not available.</p>;
  return (
    <div className="stack">
      <div className="between no-print"><Link to="/partner/documents">← Documents</Link><PrintButton /></div>
      <CoBranded doc={d} partnerName={data.w.partnerName} />
    </div>
  );
}
