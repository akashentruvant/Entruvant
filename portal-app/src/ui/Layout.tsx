import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '../auth/AuthContext';
import { mock } from '../data';
import type { Role } from '../data/types';

const NAV: Record<Role, [string, string][]> = {
  family: [['/family', 'Home'], ['/family/tasks', 'Tasks'], ['/family/academy', 'Academy'], ['/family/questions', 'My answers'], ['/family/areas', 'Ten areas'], ['/family/giving', 'Giving'], ['/family/documents', 'Documents'], ['/family/messages', 'Messages']],
  advisor: [['/advisor', 'Today'], ['/advisor/families', 'Families'], ['/advisor/tasks', 'Tasks'], ['/advisor/inbox', 'Inbox'], ['/advisor/giving', 'Giving'], ['/advisor/hubspot', 'Pipeline'], ['/advisor/academy', 'Academy'], ['/advisor/introductions', 'Introductions']],
  partner: [['/partner', 'Overview'], ['/partner/introductions', 'Introductions']],
  charity: [['/charity', 'Overview']],
};

const ROLE_LABEL: Record<Role, string> = { family: 'Family portal', advisor: 'Advisor console', partner: 'Partner portal', charity: 'Charity portal' };

export default function Layout() {
  const user = useUser();
  const { signOut } = useAuth();
  const nav = useNavigate();
  return (
    <>
      <MockBanner />
      <header className="top">
        <div className="in">
          <Link to="/" className="brand"><img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" /></Link>
          <span className="role">{ROLE_LABEL[user.role]}</span>
          <nav aria-label="Main">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end={to.split('/').length < 3}>{label}</NavLink>
            ))}
          </nav>
          <span className="who">{user.name}</span>
          {user.role === 'advisor' && <NavLink to="/advisor/team" className="link">Team</NavLink>}
          <NavLink to="/security" className="link">Security</NavLink>
          <button className="link" onClick={async () => { await signOut(); nav('/'); }}>Sign out</button>
        </div>
      </header>
      <main><Outlet /></main>
    </>
  );
}

export function MockBanner() {
  if (!mock) return null;
  return (
    <div className="demo">
      <b>Build preview.</b> Data is stored in this browser only. Do not enter real client information.{' '}
      <button className="link" onClick={() => { mock!.resetDemo(); window.location.reload(); }}>Reset demo data</button>
    </div>
  );
}
