import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../data';
import type { Role } from '../data/types';

export interface MenuEntry { to: string; label: string; current: boolean; badge?: boolean }

const NUMERAL = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const HEADING: Record<Role, string> = { family: 'Your family', advisor: 'The console', partner: 'Your partnership', charity: 'Your organisation' };

/**
 * The full menu: a quiet, full-screen page in deep navy. Main sections in large serif with Roman
 * numerals; account pages set apart; the family's advisor named; a photograph and our three words.
 * Escape, the close button or choosing a page closes it.
 */
export default function Menu({ role, name, roleLabel, main, account, onClose, onSignOut }: {
  role: Role; name: string; roleLabel: string; main: MenuEntry[]; account: MenuEntry[]; onClose: () => void; onSignOut: () => void;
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

  return (
    <div className="mn" id="sheet" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="mn-main">
        <div className="mn-top">
          <img src={`${import.meta.env.BASE_URL}logo-light.webp`} alt="Entruvant" className="mn-logo" />
          <button className="mn-close" onClick={onClose}><span>Close</span><i aria-hidden="true" /></button>
        </div>
        <p className="mn-hello">{firstName}<span> · {roleLabel}</span></p>
        <nav aria-label="Menu" className="mn-cols">
          <Group title={HEADING[role]}>
            {main.map((e, i) => (
              <li key={e.to}>
                <Link ref={i === 0 ? first : undefined} to={e.to} onClick={onClose} className={`mn-big${e.current ? ' cur' : ''}`} aria-current={e.current ? 'page' : undefined}>
                  <em>{NUMERAL[i]}</em><span>{e.label}</span>
                </Link>
              </li>
            ))}
          </Group>
          <div className="mn-side">
            <Group title="Your account">
              {account.map((e) => (
                <li key={e.to}>
                  <Link to={e.to} onClick={onClose} className={`mn-small${e.current ? ' cur' : ''}`} aria-current={e.current ? 'page' : undefined}>
                    {e.label}{e.badge && <i className="mn-dot" aria-label="(new)" />}
                  </Link>
                </li>
              ))}
              <li>
                <button className="mn-small mn-out" onClick={onSignOut}>Sign out</button>
              </li>
            </Group>
            {role === 'family' && (
              <div className="mn-adv">
                <p className="mn-h">Your advisor</p>
                <p className="mn-adv-name">{advisor ?? 'Your Entruvant advisor'}</p>
                <Link to="/family/messages" onClick={onClose}>Write to them ›</Link>
              </div>
            )}
          </div>
        </nav>
        <footer className="mn-foot">
          <span>God at the Centre</span><i aria-hidden="true" /><span>Family at the Heart</span><i aria-hidden="true" /><span>Stewardship in Everything</span>
        </footer>
      </div>
      <aside className="mn-pic" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}img/menu-seedling.webp`} alt="" onLoad={(e) => e.currentTarget.classList.add("on")} />
      </aside>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mn-group">
      <p className="mn-h">{title}</p>
      <ul>{children}</ul>
    </div>
  );
}
