import { Link } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StagePill } from '../../ui/bits';
import { Chart, ShareBar, Status } from '../../ui/motion';
import { PartnerOpportunity } from './Workspace';

export default function PartnerOverview() {
  const { data, error } = useLoad(async () => ({ cohorts: await api.cohortSummaries(), families: await api.partnerFamilies() }), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Partner portal" title="The partnership at a glance">
        You see totals and where each family is. What families say stays between them and Entruvant.
      </PageHead>
      <PartnerOpportunity />
      {data.cohorts.map(({ cohort, registered, snapshotsComplete, inDiscovery }) => (
        <section key={cohort.id} className="card">
          <div className="between">
            <div><p className="lbl">{cohort.season}</p><h2>{cohort.name}</h2></div>
            {cohort.status === 'registration' ? <Status tone="green">Registration open</Status> : <Status tone="blue">{cohort.status}</Status>}
          </div>
          <div className="stats">
            <div><b>{registered}</b><span>registered of {cohort.seats}</span></div>
            <div><b>{snapshotsComplete}</b><span>Snapshots complete</span></div>
            <div><b>{inDiscovery}</b><span>in Discovery</span></div>
          </div>
          <Chart type="hbar" title={`${cohort.name} progress`} max={cohort.seats} data={[{ label: 'Seats filled', value: registered }, { label: 'Snapshots complete', value: snapshotsComplete, colour: '#C8871F' }, { label: 'In Discovery', value: inDiscovery, colour: '#1E5631' }]} />
          <div><Link className="btn" to="/partner/introductions">Introduce a family</Link></div>
        </section>
      ))}
      <section className="card">
        <p className="lbl">Families you introduced</p>
        {data.families.map((f) => (
          <div key={f.familyName} className="row">
            <span style={{ flex: 1 }}><b>{f.familyName}</b> <span className="muted small">since {fmtDate(f.since)}</span></span>
            <StagePill stage={f.stage} />
          </div>
        ))}
        {data.families.length === 0 && <p className="muted">None yet.</p>}
      </section>
      <section className="card slim">
        <span style={{ flex: 1 }}><b>Talk to Heath</b> <span className="muted small">about the partnership, a cohort or an introduction.</span></span>
        <ShareBar style="brand" show={['whatsapp', 'email', 'linkedin', 'website', 'copy']} />
      </section>
    </>
  );
}
