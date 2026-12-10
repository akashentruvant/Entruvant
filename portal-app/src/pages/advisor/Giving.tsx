import { Status } from '../../ui/motion';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import {
  DD_STAGES, TEAM_ROLE,
  type DDFinding, type DDRequest, type DDStage, type Family, type GivingArea, type GivingStrategy, type User,
} from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead, StagePill } from '../../ui/bits';
import { Comments, DDCard, Reviews, STATUS_LABEL, StrategyView, strategyLine, total } from '../../ui/Giving';
import { DateInput } from '../../ui/DateField';

// B2 Giving, staff side. Lawrence (or whoever is the family's Giving advisor) and the
// family's own advisor work here. The database enforces who may do what.

/** /advisor/giving: every family whose giving I work on. */
export function GivingConsole() {
  const { data, error } = useLoad(async () => {
    const families = await api.givingFamilies();
    const [dd, strategies] = await Promise.all([
      api.ddRequests(),
      Promise.all(families.map((f) => api.givingStrategies(f.id).then((s) => [f.id, s] as const))),
    ]);
    return { families, dd, strategies: Object.fromEntries(strategies) };
  }, []);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Families" title="Giving Strategies and due diligence">
        Every family whose giving you work on: as their advisor, or as their Giving advisor.
      </PageHead>
      <GivingOverview {...data} />
    </>
  );
}

/** Also used on Today's Giving tab. */
export function GivingOverview({ families, dd, strategies }: { families: Family[]; dd: DDRequest[]; strategies: Record<string, GivingStrategy[]> }) {
  const open = dd.filter((r) => !['report_ready', 'withdrawn'].includes(r.stage));
  const fam = (id: string) => families.find((f) => f.id === id);
  return (
    <div className="stack">
      <section className="card">
        <p className="lbl" style={{ display: 'flex', justifyContent: 'space-between' }}><span>Open due diligence</span><span>{open.length}</span></p>
        {open.length === 0 ? <p className="muted small" style={{ margin: 0 }}>No open requests.</p> : (
          <div className="tbl">
            {open.sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')).map((r) => (
              <div key={r.id} className="row" style={{ padding: '8px 0', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 200 }}>
                  <Link to={`/advisor/giving/${r.familyId}`}><b>{r.organisation}</b></Link>
                  <span className="small muted"> · {fam(r.familyId)?.name ?? 'A family'}{r.timing === 'priority' && ' · Priority'}</span>
                </span>
                <Status tone={r.stage === 'requested' ? 'amber' : 'blue'}>{DD_STAGES.find((s) => s.id === r.stage)?.label}</Status>
                <span className="small muted nowrap">{r.due ? `Due ${fmtDate(r.due)}` : 'No due date'}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      <section className="card">
        <p className="lbl">Families</p>
        {families.length === 0 && <p className="muted small" style={{ margin: 0 }}>No families yet.</p>}
        <div className="tbl">
          {families.map((f) => {
            const s = strategies[f.id]?.[0];
            const ddOpen = open.filter((r) => r.familyId === f.id).length;
            return (
              <div key={f.id} className="row" style={{ padding: '8px 0', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 200 }}><Link to={`/advisor/giving/${f.id}`}><b>{f.name}</b></Link></span>
                <StagePill stage={f.stage} />
                <Status tone={!s ? 'grey' : s.status === 'final' ? 'green' : s.status === 'shared' ? 'amber' : 'blue'} pulse={!!s && s.status !== 'final'}>
                  {s ? `${STATUS_LABEL[s.status]}${s.status !== 'final' ? ` (v${s.version})` : ''}` : 'No strategy yet'}
                </Status>
                <span className="small muted nowrap" style={{ width: 120, textAlign: 'right' }}>{ddOpen ? `${ddOpen} open request${ddOpen > 1 ? 's' : ''}` : ''}</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** /advisor/giving/:id: one family's giving, for staff who are not its advisor (and for those who are). */
export function GivingFamily() {
  const { id = '' } = useParams();
  const { data, error } = useLoad(() => api.family(id), [id]);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead crumbs={[{ to: '/advisor/giving', label: 'Giving' }, { label: data.name }]} title={data.name} />
      <GivingWorkspace familyId={id} />
    </>
  );
}

/** The whole Giving workspace for one family. */
export default function GivingWorkspace({ familyId }: { familyId: string }) {
  const me = useUser();
  const [pick, setPick] = useState<string | null>(null);
  const { data, error, reload } = useLoad(async () => {
    const family = await api.family(familyId);
    const [members, strategies, dd, team] = await Promise.all([
      api.familyMembers(familyId), api.givingStrategies(familyId), api.ddRequests(familyId),
      family.advisorId === me.id ? api.team() : Promise.resolve([]),
    ]);
    const giver = family.givingAdvisorId ? await api.userName(family.givingAdvisorId).catch(() => 'Someone on the team') : undefined;
    return { family, members, strategies, dd, team, giver };
  }, [familyId]);
  const [err, setErr] = useState('');

  if (!data) return <Loading error={error} />;
  const { family, members, strategies, dd, team, giver } = data;
  const s = strategies.find((x) => x.id === pick) ?? strategies[0];
  const hasDraft = strategies.some((x) => x.status === 'draft');
  const name = (uid: string) => members.find((m) => m.id === uid)?.name ?? 'A family member';

  async function run(f: () => Promise<unknown>) {
    setErr('');
    try {
      await f();
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <p className="lbl">Giving advisor</p>
            {family.advisorId === me.id ? (
              <select value={family.givingAdvisorId ?? ''} style={{ maxWidth: 320, marginTop: 6 }} aria-label="Giving advisor"
                onChange={(e) => run(() => api.setGivingAdvisor(familyId, e.target.value || null))}>
                <option value="">Nobody: only you</option>
                {team.filter((t) => t.status === 'active').map((t) => (
                  <option key={t.id} value={t.id}>{t.name}{t.teamRole ? ` (${TEAM_ROLE[t.teamRole]})` : ''}</option>
                ))}
              </select>
            ) : <p style={{ margin: '4px 0 0' }}>{giver ?? 'Nobody yet'}</p>}
          </div>
          <p className="small muted" style={{ margin: 0, maxWidth: 420 }}>
            The Giving advisor sees this family’s Giving Strategy and due diligence, and the members’ names. Nothing else: not their answers, documents, tasks or messages.
          </p>
        </div>
      </section>
      <p className="err" role="alert">{err}</p>

      {strategies.length > 1 && (
        <div className="tabs wide" role="tablist" aria-label="Versions">
          {strategies.map((x) => (
            <button key={x.id} role="tab" aria-selected={x.id === s?.id} className={x.id === s?.id ? 'on' : ''} onClick={() => setPick(x.id)}>
              Version {x.version} · {STATUS_LABEL[x.status]}
            </button>
          ))}
        </div>
      )}

      {!s && (
        <section className="card">
          <p className="lbl">Giving Strategy</p>
          <p style={{ margin: 0 }}>No strategy yet. Start the first draft after the family’s Giving Discovery. The family sees nothing until you share it.</p>
          <button className="btn" style={{ alignSelf: 'flex-start' }}
            onClick={() => run(() => api.saveGivingStrategy({ familyId, title: `${family.name} Giving Strategy`, purpose: '', principles: '' }))}>
            Start the first draft
          </button>
        </section>
      )}

      {s?.status === 'draft' && <DraftEditor key={s.id} s={s} onChanged={reload} onError={setErr} />}

      {s && s.status !== 'draft' && (
        <>
          <section className="card">
            <div className="between" style={{ flexWrap: 'wrap', gap: 12 }}>
              <div>
                <p className="lbl">{strategyLine(s)}</p>
                <h2>{s.title}</h2>
                <p className="small muted" style={{ margin: 0 }}>
                  {s.status === 'shared' ? 'The family can read it, comment, suggest a different split and say whether they are happy with it. It cannot be edited: start a new draft to change it.'
                    : 'The agreed strategy. Start a new draft when the family reviews it, for example at The Mantle.'}
                </p>
              </div>
              <div className="inl" style={{ flexWrap: 'wrap' }}>
                {s.status === 'shared' && (
                  <button className="btn" onClick={() => confirm('Make this version final? The family will see it as their agreed Giving Strategy.') && run(() => api.finaliseGivingStrategy(s.id))}>
                    Make final
                  </button>
                )}
                {!hasDraft && (
                  <button className="btn secondary" onClick={() => run(async () => setPick(await api.newGivingDraft(s.id)))}>Start draft {Math.max(...strategies.map((x) => x.version)) + 1}</button>
                )}
              </div>
            </div>
          </section>
          <p className="small" style={{ margin: 0 }}><Link to={`/print/strategy/${s.familyId}/${s.id}`}>Print or save as PDF</Link></p>
          <StrategyView s={s} />
          <ReviewsAndComments s={s} members={members} />
        </>
      )}

      <div className="phead" style={{ marginTop: 16 }}>
        <p className="lbl">Due diligence</p>
        <h2>Requests from the family</h2>
      </div>
      {dd.length === 0 && <p className="muted">No requests yet. Family members ask from their Giving page.</p>}
      {dd.map((r) => <DDManage key={r.id} r={r} who={name(r.requestedBy)} advisor={giver} onSaved={reload} />)}
    </div>
  );
}

function ReviewsAndComments({ s, members }: { s: GivingStrategy; members: User[] }) {
  const { data, error, reload } = useLoad(async () => {
    const [reviews, comments] = await Promise.all([api.givingReviews(s.id), api.givingComments(s.id)]);
    return { reviews, comments };
  }, [s.id]);
  if (!data) return <Loading error={error} />;
  return (
    <div className="grid2">
      <section className="card">
        <p className="lbl">Comments</p>
        <Comments s={s} comments={data.comments} onAdded={reload} />
      </section>
      <section className="card">
        <p className="lbl">Family review</p>
        <Reviews members={members} reviews={data.reviews} />
      </section>
    </div>
  );
}

function DraftEditor({ s, onChanged, onError }: { s: GivingStrategy; onChanged: () => void; onError: (m: string) => void }) {
  const [words, setWords] = useState({ title: s.title, purpose: s.purpose, principles: s.principles });
  const [saved, setSaved] = useState('');
  const [newArea, setNewArea] = useState('');
  const [preview, setPreview] = useState(false);
  const sum = total(s.areas);
  const dirty = words.title !== s.title || words.purpose !== s.purpose || words.principles !== s.principles;

  async function run(f: () => Promise<unknown>, ok?: string) {
    onError('');
    setSaved('');
    try {
      await f();
      if (ok) setSaved(ok);
      onChanged();
    } catch (x) {
      onError((x as Error).message);
    }
  }

  function saveWords(e: FormEvent) {
    e.preventDefault();
    run(() => api.saveGivingStrategy({ id: s.id, familyId: s.familyId, ...words }), 'Saved.');
  }

  function addArea(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await api.saveGivingArea({ strategyId: s.id, name: newArea, position: s.areas.length + 1 });
      setNewArea('');
    });
  }

  function share() {
    if (dirty) return onError('Save your changes to the words first.');
    if (!confirm(`Share draft ${s.version} with the family? They will see it, and can comment and review it. It cannot be edited once shared: you would start a new draft.`)) return;
    run(() => api.shareGivingStrategy(s.id));
  }

  return (
    <>
      <section className="card">
        <div className="between" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div>
            <p className="lbl">{strategyLine(s)}</p>
            <h2>{s.title}</h2>
            <p className="small muted" style={{ margin: 0 }}>Only Entruvant can see a draft. Comments are not used on drafts, so nothing you write here is shown to the family by accident.</p>
          </div>
          <div className="inl" style={{ flexWrap: 'wrap' }}>
            <button className="btn secondary" onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview as the family'}</button>
            <button className="btn" onClick={share} disabled={sum !== 100 || !s.areas.length}
              title={sum !== 100 ? `The split adds up to ${sum}%. It must add up to 100% before sharing.` : undefined}>
              Share with the family
            </button>
          </div>
        </div>
        <p className={sum === 100 ? 'small muted' : 'small err'} style={{ margin: 0 }}>
          Split: {sum}% of 100%{sum !== 100 && ' — the split must add up to 100% before you can share.'}
        </p>
        {saved && <p className="ok">{saved}</p>}
      </section>

      {preview ? <StrategyView s={{ ...s, ...words }} /> : (
        <>
          <form className="card" onSubmit={saveWords}>
            <p className="lbl">The words</p>
            <label>Title<input value={words.title} onChange={(e) => setWords({ ...words, title: e.target.value })} maxLength={200} /></label>
            <label>Purpose, in the family’s words<textarea rows={3} value={words.purpose} onChange={(e) => setWords({ ...words, purpose: e.target.value })} maxLength={2000} /></label>
            <label>
              How we give
              <span className="small muted" style={{ fontWeight: 400 }}>One principle per line, as “Title: what it means”. For example: Together: Big decisions are made as a family, once a year.</span>
              <textarea rows={5} value={words.principles} onChange={(e) => setWords({ ...words, principles: e.target.value })} maxLength={4000} />
            </label>
            <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={!dirty}>Save the words</button>
          </form>

          <section className="card">
            <p className="lbl">Focus areas</p>
            {s.areas.map((a) => <AreaEditor key={a.id} a={a} onSaved={(f) => run(f, 'Saved.')} />)}
            <form className="inl" onSubmit={addArea}>
              <input value={newArea} onChange={(e) => setNewArea(e.target.value)} placeholder="New focus area, for example Education access" maxLength={120} aria-label="New focus area" />
              <button className="btn secondary nowrap" disabled={!newArea.trim()}>Add focus area</button>
            </form>
          </section>
        </>
      )}
    </>
  );
}

function AreaEditor({ a, onSaved }: { a: GivingArea; onSaved: (f: () => Promise<unknown>) => void }) {
  const [f, setF] = useState(a);
  const set = (p: Partial<GivingArea>) => setF({ ...f, ...p });
  const dirty = (Object.keys(a) as (keyof GivingArea)[]).some((k) => a[k] !== f[k]);
  return (
    <form className="gedit" onSubmit={(e) => { e.preventDefault(); onSaved(() => api.saveGivingArea(f)); }}>
      <div className="gcols">
        <label>Name<input value={f.name} onChange={(e) => set({ name: e.target.value })} maxLength={120} /></label>
        <label>Share of giving (%)<input type="number" min={0} max={100} value={f.percent} onChange={(e) => set({ percent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} /></label>
        <label>Champions<input value={f.champions} onChange={(e) => set({ champions: e.target.value })} placeholder="Margaret, Grace" maxLength={300} /></label>
      </div>
      <label>Why this area<textarea rows={2} value={f.description} onChange={(e) => set({ description: e.target.value })} maxLength={2000} /></label>
      <div className="gcols">
        <label>
          Organisations
          <span className="small muted" style={{ fontWeight: 400 }}>One per line: Name · where · what they do</span>
          <textarea rows={3} value={f.organisations} onChange={(e) => set({ organisations: e.target.value })} maxLength={2000} />
        </label>
        <label>
          What success looks like
          <span className="small muted" style={{ fontWeight: 400 }}>One measure per line</span>
          <textarea rows={3} value={f.success} onChange={(e) => set({ success: e.target.value })} maxLength={2000} />
        </label>
      </div>
      <label>Next step<input value={f.nextStep} onChange={(e) => set({ nextStep: e.target.value })} maxLength={1000} /></label>
      <div className="inl">
        <button className="btn" disabled={!dirty}>Save {a.name}</button>
        <button type="button" className="link small danger" onClick={() => confirm(`Remove ${a.name} from this draft?`) && onSaved(() => api.deleteGivingArea(a.id))}>Remove</button>
      </div>
    </form>
  );
}

const RATINGS: [DDFinding['rating'] | '', string][] = [['', 'Not yet'], ['strong', 'Strong'], ['questions', 'Some questions'], ['concerns', 'Concerns']];

function DDManage({ r, who, advisor, onSaved }: { r: DDRequest; who: string; advisor?: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<DDStage>(r.stage);
  const [due, setDue] = useState(r.due ?? '');
  const [view, setView] = useState(r.view);
  const [findings, setFindings] = useState<Record<string, { rating: DDFinding['rating'] | ''; note: string }>>(
    Object.fromEntries(r.areas.map((a) => {
      const f = r.findings.find((x) => x.area === a);
      return [a, { rating: f?.rating ?? '', note: f?.note ?? '' }];
    })),
  );
  const [err, setErr] = useState('');

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    const list: DDFinding[] = Object.entries(findings).filter(([, f]) => f.rating).map(([area, f]) => ({ area, rating: f.rating as DDFinding['rating'], note: f.note.trim() }));
    try {
      await api.updateDueDiligence(r.id, { stage, due, view: view.trim(), findings: list });
      setOpen(false);
      onSaved();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <DDCard r={r} who={`${who}${r.shareWith === 'me' ? ' (only they see it)' : ''}`} advisor={advisor} actions={
      !open ? <button className="btn secondary" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Update</button> : (
        <form className="gedit" onSubmit={save}>
          <div className="gcols">
            <label>Stage
              <select value={stage} onChange={(e) => setStage(e.target.value as DDStage)}>
                {DD_STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                <option value="withdrawn">Withdrawn</option>
              </select>
            </label>
            <label>{stage === 'report_ready' ? 'Delivered on' : 'Due'}<DateInput value={due} onChange={(e) => setDue(e.target.value)} /></label>
          </div>
          <p className="lbl">Findings</p>
          {r.areas.map((a) => (
            <div key={a} className="gcols" style={{ gridTemplateColumns: 'minmax(160px, 220px) 1fr' }}>
              <label>{a}
                <select value={findings[a].rating} onChange={(e) => setFindings({ ...findings, [a]: { ...findings[a], rating: e.target.value as DDFinding['rating'] } })}>
                  {RATINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label>Note<input value={findings[a].note} onChange={(e) => setFindings({ ...findings, [a]: { ...findings[a], note: e.target.value } })} maxLength={600} /></label>
            </div>
          ))}
          <label>Your view<textarea rows={2} value={view} onChange={(e) => setView(e.target.value)} maxLength={4000} placeholder="Recommended, with…" /></label>
          <p className="small muted" style={{ margin: 0 }}>The family sees findings and your view as soon as you save. Write them for the family.</p>
          <p className="err" role="alert">{err}</p>
          <div className="inl">
            <button className="btn">Save</button>
            <button type="button" className="link small" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )
    } />
  );
}
