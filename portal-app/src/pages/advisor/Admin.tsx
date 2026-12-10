import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import { useLoad, fmtDate, localDay } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Status } from '../../ui/motion';
import { STAGES } from '../../content';
import { TEAM_ROLE, type AdminAuditRow, type AdminFamily, type AdminOverview, type AdminPerson, type Stage, type TeamRole } from '../../data/types';
import { seen } from './Today';
import { BuildLogBody } from './BuildLog';
import { DateInput } from '../../ui/DateField';

type Tab = 'overview' | 'families' | 'people' | 'orgs' | 'log' | 'community' | 'build';
const TABS: [Tab, string][] = [['overview', 'Needs attention'], ['families', 'Families'], ['people', 'People'], ['orgs', 'Partners and charities'], ['log', 'Access log'], ['community', 'Community'], ['build', 'Build log']];

/** The admin console: Ops lead only. The database refuses anyone else, whatever this page shows. */
export default function Admin() {
  const me = useUser();
  const [tab, setTab] = useState<Tab>('overview');
  const [peopleFilter, setPeopleFilter] = useState<PeopleFilter>({});
  const goPeople = (f: PeopleFilter) => { setPeopleFilter(f); setTab('people'); };
  if (me.role !== 'advisor' || me.teamRole !== 'ops') {
    return (
      <>
        <PageHead label="Advisor console" title="Admin" />
        <section className="card"><p>The admin console is for the Ops lead. Ask Akash if you need something changed.</p></section>
      </>
    );
  }
  return (
    <>
      <PageHead label="Advisor console" title="Admin">
        Families, accounts, partners and charities, and the access log across the portal. Every change here is recorded.
      </PageHead>
      <div className="tabs wide scrollx" role="tablist">
        {TABS.map(([t, label]) => (
          <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview goPeople={goPeople} goTab={setTab} />}
      {tab === 'families' && <Families />}
      {tab === 'people' && <People key={JSON.stringify(peopleFilter)} start={peopleFilter} />}
      {tab === 'orgs' && <Orgs />}
      {tab === 'log' && <Log />}
      {tab === 'community' && <CommunitySwitch />}
      {tab === 'build' && <BuildLogBody />}
    </>
  );
}

function useAct(reload: () => void) {
  const [msg, setMsg] = useState('');
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setMsg('');
    try { await fn(); if (ok) setMsg(ok); reload(); } catch (e) { setMsg((e as Error).message); }
  };
  return { msg, act };
}

function Families() {
  const { data, error, reload } = useLoad(async () => {
    const [families, people] = await Promise.all([api.adminFamilies(), api.adminPeople()]);
    return { families, team: people.filter((p) => p.role === 'advisor' && p.status === 'active') };
  }, []);
  const { msg, act } = useAct(reload);
  if (!data) return <Loading error={error} />;
  const del = (f: AdminFamily) => {
    if (!window.confirm(`Delete ${f.name} and everything in it? This cannot be undone.`)) return;
    act(() => api.adminDeleteTestFamily(f.id), `${f.name} deleted.`);
  };
  return (
    <section className="card">
      <div className="between"><p className="lbl">{data.families.length} families</p><Link to="/advisor/families" className="small">Create a family</Link></div>
      <div className="scroll">
        <table className="grid">
          <thead><tr><th>Family</th><th>Stage</th><th>Advisor</th><th>Members</th><th>Last active</th><th>Partner</th><th /></tr></thead>
          <tbody>
            {data.families.map((f) => (
              <tr key={f.id}>
                <td><b>{f.name}</b>{f.isTest && <> <Status tone="grey">Test</Status></>}<br /><span className="small muted">Since {fmtDate(f.createdAt)}</span></td>
                <td>
                  <select aria-label={`Stage for ${f.name}`} value={f.stage} onChange={(e) => act(() => api.adminSetStage(f.id, e.target.value as Stage))}>
                    {STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </td>
                <td>
                  <select aria-label={`Advisor for ${f.name}`} value={f.advisorId} onChange={(e) => act(() => api.adminSetAdvisor(f.id, e.target.value))}>
                    {!data.team.some((t) => t.id === f.advisorId) && <option value={f.advisorId}>{f.advisorName ?? 'Unknown'}</option>}
                    {data.team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </td>
                <td>{f.activeMembers} of {f.members} joined</td>
                <td className="small">{seen(f.lastActive)}</td>
                <td className="small">{f.partnerName ?? <span className="muted">Direct</span>}</td>
                <td>{f.isTest && <button className="link danger" onClick={() => del(f)}>Delete</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Only test families (named “TEST …”) can be deleted here. A real family leaves through a deletion request, which you will find on their page.</p>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}

const ROLE_LABEL: Record<AdminPerson['role'], string> = { family: 'Family', advisor: 'Entruvant', partner: 'Partner', charity: 'Charity' };

type PeopleFilter = { kind?: AdminPerson['role'] | ''; status?: AdminPerson['status'] | ''; noTwoStep?: boolean };

function csvDownload(name: string, rows: (string | number | undefined)[][]) {
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

function People({ start }: { start: PeopleFilter }) {
  const me = useUser();
  const { data, error, reload } = useLoad(() => api.adminPeople(), []);
  const { msg, act } = useAct(reload);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<AdminPerson['role'] | ''>(start.kind ?? '');
  const [status, setStatus] = useState<AdminPerson['status'] | ''>(start.status ?? '');
  const [noTwoStep, setNoTwoStep] = useState(!!start.noTwoStep);
  if (!data) return <Loading error={error} />;
  const shown = data.filter((p) => (!kind || p.role === kind) && (!status || p.status === status) && (!noTwoStep || p.twoStep === false)
    && (!q || `${p.name} ${p.email} ${p.familyName ?? ''} ${p.partnerName ?? ''} ${p.charityName ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const deputy = data.find((p) => p.expensesDeputy);
  const toggle = (p: AdminPerson) => {
    const off = p.status !== 'disabled';
    if (off && !window.confirm(`Switch off ${p.name}'s account? They lose all access at once.`)) return;
    act(() => api.adminSetAccount(p.id, !off), off ? `${p.name} switched off.` : `${p.name} switched back on.`);
  };
  const setRole = (p: AdminPerson, r: TeamRole) => {
    const ok = r === 'ops'
      ? window.confirm(`Make ${p.name} an Ops lead? They will see this console, every expense claim with its amount, and the Ops desk instead of their own.`)
      : p.teamRole === 'ops' ? window.confirm(`Take away ${p.name}'s Ops role? They lose this console at once.`) : true;
    if (ok) act(() => api.adminSetTeamRole(p.id, r), `${p.name} is now ${TEAM_ROLE[r]}.`);
  };
  const setDeputy = (p: AdminPerson, on: boolean) => {
    if (on && !window.confirm(`Name ${p.name} as expenses deputy? They will review and pay the Ops lead's own claims, and see those amounts. Nothing else changes for them.`)) return;
    act(() => api.adminSetExpensesDeputy(p.id, on), on ? `${p.name} is the expenses deputy.` : `${p.name} is no longer the expenses deputy.`);
  };
  const csv = () => csvDownload(`accounts-${localDay(0)}.csv`, [
    ['Name', 'Email', 'Kind', 'Team role', 'Belongs to', 'Account', 'Two-step', 'Last sign-in', 'Last invited'],
    ...shown.map((p) => [p.name, p.email, ROLE_LABEL[p.role], p.teamRole ? TEAM_ROLE[p.teamRole] : '', p.familyName ?? p.partnerName ?? p.charityName ?? '',
      p.status === 'disabled' ? 'Switched off' : p.status, p.twoStep == null ? '' : p.twoStep ? 'Yes' : 'No', p.lastSignIn?.slice(0, 10), p.invitedAt?.slice(0, 10)]),
  ]);
  return (
    <section className="card ad-people">
      <div className="ad-tools">
        <input type="search" placeholder="Search names, emails, families" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search accounts" />
        <select value={kind} onChange={(e) => setKind(e.target.value as AdminPerson['role'] | '')} aria-label="Kind of account">
          <option value="">Everyone</option>
          {(Object.keys(ROLE_LABEL) as AdminPerson['role'][]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as AdminPerson['status'] | '')} aria-label="Account">
          <option value="">Any account</option><option value="active">Active</option><option value="invited">Invited</option><option value="disabled">Switched off</option>
        </select>
        <label className="ad-check"><input type="checkbox" checked={noTwoStep} onChange={(e) => setNoTwoStep(e.target.checked)} /> Without two-step</label>
        <span className="ad-count">{shown.length} of {data.length}</span>
        <button className="btn ghost" onClick={csv} disabled={!shown.length}>Download CSV</button>
      </div>
      <div className="scroll">
        <table className="grid ad-tbl">
          <thead><tr><th>Name</th><th>Kind and role</th><th>Belongs to</th><th>Account</th><th>Two-step</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><br /><span className="small muted">{p.email}</span></td>
                <td>
                  {p.role === 'advisor' && p.status !== 'disabled' ? (
                    <>
                      <select aria-label={`Team role for ${p.name}`} value={p.teamRole ?? ''} disabled={p.id === me.id && p.teamRole === 'ops'}
                        title={p.id === me.id && p.teamRole === 'ops' ? 'Another Ops lead can change your role' : undefined}
                        onChange={(e) => setRole(p, e.target.value as TeamRole)}>
                        {!p.teamRole && <option value="">No role</option>}
                        {(Object.keys(TEAM_ROLE) as TeamRole[]).map((r) => <option key={r} value={r}>{TEAM_ROLE[r]}</option>)}
                      </select>
                      {p.status === 'active' && p.id !== me.id && p.teamRole !== 'ops' && (
                        <label className="ad-check ad-dep"><input type="checkbox" checked={!!p.expensesDeputy} onChange={(e) => setDeputy(p, e.target.checked)} /> Expenses deputy</label>
                      )}
                    </>
                  ) : <>{ROLE_LABEL[p.role]}{p.teamRole && <span className="small muted"> · {TEAM_ROLE[p.teamRole]}</span>}</>}
                </td>
                <td className="small">{p.familyName ?? p.partnerName ?? p.charityName ?? (p.role === 'advisor' ? 'Entruvant' : '')}{p.relation && <span className="muted"> · {p.relation}</span>}</td>
                <td>
                  {p.status === 'active' ? <Status tone="green" pulse={false}>Active</Status> : p.status === 'invited' ? <Status tone="amber">Invited</Status> : <Status tone="red" pulse={false}>Switched off</Status>}
                  {p.status === 'invited' && p.invitedAt && <><br /><span className="small muted">Invited {fmtDate(p.invitedAt)}</span></>}
                </td>
                <td>{p.twoStep == null ? <span className="muted small">Not known</span> : p.twoStep ? <Status tone="green" pulse={false}>On</Status> : p.role === 'advisor' && p.status === 'active' ? <Status tone="red" pulse={false}>Off</Status> : <span className="small muted">Off</span>}</td>
                <td className="small">{seen(p.lastSignIn)}</td>
                <td>{p.id !== me.id && <button className={`link${p.status === 'disabled' ? '' : ' danger'}`} onClick={() => toggle(p)}>{p.status === 'disabled' ? 'Switch on' : 'Switch off'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">
        A team role chooses each person’s desk. Only Ops leads see this console and every expense amount. The expenses deputy{deputy ? ` (now ${deputy.name})` : ''} reviews and pays the Ops lead’s own claims, and sees no others. Nobody decides their own claim.
        Switching an account off stops all access at once and stops old invitation links working; nothing is deleted.
      </p>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}

function Orgs() {
  const { data, error, reload } = useLoad(() => api.adminOrgs(), []);
  const { msg, act } = useAct(reload);
  const [kind, setKind] = useState<'partner' | 'charity'>('partner');
  const [name, setName] = useState('');
  if (!data) return <Loading error={error} />;
  const rename = (k: 'partner' | 'charity', id: string, old: string) => {
    const n = window.prompt('New name', old);
    if (n && n.trim() !== old) act(() => api.adminSaveOrg(k, id, n), 'Renamed.');
  };
  return (
    <div className="grid2">
      {(['partner', 'charity'] as const).map((k) => (
        <section key={k} className="card">
          <p className="lbl">{k === 'partner' ? 'Partners' : 'Charities'}</p>
          {data.filter((o) => o.kind === k).map((o) => (
            <div key={o.id} className="row">
              <span style={{ flex: 1 }}><b>{o.name}</b><br /><span className="small muted">{o.people} {o.people === 1 ? 'person' : 'people'}{k === 'partner' ? ` · ${o.families} ${o.families === 1 ? 'family' : 'families'} introduced` : ''}</span></span>
              <button className="link" onClick={() => rename(k, o.id, o.name)}>Rename</button>
            </div>
          ))}
          {data.every((o) => o.kind !== k) && <p className="muted small">None yet.</p>}
        </section>
      ))}
      <section className="card">
        <p className="lbl">Add one</p>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); act(() => api.adminSaveOrg(kind, null, name), `${name} added.`).then(() => setName('')); }}>
          <label>Kind
            <select value={kind} onChange={(e) => setKind(e.target.value as 'partner' | 'charity')}>
              <option value="partner">Partner</option><option value="charity">Charity</option>
            </select>
          </label>
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required /></label>
          <button className="btn" type="submit">Add</button>
        </form>
        <p className="small muted">To give someone at a partner or charity an account, invite them from the partner’s or charity’s page once it exists; until then, ask Akash.</p>
        {msg && <p className="small" role="status">{msg}</p>}
      </section>
    </div>
  );
}

const ACTION: Record<string, string> = {
  signed_in: 'signed in', viewed_answers: 'viewed answers', viewed_document: 'viewed a document', uploaded_document: 'uploaded a document',
  published_document: 'published a document', invited_member: 'invited a member', changed_stage: 'changed the stage', submitted_assignment: 'submitted an assignment',
};

function Log() {
  const [from, setFrom] = useState(localDay(-30));
  const [to, setTo] = useState(localDay(0));
  const { data, error } = useLoad(() => api.adminAuditBetween(from, to), [from, to]);
  const [only, setOnly] = useState<'all' | 'admin' | 'reads' | 'signins'>('all');
  const [who, setWho] = useState('');
  const [fam, setFam] = useState('');
  const [q, setQ] = useState('');
  const people = useMemo(() => [...new Set((data ?? []).map((r) => r.actorName).filter(Boolean) as string[])].sort(), [data]);
  const families = useMemo(() => [...new Set((data ?? []).map((r) => r.familyName).filter(Boolean) as string[])].sort(), [data]);
  const what = (r: AdminAuditRow) => (r.source === 'admin' ? `${r.action}: ${r.target ?? ''}` : `${ACTION[r.action] ?? r.action.replace(/_/g, ' ')}${r.target ? `: ${r.target}` : ''}`);
  const shown = (data ?? []).filter((r) => (only === 'all' || (only === 'admin' ? r.source === 'admin' : only === 'signins' ? r.action === 'signed_in' : ['viewed_answers', 'viewed_document'].includes(r.action)))
    && (!who || r.actorName === who) && (!fam || r.familyName === fam) && (!q || `${what(r)} ${r.actorName ?? ''} ${r.familyName ?? ''}`.toLowerCase().includes(q.toLowerCase())));
  const csv = () => csvDownload(`access-log-${from}-to-${to}.csv`, [
    ['When', 'Who', 'Kind', 'What', 'Family'],
    ...shown.map((r) => [new Date(r.at).toISOString(), r.actorName ?? '', r.source === 'admin' ? 'Admin' : 'Access', what(r), r.familyName ?? '']),
  ]);
  return (
    <section className="card">
      <div className="ad-tools">
        <label className="ad-date"><span>From</span><DateInput value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></label>
        <label className="ad-date"><span>To</span><DateInput value={to} min={from} max={localDay(0)} onChange={(e) => e.target.value && setTo(e.target.value)} /></label>
        <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} aria-label="Show">
          <option value="all">Everything</option><option value="reads">Who read family information</option><option value="signins">Sign-ins</option><option value="admin">Admin changes</option>
        </select>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Who"><option value="">Anyone</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
        <select value={fam} onChange={(e) => setFam(e.target.value)} aria-label="Family"><option value="">Any family</option>{families.map((f) => <option key={f}>{f}</option>)}</select>
        <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the log" />
        <span className="ad-count">{data ? `${shown.length} of ${data.length}` : ''}</span>
        <button className="btn ghost" onClick={csv} disabled={!shown.length}>Download CSV</button>
      </div>
      {!data ? <Loading error={error} /> : (
        <div className="scroll">
          <table className="grid ad-tbl">
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Family</th></tr></thead>
            <tbody>
              {shown.slice(0, 500).map((r, i) => (
                <tr key={i}>
                  <td className="small">{new Date(r.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>{r.actorName ?? <span className="muted">Someone</span>}</td>
                  <td>{r.source === 'admin' ? <><Status tone="gold" pulse={false}>Admin</Status> {what(r)}</> : what(r)}</td>
                  <td className="small">{r.familyName ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted">{shown.length > 500 ? `Showing the newest 500 here; the download has all ${shown.length}. ` : ''}At most 5,000 entries per range. Families see their own part of this log on their Home page. Nobody can change or delete it.</p>
    </section>
  );
}

// ------------------------------------------------------------------ needs attention

const DAY = 86_400_000;
const daysSince = (iso?: string) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / DAY) : undefined);

function Overview({ goPeople, goTab }: { goPeople: (f: PeopleFilter) => void; goTab: (t: Tab) => void }) {
  const { data, error } = useLoad(() => api.adminOverview(), []);
  if (!data) return <Loading error={error} />;
  const items = attention(data, goPeople, goTab);
  return (
    <>
      <div className="ad-tiles">
        <Tile label="Ops leads" value={data.opsLeads} sub={data.deputy ? `Expenses deputy: ${data.deputy}` : 'No expenses deputy'} warn={!data.deputy && data.opsClaimsWaiting > 0} onClick={() => goPeople({ kind: 'advisor' })} />
        <Tile label="Invitations not taken up" value={data.invited.length} sub={`${data.invited.filter((i) => (daysSince(i.invitedAt) ?? 0) > 14).length} over two weeks old`} onClick={() => goPeople({ status: 'invited' })} />
        <Tile label="Deletion requests open" value={data.deletionRequests.length} sub="Answer within a month" warn={data.deletionRequests.length > 0} />
        <Tile label="Expenses" value={data.expensesWaiting} sub={`waiting · ${data.expensesToPay} to pay`} to="/advisor/expenses?tab=review" />
        <Tile label="Feedback to read" value={data.feedbackNew} sub="new" to="/advisor/feedback" />
      </div>
      <section className="card ad-attn">
        <h2>Needs you</h2>
        {items.length === 0 ? <p className="muted">Nothing needs you. Every member of staff has two-step, no deletion request is open and nothing is waiting.</p> : (
          <ul>{items.map((it, i) => (
            <li key={i} className={`ad-it ad-${it.tone}`}>
              <span className="ad-dot" aria-hidden="true" />
              <span className="ad-txt"><b>{it.title}</b>{it.detail && <small>{it.detail}</small>}</span>
              {it.action}
            </li>
          ))}</ul>
        )}
      </section>
      <p className="small muted">Names and counts only. What families wrote and every amount stay where they are.</p>
    </>
  );
}

function Tile({ label, value, sub, warn, to, onClick }: { label: string; value: number; sub: string; warn?: boolean; to?: string; onClick?: () => void }) {
  const body = <><small>{label}</small><b className={warn ? 'warn' : ''}>{value}</b><small>{sub}</small></>;
  if (to) return <Link className="bi-tile" to={to}>{body}</Link>;
  if (onClick) return <button className="bi-tile ad-tilebtn" onClick={onClick}>{body}</button>;
  return <div className="bi-tile">{body}</div>;
}

type Item = { tone: 'red' | 'amber' | 'grey'; title: string; detail?: string; action?: ReactNode };
function attention(d: AdminOverview, goPeople: (f: PeopleFilter) => void, goTab: (t: Tab) => void): Item[] {
  const out: Item[] = [];
  const names = (xs: { name: string }[], n = 4) => xs.slice(0, n).map((x) => x.name).join(', ') + (xs.length > n ? ` and ${xs.length - n} more` : '');
  if (d.staffWithoutTwoStep.length) out.push({ tone: 'red', title: `${d.staffWithoutTwoStep.length} of the team without two-step`, detail: `${names(d.staffWithoutTwoStep)}. The database gives staff no family information at all until it is on.`, action: <button className="link" onClick={() => goPeople({ kind: 'advisor', noTwoStep: true })}>See who</button> });
  for (const r of d.deletionRequests) {
    const n = daysSince(r.createdAt) ?? 0;
    out.push({ tone: n >= 21 ? 'red' : 'amber', title: `${r.requesterName} asked for ${r.scope === 'family' ? 'the whole family\u2019s' : 'their'} information to be deleted`, detail: `${r.familyName ?? 'No family'} · ${n === 0 ? 'today' : `${n} ${n === 1 ? 'day' : 'days'} ago`}. The law gives one month to answer.`, action: r.familyId ? <Link to={`/advisor/families/${r.familyId}`}>Open the family</Link> : undefined });
  }
  if (d.opsClaimsWaiting > 0 && !d.deputy) out.push({ tone: 'amber', title: `${d.opsClaimsWaiting} Ops ${d.opsClaimsWaiting === 1 ? 'claim' : 'claims'} that nobody can approve`, detail: 'Nobody decides their own claim. Name an expenses deputy to review and pay the Ops lead\u2019s claims, and nothing else.', action: <button className="link" onClick={() => goPeople({ kind: 'advisor', status: 'active' })}>Name a deputy</button> });
  if (d.opsLeads < 2) out.push({ tone: 'grey', title: 'Only one Ops lead', detail: 'If that account is lost or locked, nobody can run this console. Consider a second Ops lead, or keep the recovery steps somewhere safe.' });
  const stale = d.invited.filter((i) => (daysSince(i.invitedAt) ?? 99) > 14);
  if (stale.length) out.push({ tone: 'amber', title: `${stale.length} ${stale.length === 1 ? 'invitation' : 'invitations'} not taken up after two weeks`, detail: names(stale), action: <button className="link" onClick={() => goPeople({ status: 'invited' })}>See who</button> });
  if (d.familiesNobodyIn.length) out.push({ tone: 'amber', title: `${d.familiesNobodyIn.length} ${d.familiesNobodyIn.length === 1 ? 'family' : 'families'} with nobody signed in yet`, detail: names(d.familiesNobodyIn), action: <button className="link" onClick={() => goTab('families')}>Families</button> });
  if (d.expensesWaiting) out.push({ tone: 'grey', title: `${d.expensesWaiting} expense ${d.expensesWaiting === 1 ? 'claim' : 'claims'} waiting for review`, action: <Link to="/advisor/expenses?tab=review">Review</Link> });
  if (d.feedbackNew) out.push({ tone: 'grey', title: `${d.feedbackNew} new feedback to read`, action: <Link to="/advisor/feedback">Read</Link> });
  if (d.quietFamilyMembers) out.push({ tone: 'grey', title: `${d.quietFamilyMembers} family ${d.quietFamilyMembers === 1 ? 'member has' : 'members have'} not signed in for 90 days`, detail: 'Worth a word from their advisor.' });
  return out;
}

function CommunitySwitch() {
  const { data, error, reload } = useLoad(() => api.communityOpen(), []);
  const { msg, act } = useAct(reload);
  if (data == null) return <Loading error={error} />;
  return (
    <section className="card">
      <p className="lbl">Community</p>
      <p>{data ? <Status tone="green" pulse={false}>Open to families</Status> : <Status tone="grey">Closed to families</Status>}</p>
      <p>While it is closed, families see “The community opens soon” and nothing else. The team can always post and moderate, so you can prepare it first.</p>
      <p className="small muted">Before opening it: agree a moderation policy, name who checks the queue each day, and post a welcome. Every family post is held until one of the team approves it, and anything reported is hidden again at once.</p>
      <button className={data ? 'btn ghost' : 'btn'} onClick={() => {
        if (!data && !window.confirm('Open the community to every family?')) return;
        act(() => api.setCommunityOpen(!data), data ? 'The community is closed to families.' : 'The community is open to families.');
      }}>{data ? 'Close it to families' : 'Open it to families'}</button>
      <Link to="/advisor/community" className="small">Go to the community and its queue</Link>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}
