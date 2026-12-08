import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { TEAM_ROLE } from '../../data/types';

export default function Team() {
  const { data, error } = useLoad(() => api.team(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Advisor console" title="Team">The Entruvant team. A role chooses someone’s home page; everyone has the same access, so anyone can cover for anyone.</PageHead>
      <section className="card">
        <div className="scroll">
          <table className="grid">
            <thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Account</th><th>Two-step</th><th>Last sign-in</th></tr></thead>
            <tbody>
              {data.map((m) => (
                <tr key={m.id}>
                  <td><b>{m.name}</b></td>
                  <td>{m.teamRole ? TEAM_ROLE[m.teamRole] : <span className="muted">Not set</span>}</td>
                  <td className="small"><a href={`mailto:${m.email}`}>{m.email}</a></td>
                  <td>{m.status === 'active' ? 'Active' : <span className="muted">Not signed in yet</span>}</td>
                  <td>{m.twoStep ? <span className="pill p-done">On</span> : <span className="pill" style={{ background: '#F6DCD5', color: '#8A2E1F' }}>Off</span>}</td>
                  <td className="small">{m.lastSignIn ? fmtDate(m.lastSignIn) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">Staff must turn on two-step before they can see any family information. Roles are changed by Akash in the database for now.</p>
      </section>
    </>
  );
}
