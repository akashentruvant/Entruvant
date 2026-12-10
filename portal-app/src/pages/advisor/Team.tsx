import { Status } from '../../ui/motion';
import { seen } from './Today';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { TEAM_ROLE } from '../../data/types';
import { Link } from 'react-router-dom';
import { Face } from '../../ui/people';

export default function Team() {
  const { data, error } = useLoad(async () => (await api.team()).filter((m) => !m.email.endsWith('@example.com')), []); // the live privacy test's throwaway advisors exist for a minute; never show them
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
                  <td><Link to={`/people/${m.id}`} className="tm-who"><Face id={m.id} name={m.name} size={32} /><b>{m.name}</b></Link></td>
                  <td>{m.teamRole ? TEAM_ROLE[m.teamRole] : <span className="muted">Not set</span>}</td>
                  <td className="small"><a href={`mailto:${m.email}`}>{m.email}</a></td>
                  <td>{m.status === 'active' ? <Status tone="green" pulse={false}>Active</Status> : <Status tone="amber">Invited</Status>}</td>
                  <td>{m.twoStep ? <Status tone="green" pulse={false}>On</Status> : <Status tone="red">Off</Status>}</td>
                  <td className="small">{seen(m.lastSignIn)}</td>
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
