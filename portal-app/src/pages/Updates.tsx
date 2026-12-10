import { useEffect, useRef } from 'react';
import { useUser } from '../auth/AuthContext';
import { CHANGELOG, type Audience, type Release } from '../changelog';
import { PageHead } from '../ui/bits';
import { fmtDate } from '../ui/hooks';
import type { Role } from '../data/types';

const MINE: Record<Role, Audience[]> = { advisor: ['family', 'partner', 'charity', 'team'], family: ['family'], partner: ['partner'], charity: ['charity'] };
const TAG: Record<Audience, string> = { family: 'Families', partner: 'Partners', charity: 'Charities', team: 'Team only' };
const SEEN = 'entruvant_seen_changes';

/** The releases, and the changes in them, that this person should see. */
export function visibleChanges(role: Role) {
  return CHANGELOG.map((r) => ({ ...r, changes: r.changes.filter((c) => MINE[role].includes(c.audience)) })).filter((r) => r.changes.length);
}

/** The release's title as this person should read it: the team's own titles name team work. */
export function titleFor(r: Release, role: Role) {
  return role === 'advisor' ? r.title : r.titles?.[role] ?? r.title;
}

/** True when there are changes this person has not opened the page to see. */
export function hasNewChanges(role: Role) {
  const n = visibleChanges(role).reduce((k, r) => k + r.changes.length, 0);
  return n > Number(localStorage.getItem(`${SEEN}_${role}`) ?? 0);
}

export default function Updates() {
  const me = useUser();
  const releases = visibleChanges(me.role);
  const staff = me.role === 'advisor';
  useEffect(() => {
    const n = visibleChanges(me.role).reduce((k, r) => k + r.changes.length, 0);
    localStorage.setItem(`${SEEN}_${me.role}`, String(n));
    window.dispatchEvent(new Event('entruvant-seen'));
  }, [me.role]);

  const line = useRef<HTMLDivElement>(null);
  // The gold line follows the reader down the page; each release's dot fills once it is reached.
  useEffect(() => {
    const el = line.current;
    if (!el) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const mid = window.innerHeight * 0.45;
      const box = el.getBoundingClientRect();
      el.style.setProperty('--fill', `${Math.max(0, Math.min(box.height, mid - box.top))}px`);
      el.querySelectorAll<HTMLElement>('.clog-r').forEach((a) => a.classList.toggle('on', a.querySelector('.clog-dot')!.getBoundingClientRect().top <= mid));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
    draw();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => { window.removeEventListener('scroll', ask); window.removeEventListener('resize', ask); cancelAnimationFrame(raf); };
  }, [releases.length]);

  return (
    <>
      <PageHead label="What’s new" title="What’s new in the portal">
        {staff ? 'Every change, newest first. Each line shows who sees it: families, partners and charities see only the lines marked for them, written for them.'
          : 'Changes to the portal that affect you, newest first.'}
      </PageHead>
      {releases.length === 0 && <p className="muted">Nothing new yet.</p>}
      <div className="clog" ref={line}>
        <i className="clog-line" aria-hidden="true" />
        {releases.map((r, i) => (
          <article key={r.date + r.title} className="clog-r">
            <header className="clog-when">
              {r.date === 'next' ? <time>In preview</time> : <time dateTime={r.date}>{fmtDate(r.date)}</time>}
              <span>Release {String(releases.length - i).padStart(2, '0')}</span>
              <i className="clog-dot" aria-hidden="true" />
            </header>
            <div className="clog-body">
              <h2>{titleFor(r, me.role)}</h2>
              {r.shot && (
                <figure className="clog-shot">
                  <div className="clog-mat"><img src={`${import.meta.env.BASE_URL}${r.shot.src}`} alt={r.shot.alt} loading="lazy" width={1600} height={1000} /></div>
                  {r.shot.caption && <figcaption>{r.shot.caption}</figcaption>}
                </figure>
              )}
              <ul>
                {[...r.changes].sort((a, b) => MINE.advisor.indexOf(a.audience) - MINE.advisor.indexOf(b.audience)).map((c, k) => (
                  <li key={k}>{staff && <span className={`clog-tag t-${c.audience}`}>{TAG[c.audience]}</span>}{c.text}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
