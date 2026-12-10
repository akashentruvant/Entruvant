import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import type { Role } from '../data/types';

export interface MenuEntry { to: string; label: string; current: boolean; badge?: boolean }
export interface MenuGroup { title: string; items: MenuEntry[] }

/**
 * The full menu: a quiet, full-screen page in deep navy. Pages sit in a few named groups, read left to
 * right in the order the day runs; housekeeping (what's new, roadmap, security, sign out) is one small
 * line at the foot. The family's advisor is named; a photograph and our three words.
 * Escape, the close button or choosing a page closes it.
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
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);
  useEffect(() => {
    if (role !== 'family') return;
    api.myFamily().then((f) => api.userName(f.advisorId)).then(setAdvisor).catch(() => {});
  }, [role]);
  const firstName = name.split(/\s+/)[0];
  const shown = groups.filter((g) => g.items.length > 0);

  return (
    <div className="mn" id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="mn-main">
        <div className="mn-top">
          <img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" className="mn-logo" />
          <button className="mn-close" onClick={onClose}><span>Close</span><i aria-hidden="true" /></button>
        </div>
        <p className="mn-hello">{firstName}<span> · {roleLabel}</span></p>
        <nav aria-label="Menu" className={`mn-grid n${Math.min(shown.length, 4)}`}>
          {shown.map((g, gi) => (
            <section key={g.title} className="mn-group">
              <p className="mn-h">{g.title}</p>
              <ul>
                {g.items.map((e, i) => (
                  <li key={e.to}>
                    <Link ref={gi === 0 && i === 0 ? first : undefined} to={e.to} onClick={onClose}
                      className={`mn-link${e.current ? ' cur' : ''}`} aria-current={e.current ? 'page' : undefined}>
                      {e.label}{e.badge && <i className="mn-dot" aria-label="(new)" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {role === 'family' && (
            <section className="mn-group mn-adv">
              <p className="mn-h">Your advisor</p>
              <p className="mn-adv-name">{advisor ?? 'Your Entruvant advisor'}</p>
              <Link to="/family/messages" onClick={onClose}>Write to them ›</Link>
            </section>
          )}
        </nav>
        <div className="mn-util">
          {utility.map((e) => (
            <Link key={e.to} to={e.to} onClick={onClose} className={e.current ? 'cur' : ''} aria-current={e.current ? 'page' : undefined}>
              {e.label}{e.badge && <i className="mn-dot" aria-label="(new)" />}
            </Link>
          ))}
          <button className="mn-out" onClick={onSignOut}>Sign out</button>
        </div>
        <footer className="mn-foot">
          <span>God at the Centre</span><i aria-hidden="true" /><span>Family at the Heart</span><i aria-hidden="true" /><span>Stewardship in Everything</span>
        </footer>
      </div>
      <aside className="mn-pic" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}img/menu-seedling.webp`} alt="" onLoad={(e) => e.currentTarget.classList.add('on')} />
      </aside>
    </div>
  );
}
