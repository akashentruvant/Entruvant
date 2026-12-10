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
import { DeskTiles, NextUp, daysSince, type NextItem } from './Desk';
import { SalesTimeReport } from './SalesTime';
import type { SalesReminders } from '../../data/types';
import { DD_STAGES } from '../../data/types';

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
    const [messages, tasks, docs, conns] = await Promise.all([
      api.allMessages(), api.allTasks(), Promise.all(ctx.families.map((f) => api.documents(f.id))), api.staffConnections().catch(() => []),
    ]);
    return { ...ctx, threads: threads(messages, ctx.families, ctx.membersOf), messages, tasks, drafts: docs.flat().filter((d) => d.status === 'draft'), conns };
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
  const now = new Date().toISOString(), weekEnd = new Date(Date.now() + 7 * DAY).toISOString();
  const toRecord = data.conns.filter((c) => c.status === 'scheduled' && c.startsAt < now);
  const coming = data.conns.filter((c) => c.status === 'scheduled' && c.startsAt >= now && c.startsAt <= weekEnd);
  const overdue = data.tasks.filter((t) => !t.done && t.due && t.due < iso(0));
  const when = (at: string) => `${new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${hhmm(at)}`;
  const next: NextItem[] = [
    ...toRecord.map((c) => ({ key: `r${c.id}`, kind: 'Record', tone: 'red' as const, rank: 0, at: c.startsAt, title: `${c.memberName}’s connection`, sub: `${c.familyName} · was ${when(c.startsAt)}`, to: `/advisor/families/${c.familyId}?tab=academy` })),
    ...waiting.map((t) => ({ key: `m${t.key}`, kind: 'Reply', tone: (daysSince(t.last.at) >= 2 ? 'red' : 'amber') as 'red' | 'amber', rank: 1, at: t.last.at, title: t.family.name, sub: `${t.from?.name.split(' ')[0] ?? 'They'} wrote ${ago(t.last.at)}${t.privateTo ? ' · private' : ''}`, to: `/advisor/families/${t.family.id}?tab=messages` })),
    ...overdue.map((t) => ({ key: `t${t.id}`, kind: 'Overdue', tone: 'amber' as const, rank: 2, at: t.due, title: t.title, sub: `${data.familyName(t.familyId) || 'Team task'} · due ${fmtDate(t.due)}`, to: t.familyId ? `/advisor/families/${t.familyId}?tab=tasks` : '/advisor/tasks' })),
    ...coming.filter((c) => c.startsAt.slice(0, 10) === iso(0)).map((c) => ({ key: `c${c.id}`, kind: 'Today', tone: 'blue' as const, rank: 3, at: c.startsAt, title: `${c.memberName}, ${hhmm(c.startsAt)}`, sub: `${c.familyName} · ${c.minutes} minutes${c.prepAt ? ' · prepared' : ' · not prepared yet'}`, to: `/advisor/families/${c.familyId}?tab=academy` })),
    ...data.drafts.filter((d) => d.createdAt < iso(-7)).map((d) => ({ key: `d${d.id}`, kind: 'Publish', tone: 'grey' as const, rank: 4, at: d.createdAt, title: d.title, sub: `${data.familyName(d.familyId)} · draft since ${fmtDate(d.createdAt)}`, to: `/advisor/families/${d.familyId}?tab=documents` })),
    ...quiet.map((f) => ({ key: `q${f.id}`, kind: 'Check in', tone: 'grey' as const, rank: 5, title: f.name, sub: lastHeard(f.id) ? `last heard ${ago(lastHeard(f.id)!)}` : 'not heard from yet', to: `/advisor/families/${f.id}?tab=messages` })),
  ];
  return (
    <>
      <DeskTiles tiles={[
        { n: waiting.length, label: 'waiting for a reply', sub: waiting.length ? `oldest ${ago(waiting.map((t) => t.last.at).sort()[0])}` : 'all answered', to: '/advisor/inbox', warn: waiting.some((t) => daysSince(t.last.at) >= 2) },
        { n: overdue.length, label: 'tasks overdue', sub: `${due.length - overdue.length} more due this week`, to: '/advisor/tasks', warn: overdue.length > 0 },
        { n: coming.length, label: 'connections this week', sub: toRecord.length ? `${toRecord.length} still to record` : 'none to record', warn: toRecord.length > 0 },
        { n: data.drafts.length, label: 'drafts to publish', sub: `${quiet.length} ${quiet.length === 1 ? 'family' : 'families'} quiet for 14 days` },
      ]} />
      <NextUp items={next} empty="Nothing waiting on you. Every reply sent, every connection recorded." />
      {coming.length > 0 && (
        <div className="dk-gap"><Panel title="Connections this week" count={coming.length} to="/advisor/academy" toLabel="Academy">
          {coming.map((c) => (
            <Line key={c.id}><span className="call"><b className="call-t dk-when">{when(c.startsAt)}</b><Link to={`/advisor/families/${c.familyId}?tab=academy`}>{c.memberName}</Link><span className="small muted">{c.familyName} · {c.minutes} min · {c.place || 'place to confirm'}</span>{c.prepAt ? <Status tone="green" pulse={false}>Prepared</Status> : <Status tone="grey" pulse={false}>Not prepared yet</Status>}</span></Line>
          ))}
        </Panel></div>
      )}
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
  const rem = useLoad(() => api.salesReminders(), []);
  const p = pipe.data, r = rem.data;
  const stale = p ? p.deals.filter((d) => d.updated < iso(-14) && !/closed|lost|won/i.test(p.stages.find((s) => s.id === d.stageId)?.label ?? '')) : [];
  const fresh = intros.data?.filter((i) => i.status === 'received') ?? [];
  const [err, setErr] = useState('');
  const contacted = async (id: string) => { setErr(''); try { await api.setIntroductionStatus(id, 'contacted'); intros.reload(); } catch (x) { setErr((x as Error).message); } };
  const open = p ? p.deals.filter((d) => !/closed|lost|won/i.test(p.stages.find((s) => s.id === d.stageId)?.label ?? '')) : [];
  const joined = intros.data?.filter((i) => i.status === 'joined' && i.createdAt >= iso(-90)).length ?? 0;
  const next: NextItem[] = [
    ...fresh.map((i) => ({ key: `i${i.id}`, kind: 'Contact', tone: (daysSince(i.createdAt) >= 3 ? 'red' : 'amber') as 'red' | 'amber', rank: 0, at: i.createdAt, title: i.familyName, sub: `${i.contactName} · introduced ${ago(i.createdAt)}`, to: '/advisor/introductions',
      action: <button className="btn secondary sm" onClick={() => contacted(i.id)}>Mark contacted</button> })),
    ...(p ? stale.map((d) => ({ key: `d${d.id}`, kind: 'Follow up', tone: 'amber' as const, rank: 1, at: d.updated, title: d.name, sub: `${p.stages.find((s) => s.id === d.stageId)?.label} · no update ${ago(d.updated)}`, to: `/advisor/hubspot/${d.id}` })) : []),
    ...reminderItems(r),
  ];
  return (
    <>
      <DeskTiles tiles={[
        { n: intros.data ? fresh.length : '…', label: 'introductions to contact', sub: fresh.length ? `oldest ${ago(fresh.map((i) => i.createdAt).sort()[0])}` : 'none waiting', to: '/advisor/introductions', warn: fresh.some((i) => daysSince(i.createdAt) >= 3) },
        { n: p ? open.length : '…', label: 'open deals', sub: p ? `${p.pipelines.find((x) => x.id === p.pipelineId)?.label ?? ''}` : undefined, to: '/advisor/hubspot' },
        { n: p ? stale.length : '…', label: 'not moved in 14 days', sub: 'in HubSpot', warn: stale.length > 0 },
        { n: intros.data ? joined : '…', label: 'joined from introductions', sub: 'last 90 days' },
      ]} />
      <NextUp items={next} empty="Every introduction contacted, every deal moving and no HubSpot task due." />
      {err && <p className="err" role="alert">{err}</p>}
      <ComingUp r={r} error={rem.error} />
      <CallsToday />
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
      <div className="dk-sec">
        <div className="hr-head"><h2>Time to convert</h2><Link className="small" to="/advisor/time">Log sales time</Link></div>
        <p className="muted small dk-sec-p">Your sales time by prospect. Choose the deal or introduction, and the step, when you log it.</p>
        <SalesTimeReport />
      </div>
    </>
  );
}

/** The local calendar day of a moment. */
const dayOfIso = (x: string) => { const d = new Date(x); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const weekday = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** HubSpot tasks that are overdue or due within a week, and key dates within a week, join Do next. The rest wait in Coming up. */
function reminderItems(r?: SalesReminders | null): NextItem[] {
  if (!r?.linked) return [];
  const today = localDay(), week = localDay(7);
  const day = (d?: string) => (d ? dayOfIso(d) : '');
  return [
    ...r.tasks.filter((t) => !t.due || day(t.due) <= week).map((t) => {
      const d = day(t.due), late = !!d && d < today, now = d === today;
      return { key: `h${t.id}`, kind: late ? 'Overdue' : now ? 'Due today' : 'HubSpot task', tone: (late ? 'red' : now ? 'amber' : 'blue') as 'red' | 'amber' | 'blue', rank: late ? 0 : now ? 1 : 2, at: t.due,
        title: t.title, sub: [t.contacts.join(', '), d && (late ? `due ${weekday(d)}` : now ? 'today' : weekday(d)), t.priority === 'HIGH' ? 'high priority' : ''].filter(Boolean).join(' · '), href: t.url };
    }),
    ...r.keyDates.filter((k) => k.on <= week).map((k) => ({ key: `k${k.id}`, kind: k.kind, tone: 'blue' as const, rank: 2, at: k.on,
      title: k.who, sub: k.on === today ? 'today' : weekday(k.on), href: k.url })),
  ];
}

function ComingUp({ r, error }: { r?: SalesReminders | null; error?: string | null }) {
  if (!r) return error ? <p className="muted small">HubSpot reminders could not be read just now.</p> : null;
  if (!r.linked) return <p className="muted small dk-note">Your portal email is not a HubSpot user, so HubSpot tasks and key dates cannot be matched to you.</p>;
  const week = localDay(7);
  const later = [
    ...r.tasks.filter((t) => t.due && dayOfIso(t.due) > week).map((t) => ({ id: `t${t.id}`, on: dayOfIso(t.due!), kind: 'Task', what: t.title, who: t.contacts.join(', '), url: t.url })),
    ...r.keyDates.filter((k) => k.on > week).map((k) => ({ id: `k${k.id}`, on: k.on, kind: k.kind, what: k.who, who: '', url: k.url })),
    ...r.meetings.map((m) => ({ id: `m${m.id}`, on: dayOfIso(m.start), kind: 'Meeting', what: m.title, who: new Date(m.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), url: m.url })),
  ].sort((a, b) => a.on.localeCompare(b.on));
  return (
    <section className="card dk-coming" aria-labelledby="dk-coming-h">
      <div className="hr-head"><h2 id="dk-coming-h">Coming up</h2><span className="muted small">From HubSpot, next 30 days</span></div>
      {later.length === 0 ? <p className="muted">Nothing else in the next 30 days.</p> : (
        <ul className="dk-cal">
          {later.map((x) => (
            <li key={x.id}>
              <span className="dk-date">{weekday(x.on)}</span>
              <span className={`dk-kind ${x.kind === 'Meeting' ? 'grey' : 'blue'}`}>{x.kind}</span>
              <a href={x.url} target="_blank" rel="noopener noreferrer"><b>{x.what}</b></a>
              {x.who && <span className="muted small">{x.who}</span>}
            </li>
          ))}
        </ul>
      )}
      {(!r.keyDatesOn || r.missing.length > 0) && (
        <p className="muted small">
          {!r.keyDatesOn && 'Birthdays and anniversaries are off until the Ops lead names the HubSpot fields that hold them. '}
          {r.missing.length > 0 && `HubSpot has not given the portal access to ${r.missing.join(', ')} yet.`}
        </p>
      )}
    </section>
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
  const fam = (id: string) => data.families.find((f) => f.id === id)?.name ?? 'A family';
  const open = data.dd.filter((r) => !['report_ready', 'withdrawn'].includes(r.stage));
  const latest = data.families.map((f) => ({ f, s: data.strategies[f.id]?.[0] }));
  const drafts = latest.filter((x) => x.s?.status === 'draft'), shared = latest.filter((x) => x.s?.status === 'shared'), none = latest.filter((x) => !x.s);
  const next: NextItem[] = [
    ...open.filter((r) => r.due && r.due < iso(0)).map((r) => ({ key: `o${r.id}`, kind: 'Overdue', tone: 'red' as const, rank: 0, at: r.due, title: r.organisation, sub: `${fam(r.familyId)} · due ${fmtDate(r.due)} · ${DD_STAGES.find((x) => x.id === r.stage)?.label}`, to: `/advisor/giving/${r.familyId}` })),
    ...open.filter((r) => r.stage === 'requested').map((r) => ({ key: `n${r.id}`, kind: r.timing === 'priority' ? 'Priority' : 'Start', tone: (r.timing === 'priority' ? 'red' : 'amber') as 'red' | 'amber', rank: r.timing === 'priority' ? 0 : 1, at: r.createdAt, title: r.organisation, sub: `${fam(r.familyId)} · asked ${ago(r.createdAt)}`, to: `/advisor/giving/${r.familyId}` })),
    ...open.filter((r) => r.due && r.due >= iso(0) && r.due <= iso(7) && r.stage !== 'requested').map((r) => ({ key: `w${r.id}`, kind: 'Due soon', tone: 'amber' as const, rank: 2, at: r.due, title: r.organisation, sub: `${fam(r.familyId)} · due ${fmtDate(r.due)}`, to: `/advisor/giving/${r.familyId}` })),
    ...shared.filter((x) => x.s!.sharedAt && x.s!.sharedAt < iso(-14)).map((x) => ({ key: `s${x.f.id}`, kind: 'Nudge', tone: 'blue' as const, rank: 3, at: x.s!.sharedAt, title: x.f.name, sub: `strategy shared ${ago(x.s!.sharedAt!)}, not yet agreed`, to: `/advisor/giving/${x.f.id}` })),
    ...drafts.filter((x) => x.s!.createdAt < iso(-14)).map((x) => ({ key: `r${x.f.id}`, kind: 'Finish', tone: 'grey' as const, rank: 4, at: x.s!.createdAt, title: x.f.name, sub: `draft since ${fmtDate(x.s!.createdAt)}`, to: `/advisor/giving/${x.f.id}` })),
    ...none.map((x) => ({ key: `z${x.f.id}`, kind: 'Begin', tone: 'grey' as const, rank: 5, title: x.f.name, sub: 'no giving strategy yet', to: `/advisor/giving/${x.f.id}` })),
  ];
  return (
    <>
      <DeskTiles tiles={[
        { n: open.length, label: 'due diligence open', sub: `${open.filter((r) => r.stage === 'requested').length} not started`, to: '/advisor/giving', warn: open.some((r) => r.due && r.due < iso(0)) },
        { n: drafts.length, label: 'strategies in draft', sub: `${none.length} ${none.length === 1 ? 'family' : 'families'} without one` },
        { n: shared.length, label: 'with the family', sub: 'shared, waiting to agree' },
        { n: latest.filter((x) => x.s?.status === 'final').length, label: 'agreed', sub: `of ${data.families.length} families` },
      ]} />
      <NextUp items={next} empty="No due diligence waiting and every strategy moving." />
      <GivingOverview {...data} />
    </>
  );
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
