import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

export default function HubSpot() {
  const { data, error } = useLoad(() => api.outbox(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Advisor console" title="HubSpot updates">
        Changes in the portal that will be sent to HubSpot. Sending starts once the portal is connected to your HubSpot account; until then they wait here.
      </PageHead>
      <section className="card">
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>When</th><th>Change</th><th>Details</th><th>Status</th></tr></thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id}>
                  <td className="nowrap">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>{e.kind.replace('.', ': ').replace('_', ' ')}</td>
                  <td className="small">{Object.entries(e.payload).map(([k, v]) => `${k}: ${v}`).join(' · ')}</td>
                  <td><span className="pill p-next">{e.status === 'pending' ? 'Waiting' : e.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data.length === 0 && <p className="muted">Nothing yet. Create a family, invite someone or change a stage, and it appears here.</p>}
      </section>
    </>
  );
}
