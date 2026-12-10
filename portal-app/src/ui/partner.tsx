import { useState, type FormEvent } from 'react';
import { api } from '../data';
import type { PartnerDoc, PartnerDocKind, PartnerImpact, PartnerPlanItem, PartnerWorkspace } from '../data/types';
import { STAGES } from '../content';
import { fmtDate, localDay, useLoad } from './hooks';
import { Loading } from './bits';
import { DateInput } from './DateField';

export const DOC_KIND: Record<PartnerDocKind, string> = { overview: 'Overview', invitation: 'Invitation', report: 'Report', agreement: 'Agreement', other: 'Document' };

/** The joint plan. A partner adds items and ticks any; edits and removes only its own. Sales and Ops change anything. */
export function JointPlan({ pid, partnerName, editor, partner }: { pid?: string; partnerName: string; editor: boolean; partner: boolean }) {
  const { data, error, reload } = useLoad(() => api.partnerPlan(pid), [pid]);
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState<PartnerPlanItem['owner']>(partner ? 'partner' : 'entruvant');
  const [due, setDue] = useState('');
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  const canAdd = editor || partner;
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); reload(); } catch (x) { setErr((x as Error).message); } };
  async function add(e: FormEvent) {
    e.preventDefault();
    await run(() => api.savePartnerPlanItem(null, pid ?? null, title, owner, due || null));
    setTitle(''); setDue('');
  }
  const today = localDay();
  const side = (o: PartnerPlanItem['owner']) => (o === 'partner' ? partnerName : 'Entruvant');
  return (
    <div className="stack">
      {data.length === 0 && <p className="muted">Nothing in the plan yet.</p>}
      {data.length > 0 && (
        <ul className="pp-list">
          {data.map((i) => (
            <li key={i.id} className={i.doneAt ? 'done' : ''}>
              <input type="checkbox" checked={!!i.doneAt} disabled={!canAdd} aria-label={`Mark “${i.title}” done`} onChange={(e) => run(() => api.setPartnerPlanDone(i.id, e.target.checked))} />
              <span className="pp-t">
                <b>{i.title}</b>
                <span className="muted small">{side(i.owner)}{i.due ? ` · by ${fmtDate(i.due)}` : ''}{!i.doneAt && i.due && i.due < today ? ' · overdue' : ''} · added by {i.createdByName}</span>
              </span>
              <span className={`pp-who pp-${i.owner}`}>{side(i.owner)}</span>
              {(editor || (partner && i.mine)) && <button className="link small danger" onClick={() => run(() => api.deletePartnerPlanItem(i.id))}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <form className="pp-add" onSubmit={add}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="Add to the plan…" aria-label="New item" />
          <select value={owner} onChange={(e) => setOwner(e.target.value as PartnerPlanItem['owner'])} aria-label="Whose">
            <option value="partner">{partnerName}</option><option value="entruvant">Entruvant</option>
          </select>
          <DateInput value={due} onChange={(e) => setDue(e.target.value)} aria-label="By" />
          <button className="btn">Add</button>
        </form>
      )}
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}

/** Counts only, from the families the partner introduced. */
export function Impact({ impact, staff }: { impact: PartnerImpact; staff: boolean }) {
  const hidden = impact.members === null;
  return (
    <div className="stack">
      <div className="pp-kpis">
        <div><b>{impact.introductions}</b><span>introductions</span></div>
        <div><b>{impact.families}</b><span>families on the Journey</span></div>
        <div><b>{impact.members ?? '–'}</b><span>family members taking part</span></div>
        <div><b>{impact.lessons ?? '–'}</b><span>Academy lessons completed</span></div>
        <div><b>{impact.badges ?? '–'}</b><span>courses completed</span></div>
      </div>
      {impact.families > 0 && (
        <div className="pp-stages">
          {STAGES.map((s) => { const n = impact.inStage[s.id] ?? 0; return (
            <div key={s.id} className={n ? 'on' : ''}><span>{s.name}</span><b>{n}</b></div>
          ); })}
        </div>
      )}
      <p className="muted small">
        {staff ? 'The partner sees member, lesson and course totals only once three or more families are in, so a total never describes one family.'
          : hidden ? 'Member, lesson and course totals appear once three or more families are on the Journey, so a total never describes one family.'
          : 'Totals across every family you introduced. What a family says, writes or uploads stays between them and Entruvant.'}
      </p>
    </div>
  );
}

export function Agreement({ w }: { w: PartnerWorkspace }) {
  if (w.agreement.length === 0) return <p className="muted">The agreement outline has not been written yet.</p>;
  return (
    <dl className="pp-agree">
      {w.agreement.map((a, i) => <div key={i}><dt>{a.heading}</dt><dd>{a.text}</dd></div>)}
    </dl>
  );
}

/** A document under both names, ready to print or save as PDF. */
export function CoBranded({ doc, partnerName }: { doc: PartnerDoc; partnerName: string }) {
  return (
    <article className="cb">
      <div className="cb-head">
        <img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" />
        <span className="cb-x">with</span>
        <span className="cb-partner">{partnerName}</span>
      </div>
      <p className="lbl">{DOC_KIND[doc.kind]}</p>
      <h1>{doc.title}</h1>
      <div className="cb-body">{doc.body.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
      <div className="cb-foot">Entruvant and {partnerName} · {fmtDate(doc.updatedAt)}</div>
    </article>
  );
}

export function PrintButton() {
  return <button className="btn secondary no-print" onClick={() => window.print()}>Print or save as PDF</button>;
}
