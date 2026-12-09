import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Status } from '../../ui/motion';
import { STAGES } from '../../content';
import { TEAM_ROLE, type AdminFamily, type AdminPerson, type Stage } from '../../data/types';
import { seen } from './Today';
import { BuildLogBody } from './BuildLog';

type Tab = 'families' | 'people' | 'orgs' | 'log' | 'community' | 'build';
const TABS: [Tab, string][] = [['families', 'Families'], ['people', 'People'], ['orgs', 'Partners and charities'], ['log', 'Access log'], ['community', 'Community'], ['build', 'Build log']];

/** The admin console: Ops lead only. The database refuses anyone else, whatever this page shows. */
export default function Admin() {
  const me = useUser();
  const [tab, setTab] = useState<Tab>('families');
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
      {tab === 'families' && <Families />}
      {tab === 'people' && <People />}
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

function People() {
  const me = useUser();
  const { data, error, reload } = useLoad(() => api.adminPeople(), []);
  const { msg, act } = useAct(reload);
  const [q, setQ] = useState('');
  if (!data) return <Loading error={error} />;
  const shown = data.filter((p) => !q || `${p.name} ${p.email} ${p.familyName ?? ''} ${p.partnerName ?? ''} ${p.charityName ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const toggle = (p: AdminPerson) => {
    const off = p.status !== 'disabled';
    if (off && !window.confirm(`Switch off ${p.name}'s account? They lose all access at once.`)) return;
    act(() => api.adminSetAccount(p.id, !off), off ? `${p.name} switched off.` : `${p.name} switched back on.`);
  };
  return (
    <section className="card">
      <div className="between">
        <p className="lbl">{data.length} accounts</p>
        <input type="search" placeholder="Search names, emails, families" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 280 }} aria-label="Search accounts" />
      </div>
      <div className="scroll">
        <table className="grid">
          <thead><tr><th>Name</th><th>Kind</th><th>Belongs to</th><th>Account</th><th>Last sign-in</th><th /></tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><br /><span className="small muted">{p.email}</span></td>
                <td>{ROLE_LABEL[p.role]}{p.teamRole && <span className="small muted"> · {TEAM_ROLE[p.teamRole]}</span>}</td>
                <td className="small">{p.familyName ?? p.partnerName ?? p.charityName ?? (p.role === 'advisor' ? 'Entruvant' : '')}{p.relation && <span className="muted"> · {p.relation}</span>}</td>
                <td>{p.status === 'active' ? <Status tone="green" pulse={false}>Active</Status> : p.status === 'invited' ? <Status tone="amber">Invited</Status> : <Status tone="red" pulse={false}>Switched off</Status>}</td>
                <td className="small">{seen(p.lastSignIn)}</td>
                <td>{p.id !== me.id && <button className={`link${p.status === 'disabled' ? '' : ' danger'}`} onClick={() => toggle(p)}>{p.status === 'disabled' ? 'Switch on' : 'Switch off'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Switching an account off stops all access at once and stops old invitation links working. Nothing is deleted; switch it back on at any time.</p>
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
  const { data, error } = useLoad(() => api.adminAudit(), []);
  const [only, setOnly] = useState<'all' | 'admin' | 'reads'>('all');
  if (!data) return <Loading error={error} />;
  const shown = data.filter((r) => only === 'all' || (only === 'admin' ? r.source === 'admin' : ['viewed_answers', 'viewed_document'].includes(r.action)));
  return (
    <section className="card">
      <div className="between">
        <p className="lbl">Newest first · last {data.length}</p>
        <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} style={{ maxWidth: 240 }} aria-label="Show">
          <option value="all">Everything</option><option value="reads">Who read family information</option><option value="admin">Admin changes</option>
        </select>
      </div>
      <div className="scroll">
        <table className="grid">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Family</th></tr></thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                <td className="small">{new Date(r.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                <td>{r.actorName ?? <span className="muted">Someone</span>}</td>
                <td>{r.source === 'admin' ? <><Status tone="gold" pulse={false}>Admin</Status> {r.action}: {r.target}</> : <>{ACTION[r.action] ?? r.action}{r.target ? `: ${r.target}` : ''}</>}</td>
                <td className="small">{r.familyName ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Families see their own part of this log on their Home page. Nobody can change or delete it.</p>
    </section>
  );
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
