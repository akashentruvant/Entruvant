import { useEffect } from 'react';
import { useUser } from '../auth/AuthContext';
import { CHANGELOG, type Audience } from '../changelog';
import { PageHead } from '../ui/bits';
import { fmtDate } from '../ui/hooks';
import { StoryTabs } from '../ui/motion';
import type { Role } from '../data/types';

const MINE: Record<Role, Audience[]> = { advisor: ['family', 'partner', 'team'], family: ['family'], partner: ['partner'], charity: [] };
const TAG: Record<Audience, [string, string]> = { family: ['Families', 'p-next'], partner: ['Partners', 'p-later'], team: ['Team only', 'p-now'] };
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
      <StoryTabs label="Releases" items={releases.slice(0, 6).map((r, i) => ({
        id: String(i), name: r.title, sub: fmtDate(r.date), kicker: fmtDate(r.date),
        colour: ['#0C2C55', '#F2ECE2', '#1E5631', '#E0A845', '#123A6B', '#8E5C12'][i % 6], ink: [1, 3].includes(i % 6) ? 'dark' as const : 'light' as const,
        avatar: String(releases.length - i).padStart(2, '0'),
        body: (
          <>
            <h2>{r.title}</h2>
            <ul className="changes">
              {[...r.changes].sort((a, b) => MINE.advisor.indexOf(a.audience) - MINE.advisor.indexOf(b.audience)).map((c, k) => (
                <li key={k}>{staff && <span className={`pill ${TAG[c.audience][1]}`}>{TAG[c.audience][0]}</span>}<span>{c.text}</span></li>
              ))}
            </ul>
          </>
        ),
      }))} />
      {releases.slice(6).map((r, i) => (
        <section key={i} className="card">
          <p className="lbl">{fmtDate(r.date)}</p>
          <h2>{r.title}</h2>
          <ul className="changes">
            {r.changes.map((c, k) => <li key={k}>{staff && <span className={`pill ${TAG[c.audience][1]}`}>{TAG[c.audience][0]}</span>}<span>{c.text}</span></li>)}
          </ul>
        </section>
      ))}
    </>
  );
}
