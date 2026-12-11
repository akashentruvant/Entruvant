import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { api } from '../data';
import Bell from './Bell';
import { openCommandMenu } from './CommandMenu';
import { Face } from './people';
import { openNewTask } from './team';

type Entry = [string, string];
export type SideGroup = { title: string; items: Entry[] };

const KEY = 'entruvant-side-collapsed';
const FOLD = 'entruvant-side-folded';
const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Remembered per browser: the team's sidebar is wide (labels) or narrow (icons only). */
export function useCollapsed(): [boolean, (v: boolean) => void] {
  const [c, setC] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });
  const set = (v: boolean) => { setC(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* private mode */ } };
  return [c, set];
}

function typing(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
}

/**
 * The team's sidebar: brand, search and New task at the top, every page in its group, and the
 * account at the foot. On desktop it can narrow to icons ([ toggles it); below desktop it is a
 * drawer that opens from the top bar or the phone's More button and closes on Escape or a choice.
 */
export default function Sidebar({ groups, utility, name, userId, roleLabel, collapsed, onCollapse, drawer, onClose, fresh, end, icon, onSignOut }: {
  groups: SideGroup[]; utility: Entry[]; name: string; userId: string; roleLabel: string;
  collapsed: boolean; onCollapse: (v: boolean) => void; drawer: boolean; onClose: () => void; fresh: boolean;
  end: (to: string) => boolean; icon: (label: string) => JSX.Element; onSignOut: () => void;
}) {
  const loc = useLocation();
  const first = useRef<HTMLAnchorElement>(null);
  const [acct, setAcct] = useState(false);
  const acctBox = useRef<HTMLDivElement>(null);
  const narrow = collapsed && !drawer;

  // Counts beside pages where something is waiting (the Monday numbers).
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    api.teamDashboard().then((d) => setCounts({
      '/advisor': d.needsAttention.length, '/advisor/tasks': d.tasksOverdue,
      '/advisor/academy': d.connections.toRecord, '/advisor/specialists': d.specialistRequestsWaiting,
    })).catch(() => {});
  }, []);
  // Channels: posts since you last read them, in channels you have not muted.
  const [unreadCh, setUnreadCh] = useState(0);
  useEffect(() => {
    const f = () => { api.channels().then((cs) => setUnreadCh(cs.filter((c) => !c.muted && !c.archived).reduce((a, c) => a + c.unread, 0))).catch(() => {}); };
    f();
    window.addEventListener('entruvant-channels', f);
    return () => window.removeEventListener('entruvant-channels', f);
  }, [loc.pathname]);

  useEffect(() => { setAcct(false); }, [loc.pathname]);
  // Keep the current page in view in a long list.
  useEffect(() => { document.querySelector('.side-nav .side-link.active')?.scrollIntoView({ block: 'nearest' }); }, [loc.pathname, collapsed]);
  useEffect(() => {
    if (!drawer) return;
    const f = requestAnimationFrame(() => (first.current ?? document.querySelector<HTMLElement>('#side .side-h'))?.focus({ preventScroll: true }));
    const opener = document.activeElement as HTMLElement | null;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.side-pop')) { onClose(); opener?.focus?.(); } };
    document.addEventListener('keydown', esc);
    return () => { cancelAnimationFrame(f); document.removeEventListener('keydown', esc); };
  }, [drawer, onClose]);
  useEffect(() => {
    if (!acct) return;
    const away = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !acctBox.current?.contains(e.target as Node)) { e.stopPropagation(); setAcct(false); }
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', away, true);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', away, true); };
  }, [acct]);
  // [ narrows or widens the sidebar, as in most team tools; never while typing.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (window.matchMedia('(min-width: 1024px)').matches) onCollapse(!collapsed);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [collapsed, onCollapse]);

  // Groups can be folded away; the fold is remembered, and a folded group still shows the page you are on.
  const [folded, setFolded] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(FOLD) ?? '[]'); } catch { return []; } });
  const fold = (t: string) => {
    const next = folded.includes(t) ? folded.filter((x) => x !== t) : [...folded, t];
    setFolded(next);
    try { localStorage.setItem(FOLD, JSON.stringify(next)); } catch { /* private mode */ }
  };
  const isHere = (to: string) => (end(to) ? loc.pathname === to : loc.pathname === to || loc.pathname.startsWith(`${to}/`));
  const shown = groups.filter((g) => g.items.length > 0);
  const firstName = name.split(/\s+/)[0];

  // Narrow sidebar: say what each icon is, at once, on hover or keyboard focus (a native title waits a second).
  const [tip, setTip] = useState<{ t: string; x: number; y: number } | null>(null);
  useEffect(() => { if (!narrow) setTip(null); }, [narrow]);
  const showTip = (e: React.SyntheticEvent<HTMLElement>) => {
    if (!narrow) return;
    const el = (e.target as HTMLElement).closest<HTMLElement>('a,button');
    const t = el && !el.closest('.side-pop,.bell-panel') ? el.dataset.tip || el.getAttribute('aria-label') : null;
    if (!el || !t) { setTip(null); return; }
    const r = el.getBoundingClientRect();
    setTip({ t, x: r.right + 10, y: r.top + r.height / 2 });
  };
  const hideTip = () => setTip(null);

  return (
    <aside id="side" className={`side${narrow ? ' narrow' : ''}${drawer ? ' open' : ''}`} aria-label="Team navigation"
      onMouseOver={showTip} onFocus={showTip} onMouseLeave={hideTip} onBlur={hideTip} onClick={hideTip}>
      <div className="side-top">
        <Link to="/advisor" className="side-brand" aria-label="Entruvant, this week">
          <img src={`${import.meta.env.BASE_URL}${narrow ? 'favicon-64.png' : 'logo-dark.webp'}`} alt="" />
        </Link>
        {drawer
          ? <button type="button" className="btn quiet icon sm side-x" onClick={onClose} aria-label="Close menu">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            </button>
          : <button type="button" className="btn quiet icon sm side-toggle" onClick={() => onCollapse(!collapsed)} aria-expanded={!collapsed} aria-controls="side"
              aria-label={collapsed ? 'Widen the sidebar ([)' : 'Narrow the sidebar ([)'} title={narrow ? undefined : 'Narrow ( [ )'} data-tip="Widen  [">
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.4" /><path d="M6 2.5v11" stroke="currentColor" strokeWidth="1.4" /></svg>
            </button>}
      </div>

      <div className="side-acts">
        <button type="button" className="side-search" onClick={() => { onClose(); openCommandMenu(); }} aria-label="Search or jump to a page" data-tip={`Search  ${mac ? '⌘K' : 'Ctrl K'}`}>
          <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          <span className="side-lbl">Search</span><kbd className="side-lbl">{mac ? '⌘K' : 'Ctrl K'}</kbd>
        </button>
        <button type="button" className="btn secondary sm side-new" onClick={() => { onClose(); openNewTask(); }} aria-label="New task">
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <span className="side-lbl">New task</span>
        </button>
      </div>

      <nav className="side-nav" aria-label="Main" onScroll={hideTip}>
        {shown.map((g, gi) => {
          const shut = !narrow && folded.includes(g.title);
          const items = shut ? g.items.filter(([to]) => isHere(to)) : g.items;
          return (
            <section key={g.title} className="side-group" aria-labelledby={`sg-${gi}`}>
              <button type="button" className="side-h" id={`sg-${gi}`} aria-expanded={!shut} aria-controls={`sgl-${gi}`} onClick={() => fold(g.title)}>
                <span>{g.title}</span>
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d={shut ? 'M3.5 2l3 3-3 3' : 'M2 3.5l3 3 3-3'} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <ul id={`sgl-${gi}`}>
                {items.map(([to, label], i) => (
                  <li key={to}>
                    <NavLink ref={gi === 0 && i === 0 ? first : undefined} to={to} end={end(to)} onClick={onClose}
                      className="side-link" aria-label={narrow ? label : undefined}
                      data-tip={to === '/advisor/channels' ? (unreadCh ? `${label} · ${unreadCh} new` : label) : counts[to] ? `${label} · ${counts[to]}` : label}>
                      {icon(label)}
                      <span className="side-lbl">{label}</span>
                      {to === '/advisor/channels'
                        ? (unreadCh ? <span className="side-n" aria-label={`(${unreadCh} new posts)`}>{unreadCh}</span> : null)
                        : counts[to] ? <span className="side-n" aria-label={`(${counts[to]} need attention)`}>{counts[to]}</span> : null}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </nav>

      <div className="side-foot">
        <Bell />
        <div className="side-acct" ref={acctBox}>
          <button type="button" className="side-me" aria-expanded={acct} aria-haspopup="true" aria-controls="side-acct-pop" onClick={() => setAcct(!acct)}
            aria-label={`Account: ${name}${fresh ? ' (new release notes)' : ''}`} data-tip={name}>
            <Face id={userId} name={name} size={28} className="side-av" />
            <span className="side-lbl side-who"><b>{firstName}</b><small>{roleLabel}</small></span>
            {fresh && <i className="newdot" aria-hidden="true" />}
          </button>
          {acct && (
            <div className="side-pop" id="side-acct-pop">
              <p className="side-pop-h">{name}</p>
              <ul>
                {utility.map(([to, label]) => (
                  <li key={to}>
                    <NavLink to={to} end onClick={onClose}>{label}{to === '/updates' && fresh && <span className="side-new-tag">New</span>}</NavLink>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn secondary sm side-out" onClick={onSignOut}>Sign out</button>
            </div>
          )}
        </div>
      </div>
      {tip && <div className="side-tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.t}</div>}
    </aside>
  );
}
