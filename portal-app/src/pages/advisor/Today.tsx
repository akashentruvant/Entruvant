import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { STAGES } from '../../content';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StagePill } from '../../ui/bits';
import { TEAM_ROLE, type TeamRole } from '../../data/types';
import { ago, myFamiliesWithMembers, threads } from './staff';

// The staff home page. Each role opens on its own view; every view is open to everyone.

const ROLES: TeamRole[] = ['delivery', 'sales', 'giving', 'ops'];
const DAY = 86400000;
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
const hello = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

export default function Today() {
  const me = useUser();
  const [role, setRole] = useState<TeamRole>(me.teamRole ?? 'delivery');
  return (
    <>
      <PageHead label={me.teamRole ? TEAM_ROLE[me.teamRole] : 'Advisor console'} title={`${hello()}, ${me.name.split(' ')[0]}`}>
        What needs your attention today.
      </PageHead>
      <div className="tabs wide" role="tablist" aria-label="View" style={{ marginBottom: 16 }}>
        {ROLES.map((r) => (
          <button key={r} role="tab" aria-selected={role === r} className={role === r ? 'on' : ''} onClick={() => setRole(r)}>
            {TEAM_ROLE[r]}{r === me.teamRole ? ' (you)' : ''}
          </button>
        ))}
      </div>
      {role === 'delivery' && <Delivery />}
      {role === 'sales' && <Sales />}
      {role === 'giving' && <Giving />}
      {role === 'ops' && <Ops />}
    </>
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
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16, marginBottom: 16 }}>{children}</div>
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
      <Panel title="Your families by stage" count={data.families.length} to="/advisor/families" toLabel="Families">
        <StageCounts stages={data.families.map((f) => f.stage)} />
      </Panel>
    </>
  );
}

function StageCounts({ stages }: { stages: string[] }) {
  if (!stages.length) return <Empty>No families yet.</Empty>;
  return (
    <div className="row" style={{ flexWrap: 'wrap', gap: 16 }}>
      {STAGES.map((s) => <span key={s.id}><b style={{ fontSize: 22 }}>{stages.filter((x) => x === s.id).length}</b> <span className="small muted">{s.name}</span></span>)}
    </div>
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
            p.stages.map((s) => {
              const n = p.deals.filter((d) => d.stageId === s.id).length;
              const max = Math.max(1, ...p.stages.map((x) => p.deals.filter((d) => d.stageId === x.id).length));
              return (
                <div key={s.id} className="row small" style={{ gap: 8, margin: '4px 0' }}>
                  <span style={{ width: 170 }}>{s.label}</span>
                  <span style={{ flex: 1, background: 'var(--sand, #F1EBE0)', borderRadius: 3, height: 10 }}>
                    <span style={{ display: 'block', width: `${(n / max) * 100}%`, background: 'var(--gold, #C08A2B)', height: 10, borderRadius: 3 }} />
                  </span>
                  <b style={{ width: 28, textAlign: 'right' }}>{n}</b>
                </div>
              );
            })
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
  const { data, error } = useLoad(() => api.myFamilies(), []);
  return (
    <Grid>
      <Panel title="Giving module">
        <p>The Giving module arrives with Release 1 (B2): each family’s Giving Strategy draft, their review and approval, the suggested split, and due diligence requests that come to you.</p>
        <p className="small muted">Until then, this view shows the families and where they are in the journey. Giving work starts at the Blueprint stage.</p>
      </Panel>
      <Panel title="Families by stage" to="/advisor/families" toLabel="Families">
        {!data ? <Loading error={error} /> : <StageCounts stages={data.map((f) => f.stage)} />}
      </Panel>
    </Grid>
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
              {team.data.map((m) => <Line key={m.id}><b>{m.name}</b><span className="small muted"> · {m.teamRole ? TEAM_ROLE[m.teamRole] : 'no role'} · {m.lastSignIn ? `signed in ${ago(m.lastSignIn)}` : 'never signed in'}</span></Line>)}
            </>
          )}
        </Panel>
        <Panel title="HubSpot sync" to="/advisor/hubspot" toLabel="Sync log">
          {!out.data ? <Loading error={out.error} /> : (
            <>
              <p className="small">{failed.length === 0 ? 'No failures.' : <b style={{ color: '#A33A2A' }}>{failed.length} failed to send.</b>} {pending.length} waiting for the next run (every 5 minutes).</p>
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
