import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import type { Role } from '../data/types';

export interface MenuEntry { to: string; label: string; current: boolean; badge?: boolean; count?: number }
export interface MenuGroup { title: string; tagline?: string; items: MenuEntry[] }

/**
 * The menu: a navy panel that opens over the top of the page (the page stays in view behind a scrim).
 * The bar widens first, then the groups drop in below it, each on its own tile: a gold heading, a short
 * line on what it holds, pages in serif with hairlines between. Counts sit beside a page where something
 * is waiting; "New" marks unread release notes. Escape, the scrim, Close or choosing a page closes it.
 */
export default function Menu({ role, name, roleLabel, groups, utility, onClose, onSignOut }: {
  role: Role; name: string; roleLabel: string; groups: MenuGroup[]; utility: MenuEntry[]; onClose: () => void; onSignOut: () => void;
}) {
  const first = useRef<HTMLAnchorElement>(null);
  const [advisor, setAdvisor] = useState<string>();
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev; };
  }, [onClose]);
  useEffect(() => {
    if (role !== 'family') return;
    api.myFamily().then((f) => api.userName(f.advisorId)).then(setAdvisor).catch(() => {});
  }, [role]);
  // Counts beside pages where something is waiting (team only, from the Monday numbers).
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => {
    if (role !== 'advisor') return;
    api.teamDashboard().then((d) => setCounts({
      '/advisor/dashboard': d.needsAttention.length, '/advisor/tasks': d.tasksOverdue,
      '/advisor/academy': d.connections.toRecord, '/advisor/specialists': d.specialistRequestsWaiting,
    })).catch(() => {});
  }, [role]);
  const shown = groups.filter((g) => g.items.length > 0);
  const news = utility.find((u) => u.to === '/updates');
  const rest = utility.filter((u) => u.to !== '/updates');
  const tiles = shown.length + (role === 'family' ? 1 : 0);

  return (
    <div className="mn" id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="mn-scrim" onClick={onClose} />
      <div className="mn-panel">
        <div className="mn-bar">
          <button className="mn-close" onClick={onClose}><i aria-hidden="true" />Close</button>
          <Link to="/" onClick={onClose} className="mn-brand"><img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" /></Link>
          <div className="mn-acts">
            {news && (
              <Link to={news.to} onClick={onClose} className={`mn-pill${news.current ? ' cur' : ''}`}>
                What’s new{news.badge && <span className="mn-new">New</span>}
              </Link>
            )}
            <button className="mn-pill mn-out" onClick={onSignOut}>Sign out</button>
          </div>
        </div>
        <nav aria-label="Menu" className={`mn-tiles t${Math.min(tiles, 4)}`}>
          {shown.map((g, gi) => (
            <section key={g.title} className="mn-tile" style={{ animationDelay: `${120 + gi * 40}ms` }}>
              <p className="mn-h">{g.title}</p>
              {g.tagline && <p className="mn-tag">{g.tagline}</p>}
              <ul>
                {g.items.map((e, i) => (
                  <li key={e.to}>
                    <Link ref={gi === 0 && i === 0 ? first : undefined} to={e.to} onClick={onClose}
                      className={`mn-link${e.current ? ' cur' : ''}`} aria-current={e.current ? 'page' : undefined}>
                      {e.label}
                      {counts[e.to] ? <span className="mn-count" aria-label={`(${counts[e.to]} need attention)`}>{counts[e.to]}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {role === 'family' && (
            <section className="mn-tile mn-adv" style={{ animationDelay: `${120 + shown.length * 40}ms` }}>
              <p className="mn-h">Your advisor</p>
              <p className="mn-tag">Here for you between conversations.</p>
              <p className="mn-adv-name">{advisor ?? 'Your Entruvant advisor'}</p>
              <Link to="/family/messages" onClick={onClose} className="mn-adv-go">Write to them ›</Link>
            </section>
          )}
        </nav>
        <div className="mn-foot">
          <p className="mn-who">{name.split(/\s+/)[0]} · {roleLabel}</p>
          <div className="mn-util">
            {news && <Link to={news.to} onClick={onClose} className={`mn-news-m${news.current ? ' cur' : ''}`}>What’s new{news.badge && <span className="mn-new">New</span>}</Link>}
            {rest.map((e) => (
              <Link key={e.to} to={e.to} onClick={onClose} className={e.current ? 'cur' : ''} aria-current={e.current ? 'page' : undefined}>{e.label}</Link>
            ))}
          </div>
          <p className="mn-words">God at the Centre <i aria-hidden="true" /> Family at the Heart <i aria-hidden="true" /> Stewardship in Everything</p>
        </div>
      </div>
    </div>
  );
}
