import { Chart, Status } from './motion';
import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../data';
import {
  DD_AREAS, DD_STAGES,
  type DDFinding, type DDNew, type DDRequest, type GivingArea, type GivingComment, type GivingReview, type GivingStrategy, type User,
} from '../data/types';
import { fmtDate } from './hooks';

// B2 Giving: pieces shared by the family page and the staff workspace.
// The split is in percentages only. No amounts are ever entered or stored.

export const AREA_COLOURS = ['#0C2C55', '#C8871F', '#6E8FAE', '#5E7D5A', '#8A2A1B', '#7A6A9A', '#3F7F86', '#B5651D'];
export const colour = (i: number) => AREA_COLOURS[i % AREA_COLOURS.length];
export const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
export const total = (areas: { percent: number }[]) => areas.reduce((n, a) => n + a.percent, 0);

export const STATUS_LABEL: Record<GivingStrategy['status'], string> = { draft: 'Draft, not shared', shared: 'Shared for review', final: 'Final' };

/** "Draft 2 · Shared 1 December" and similar. */
export function strategyLine(s: GivingStrategy) {
  if (s.status === 'final') return `Final · Agreed ${fmtDate(s.finalisedAt)}`;
  if (s.status === 'shared') return `Draft ${s.version} · Shared ${fmtDate(s.sharedAt)}`;
  return `Draft ${s.version} · Not shared yet`;
}

export function Donut({ areas, split }: { areas: GivingArea[]; split?: Record<string, number> }) {
  const pct = (a: GivingArea) => split?.[a.id] ?? a.percent;
  const sum = areas.reduce((n, a) => n + pct(a), 0);
  const data = areas.map((a, i) => ({ label: a.name, value: pct(a), colour: colour(i) }));
  if (sum < 100) data.push({ label: 'Not yet given a place', value: 100 - sum, colour: '#F2ECE2' });
  return <Chart type="donut" title="Giving split" data={data} suffix="%" centre={`${sum}%`} centreLabel="of family giving" />;
}

/** The strategy as the family reads it: purpose, principles, split and focus areas. */
/** compact: the page already shows the purpose and the split above (family Giving), so show only the rest. */
export function StrategyView({ s, split, compact }: { s: GivingStrategy; split?: Record<string, number>; compact?: boolean }) {
  const principles = lines(s.principles).map((p) => {
    const k = p.indexOf(':');
    return k > 0 ? [p.slice(0, k).trim(), p.slice(k + 1).trim()] : ['', p];
  });
  if (compact) return (
    <>
      {principles.length > 0 && (
        <section className="card">
          <p className="lbl">How we give</p>
          <ol className="gprin gprin-row">
            {principles.map(([t, d], i) => <li key={i}>{t && <b>{t}</b>}<span>{d}</span></li>)}
          </ol>
        </section>
      )}
      {s.areas.map((a, i) => <AreaCard key={a.id} a={a} i={i} />)}
    </>
  );
  return (
    <>
      <div className="grid2">
        <section className="card">
          <p className="lbl">Our purpose, in our words</p>
          {s.purpose ? <p className="gquote">“{s.purpose}”</p> : <p className="muted">Not written yet.</p>}
          {principles.length > 0 && (
            <>
              <p className="lbl" style={{ marginTop: 8 }}>How we give</p>
              <ol className="gprin">
                {principles.map(([t, d], i) => <li key={i}>{t && <b>{t}</b>}<span>{d}</span></li>)}
              </ol>
            </>
          )}
        </section>
        <section className="card">
          <p className="lbl">Where it goes</p>
          {s.areas.length ? <Donut areas={s.areas} split={split} /> : <p className="muted">No focus areas yet.</p>}
          <p className="small muted" style={{ margin: 0 }}>Shares of the family’s giving, in percentages. Amounts stay between you and Entruvant, outside the portal.</p>
        </section>
      </div>
      {s.areas.map((a, i) => <AreaCard key={a.id} a={a} i={i} />)}
    </>
  );
}

function AreaCard({ a, i }: { a: GivingArea; i: number }) {
  const orgs = lines(a.organisations).map((o) => o.split('·').map((x) => x.trim()));
  const success = lines(a.success);
  return (
    <section className="card garea" style={{ borderLeftColor: colour(i) }}>
      <div className="between">
        <div>
          <p className="lbl">Focus area {i + 1}{a.champions && ` · Champions: ${a.champions}`}</p>
          <h2>{a.name}</h2>
        </div>
        <b className="gpct" style={{ color: colour(i) }}>{a.percent}%</b>
      </div>
      {a.description && <p style={{ margin: 0 }}>{a.description}</p>}
      <div className="gcols">
        {orgs.length > 0 && (
          <div>
            <p className="lbl">Organisations</p>
            {orgs.map(([n, where, what], k) => (
              <p key={k} style={{ margin: '6px 0 0' }}><b>{n}</b>{where && <span className="muted"> · {where}</span>}{what && <><br /><span className="small">{what}</span></>}</p>
            ))}
          </div>
        )}
        {success.length > 0 && (
          <div>
            <p className="lbl">What success looks like</p>
            <ul className="gtick">{success.map((m, k) => <li key={k}>{m}</li>)}</ul>
          </div>
        )}
      </div>
      {a.nextStep && <p className="hint" style={{ margin: 0 }}><b>Next step:</b> {a.nextStep}</p>}
    </section>
  );
}

/** Who has reviewed a shared draft. */
export function Reviews({ members, reviews }: { members: User[]; reviews: GivingReview[] }) {
  const active = members.filter((m) => m.status === 'active');
  return (
    <div className="tbl">
      {active.map((m) => {
        const r = reviews.find((x) => x.userId === m.id);
        return (
          <div key={m.id} className="row" style={{ padding: '8px 0' }}>
            <span style={{ flex: 1 }}>{m.name}</span>
            {r ? (r.decision === 'agreed' ? <Status tone="green" pulse={false}>Agreed</Status> : <Status tone="amber">Asked for changes</Status>)
              : <Status tone="grey">Not yet</Status>}
          </div>
        );
      })}
      {active.length === 0 && <p className="muted small">No family members have joined yet.</p>}
    </div>
  );
}

/** Comments on a strategy, each perhaps with a suggested split. */
export function Comments({ s, comments, onAdded }: { s: GivingStrategy; comments: GivingComment[]; onAdded: () => void }) {
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  const name = (id: string) => s.areas.find((a) => a.id === id)?.name ?? 'A former focus area';
  async function post(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api.addGivingComment(s.id, body);
      setBody('');
      onAdded();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      {comments.length === 0 && <p className="muted small" style={{ margin: 0 }}>No comments yet.</p>}
      {comments.map((c) => (
        <div key={c.id} className="gcomment">
          <p className="small" style={{ margin: 0 }}><b>{c.authorName}</b> <span className="muted">· {fmtDate(c.at)}</span></p>
          <p style={{ margin: '2px 0 0', whiteSpace: 'pre-wrap' }}>{c.body}</p>
          {c.split && (
            <p className="small muted" style={{ margin: '4px 0 0' }}>
              Suggested split: {Object.entries(c.split).map(([k, v]) => `${name(k)} ${v}%`).join(' · ')}
            </p>
          )}
        </div>
      ))}
      <form onSubmit={post} className="stack" style={{ gap: 8 }}>
        <label>Add a comment<textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} /></label>
        <p className="err" role="alert">{err}</p>
        <button className="btn secondary" style={{ alignSelf: 'flex-start' }} disabled={!body.trim()}>Post comment</button>
      </form>
    </div>
  );
}

/** Sliders to suggest a different split; posts a comment carrying it. */
export function SuggestSplit({ s, onPosted }: { s: GivingStrategy; onPosted: () => void }) {
  const start = Object.fromEntries(s.areas.map((a) => [a.id, a.percent]));
  const [split, setSplit] = useState<Record<string, number>>(start);
  const [why, setWhy] = useState('');
  const [err, setErr] = useState('');
  const sum = total(Object.values(split).map((percent) => ({ percent })));
  const changed = s.areas.some((a) => split[a.id] !== a.percent);
  async function post(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (sum !== 100) return setErr(`Your split adds up to ${sum} percent. Make it 100 before you send it.`);
    try {
      await api.addGivingComment(s.id, why.trim() || 'I would suggest a different split.', split);
      setWhy('');
      onPosted();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <details className="card gsuggest">
      <summary><b>Suggest a different split</b> <span className="muted small">Your suggestion is posted as a comment for the family and Entruvant.</span></summary>
      <div className="grid2" style={{ marginTop: 12 }}>
        <form onSubmit={post} className="stack" style={{ gap: 10 }}>
          {s.areas.map((a) => (
            <label key={a.id}>
              <span className="between"><span>{a.name}</span><b>{split[a.id]}%</b></span>
              <input type="range" min={0} max={100} step={5} value={split[a.id]} aria-label={`${a.name} share`}
                onChange={(e) => setSplit({ ...split, [a.id]: Number(e.target.value) })} />
            </label>
          ))}
          <p className={sum === 100 ? 'small muted' : 'small err'} style={{ margin: 0 }}>Total: {sum}%{sum !== 100 && ' (must be 100)'}</p>
          <label>Why (optional)<textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} maxLength={4000} /></label>
          <p className="err" role="alert">{err}</p>
          <div className="inl">
            <button className="btn" disabled={!changed || sum !== 100}>Send suggestion</button>
            <button type="button" className="link" onClick={() => setSplit(start)}>Reset</button>
          </div>
        </form>
        <Donut areas={s.areas} split={split} />
      </div>
    </details>
  );
}

const RATING: Record<DDFinding['rating'], [string, string]> = {
  strong: ['Strong', 'p-done'], questions: ['Some questions', 'p-next'], concerns: ['Concerns', 'p-warn'],
};

/** One due diligence request, with its stage track, findings and Lawrence's view. */
export function DDCard({ r, who, advisor, actions }: { r: DDRequest; who?: string; advisor?: string; actions?: ReactNode }) {
  const at = DD_STAGES.findIndex((s) => s.id === r.stage);
  const withdrawn = r.stage === 'withdrawn';
  return (
    <section className="card">
      <div className="between">
        <div>
          <h3>{r.organisation}</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {[r.location, r.considering, `Requested ${fmtDate(r.createdAt)}`, who && `by ${who}`, r.timing === 'priority' && 'Priority'].filter(Boolean).join(' · ')}
          </p>
        </div>
        {withdrawn ? <Status tone="grey">Withdrawn</Status> : r.stage === 'report_ready' ? <Status tone="green" pulse={false}>{DD_STAGES[at]?.label}</Status>
          : r.stage === 'requested' ? <Status tone="amber">Due diligence pending · {DD_STAGES[at]?.label}</Status> : <Status tone="blue">{DD_STAGES[at]?.label}</Status>}
      </div>
      {!withdrawn && (
        <ol className="ddsteps">
          {DD_STAGES.map((s, i) => <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''}><i /><span>{s.label}</span></li>)}
        </ol>
      )}
      <p className="small" style={{ margin: 0 }}>
        <span className="muted">Looking into:</span> {r.areas.join(', ')}
        {r.due && !withdrawn && <span className="muted"> · {r.stage === 'report_ready' ? 'Delivered' : 'Due'} {fmtDate(r.due)}</span>}
      </p>
      {r.website && <p className="small" style={{ margin: 0 }}><a href={/^https?:\/\//.test(r.website) ? r.website : `https://${r.website}`} target="_blank" rel="noreferrer noopener">{r.website}</a></p>}
      {r.note && <p className="small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}><span className="muted">Note:</span> {r.note}</p>}
      {r.findings.length > 0 && (
        <div className="tbl">
          {r.findings.map((f, i) => (
            <div key={i} className="row" style={{ alignItems: 'flex-start', padding: '8px 0' }}>
              <span style={{ minWidth: 150 }}><Status tone={RATING[f.rating][1] === 'p-done' ? 'green' : RATING[f.rating][1] === 'p-next' ? 'amber' : RATING[f.rating][1] === 'p-now' ? 'blue' : 'red'} pulse={RATING[f.rating][1] !== 'p-done'}>{RATING[f.rating][0]}</Status></span>
              <span><b>{f.area}</b><br /><span className="small">{f.note}</span></span>
            </div>
          ))}
        </div>
      )}
      {r.view && <p className="hint" style={{ margin: 0 }}><b>{advisor ? `${advisor.split(' ')[0]}’s view` : 'Entruvant’s view'}:</b> {r.view}</p>}
      {actions}
    </section>
  );
}

/** The family's request form. */
export function DDForm({ advisor, onSent }: { advisor?: string; onSent: () => void }) {
  const blank: DDNew = { organisation: '', location: '', website: '', considering: '', areas: [], timing: 'standard', shareWith: 'family', note: '' };
  const [f, setF] = useState<DDNew>(blank);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const set = (p: Partial<DDNew>) => setF({ ...f, ...p });
  async function send(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setOk('');
    try {
      await api.requestDueDiligence(f);
      setF(blank);
      setOk(`Sent. ${advisor?.split(' ')[0] ?? 'Entruvant'} will scope it and reply within two working days.`);
      onSent();
    } catch (x) {
      setErr((x as Error).message);
    }
  }
  return (
    <form className="card" onSubmit={send}>
      <p className="lbl">Ask for due diligence</p>
      <p className="small muted" style={{ margin: 0 }}>Before you give, Entruvant can look into an organisation for you: how it is run, its finances, and the difference it makes.</p>
      <label>Organisation<input value={f.organisation} onChange={(e) => set({ organisation: e.target.value })} maxLength={200} required /></label>
      <div className="gcols">
        <label>Where it works<input value={f.location} onChange={(e) => set({ location: e.target.value })} maxLength={120} /></label>
        <label>What you are considering<input value={f.considering} onChange={(e) => set({ considering: e.target.value })} placeholder="A multi-year grant" maxLength={120} /></label>
      </div>
      <label>Website (optional)<input value={f.website} onChange={(e) => set({ website: e.target.value })} maxLength={300} /></label>
      <fieldset className="gfield">
        <legend>What should we look into?</legend>
        {DD_AREAS.map((a) => (
          <label key={a} className="chk">
            <input type="checkbox" checked={f.areas.includes(a)} onChange={(e) => set({ areas: e.target.checked ? [...f.areas, a] : f.areas.filter((x) => x !== a) })} />
            {a}
          </label>
        ))}
      </fieldset>
      <div className="gcols">
        <label>Timing
          <select value={f.timing} onChange={(e) => set({ timing: e.target.value as DDNew['timing'] })}>
            <option value="standard">Standard (about four weeks)</option>
            <option value="priority">Priority (a decision is close)</option>
          </select>
        </label>
        <label>Who sees it
          <select value={f.shareWith} onChange={(e) => set({ shareWith: e.target.value as DDNew['shareWith'] })}>
            <option value="family">My family and Entruvant</option>
            <option value="me">Only me and Entruvant</option>
          </select>
        </label>
      </div>
      <label>Anything else (optional)<textarea rows={2} value={f.note} onChange={(e) => set({ note: e.target.value })} maxLength={4000} /></label>
      <p className="err" role="alert">{err}</p>
      {ok && <p className="ok">{ok}</p>}
      <button className="btn" style={{ alignSelf: 'flex-start' }}>Send to {advisor?.split(' ')[0] ?? 'Entruvant'}</button>
    </form>
  );
}
