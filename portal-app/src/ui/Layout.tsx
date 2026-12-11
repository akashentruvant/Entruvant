import { useCallback, useEffect, useState } from 'react';
import IdleGuard from './IdleGuard';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, useUser } from '../auth/AuthContext';
import { api, mock } from '../data';
import { hasNewChanges } from '../pages/Updates';
import { ShareBar } from './motion';
import Menu from './Menu';
import { useUsageLog } from './usage';
import CommandMenu, { openCommandMenu } from './CommandMenu';
import NewTask from './NewTask';
import Bell from './Bell';
import DeskNav from './DeskNav';
import { Face } from './people';
import Assistant from './Assistant';
import Sidebar, { useCollapsed } from './Sidebar';
import { TEAM_ROLE, type Role } from '../data/types';

export const NAV: Record<Role, [string, string][]> = {
  family: [['/family', 'Home'], ['/family/journey', 'My journey'], ['/family/tasks', 'Tasks'], ['/family/academy', 'Academy'], ['/family/discovery', 'Discovery'], ['/family/giving', 'Giving'], ['/family/calendar', 'Calendar'], ['/family/documents', 'Documents'], ['/family/messages', 'Messages'], ['/family/insights', 'Insights'], ['/family/travel', 'Travel'], ['/family/specialists', 'Trusted partners']],
  advisor: [['/advisor', 'This week'], ['/advisor/families', 'Families'], ['/advisor/tasks', 'Tasks'], ['/advisor/inbox', 'Inbox'], ['/advisor/giving', 'Giving'], ['/advisor/hubspot', 'Pipeline'], ['/advisor/academy', 'Academy'], ['/advisor/introductions', 'Introductions']],
  partner: [['/partner', 'Overview'], ['/partner/plan', 'Joint plan'], ['/partner/introductions', 'Introductions'], ['/partner/documents', 'Documents'], ['/partner/agreement', 'Agreement']],
  charity: [['/charity', 'Overview'], ['/charity/visits', 'In person'], ['/charity/reports', 'Reports'], ['/charity/updates', 'Updates'], ['/charity/rota', 'Volunteer rota'], ['/charity/documents', 'Due diligence'], ['/charity/messages', 'Messages'], ['/charity/profile', 'Profile']],
};

const ROLE_LABEL: Record<Role, string> = { family: 'Family portal', advisor: 'Advisor console', partner: 'Partner portal', charity: 'Charity portal' };

/** On phones, these sit in the bottom bar; everything else is under More. */
export const PRIMARY: Record<Role, string[]> = {
  family: ['/family', '/family/tasks', '/family/giving', '/family/messages'],
  advisor: ['/advisor', '/advisor/families', '/advisor/tasks', '/advisor/inbox'],
  partner: ['/partner', '/partner/plan', '/partner/introductions', '/partner/documents'],
  charity: ['/charity', '/charity/visits', '/charity/documents', '/charity/messages'],
};

export const ICON: Record<string, string> = {
  Home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  Today: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
  'This week': 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  Overview: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4',
  Families: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5',
  Tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  Inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5',
  Channels: 'M10 4L8 20M16 4l-2 16M5 9h15M4 15h15',
  Notifications: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
  Messages: 'M4 5h16v11H9l-5 4z',
  Giving: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  Introductions: 'M16 11a4 4 0 1 0-8 0M4 20c1-4 4-6 8-6s7 2 8 6',
  More: 'M4 7h16M4 12h16M4 17h16',
  Pipeline: 'M3 5h18l-7 8v6l-4 2v-8z',
  Academy: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',
  Team: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  Security: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  Community: 'M4 5h16v11H9l-5 4z',
  Admin: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  'Your profile': 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  'My answers': 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h4',
  'Ten areas': 'M12 3a9 9 0 1 0 9 9h-9z',
  Discovery: 'M12 3a9 9 0 1 0 9 9h-9z',
  Hours: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  'Build log': 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h4',
  Calendar: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2',
  Documents: 'M6 3h9l5 5v13H6zM14 3v6h6',
  Forms: 'M5 4h14v16H5zM8 9h8M8 13h8M8 17h5',
  Roadmap: 'M4 6h10M4 12h16M4 18h7M17 4v4M20 10v4M14 16v4',
  'In person': 'M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V5a1.5 1.5 0 0 1 3 0v5M13 10V6a1.5 1.5 0 0 1 3 0v6c0 4-2.5 8-6.5 8S4 17 4 14v-3a1.5 1.5 0 0 1 3 0',
  'Due diligence': 'M6 3h9l5 5v13H6zM14 3v6h6M9 15l2 2 4-4',
  'Joint plan': 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  'What’s new': 'M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z',
  'Trusted partners': 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  'Travel requests': 'M3 15l18-7-4 12-5-4-3 3v-5zM12 16l9-8',
  Partners: 'M7 12l3 3 7-7M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0',
  Charities: 'M4 21V10l8-6 8 6v11M9 21v-6h6v6',
  Insights: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h4',
  'Your time': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  Feedback: 'M4 5h16v11H9l-5 4zM9 10h6',
  Quotes: 'M6 3h9l5 5v13H6zM14 3v6h6M9 13h6M9 17h4',
  'Finance overview': 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  Expenses: 'M3 6h18v12H3zM3 10h18M7 15h3',
};

function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON[name] ?? ICON.More} />
    </svg>
  );
}

export default function Layout() {
  const user = useUser();
  const { signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [menu, setMenu] = useState(false);
  useUsageLog(user);
  const [fresh, setFresh] = useState(() => hasNewChanges(user.role));
  useEffect(() => {
    const f = () => setFresh(hasNewChanges(user.role));
    window.addEventListener('entruvant-seen', f);
    return () => window.removeEventListener('entruvant-seen', f);
  }, [user.role]);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); setFresh(hasNewChanges(user.role)); }, [loc.pathname, user.role]);
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menu]);
  // On phones, tables become stacked cards: label each cell with its column heading.
  useEffect(() => {
    const label = () => document.querySelectorAll('main table.grid').forEach((t) => {
      const heads = [...t.querySelectorAll('thead th')].map((h) => h.textContent?.trim() ?? '');
      t.querySelectorAll('tbody tr').forEach((r) => [...r.children].forEach((c, i) => {
        if (heads[i] && c.getAttribute('data-label') !== heads[i]) c.setAttribute('data-label', heads[i]);
      }));
    });
    label();
    const m = new MutationObserver(label);
    const main = document.querySelector('main');
    if (main) m.observe(main, { childList: true, subtree: true });
    return () => m.disconnect();
  }, []);
  // Families see Community in the menu only once the team has opened it.
  const [communityOn, setCommunityOn] = useState(false);
  useEffect(() => {
    if (user.role !== 'family') return;
    let live = true;
    api.communityOpen().then((v) => { if (live) setCommunityOn(v); }, () => {});
    return () => { live = false; };
  }, [user.role, user.id]);
  const items = NAV[user.role];
  const primary = items.filter(([to]) => PRIMARY[user.role].includes(to));
  const { groups, utility } = menuFor(user.role, user.teamRole === 'ops', communityOn, user.teamRole === 'sales');
  // On phones, More opens the menu whenever there is anything beyond the bottom bar.
  const extra = [...groups.flatMap((g) => g.items), ...utility].filter(([to]) => !PRIMARY[user.role].includes(to));
  const out = async () => { await signOut(); nav('/'); };
  const closeMenu = useCallback(() => setMenu(false), []);
  const end = (to: string) => to.split('/').length < 3;
  const here = (to: string) => (end(to) ? loc.pathname === to : loc.pathname.startsWith(to));
  const [collapsed, setCollapsed] = useCollapsed();

  if (user.role === 'advisor') {
    // The team's working tool: a sidebar with every page in its group (a drawer below desktop).
    const tab = (
      <nav className="tabbar" aria-label="Main (phone)">
        {primary.map(([to, label]) => (
          <NavLink key={to} to={to} end={end(to)}><Icon name={label} /><span>{label}</span></NavLink>
        ))}
        <button className={menu ? 'active' : ''} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="side">
          <Icon name="More" /><span>More{fresh && <i className="newdot" aria-label="(new)" />}</span>
        </button>
      </nav>
    );
    return (
      <div className={`app-team${collapsed ? ' is-narrow' : ''}`}>
        <Sidebar groups={groups} utility={utility} name={user.name} userId={user.id} roleLabel={user.teamRole ? TEAM_ROLE[user.teamRole] : 'Team'}
          collapsed={collapsed} onCollapse={setCollapsed} drawer={menu} onClose={closeMenu} fresh={fresh} end={end}
          icon={(label) => <Icon name={label} size={18} />} onSignOut={out} />
        {menu && <div className="side-scrim" onClick={closeMenu} aria-hidden="true" />}
        <div className="team-main">
          <MockBanner />
          <header className="tbar">
            <button className="btn quiet icon tbar-menu" aria-expanded={menu} aria-controls="side" onClick={() => setMenu(true)} aria-label="Open menu">
              <Icon name="More" size={20} />
            </button>
            <Link to="/advisor" className="brand"><img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" /></Link>
            <button className="btn quiet icon tbar-search" onClick={openCommandMenu} aria-label="Search or jump">
              <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
            <Bell />
          </header>
          <main><Outlet /></main>
          <footer className="foot">
            <span>Entruvant</span>
            <ShareBar show={['linkedin', 'website', 'copy']} />
          </footer>
        </div>
        <CommandMenu /><NewTask />
        <Assistant />
        <IdleGuard />
        {tab}
      </div>
    );
  }

  return (
    <>
      <MockBanner />
      <header className="top">
        <div className="in">
          <Link to="/" className="brand"><img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" /></Link>
          <span className="role">{ROLE_LABEL[user.role]}</span>
          <DeskNav items={items} end={end} />
          {(user.role === 'family' || user.role === 'charity') && <Bell />}
          <button className="menubtn" aria-expanded={menu} aria-controls="sheet" onClick={() => setMenu(!menu)}>
            <span className="mb-phone"><Icon name="More" /><span>{menu ? 'Close' : 'Menu'}</span></span>
            <span className="mb-desk"><Face id={user.id} name={user.name} size={30} className="mb-av" /><span>{user.name}</span><span aria-hidden="true">▾</span></span>
            {fresh && !menu && <i className="newdot" aria-label="(new)" />}
          </button>
        </div>
      </header>
      <main><Outlet /></main>
      <footer className="foot">
        <span>Entruvant</span>
        <ShareBar show={user.role === 'family' ? ['message', 'linkedin', 'website'] : ['linkedin', 'website', 'copy']}
          messageTo={user.role === 'family' ? '/family/messages' : undefined} />
      </footer>
      <Assistant />
      <IdleGuard />

      <nav className="tabbar" aria-label="Main (phone)">
        {primary.map(([to, label]) => (
          <NavLink key={to} to={to} end={end(to)}><Icon name={label} /><span>{label}</span></NavLink>
        ))}
        {extra.length > 0 && (
          <button className={menu ? 'active' : ''} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="sheet">
            <Icon name="More" /><span>More{fresh && <i className="newdot" aria-label="(new)" />}</span>
          </button>
        )}
      </nav>

      {menu && (
        <Menu role={user.role} name={user.name} roleLabel={ROLE_LABEL[user.role]} onClose={() => setMenu(false)} onSignOut={out}
          groups={groups.map((g) => ({ title: g.title, tagline: g.tagline, items: g.items.map(([to, label]) => ({ to, label, current: here(to) })) }))}
          utility={utility.map(([to, label]) => ({ to, label, current: here(to), badge: to === '/updates' && fresh }))} />
      )}
    </>
  );
}

type Entry = [string, string];

/** The menu, grouped by what the pages are for. Every page in NAV must appear here once. */
export function menuFor(role: Role, ops: boolean, communityOn: boolean, sales = false): { groups: { title: string; tagline: string; items: Entry[] }[]; utility: Entry[] } {
  const util: Entry[] = [...(role !== 'family' ? [['/people', 'Your profile'] as Entry] : []), ...(role !== 'partner' ? [['/notifications', 'Notifications'] as Entry] : []), ['/docs', 'Docs'], ['/updates', 'What’s new'], ...(role !== 'charity' ? [['/roadmap', 'Roadmap'] as Entry] : []), ['/suggest', 'Suggest a feature'], ...(role === 'advisor' ? [['/advisor/requests', 'Feature requests'] as Entry] : []), ['/security', 'Security']];
  switch (role) {
    case 'advisor':
      return {
        groups: [
          { title: 'Your day', tagline: 'What needs you now.', items: [['/advisor', 'This week'], ['/advisor/inbox', 'Inbox'], ['/advisor/channels', 'Channels'], ['/advisor/tasks', 'Tasks'], ['/advisor/forms', 'Forms'], ['/advisor/calendar', 'Calendar']] },
          { title: 'Families', tagline: 'Every family, at every stage.', items: [['/advisor/families', 'Families'], ['/advisor/hubspot', 'Pipeline'], ['/advisor/introductions', 'Introductions'], ['/advisor/academy', 'Academy'], ['/advisor/giving', 'Giving'], ['/advisor/specialists', 'Trusted partners'], ...(ops ? [['/advisor/travel', 'Travel requests'] as Entry] : [])] },
          { title: 'Network', tagline: 'Partners, charities and the community.', items: [['/advisor/partners', 'Partners'], ['/advisor/charities', 'Charities'], ['/advisor/community', 'Community'], ['/advisor/insights', 'Insights']] },
          { title: 'The firm', tagline: 'The team and how we run.', items: [['/advisor/team', 'Team'], ['/advisor/time', 'Your time'], ...(ops ? [['/advisor/admin', 'Admin'] as Entry, ['/advisor/build-log', 'Build log'] as Entry] : []), ['/advisor/feedback', 'Feedback']] },
          { title: 'Finance', tagline: 'Quotes, fees, hours and what we spend.', items: [...(ops || sales ? [['/advisor/quotes', 'Quotes'] as Entry] : []), ...(ops ? [['/advisor/finance', 'Finance overview'] as Entry, ['/advisor/hours', 'Hours'] as Entry] : []), ['/advisor/expenses', 'Expenses']] },
        ],
        utility: util,
      };
    case 'family':
      return {
        groups: [
          { title: 'Your journey', tagline: 'Where you are, and what comes next.', items: [['/family', 'Home'], ['/family/journey', 'My journey'], ['/family/tasks', 'Tasks'], ['/family/discovery', 'Discovery'], ['/family/academy', 'Academy'], ['/family/calendar', 'Calendar']] },
          { title: 'Your family’s work', tagline: 'What we are building together.', items: [['/family/giving', 'Giving'], ['/family/forms', 'Forms'], ['/family/documents', 'Documents'], ['/family/travel', 'Travel'], ['/family/specialists', 'Trusted partners']] },
          { title: 'Keep in touch', tagline: 'Your advisor, insights and each other.', items: [['/family/messages', 'Messages'], ['/family/insights', 'Insights'], ...(communityOn ? [['/family/community', 'Community'] as Entry] : []), ['/family/profile', 'Your profile']] },
        ],
        utility: util,
      };
    case 'partner':
      return { groups: [{ title: 'Your partnership', tagline: 'Our work together.', items: NAV.partner }], utility: util };
    case 'charity':
      return {
        groups: [
          { title: 'With our families', tagline: 'Visits, volunteers and messages.', items: [['/charity', 'Overview'], ['/charity/visits', 'In person'], ['/charity/rota', 'Volunteer rota'], ['/charity/messages', 'Messages']] },
          { title: 'Your organisation', tagline: 'What we hold about you.', items: [['/charity/reports', 'Reports'], ['/charity/updates', 'Updates'], ['/charity/documents', 'Due diligence'], ['/charity/profile', 'Profile']] },
        ],
        utility: util,
      };
  }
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
