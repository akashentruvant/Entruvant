import { useMemo, useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import { BILLING, type Billing, type Family, type Quote, type QuoteDraft, type QuoteLine, type Rate, type Stage, type User } from '../../data/types';
import { STAGES } from '../../content';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Crumbs, Loading, PageHead } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { BASE_CURRENCY, lineTotal, maxDiscount, money, quoteTotal } from '../../finance';
import { DateInput } from '../../ui/DateField';

// Quotes and proposals (G1). Sales and Operations build a scenario from the rate card, compare versions,
// and send it to chosen members of the family, who read and accept it in their portal. Accepting sets up the plan and budgets.

const STATUS: Record<Quote['status'], [string, string]> = {
  draft: ['Draft', 'p-next'], sent: ['Waiting for the family', 'p-now'], accepted: ['Accepted', 'p-done'], declined: ['Declined', 'p-warn'], withdrawn: ['Withdrawn', 'p-next'],
};
const stageShort = (s: Stage) => STAGES.find((x) => x.id === s)?.name ?? s;
const errText = (x: unknown) => (x as Error).message;
const blankLine = (stage: Stage = 'snapshot'): QuoteLine => ({ stage, item: '', billing: 'fixed', hours: 0, rate: 0, fixedAmount: 0, discountPct: 0, perYear: false, note: '' });

export default function Quotes() {
  const me = useUser();
  const ops = me.teamRole === 'ops';
  const [sp, setSp] = useSearchParams();
  const allowed = me.teamRole === 'ops' || me.teamRole === 'sales';
  const { data, error, reload } = useLoad(async () => {
    if (!allowed) return null;
    const [quotes, rates, settings, families] = await Promise.all([api.quotes(), api.rateCard(), api.financeSettings(), api.myFamilies()]);
    return { quotes, rates, settings, families };
  }, []);
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  if (!allowed) return <Navigate to="/advisor" replace />;
  if (!data) return <Loading error={error} />;
  const openId = sp.get('q');
  const open = openId === 'new' ? 'new' : data.quotes.find((q) => q.id === openId) ?? null;
  const go = (id: string | null) => setSp(id ? { q: id } : {}, { replace: false });
  const shown = data.quotes.filter((q) => filter === 'all' || ['draft', 'sent'].includes(q.status));
  const limit = data.settings?.discountNeedsOpsOver ?? 10;
  const base = data.settings?.currency ?? BASE_CURRENCY;

  if (open) {
    return (
      <div className="qt">
        <Crumbs items={[{ label: 'Quotes', onClick: () => go(null) }, { label: open === 'new' ? 'New quote' : `${open.familyName ?? open.prospect}: ${open.title}` }]} />
        <QuoteView key={open === 'new' ? 'new' : `${open.id}${open.updatedAt}`} quote={open === 'new' ? null : open} rates={data.rates} base={base} families={data.families}
          limit={limit} ops={ops} onSaved={(id) => { reload(); go(id); }} onClosed={() => { reload(); go(null); }} onChange={reload} />
      </div>
    );
  }
  const waiting = data.quotes.filter((q) => q.status === 'sent');
  const toAgree = data.quotes.filter((q) => q.status === 'draft' && q.maxDiscount > limit && !q.discountOkByName);
  return (
    <div className="qt">
      <PageHead label="Finance" title="Quotes" actions={<button className="btn" onClick={() => go('new')}>New quote</button>}>
        Build a proposal from the rate card, compare versions, and send it to the family to read and accept in their portal. Accepting sets up their plan and budgets.
      </PageHead>
      <section className="ho-kpis" aria-label="Headlines">
        <div className="ho-kpi"><b>{data.quotes.filter((q) => q.status === 'draft').length}</b><span>drafts</span></div>
        <div className="ho-kpi"><b>{waiting.length}</b><span>waiting for a family</span><small>{money(waiting.reduce((n, q) => n + q.total, 0), base, true)}</small></div>
        <div className="ho-kpi"><b className={toAgree.length ? 'warn' : ''}>{toAgree.length}</b><span>discounts to agree</span><small>above {limit}% needs Operations</small></div>
        <div className="ho-kpi"><b>{data.quotes.filter((q) => q.status === 'accepted').length}</b><span>accepted</span></div>
      </section>
      <div className="ho-bar">
        <div className="seg" role="group" aria-label="Show">
          {([['open', 'Open'], ['all', 'All']] as const).map(([k, n]) => <button key={k} className={filter === k ? 'on' : ''} aria-pressed={filter === k} onClick={() => setFilter(k)}>{n}</button>)}
        </div>
      </div>
      <section className="card">
        {shown.length === 0 ? <p className="muted">{filter === 'open' ? 'No drafts or proposals waiting.' : 'No quotes yet.'}</p> : (
          <div className="ho-scroll"><table className="grid ho-tbl">
            <thead><tr><th>For</th><th>Proposal</th><th>Version</th><th>Status</th><th className="num">Total</th><th>Updated</th></tr></thead>
            <tbody>{shown.map((q) => (
              <tr key={q.id}>
                <td><button className="link" onClick={() => go(q.id)}>{q.familyName ?? q.prospect}</button></td>
                <td>{q.title}</td>
                <td>{q.version}</td>
                <td><span className={`pill ${STATUS[q.status][1]}`}>{STATUS[q.status][0]}</span>{q.status === 'draft' && q.maxDiscount > limit && !q.discountOkByName && <span className="pill p-warn qt-gap">Discount to agree</span>}</td>
                <td className="num">{money(q.total, q.currency)}</td>
                <td>{fmtDate(q.updatedAt.slice(0, 10))}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}

function QuoteView({ quote, rates, base, families, limit, ops, onSaved, onClosed, onChange }: {
  quote: Quote | null; rates: Rate[]; base: string; families: Family[]; limit: number; ops: boolean;
  onSaved: (id: string) => void; onClosed: () => void; onChange: () => void;
}) {
  const editable = !quote || quote.status === 'draft';
  const [d, setD] = useState<QuoteDraft>(() => quote
    ? { familyId: quote.familyId, prospect: quote.prospect, dealRef: quote.dealRef, title: quote.title, intro: quote.intro, terms: quote.terms, currency: quote.currency,
        discountPct: quote.discountPct, validUntil: quote.validUntil, lines: quote.lines.map((l) => ({ ...l })) }
    : { prospect: '', title: 'Your Entruvant Journey', intro: '', terms: 'Fees for each stage are invoiced when the stage begins. Travel is charged at cost.', currency: base, discountPct: 0,
        validUntil: localDay(30), lines: [] });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const total = quoteTotal(d.lines, d.discountPct), disc = maxDiscount(d.lines, d.discountPct);
  const needsOk = disc > limit && !ops && !quote?.discountOkByName;
  const set = (p: Partial<QuoteDraft>) => { setD({ ...d, ...p }); setMsg(''); };
  const setLine = (i: number, p: Partial<QuoteLine>) => set({ lines: d.lines.map((l, j) => (j === i ? { ...l, ...p } : l)) });
  const act = async (f: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setErr('');
    try { await f(); after?.(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  const save = (e?: FormEvent) => { e?.preventDefault(); return act(async () => { const id = await api.saveQuote(quote?.id ?? null, d); setMsg('Saved.'); onSaved(id); }); };
  const fromRate = (r: Rate) => set({ lines: [...d.lines, { ...blankLine(r.stage ?? 'snapshot'), item: r.name, billing: r.unit === 'hour' ? 'tm' : 'fixed', role: r.role,
    hours: r.hours ?? (r.unit === 'hour' ? 1 : 0), rate: r.unit === 'hour' ? r.price : 0, fixedAmount: r.unit === 'hour' ? 0 : r.price, note: r.note }] });

  return (
    <form className="stack" onSubmit={save}>
      <div className="qt-head">
        <div>
          <h1 className="qt-title">{quote ? quote.title : 'New quote'}</h1>
          {quote && <p className="muted small">Version {quote.version}{quote.createdByName ? ` · made by ${quote.createdByName}` : ''}{quote.sentAt ? ` · sent ${fmtDate(quote.sentAt.slice(0, 10))} to ${quote.toNames.join(', ')}` : ''}</p>}
        </div>
        {quote && <span className={`pill ${STATUS[quote.status][1]}`}>{STATUS[quote.status][0]}</span>}
      </div>
      {quote?.status === 'accepted' && <p className="note-ok">Accepted by {quote.decidedName} on {fmtDate(quote.decidedAt?.slice(0, 10))}. Their plan and budgets were set up from it.</p>}
      {quote?.status === 'declined' && <p className="err">Declined by {quote.decidedName}{quote.declineReason ? `: “${quote.declineReason}”` : '.'}</p>}

      <section className="card qt-card">
        <div className="hr-row">
          <label className="hr-w">Family
            <select disabled={!editable} value={d.familyId ?? ''} onChange={(e) => set({ familyId: e.target.value || undefined })}>
              <option value="">A prospect, not yet in the portal</option>
              {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
          {!d.familyId && <label className="hr-w">Prospect<input disabled={!editable} required maxLength={120} value={d.prospect} onChange={(e) => set({ prospect: e.target.value })} placeholder="The family’s name" /></label>}
          <label>Valid until<DateInput disabled={!editable} value={d.validUntil ?? ''} onChange={(e) => set({ validUntil: e.target.value || undefined })} /></label>
        </div>
        <div className="hr-row">
          <label className="hr-w">Title<input disabled={!editable} required maxLength={160} value={d.title} onChange={(e) => set({ title: e.target.value })} /></label>
          <label>HubSpot deal (team only)<input disabled={!editable} maxLength={40} value={d.dealRef ?? ''} onChange={(e) => set({ dealRef: e.target.value })} /></label>
        </div>
        <label>Letter to the family<textarea disabled={!editable} rows={4} maxLength={4000} value={d.intro} onChange={(e) => set({ intro: e.target.value })} placeholder="What you heard, and why this is the right next step." /></label>
      </section>

      <section className="card qt-card">
        <div className="hr-head"><h2>What is included</h2><span className="muted small">{d.lines.length} {d.lines.length === 1 ? 'line' : 'lines'}</span></div>
        {d.lines.length > 0 && (
          <div className="ho-scroll"><table className="grid ho-tbl qt-lines">
            <thead><tr><th>Stage</th><th>Item</th><th>Charged</th><th className="num">Hours</th><th className="num">Rate</th><th className="num">Fee</th><th className="num">Discount %</th><th className="num">Total</th>{editable && <th />}</tr></thead>
            <tbody>{d.lines.map((l, i) => (
              <tr key={i}>
                <td><select aria-label="Stage" disabled={!editable} value={l.stage} onChange={(e) => setLine(i, { stage: e.target.value as Stage })}>{STAGES.map((s) => <option key={s.id} value={s.id}>{stageShort(s.id)}</option>)}</select></td>
                <td><input aria-label="Item" disabled={!editable} required maxLength={120} value={l.item} onChange={(e) => setLine(i, { item: e.target.value })} /></td>
                <td><select aria-label="Charged" disabled={!editable} value={l.billing} onChange={(e) => setLine(i, { billing: e.target.value as Billing })}>{BILLING.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></td>
                <td className="num"><input aria-label="Hours" disabled={!editable} type="number" min={0} step={0.5} value={l.hours} onChange={(e) => setLine(i, { hours: +e.target.value })} /></td>
                <td className="num"><input aria-label="Rate an hour" disabled={!editable || l.billing !== 'tm'} type="number" min={0} step={10} value={l.rate} onChange={(e) => setLine(i, { rate: +e.target.value })} /></td>
                <td className="num"><input aria-label="Fixed fee" disabled={!editable || l.billing !== 'fixed'} type="number" min={0} step={100} value={l.fixedAmount} onChange={(e) => setLine(i, { fixedAmount: +e.target.value })} /></td>
                <td className="num"><input aria-label="Discount per cent" disabled={!editable} type="number" min={0} max={100} step={1} value={l.discountPct} onChange={(e) => setLine(i, { discountPct: +e.target.value })} /></td>
                <td className="num">{money(lineTotal(l), d.currency)}</td>
                {editable && <td><button type="button" className="link" onClick={() => set({ lines: d.lines.filter((_, j) => j !== i) })}>Remove</button></td>}
              </tr>))}</tbody>
            <tfoot>
              <tr><th colSpan={6} /><th className="num">Overall %</th><th className="num"><input aria-label="Overall discount per cent" disabled={!editable} type="number" min={0} max={100} step={1} value={d.discountPct} onChange={(e) => set({ discountPct: +e.target.value })} /></th>{editable && <th />}</tr>
              <tr><th colSpan={7}>Total, before any sales tax</th><th className="num">{money(total, d.currency)}</th>{editable && <th />}</tr>
            </tfoot>
          </table></div>
        )}
        {editable && (
          <div className="qt-add">
            <label>Add from the rate card
              <select value="" onChange={(e) => { const r = rates.find((x) => x.id === e.target.value); if (r) fromRate(r); }}>
                <option value="">Choose a service…</option>
                {rates.filter((r) => r.active).map((r) => <option key={r.id} value={r.id}>{r.name} · {money(r.price, d.currency, true)}{r.unit === 'hour' ? ' an hour' : r.unit === 'month' ? ' a month' : ''}</option>)}
              </select>
            </label>
            <button type="button" className="btn secondary sm" onClick={() => set({ lines: [...d.lines, blankLine(d.lines[d.lines.length - 1]?.stage)] })}>Add a line</button>
          </div>
        )}
        {disc > limit && <p className={needsOk ? 'err small' : 'muted small'}>A discount of {disc}% is above the {limit}% that Sales can give. {quote?.discountOkByName ? `Agreed by ${quote.discountOkByName}.` : ops ? 'As Operations you can send it.' : 'Operations needs to agree it before it can be sent.'}</p>}
      </section>

      <section className="card qt-card">
        <label>Terms<textarea disabled={!editable} rows={3} maxLength={4000} value={d.terms} onChange={(e) => set({ terms: e.target.value })} /></label>
      </section>

      <div className="cal-btns">
        {editable && <BusyButton busy={busy}>Save draft</BusyButton>}
        {quote && editable && ops && disc > limit && !quote.discountOkByName && <button type="button" className="btn secondary" disabled={busy} onClick={() => act(() => api.approveQuoteDiscount(quote.id), onChange)}>Agree the discount</button>}
        {quote && editable && <button type="button" className="btn secondary" disabled={busy || !d.familyId || needsOk} onClick={() => setSending(true)}>Send to the family…</button>}
        {quote && <button type="button" className="btn secondary" disabled={busy} onClick={() => act(async () => onSaved(await api.duplicateQuote(quote.id)))}>{editable ? 'Duplicate to compare' : 'Make a new version'}</button>}
        {quote?.status === 'sent' && <button type="button" className="btn danger" disabled={busy} onClick={() => confirm('Withdraw this proposal? The family can no longer accept it.') && act(() => api.withdrawQuote(quote.id), onChange)}>Withdraw</button>}
        {quote && editable && <button type="button" className="link danger" disabled={busy} onClick={() => confirm('Delete this draft?') && act(() => api.deleteQuote(quote.id), onClosed)}>Delete</button>}
        {msg && <span className="small muted" role="status">{msg}</span>}
      </div>
      {editable && quote && !d.familyId && <p className="muted small">A proposal can be sent once the prospect has a portal account and you choose their family here.</p>}
      {err && <p className="err" role="alert">{err}</p>}
      {sending && quote && d.familyId && <SendForm quote={quote} familyId={d.familyId} onDone={() => { setSending(false); onChange(); }} onCancel={() => setSending(false)} />}
    </form>
  );
}

function SendForm({ quote, familyId, onDone, onCancel }: { quote: Quote; familyId: string; onDone: () => void; onCancel: () => void }) {
  const { data, error } = useLoad(() => api.familyMembers(familyId), [familyId]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const can = useMemo(() => (data ?? []).filter((u: User) => u.role === 'family' && u.status === 'active'), [data]);
  if (!data) return <Loading error={error} />;
  const send = async () => {
    setBusy(true); setErr('');
    try { await api.sendQuote(quote.id, picked); onDone(); } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <section className="card qt-card" aria-label="Send the proposal">
      <h2>Who receives it</h2>
      <p className="muted small">Only the people you tick can read and accept it. They are told there is a proposal waiting; the email never shows the price. Any earlier proposal still waiting for this family is withdrawn.</p>
      {can.length === 0 ? <p className="muted">Nobody in this family has signed in yet.</p> : (
        <ul className="qt-who">{can.map((u) => (
          <li key={u.id}><label><input type="checkbox" checked={picked.includes(u.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, u.id] : picked.filter((x) => x !== u.id))} /> {u.name}{u.relation ? <span className="muted small"> · {u.relation}</span> : null}</label></li>
        ))}</ul>
      )}
      <div className="cal-btns">
        <BusyButton type="button" busy={busy} disabled={!picked.length} onClick={send}>Send {money(quote.total, quote.currency)} proposal</BusyButton>
        <button type="button" className="btn secondary" onClick={onCancel}>Cancel</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
