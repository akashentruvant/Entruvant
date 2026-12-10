import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { STAGES } from '../../content';
import { localDay, fmtDate, useLoad } from '../../ui/hooks';
import { Loading, StagePill } from '../../ui/bits';
import { TEAM_ROLE, type TeamRole } from '../../data/types';
import { ago, myFamiliesWithMembers, threads } from './staff';
import { GivingOverview } from './Giving';
import { Chart, Status } from '../../ui/motion';
import type { Call, Family, User } from '../../data/types';
import { AREA_LABEL, LastActive } from '../../ui/usage';

// Each role's desk for today. Opens on your own role; every view is open to everyone. Shown on This week (the staff home).

const ROLES: TeamRole[] = ['delivery', 'sales', 'giving', 'ops'];
const DAY = 86400000;
const iso = (offsetDays: number) => localDay(offsetDays);

/** Today's desk for each role, shown on This week under the headline numbers. */
export function TodayDesk() {
  const me = useUser();
  const [role, setRole] = useState<TeamRole>(me.teamRole ?? 'delivery');
  // Name the person behind each view, so it is clear whose desk each tab is.
  const team = useLoad(() => api.team(), []);
  const holder = (r: TeamRole) => (r === me.teamRole ? 'you' : team.data?.filter((m) => m.teamRole === r).map((m) => m.name.split(' ')[0]).join(', '));
  return (
    <section className="db-today" aria-labelledby="db-today-h">
      <h2 id="db-today-h" className="db-h">Today</h2>
      <div className="tabs wide" role="tablist" aria-label="Whose desk" style={{ marginBottom: 16 }}>
        {ROLES.map((r) => (
          <button key={r} role="tab" aria-selected={role === r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>
            {TEAM_ROLE[r]}{holder(r) ? <span className="tab-who"> · {holder(r)}</span> : null}
          </button>
        ))}
      </div>
      {role === 'delivery' && <Delivery />}
      {role === 'sales' && <Sales />}
      {role === 'giving' && <Giving />}
      {role === 'ops' && <Ops />}
    </section>
  );
}

function Panel({ title, count, children, to, toLabel }: { title: string; count?: number; children: ReactNode; to?: string; toLabel?: string }) {
  return (
    <section className="card" style={{ margin: 0 }}>
      <p className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{title}</span>{count !== undefined && <span>{count}</span>}</p>
      {children}
      {to && <p className="small" style={{ marginTop: 8 }}><Link to={to}>{toLabel ?? 'See all'} →</Link></p>}
    </section>
  );
}
const Grid = ({ children }: { children: ReactNode }) => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: 16, marginBottom: 16 }}>{children}</div>
);
const Line = ({ children }: { children: ReactNode }) => <div style={{ borderTop: '1px solid var(--line, #E3DBCD)', padding: '8px 0' }}>{children}</div>;
const Empty = ({ children }: { children: ReactNode }) => <p className="small muted">{children}</p>;

function Delivery() {
  const { data, error } = useLoad(async () => {
    const ctx = await myFamiliesWithMembers();
    const [messages, tasks, docs] = await Promise.all([
      api.allMessages(), api.allTasks(), Promise.all(ctx.families.map((f) => api.documents(f.id))),
    ]);
    return { ...ctx, threads: threads(messages, ctx.families, ctx.membersOf), messages, tasks, drafts: docs.flat().filter((d) => d.status === 'draft') };
  }, []);
  if (!data) return <Loading error={error} />;
  const waiting = data.threads.filter((t) => t.waiting);
  const due = data.tasks.filter((t) => !t.done && t.due && t.due <= iso(7)).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''));
  // Quiet: nothing from the family (a message or a finished task) for 14 days, and with us for longer than that.
  const lastHeard = (fid: string) => {
    const people = new Set(data.membersOf(fid).filter((m) => m.role === 'family').map((m) => m.id));
    const times = [
      ...data.messages.filter((m) => m.familyId === fid && people.has(m.fromUserId)).map((m) => m.at),
      ...data.tasks.filter((t) => t.familyId === fid && t.doneAt).map((t) => t.doneAt!),
    ].sort();
    return times.pop();
  };
  const quiet = data.families.filter((f) => f.createdAt < iso(-14) && (lastHeard(f.id) ?? '') < iso(-14));
  return (
    <>
      <CallsToday />
      <Grid>
        <Panel title="Waiting for your reply" count={waiting.length} to="/advisor/inbox" toLabel="Inbox">
          {waiting.length === 0 && <Empty>Nobody is waiting on you.</Empty>}
          {waiting.slice(0, 5).map((t) => (
            <Line key={t.key}>
              <Link to={`/advisor/families/${t.family.id}?tab=messages`}><b>{t.family.name}</b></Link>
              <span className="small muted"> · {t.from?.name} · {ago(t.last.at)}</span>
              <p className="small" style={{ margin: '2px 0 0' }}>{t.last.body.slice(0, 110)}{t.last.body.length > 110 ? '…' : ''}</p>
            </Line>
          ))}
        </Panel>
        <Panel title="Overdue or due this week" count={due.length} to="/advisor/tasks" toLabel="All tasks">
          {due.length === 0 && <Empty>Nothing due this week.</Empty>}
          {due.slice(0, 6).map((t) => (
            <Line key={t.id}>
              <b>{t.title}</b>
              <span className="small" style={t.due! < iso(0) ? { color: '#A33A2A', fontWeight: 600 } : { color: 'var(--mute)' }}> · {t.due! < iso(0) ? 'overdue, ' : ''}{fmtDate(t.due)}</span>
              <p className="small muted" style={{ margin: 0 }}>{data.familyName(t.familyId)}</p>
            </Line>
          ))}
        </Panel>
      </Grid>
      <Grid>
        <Panel title="Drafts not yet published" count={data.drafts.length}>
          {data.drafts.length === 0 && <Empty>No drafts waiting.</Empty>}
          {data.drafts.map((d) => (
            <Line key={d.id}><Link to={`/advisor/families/${d.familyId}?tab=documents`}><b>{d.title}</b></Link><span className="small muted"> · {data.familyName(d.familyId)} · started {fmtDate(d.createdAt)}</span></Line>
          ))}
        </Panel>
        <Panel title="Gone quiet (14 days)" count={quiet.length}>
          {quiet.length === 0 && <Empty>Every family has been active in the last two weeks.</Empty>}
          {quiet.map((f) => {
            const last = lastHeard(f.id);
            return <Line key={f.id}><Link to={`/advisor/families/${f.id}`}><b>{f.name}</b></Link> <StagePill stage={f.stage} /><span className="small muted"> · {last ? `last heard ${ago(last)}` : 'not heard from yet'}</span></Line>;
          })}
        </Panel>
      </Grid>
      <PortalUse families={data.families} membersOf={data.membersOf} />
      <Panel title="Your families by stage" count={data.families.length} to="/advisor/families" toLabel="Families">
        <StageCounts stages={data.families.map((f) => f.stage)} />
      </Panel>
    </>
  );
}

function StageCounts({ stages }: { stages: string[] }) {
  if (!stages.length) return <Empty>No families yet.</Empty>;
  return <Chart type="bar" title="Families by stage" data={STAGES.map((s) => ({ label: s.name.replace(/^Stage \d+: /, ''), value: stages.filter((x) => x === s.id).length }))} height={200} />;
}

/** Who in each of your families is using the portal, and what they open most. */
function PortalUse({ families, membersOf }: { families: Family[]; membersOf: (id: string) => User[] }) {
  const { data, error } = useLoad(async () => Object.fromEntries(await Promise.all(families.map(async (f) => [f.id, await api.usage(f.id)] as const))), [families.map((f) => f.id).join()]);
  return (
    <Panel title="How your families use the portal (30 days)">
      {!data ? <Loading error={error} /> : families.length === 0 ? <Empty>No families yet.</Empty> : families.map((f) => {
        const ev = data[f.id] ?? [];
        const recent = ev.filter((e) => Date.parse(e.at) > Date.now() - 30 * DAY);
        const counts = new Map<string, number>();
        for (const e of recent) if (e.area !== 'sign_in') counts.set(e.area, (counts.get(e.area) ?? 0) + 1);
        const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a]) => AREA_LABEL[a as keyof typeof AREA_LABEL]);
        const people = membersOf(f.id).filter((m) => m.role === 'family');
        return (
          <Line key={f.id}>
            <span className="call">
              <Link to={`/advisor/families/${f.id}?tab=usage`}><b>{f.name}</b></Link>
              <span className="small muted">{recent.filter((e) => e.area === 'sign_in').length} visits{top.length ? ` · mostly ${top.join(', ')}` : ''}</span>
            </span>
            <span className="call" style={{ marginTop: 6 }}>
              {people.map((m) => <span key={m.id} className="call" style={{ gap: 6 }}><span className="small">{m.name.split(' ')[0]}</span><LastActive events={ev.filter((e) => e.userId === m.id)} invited={m.status === 'invited'} /></span>)}
            </span>
          </Line>
        );
      })}
    </Panel>
  );
}

const SALES = 'Heath Stone';
/** Last online, from the last sign-in: green today, amber this week, grey before that. */
export function seen(at?: string) {
  if (!at) return <Status tone="grey">Never signed in</Status>;
  const d = Date.now() - Date.parse(at);
  if (d < DAY) return <Status tone="green">Online today</Status>;
  return <Status tone={d < 7 * DAY ? 'amber' : 'grey'} pulse={false}>Last online {ago(at)}</Status>;
}
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Calls booked in HubSpot today, Heath's first. Everyone on the team sees them. */
function CallsToday() {
  const day = new Date(); day.setHours(0, 0, 0, 0);
  const from = day.toISOString(), to = new Date(day.getTime() + DAY).toISOString();
  const { data, error } = useLoad(() => api.calls(from, to), [from]);
  const now = Date.now();
  const heath = data?.calls.filter((c) => c.owner === SALES) ?? [];
  const others = data?.calls.filter((c) => c.owner !== SALES) ?? [];
  const synced = data?.calendarsSynced.includes(SALES);
  const state = (c: Call) => {
    const s = Date.parse(c.start), e = c.end ? Date.parse(c.end) : s + 30 * 60000;
    if (/cancel|no.?show/i.test(c.outcome ?? '')) return <Status tone="red" pulse={false}>{c.outcome}</Status>;
    if (now >= s && now < e) return <Status tone="green">On a call now</Status>;
    if (now < s) return <Status tone="blue">{s - now < 3600000 ? `In ${Math.max(1, Math.round((s - now) / 60000))} min` : 'Booked'}</Status>;
    return <Status tone="grey">Done</Status>;
  };
  const row = (c: Call) => (
    <Line key={c.id}>
      <span className="call">
        <b className="call-t">{hhmm(c.start)}</b>
        <a href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a>
        {state(c)}
      </span>
    </Line>
  );
  return (
    <Grid>
      <Panel title="Heath’s calls today" count={data ? heath.length : undefined} to="/advisor/hubspot" toLabel="Pipeline">
        {!data ? <Loading error={error} /> : (
          <>
            {heath.length === 0 && <Empty>{synced ? 'No calls booked today.' : 'No calls in HubSpot today.'}</Empty>}
            {heath.map(row)}
            {!synced && (
              <p className="hint small" style={{ margin: '8px 0 0' }}>
                Heath’s Google Calendar is not connected to HubSpot yet, so only calls booked or logged in HubSpot show here.
                Heath connects it in HubSpot: Profile and preferences › Calendar › Connect calendar.
              </p>
            )}
          </>
        )}
      </Panel>
      <Panel title="Everyone else’s calls today" count={data ? others.length : undefined}>
        {!data ? <Loading error={error} /> : others.length === 0 ? <Empty>No other calls in HubSpot today.</Empty> : others.map((c) => (
          <div key={c.id}>{row(c)}<p className="small muted" style={{ margin: '-6px 0 4px' }}>{c.owner}</p></div>
        ))}
      </Panel>
    </Grid>
  );
}

function Sales() {
  const pipe = useLoad(() => api.pipeline(), []);
  const intros = useLoad(() => api.allIntroductions(), []);
  const p = pipe.data;
  const stale = p ? p.deals.filter((d) => d.updated < iso(-14) && !/closed|lost|won/i.test(p.stages.find((s) => s.id === d.stageId)?.label ?? '')) : [];
  const fresh = intros.data?.filter((i) => i.status === 'received') ?? [];
  return (
    <>
      <Grid>
        <Panel title={p ? `Pipeline · ${p.pipelines.find((x) => x.id === p.pipelineId)?.label ?? ''}` : 'Pipeline'} count={p?.deals.length} to="/advisor/hubspot" toLabel="Open the pipeline">
          {!p ? <Loading error={pipe.error} /> : (
            <Chart type="hbar" title="Deals by stage" data={p.stages.map((s) => ({ label: s.label, value: p.deals.filter((d) => d.stageId === s.id).length }))} />
          )}
        </Panel>
        <Panel title="New partner introductions" count={fresh.length} to="/advisor/introductions" toLabel="Introductions">
          {!intros.data ? <Loading error={intros.error} /> : fresh.length === 0 ? <Empty>No new introductions.</Empty> : fresh.map((i) => (
            <Line key={i.id}><b>{i.familyName}</b><span className="small muted"> · {i.contactName} · {fmtDate(i.createdAt)}</span>{i.note && <p className="small" style={{ margin: '2px 0 0' }}>{i.note}</p>}</Line>
          ))}
        </Panel>
      </Grid>
      <Panel title="Deals with no update in 14 days" count={p ? stale.length : undefined}>
        {!p ? null : stale.length === 0 ? <Empty>Every open deal has moved in the last two weeks.</Empty> : stale.slice(0, 12).map((d) => (
          <Line key={d.id}>
            <Link to={`/advisor/hubspot/${d.id}`}><b>{d.name}</b></Link>
            <span className="small muted"> · {p.stages.find((s) => s.id === d.stageId)?.label} · updated {ago(d.updated)}</span>
          </Line>
        ))}
        {p && stale.length > 12 && <p className="small muted">and {stale.length - 12} more.</p>}
      </Panel>
    </>
  );
}

function Giving() {
  const { data, error } = useLoad(async () => {
    const families = await api.givingFamilies();
    const [dd, strategies] = await Promise.all([
      api.ddRequests(),
      Promise.all(families.map((f) => api.givingStrategies(f.id).then((s) => [f.id, s] as const))),
    ]);
    return { families, dd, strategies: Object.fromEntries(strategies) };
  }, []);
  if (!data) return <Loading error={error} />;
  return <GivingOverview {...data} />;
}

function Ops() {
  const team = useLoad(() => api.team(), []);
  const out = useLoad(() => api.outbox(), []);
  const del = useLoad(() => api.deletionRequests(), []);
  const noCode = team.data?.filter((m) => !m.twoStep) ?? [];
  const failed = out.data?.filter((e) => e.status === 'failed') ?? [];
  const pending = out.data?.filter((e) => e.status === 'pending') ?? [];
  const lastSent = out.data?.find((e) => e.status === 'sent');
  const open = del.data?.filter((r) => r.status === 'open') ?? [];
  return (
    <>
      <Grid>
        <Panel title="Team security" to="/advisor/team" toLabel="Team">
          {!team.data ? <Loading error={team.error} /> : (
            <>
              {noCode.length === 0 ? <p className="small">Everyone has two-step on.</p> : (
                <p className="small"><b style={{ color: '#A33A2A' }}>{noCode.length} without two-step:</b> {noCode.map((m) => m.name).join(', ')}. They cannot see family information until they turn it on.</p>
              )}
              {team.data.map((m) => <Line key={m.id}><span className="call"><b>{m.name}</b><span className="small muted">{m.teamRole ? TEAM_ROLE[m.teamRole] : 'no role'}</span>{seen(m.lastSignIn)}{m.twoStep ? <Status tone="green" pulse={false}>Two-step on</Status> : <Status tone="red">Two-step off</Status>}</span></Line>)}
            </>
          )}
        </Panel>
        <Panel title="HubSpot sync" to="/advisor/hubspot" toLabel="Sync log">
          {!out.data ? <Loading error={out.error} /> : (
            <>
              <p className="small call">{failed.length === 0 ? <Status tone="green">Syncing</Status> : <Status tone="red">{failed.length} failed</Status>}{pending.length > 0 && <Status tone="amber">{pending.length} waiting</Status>}<span className="muted">Runs every 5 minutes.</span></p>
              <p className="small muted">{lastSent ? `Last sent ${ago(lastSent.at)}.` : 'Nothing sent yet.'}</p>
            </>
          )}
        </Panel>
      </Grid>
      <Grid>
        <Panel title="Open deletion requests" count={open.length} to="/advisor/families" toLabel="Families">
          {!del.data ? <Loading error={del.error} /> : open.length === 0 ? <Empty>None open.</Empty> : open.map((r) => (
            <Line key={r.id}><b>{r.requesterName}</b><span className="small muted"> · {r.scope === 'family' ? 'whole family' : 'their own information'} · {ago(r.createdAt)}</span></Line>
          ))}
        </Panel>
        <Panel title="Not built yet">
          <p className="small">Alerts on unusual access (one person opening many families, bulk downloads) are part of the security work TechVision will do (E4). Backups need Supabase Pro before the first real family (E5).</p>
        </Panel>
      </Grid>
    </>
  );
}
