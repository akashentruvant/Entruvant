import { useEffect } from 'react';
import { useUser } from '../auth/AuthContext';
import { CHANGELOG, type Audience } from '../changelog';
import { PageHead } from '../ui/bits';
import { fmtDate } from '../ui/hooks';
import type { Role } from '../data/types';

const MINE: Record<Role, Audience[]> = { advisor: ['family', 'partner', 'team'], family: ['family'], partner: ['partner'], charity: [] };
const TAG: Record<Audience, string> = { family: 'Families', partner: 'Partners', team: 'Team only' };
const SEEN = 'entruvant_seen_changes';

/** The releases, and the changes in them, that this person should see. */
export function visibleChanges(role: Role) {
  return CHANGELOG.map((r) => ({ ...r, changes: r.changes.filter((c) => MINE[role].includes(c.audience)) })).filter((r) => r.changes.length);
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

  return (
    <>
      <PageHead label="What’s new" title="What’s new in the portal">
        {staff ? 'Every change, newest first. Each line shows who sees it: families and partners see only the lines marked for them, written for them.'
          : 'Changes to the portal that affect you, newest first.'}
      </PageHead>
      {releases.length === 0 && <p className="muted">Nothing new yet.</p>}
      <div className="clog">
        {releases.map((r, i) => (
          <article key={r.date + r.title} className="clog-r">
            <header className="clog-when">
              <time dateTime={r.date}>{fmtDate(r.date)}</time>
              <span>Release {String(releases.length - i).padStart(2, '0')}</span>
            </header>
            <div className="clog-body">
              <h2>{r.title}</h2>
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
