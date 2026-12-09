import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { PartnerDoc, PartnerDocKind, PartnerWorkspace } from '../../data/types';
import { useTeam } from '../../ui/team';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Agreement, CoBranded, DOC_KIND, Impact, JointPlan, PrintButton } from '../../ui/partner';

const isEditor = (r?: string) => r === 'ops' || r === 'sales';

/** Staff: every partnership. */
export function PartnersList() {
  const { data, error } = useLoad(() => api.staffPartners(), []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Partners" title="Partnerships">
        Each partner's opportunity, joint plan, impact, agreement outline and co-branded documents. Sales and Operations edit; everyone on the team can read.
      </PageHead>
      <section className="card">
        {data.length === 0 && <p className="muted">No partners yet. Add one in the admin console.</p>}
        {data.map((p) => (
          <div key={p.id} className="row">
            <span style={{ flex: 1 }}><Link to={`/advisor/partners/${p.id}`}><b>{p.name}</b></Link>
              <span className="muted small"> · {p.families} {p.families === 1 ? 'family' : 'families'} · {p.openItems} open in the plan{p.leadName ? ` · lead ${p.leadName}` : ''}</span></span>
          </div>
        ))}
      </section>
    </>
  );
}

type Tab = 'overview' | 'plan' | 'agreement' | 'documents';

export function PartnerConsole() {
  const { id = '' } = useParams();
  const me = useUser();
  const editor = isEditor(me.teamRole);
  const [q, setQ] = useSearchParams();
  const tab = (q.get('tab') as Tab) || 'overview';
  const { data, error, reload } = useLoad(async () => ({ w: await api.partnerWorkspace(id), impact: await api.partnerImpact(id) }), [id]);
  if (!data) return <Loading error={error} />;
  const tabs: [Tab, string][] = [['overview', 'Overview'], ['plan', 'Joint plan'], ['agreement', 'Agreement outline'], ['documents', 'Documents']];
  return (
    <>
      <Link to="/advisor/partners" className="small">← Partnerships</Link>
      <PageHead label="Partner" title={data.w.partnerName}>{data.w.leadName ? `Lead: ${data.w.leadName}` : 'No lead named yet.'}</PageHead>
      <div className="seg" role="tablist" style={{ marginBottom: 18 }}>
        {tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setQ({ tab: k })}>{l}</button>)}
      </div>
      {tab === 'overview' && (
        <div className="stack">
          <Opportunity w={data.w} editor={editor} onDone={reload} />
          <section className="card"><p className="lbl">Impact</p><Impact impact={data.impact} staff /></section>
        </div>
      )}
      {tab === 'plan' && <section className="card"><JointPlan pid={id} partnerName={data.w.partnerName} editor={editor} partner={false} /></section>}
      {tab === 'agreement' && <AgreementEdit w={data.w} editor={editor} onDone={reload} />}
      {tab === 'documents' && <Docs w={data.w} editor={editor} />}
    </>
  );
}

function Opportunity({ w, editor, onDone }: { w: PartnerWorkspace; editor: boolean; onDone: () => void }) {
  const me = useUser();
  const team = useTeam(me.id, true);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(w.opportunity);
  const [lead, setLead] = useState(w.leadId ?? '');
  const [err, setErr] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.savePartnerWorkspace(w.partnerId, text, w.agreement, lead || null); setEditing(false); onDone(); } catch (x) { setErr((x as Error).message); }
  }
  if (editing) return (
    <form className="card tv-form" onSubmit={save}>
      <label>The opportunity (the partner reads this)<textarea rows={6} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label>Entruvant lead<select value={lead} onChange={(e) => setLead(e.target.value)}><option value="">No one named</option>{team.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="qrow" style={{ justifyContent: 'flex-start' }}><button className="btn">Save</button><button type="button" className="link" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>
  );
  return (
    <section className="card pp-opp">
      <div className="between"><p className="lbl">The opportunity</p>{editor && <button className="link" onClick={() => setEditing(true)}>Edit</button>}</div>
      {w.opportunity ? <p className="pp-lead">{w.opportunity}</p> : <p className="muted">Not written yet.</p>}
    </section>
  );
}

function AgreementEdit({ w, editor, onDone }: { w: PartnerWorkspace; editor: boolean; onDone: () => void }) {
  const [rows, setRows] = useState(w.agreement.length ? w.agreement : [{ heading: '', text: '' }]);
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState('');
  const set = (i: number, k: 'heading' | 'text', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  async function save(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.savePartnerWorkspace(w.partnerId, w.opportunity, rows.filter((r) => r.heading.trim() || r.text.trim()), w.leadId ?? null); setEditing(false); onDone(); } catch (x) { setErr((x as Error).message); }
  }
  if (!editing) return (
    <section className="card">
      <div className="between"><p className="lbl">What the partner sees</p>{editor && <button className="link" onClick={() => setEditing(true)}>Edit</button>}</div>
      <Agreement w={w} />
    </section>
  );
  return (
    <form className="card tv-form" onSubmit={save}>
      <p className="muted small" style={{ margin: 0 }}>The main terms in plain words, up to twelve parts. The signed agreement stays outside the portal. No fees or amounts.</p>
      {rows.map((r, i) => (
        <div key={i} className="pp-arow">
          <input value={r.heading} maxLength={120} placeholder="Heading, e.g. Term" onChange={(e) => set(i, 'heading', e.target.value)} aria-label={`Heading ${i + 1}`} />
          <textarea rows={2} value={r.text} maxLength={1500} onChange={(e) => set(i, 'text', e.target.value)} aria-label={`Text ${i + 1}`} />
          <button type="button" className="link small" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      {rows.length < 12 && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setRows([...rows, { heading: '', text: '' }])}>Add a part</button>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="qrow" style={{ justifyContent: 'flex-start' }}><button className="btn">Save</button><button type="button" className="link" onClick={() => { setRows(w.agreement); setEditing(false); }}>Cancel</button></div>
    </form>
  );
}

function Docs({ w, editor }: { w: PartnerWorkspace; editor: boolean }) {
  const { data, error, reload } = useLoad(() => api.partnerDocs(w.partnerId), [w.partnerId]);
  const [open, setOpen] = useState<PartnerDoc | 'new' | null>(null);
  const [view, setView] = useState<PartnerDoc | null>(null);
  if (!data) return <Loading error={error} />;
  if (open) return <DocEdit pid={w.partnerId} doc={open === 'new' ? undefined : open} onDone={() => { setOpen(null); reload(); }} />;
  if (view) return (
    <div className="stack">
      <div className="between no-print"><button className="link" onClick={() => setView(null)}>← Documents</button><PrintButton /></div>
      <CoBranded doc={view} partnerName={w.partnerName} />
    </div>
  );
  return (
    <section className="card">
      {editor && <button className="btn" onClick={() => setOpen('new')}>Write a document</button>}
      {data.length === 0 && <p className="muted">No documents yet.</p>}
      {data.map((d) => (
        <div key={d.id} className="row">
          <span style={{ flex: 1 }}><button className="link" onClick={() => setView(d)}><b>{d.title}</b></button> <span className="muted small">{DOC_KIND[d.kind]} · {fmtDate(d.updatedAt)}</span>
            {!d.published && <span className="tv-pill" style={{ marginLeft: 8 }}>Draft, not shown to the partner</span>}</span>
          {editor && <button className="link" onClick={() => setOpen(d)}>Edit</button>}
        </div>
      ))}
    </section>
  );
}

function DocEdit({ pid, doc, onDone }: { pid: string; doc?: PartnerDoc; onDone: () => void }) {
  const [title, setTitle] = useState(doc?.title ?? '');
  const [kind, setKind] = useState<PartnerDocKind>(doc?.kind ?? 'invitation');
  const [body, setBody] = useState(doc?.body ?? '');
  const [err, setErr] = useState('');
  const save = async (published: boolean) => {
    setErr('');
    try { await api.savePartnerDoc(doc?.id ?? null, pid, title, kind, body, published); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="card tv-form" onSubmit={(e) => { e.preventDefault(); save(true); }}>
      <div className="tv-two">
        <label>Title<input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Kind<select value={kind} onChange={(e) => setKind(e.target.value as PartnerDocKind)}>{Object.entries(DOC_KIND).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <label>Text (a blank line starts a new paragraph)<textarea rows={14} maxLength={40000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="qrow" style={{ justifyContent: 'flex-start' }}>
        <button className="btn">Publish to the partner</button>
        <button type="button" className="btn ghost" onClick={() => save(false)}>Save as draft</button>
        {doc && <button type="button" className="link" onClick={async () => { if (confirm('Remove this document?')) { await api.deletePartnerDoc(doc.id); onDone(); } }}>Remove</button>}
        <button type="button" className="link" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}
