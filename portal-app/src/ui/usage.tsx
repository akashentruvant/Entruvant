// Family usage: which parts of the portal each family member opens, and when.
// Only the section and the time are recorded, never what was typed or read (see migration 0015).
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../data';
import type { UsageArea, UsageEvent, User } from '../data/types';
import { Chart, Status } from './motion';

export const AREA_LABEL: Record<UsageArea, string> = {
  sign_in: 'Opened the portal', home: 'Home', tasks: 'Tasks', academy: 'Academy', answers: 'My answers', areas: 'Ten areas',
  giving: 'Giving', documents: 'Documents', messages: 'Messages', security: 'Security', updates: 'What’s new', roadmap: 'Roadmap',
};

const PATHS: [RegExp, UsageArea][] = [
  [/^\/family\/?$/, 'home'], [/^\/family\/tasks/, 'tasks'], [/^\/family\/academy/, 'academy'], [/^\/family\/questions/, 'answers'],
  [/^\/family\/areas/, 'areas'], [/^\/family\/giving/, 'giving'], [/^\/family\/documents/, 'documents'], [/^\/family\/messages/, 'messages'],
  [/^\/security/, 'security'], [/^\/updates/, 'updates'], [/^\/roadmap/, 'roadmap'],
];
export const areaFor = (path: string) => PATHS.find(([re]) => re.test(path))?.[1];

/** Records family members' use as they move round the portal. Does nothing for anyone else. */
export function useUsageLog(user: User) {
  const loc = useLocation();
  useEffect(() => {
    if (user.role !== 'family') return;
    const k = `usage_opened_${user.id}`;
    if (!sessionStorage.getItem(k)) { sessionStorage.setItem(k, '1'); api.logUsage('sign_in').catch(() => {}); }
  }, [user.id, user.role]);
  useEffect(() => {
    if (user.role !== 'family') return;
    const a = areaFor(loc.pathname);
    if (a) api.logUsage(a).catch(() => {});
  }, [loc.pathname, user.role]);
}

const DAY = 86400000;
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - Date.parse(iso)) / DAY);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 31 ? `${d} days ago` : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** Last time a person opened the portal, as a badge. */
export function LastActive({ events, invited }: { events: UsageEvent[]; invited?: boolean }) {
  if (invited) return <Status tone="amber">Invited, not joined</Status>;
  const last = events.find((e) => e.area === 'sign_in') ?? events[0];
  if (!last) return <Status tone="red">Never signed in</Status>;
  const d = Date.now() - Date.parse(last.at);
  if (d < DAY) return <Status tone="green">Active today</Status>;
  if (d < 7 * DAY) return <Status tone="green" pulse={false}>Active {ago(last.at)}</Status>;
  if (d < 14 * DAY) return <Status tone="amber" pulse={false}>Last active {ago(last.at)}</Status>;
  return <Status tone="red" pulse={false}>Last active {ago(last.at)}</Status>;
}

/** One family's use, per member: last active, visits and sections in the last 30 days, recent visits. */
export function FamilyUsage({ events, members }: { events: UsageEvent[]; members: User[] }) {
  const since = Date.now() - 30 * DAY;
  const people = members.filter((m) => m.role === 'family');
  return (
    <>
      {people.map((m) => {
        const mine = events.filter((e) => e.userId === m.id);
        const recent = mine.filter((e) => Date.parse(e.at) >= since);
        const visits = recent.filter((e) => e.area === 'sign_in').length;
        const counts = new Map<UsageArea, number>();
        for (const e of recent) if (e.area !== 'sign_in') counts.set(e.area, (counts.get(e.area) ?? 0) + 1);
        const top = [...counts].sort((a, b) => b[1] - a[1]);
        return (
          <section key={m.id} className="card">
            <div className="between" style={{ alignItems: 'center' }}>
              <div><p className="lbl">{m.relation ?? 'Family member'}</p><h3>{m.name}</h3></div>
              <LastActive events={mine} invited={m.status === 'invited'} />
            </div>
            {mine.length === 0 ? <p className="muted small">{m.status === 'invited' ? 'Has not accepted the invitation yet.' : 'Has not opened the portal yet.'}</p> : (
              <div className="grid2">
                <div>
                  <p className="small" style={{ marginTop: 0 }}><b>{visits}</b> visit{visits === 1 ? '' : 's'} in the last 30 days</p>
                  {top.length ? <Chart type="hbar" title={`${m.name}: sections opened in 30 days`} data={top.map(([a, n]) => ({ label: AREA_LABEL[a], value: n }))} />
                    : <p className="muted small">Nothing opened in the last 30 days.</p>}
                </div>
                <div>
                  <p className="lbl" style={{ marginBottom: 6 }}>Recent</p>
                  {mine.slice(0, 8).map((e) => (
                    <div key={e.id} className="row small" style={{ padding: '6px 0' }}>
                      <span style={{ flex: 1 }}>{AREA_LABEL[e.area]}</span>
                      <span className="muted">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </>
  );
}
