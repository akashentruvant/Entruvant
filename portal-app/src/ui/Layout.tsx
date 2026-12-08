import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '../auth/AuthContext';
import { backend } from '../data';
import type { Role } from '../data/types';

const NAV: Record<Role, [string, string][]> = {
  family: [['/family', 'Home'], ['/family/questions', 'My answers'], ['/family/areas', 'Ten areas'], ['/family/documents', 'Documents'], ['/family/messages', 'Messages']],
  advisor: [['/advisor', 'Families'], ['/advisor/introductions', 'Introductions']],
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
          <a href="/" className="brand"><img src="/logo-dark.webp" alt="Entruvant" /></a>
          <span className="role">{ROLE_LABEL[user.role]}</span>
          <nav aria-label="Main">
            {NAV[user.role].map(([to, label]) => (
              <NavLink key={to} to={to} end>{label}</NavLink>
            ))}
          </nav>
          <span className="who">{user.name}</span>
          <button className="link" onClick={async () => { await signOut(); nav('/'); }}>Sign out</button>
        </div>
      </header>
      <main><Outlet /></main>
    </>
  );
}

export function MockBanner() {
  return (
    <div className="demo">
      <b>Build preview.</b> Data is stored in this browser only. Do not enter real client information.{' '}
      <button className="link" onClick={() => { if (confirm('Reset all demo data?')) { backend.resetDemo(); location.href = '/'; } }}>Reset demo data</button>
    </div>
  );
}
