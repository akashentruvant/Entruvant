import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BASE_CURRENCY } from '../../finance';
import { api } from '../../data';
import { useUser } from '../../auth/AuthContext';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory, type ExpenseDraft, type ExpenseStatus, type Family, type FileRef } from '../../data/types';
import { fmtDate, localDay, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { BusyButton } from '../../ui/stars';
import { readFile, fmtSize } from '../../ui/files';
import { DateInput } from '../../ui/DateField';

// Expenses: staff claim back what they spent for the firm. Operations approves and marks paid.
// Amounts are seen by the person who spent it and by Operations only. Nobody decides their own claim.

const CAT: Record<ExpenseCategory, string> = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, c.label])) as Record<ExpenseCategory, string>;
const STATUS: Record<ExpenseStatus, [string, string]> = {
  draft: ['Draft', 'p-next'], returned: ['Sent back', 'p-warn'], submitted: ['With Ops', 'p-now'], approved: ['Approved', 'p-now'], paid: ['Paid', 'p-done'],
};
const FULL: Record<ExpenseStatus, string> = { draft: 'Not submitted', returned: 'Sent back', submitted: 'Waiting for review', approved: 'Approved, to be paid', paid: 'Paid' };
const CURRENCIES = ['USD', 'GBP', 'EUR', 'CHF', 'HKD', 'SGD', 'AED'];
/** The IRS standard mileage rate for business use of a car, 2026 (IR-2025-128, Notice 2026-10). Update each January. */
const MILEAGE_RATE = 0.725;

export const money = (n: number, cur = BASE_CURRENCY) => {
  try { return n.toLocaleString('en-GB', { style: 'currency', currency: cur, currencyDisplay: cur === BASE_CURRENCY ? 'narrowSymbol' : 'symbol' }); } catch { return `${cur} ${n.toFixed(2)}`; }
};
/** Totals per currency, the base currency first: "$1,240.00" or "$1,240.00 + €80.00". */
export function totals(xs: Expense[]): string {
  if (!xs.length) return money(0);
  const by = new Map<string, number>();
  for (const e of xs) by.set(e.currency, (by.get(e.currency) ?? 0) + e.amount);
  return [...by].sort((a, b) => (a[0] === BASE_CURRENCY ? -1 : b[0] === BASE_CURRENCY ? 1 : a[0].localeCompare(b[0]))).map(([c, n]) => money(n, c)).join(' + ');
}

type Tab = 'mine' | 'review' | 'pay' | 'all';

export default function Expenses() {
  const me = useUser();
  const ops = me.teamRole === 'ops';
  const [sp, setSp] = useSearchParams();
  const mine = useLoad(() => api.myExpenses(), []);
  // Ops sees every submitted claim; the expenses deputy (0057) sees the Ops lead's; anyone else sees none.
  const team = useLoad(() => api.teamExpenses(), []);
  const decides = ops || (team.data ?? []).length > 0;
  const tab = ((decides && (['review', 'pay', 'all'] as const).find((t) => t === sp.get('tab'))) || 'mine') as Tab;
  const reload = () => { mine.reload(); team.reload(); };
  const toReview = (team.data ?? []).filter((e) => e.status === 'submitted');
  const toPay = (team.data ?? []).filter((e) => e.status === 'approved');
  const go = (t: Tab) => setSp(t === 'mine' ? {} : { tab: t }, { replace: true });

  return (
    <div className="ex">
      <PageHead label="Finance" title="Expenses">
        Claim back anything you have paid for the firm. Only you and Operations see the amounts; a claim charged to a family is never shown to that family.
      </PageHead>
      {decides && (
        <div className="seg ex-tabs" role="tablist" aria-label="Expenses">
          <button role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'on' : ''} onClick={() => go('mine')}>Your claims</button>
          <button role="tab" aria-selected={tab === 'review'} className={tab === 'review' ? 'on' : ''} onClick={() => go('review')}>To review{toReview.length ? ` (${toReview.length})` : ''}</button>
          <button role="tab" aria-selected={tab === 'pay'} className={tab === 'pay' ? 'on' : ''} onClick={() => go('pay')}>To pay{toPay.length ? ` (${toPay.length})` : ''}</button>
          <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => go('all')}>All claims</button>
        </div>
      )}
      {tab === 'mine' && (mine.data ? <Mine list={mine.data} onChange={reload} /> : <Loading error={mine.error} />)}
      {tab !== 'mine' && (team.data ? (
        tab === 'review' ? <Review list={toReview} onChange={reload} />
          : tab === 'pay' ? <Pay list={toPay} onChange={reload} />
            : <All list={team.data} />
      ) : <Loading error={team.error} />)}
    </div>
  );
}

// ------------------------------------------------------------------ your claims

function Mine({ list, onChange }: { list: Expense[]; onChange: () => void }) {
  const [editing, setEditing] = useState<Expense | 'new' | null>(list.length ? null : 'new');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const open = list.filter((e) => e.status === 'draft' || e.status === 'returned');
  const waiting = list.filter((e) => e.status === 'submitted');
  const toBePaid = list.filter((e) => e.status === 'approved');
  const year = String(new Date().getFullYear());
  const paidYear = list.filter((e) => e.status === 'paid' && (e.paidAt ?? '').startsWith(year));
  const ready = open.filter((e) => e.receipt || e.noReceiptReason);
  const chosen = open.filter((e) => picked.includes(e.id));

  useEffect(() => { setPicked((p) => p.filter((id) => open.some((e) => e.id === id))); }, [list]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (ids: string[]) => {
    setBusy(true); setMsg('');
    try { const n = await api.submitExpenses(ids); setMsg(`${n} ${n === 1 ? 'claim' : 'claims'} sent to Operations.`); setPicked([]); onChange(); }
    catch (x) { setMsg((x as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <div className="ex-tiles">
        <Tile label="Not yet submitted" value={totals(open)} sub={`${open.length} ${open.length === 1 ? 'claim' : 'claims'}`} warn={open.length > 0} />
        <Tile label="Waiting for review" value={totals(waiting)} sub={`${waiting.length} with Operations`} />
        <Tile label="Approved, to be paid" value={totals(toBePaid)} sub={`${toBePaid.length} approved`} />
        <Tile label={`Paid in ${year}`} value={totals(paidYear)} sub={`${paidYear.length} paid`} />
      </div>

      {editing ? (
        <ClaimForm key={editing === 'new' ? 'new' : editing.id} claim={editing === 'new' ? null : editing}
          onDone={(sent) => { setEditing(null); if (sent) setMsg(sent); onChange(); }} onCancel={list.length ? () => setEditing(null) : undefined} />
      ) : (
        <div className="ex-bar">
          <button className="btn" onClick={() => { setEditing('new'); setMsg(''); }}>New claim</button>
          {open.length > 0 && (
            <BusyButton busy={busy} className="btn secondary" disabled={!(chosen.length || ready.length)} onClick={() => submit((chosen.length ? chosen : ready).map((e) => e.id))}>
              {chosen.length ? `Submit ${chosen.length} chosen · ${totals(chosen)}` : `Submit all ready · ${totals(ready)}`}
            </BusyButton>
          )}
          {msg && <p className="small ex-msg" role="status">{msg}</p>}
        </div>
      )}

      {list.length === 0 && !editing && <p className="muted">No claims yet.</p>}
      {open.length > 0 && <Section title="Not yet submitted" hint="Tick the ones to send, or submit all that have a receipt or a reason." list={open} pick={{ picked, setPicked }} onEdit={(e) => { setEditing(e); setMsg(''); }} onChange={onChange} />}
      {waiting.length > 0 && <Section title="Waiting for review" list={waiting} onChange={onChange} />}
      {toBePaid.length > 0 && <Section title="Approved, to be paid" list={toBePaid} onChange={onChange} />}
      {list.some((e) => e.status === 'paid') && <Section title="Paid" list={list.filter((e) => e.status === 'paid')} onChange={onChange} folded />}
    </>
  );
}

function Tile({ label, value, sub, warn }: { label: string; value: string; sub: string; warn?: boolean }) {
  return <div className="bi-tile"><small>{label}</small><b className={warn ? 'warn' : ''}>{value}</b><small>{sub}</small></div>;
}

function Section({ title, hint, list, pick, onEdit, onChange, folded }: {
  title: string; hint?: string; list: Expense[]; folded?: boolean; onChange: () => void;
  pick?: { picked: string[]; setPicked: (f: (p: string[]) => string[]) => void }; onEdit?: (e: Expense) => void;
}) {
  const [show, setShow] = useState(!folded);
  return (
    <section className="card ex-sec">
      <header className="ex-sec-head">
        <h2>{title}</h2>
        <span className="ex-sum">{list.length} · {totals(list)}</span>
        {folded && <button className="link" onClick={() => setShow(!show)} aria-expanded={show}>{show ? 'Hide' : 'Show'}</button>}
      </header>
      {hint && show && <p className="muted small">{hint}</p>}
      {show && <ul className="ex-list">{list.map((e) => <Row key={e.id} e={e} pick={pick} onEdit={onEdit} onChange={onChange} />)}</ul>}
    </section>
  );
}

function Row({ e, pick, onEdit, onChange, who, children }: {
  e: Expense; who?: boolean; children?: React.ReactNode; onChange?: () => void;
  pick?: { picked: string[]; setPicked: (f: (p: string[]) => string[]) => void }; onEdit?: (e: Expense) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const act = async (f: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await f(); onChange?.(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  const editable = e.status === 'draft' || e.status === 'returned';
  return (
    <li className={`ex-row ex-${e.status}`}>
      {pick && (
        <input type="checkbox" className="ex-pick" aria-label={`Choose ${e.description}`} checked={pick.picked.includes(e.id)}
          onChange={(x) => pick.setPicked((p) => (x.target.checked ? [...p, e.id] : p.filter((id) => id !== e.id)))} />
      )}
      <span className="ex-date">{fmtDate(e.spentOn)}</span>
      <span className="ex-what">
        <b>{e.description}</b>
        <small className="muted">
          {[who ? e.claimantName : '', CAT[e.category], e.merchant, e.familyName].filter(Boolean).join(' · ')}
        </small>
        <small className="ex-rc">{e.receipt ? (e.receipt.data ? <a href={e.receipt.data} target="_blank" rel="noreferrer">Receipt: {e.receipt.name}</a> : <>Receipt: {e.receipt.name}</>) : e.noReceiptReason ? <span className="ex-norc">No receipt: {e.noReceiptReason}</span> : <span className="ex-norc">No receipt yet</span>}</small>
        {e.status === 'returned' && e.reviewNote && <small className="ex-note">Sent back by {e.reviewedByName ?? 'Operations'}: “{e.reviewNote}”</small>}
        {e.status === 'paid' && <small className="muted">Paid {fmtDate(e.paidAt)}{e.paidRef ? ` · ${e.paidRef}` : ''}</small>}
        {err && <small className="err" role="alert">{err}</small>}
      </span>
      <span className="ex-amt">{money(e.amount, e.currency)}</span>
      <span className="ex-end">
        {children ?? (
          <>
            <span className={`pill ${STATUS[e.status][1]}`}>{STATUS[e.status][0]}</span>
            {editable && !who && onEdit && <button className="link" onClick={() => onEdit(e)}>Edit</button>}
            {editable && !who && <button className="link danger" disabled={busy} onClick={() => confirm('Delete this claim?') && act(() => api.deleteExpense(e.id))}>Delete</button>}
            {e.status === 'submitted' && !who && <button className="link danger" disabled={busy} onClick={() => act(() => api.withdrawExpense(e.id))}>Withdraw</button>}
          </>
        )}
      </span>
    </li>
  );
}

// ------------------------------------------------------------------ the form

/** Phone photographs are often 3–5 MB: send a JPEG no wider than 1800 pixels instead. PDFs go as they are. */
async function readReceipt(f: File): Promise<FileRef> {
  if (!f.type.startsWith('image/') || f.type === 'image/gif') return readFile(f);
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not read that picture.')); i.src = url; });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const data = c.toDataURL('image/jpeg', 0.82);
    return { name: f.name.replace(/\.[^.]+$/, '') + '.jpg', type: 'image/jpeg', size: Math.round((data.length - 23) * 0.75), data };
  } finally { URL.revokeObjectURL(url); }
}

function ClaimForm({ claim, onDone, onCancel }: { claim: Expense | null; onDone: (msg?: string) => void; onCancel?: () => void }) {
  const me = useUser();
  const [d, setD] = useState<ExpenseDraft>(() => claim ?? { spentOn: localDay(0), category: 'travel', description: '', merchant: '', amount: 0, currency: BASE_CURRENCY, familyId: null, receipt: null, noReceiptReason: '' });
  const [amountText, setAmountText] = useState(claim ? claim.amount.toFixed(2) : '');
  const [miles, setMiles] = useState('');
  const [noReceipt, setNoReceipt] = useState(!!claim?.noReceiptReason && !claim.receipt);
  const [families, setFamilies] = useState<Family[]>([]);
  const [busy, setBusy] = useState<'save' | 'send' | null>(null);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const set = (p: Partial<ExpenseDraft>) => setD((x) => ({ ...x, ...p }));

  useEffect(() => { first.current?.focus(); }, []);
  useEffect(() => {
    const own = api.myFamilies().catch(() => [] as Family[]);
    const all = me.teamRole === 'ops' ? api.hoursSummary().then((r) => r.map((x) => ({ id: x.familyId, name: x.familyName, stage: x.stage }) as Family)).catch(() => [] as Family[]) : Promise.resolve([] as Family[]);
    Promise.all([own, all]).then(([a, b]) => { const m = new Map<string, Family>(); for (const f of [...b, ...a]) m.set(f.id, f); setFamilies([...m.values()].sort((x, y) => x.name.localeCompare(y.name))); });
  }, [me.teamRole]);

  const mileage = d.category === 'mileage';
  const amount = mileage && miles ? Math.round(Number(miles) * MILEAGE_RATE * 100) / 100 : Number(amountText.replace(/[^0-9.]/g, ''));

  const save = async (send: boolean) => {
    setErr('');
    if (!d.description.trim()) return setErr('Say what it was for.');
    if (!(amount > 0)) return setErr('Give the amount spent.');
    if (send && !d.receipt && !(noReceipt && d.noReceiptReason.trim())) return setErr('Attach a receipt, or tick “No receipt” and say why.');
    setBusy(send ? 'send' : 'save');
    try {
      const id = await api.saveExpense(claim?.id ?? null, { ...d, amount, currency: mileage ? 'USD' : d.currency, noReceiptReason: noReceipt ? d.noReceiptReason : '', receipt: d.receipt ?? null });
      if (send) { await api.submitExpenses([id]); onDone('Sent to Operations. You will be told when it is approved or paid.'); }
      else onDone('Saved. Submit it when you are ready.');
    } catch (x) { setErr((x as Error).message); } finally { setBusy(null); }
  };

  return (
    <section className="card ex-form" aria-label={claim ? 'Change a claim' : 'New claim'}>
      <h2>{claim ? 'Change this claim' : 'New claim'}</h2>
      {claim?.status === 'returned' && claim.reviewNote && <p className="ex-note">Sent back: “{claim.reviewNote}”</p>}
      <div className="ex-grid">
        <label><span>Date spent</span><DateInput ref={first} max={localDay(0)} value={d.spentOn} onChange={(e) => set({ spentOn: e.target.value })} /></label>
        <label><span>Category</span>
          <select value={d.category} onChange={(e) => set({ category: e.target.value as ExpenseCategory })}>
            {EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        {mileage ? (
          <label><span>Miles driven</span><input inputMode="decimal" value={miles} onChange={(e) => setMiles(e.target.value.replace(/[^0-9.]/g, ''))} placeholder="84" /></label>
        ) : (
          <div className="ex-amount">
            <label><span>Amount</span><input inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value)} onBlur={() => amount > 0 && setAmountText(amount.toFixed(2))} placeholder="0.00" /></label>
            <label><span>Currency</span><select value={d.currency} onChange={(e) => set({ currency: e.target.value })}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
        )}
        <label className="ex-wide"><span>What it was for</span><input maxLength={300} value={d.description} onChange={(e) => set({ description: e.target.value })} placeholder={mileage ? 'Drive to the Avery family gathering and back' : 'Train to Edinburgh for a Snapshot session'} /></label>
        <label><span>Where <span className="muted">(optional)</span></span><input maxLength={120} value={d.merchant} onChange={(e) => set({ merchant: e.target.value })} placeholder={mileage ? 'From and to' : 'LNER'} /></label>
        <label><span>For a family <span className="muted">(optional)</span></span>
          <select value={d.familyId ?? ''} onChange={(e) => set({ familyId: e.target.value || null })}>
            <option value="">No, a firm cost</option>
            {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
      </div>
      {mileage && <p className="muted small">{miles ? `${miles} miles at ${MILEAGE_RATE * 100} cents a mile: ${money(amount, 'USD')}.` : `Claimed at ${MILEAGE_RATE * 100} cents a mile, the IRS standard rate for a car.`} Say where you drove from and to.</p>}

      <div className="ex-receipt">
        <span className="ex-rlabel">Receipt</span>
        {d.receipt ? (
          <span className="ex-file"><b>{d.receipt.name}</b> <span className="muted small">{fmtSize(d.receipt.size)}</span>
            <button className="link" onClick={() => set({ receipt: null, receiptPath: undefined })}>Remove</button></span>
        ) : !noReceipt && (
          <button className="btn secondary" onClick={() => fileRef.current?.click()}>Add a photo or PDF</button>
        )}
        <input ref={fileRef} type="file" hidden accept="image/*,application/pdf" onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
          try { set({ receipt: await readReceipt(f), receiptPath: undefined }); setNoReceipt(false); } catch (x) { setErr((x as Error).message); }
        }} />
        {!d.receipt && <label className="ex-check"><input type="checkbox" checked={noReceipt} onChange={(e) => setNoReceipt(e.target.checked)} /> No receipt</label>}
      </div>
      {noReceipt && !d.receipt && (
        <label className="ex-why"><span>Why there is no receipt</span><input maxLength={300} value={d.noReceiptReason} onChange={(e) => set({ noReceiptReason: e.target.value })} placeholder="Lost; card statement attached to the next claim" /></label>
      )}
      <p className="muted small">Only you and Operations see this claim and its receipt.</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="ex-acts">
        <BusyButton busy={busy === 'send'} disabled={!!busy} onClick={() => save(true)}>Submit to Operations</BusyButton>
        <BusyButton busy={busy === 'save'} disabled={!!busy} className="btn secondary" onClick={() => save(false)}>Save, submit later</BusyButton>
        {onCancel && <button className="link" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ Operations

function byPerson(list: Expense[]) {
  const m = new Map<string, Expense[]>();
  for (const e of list) { const k = e.claimantName; m.set(k, [...(m.get(k) ?? []), e]); }
  return [...m].sort((a, b) => a[0].localeCompare(b[0]));
}

function Review({ list, onChange }: { list: Expense[]; onChange: () => void }) {
  if (!list.length) return <section className="card ex-sec"><h2>Nothing to review</h2><p className="muted">Claims appear here when someone submits them, and you are told each time.</p></section>;
  return (
    <>
      {byPerson(list).map(([who, xs]) => (
        <section key={who} className="card ex-sec">
          <header className="ex-sec-head"><h2>{who}</h2><span className="ex-sum">{xs.length} · {totals(xs)}</span></header>
          <ul className="ex-list">{xs.map((e) => <Row key={e.id} e={e} onChange={onChange}><Decide e={e} onChange={onChange} /></Row>)}</ul>
        </section>
      ))}
    </>
  );
}

function Decide({ e, onChange }: { e: Expense; onChange: () => void }) {
  const [back, setBack] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  if (!e.canDecide) return <span className="ex-own small muted">{e.mine ? 'Your own claim: your expenses deputy reviews it.' : 'Not yours to decide.'}</span>;
  const go = async (d: 'approve' | 'return') => {
    setBusy(d); setErr('');
    try { await api.reviewExpense(e.id, d, note); onChange(); } catch (x) { setErr((x as Error).message); } finally { setBusy(null); }
  };
  return (
    <span className="ex-decide">
      {back ? (
        <>
          <input aria-label="Why it is being sent back" placeholder="Why it is going back" value={note} onChange={(x) => setNote(x.target.value)} maxLength={1000} autoFocus />
          <BusyButton busy={busy === 'return'} disabled={!note.trim()} className="btn secondary" onClick={() => go('return')}>Send back</BusyButton>
          <button className="link" onClick={() => setBack(false)}>Cancel</button>
        </>
      ) : (
        <>
          <BusyButton busy={busy === 'approve'} onClick={() => go('approve')}>Approve</BusyButton>
          <button className="link" onClick={() => setBack(true)}>Send back</button>
        </>
      )}
      {err && <small className="err" role="alert">{err}</small>}
    </span>
  );
}

function Pay({ list, onChange }: { list: Expense[]; onChange: () => void }) {
  if (!list.length) return <section className="card ex-sec"><h2>Nothing to pay</h2><p className="muted">Approved claims wait here until you mark them paid.</p></section>;
  return <>{byPerson(list).map(([who, xs]) => <PayPerson key={who} who={who} xs={xs} onChange={onChange} />)}</>;
}

function PayPerson({ who, xs, onChange }: { who: string; xs: Expense[]; onChange: () => void }) {
  const own = xs.some((e) => !e.canDecide);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pay = async () => {
    setBusy(true); setErr('');
    try { await api.payExpenses(xs.map((e) => e.id), ref); onChange(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <section className="card ex-sec">
      <header className="ex-sec-head"><h2>{who}</h2><span className="ex-sum">{xs.length} · {totals(xs)}</span></header>
      <ul className="ex-list">{xs.map((e) => <Row key={e.id} e={e}><span className="pill p-now">Approved</span></Row>)}</ul>
      {own ? <p className="muted small">Your own claims: your expenses deputy marks them paid.</p> : (
        <div className="ex-payrow">
          <label><span>Payment reference <span className="muted">(optional)</span></span><input value={ref} onChange={(e) => setRef(e.target.value)} maxLength={80} placeholder="BACS 12 Dec" /></label>
          <BusyButton busy={busy} onClick={pay}>Mark {totals(xs)} paid</BusyButton>
        </div>
      )}
      <p className="muted small">Pay {who.split(' ')[0]} from the bank first; this only records that it has been paid.</p>
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}

function All({ list }: { list: Expense[] }) {
  const [status, setStatus] = useState<ExpenseStatus | ''>('');
  const [who, setWho] = useState('');
  const people = useMemo(() => [...new Set(list.map((e) => e.claimantName))].sort(), [list]);
  const xs = list.filter((e) => (!status || e.status === status) && (!who || e.claimantName === who)).sort((a, b) => b.spentOn.localeCompare(a.spentOn));
  const csv = () => {
    const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Person', 'Category', 'What', 'Where', 'Family', 'Amount', 'Currency', 'Status', 'Receipt', 'Reviewed by', 'Paid', 'Reference'],
      ...xs.map((e) => [e.spentOn, e.claimantName, CAT[e.category], e.description, e.merchant, e.familyName ?? '', e.amount.toFixed(2), e.currency, FULL[e.status],
        e.receipt ? 'Yes' : `No: ${e.noReceiptReason}`, e.reviewedByName ?? '', e.paidAt?.slice(0, 10) ?? '', e.paidRef])];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map(q).join(',')).join('\n')], { type: 'text/csv' }));
    a.download = `expenses-${localDay(0)}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <section className="card ex-sec">
      <div className="ex-tools">
        <select value={status} onChange={(e) => setStatus(e.target.value as ExpenseStatus | '')} aria-label="Status">
          <option value="">Every status</option>
          {(['submitted', 'approved', 'returned', 'paid'] as const).map((s) => <option key={s} value={s}>{FULL[s]}</option>)}
        </select>
        <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Person">
          <option value="">Everyone</option>
          {people.map((p) => <option key={p}>{p}</option>)}
        </select>
        <span className="ex-sum">{xs.length} · {totals(xs)}</span>
        <button className="btn secondary" onClick={csv} disabled={!xs.length}>Download CSV</button>
      </div>
      {xs.length ? <ul className="ex-list">{xs.map((e) => <Row key={e.id} e={e} who />)}</ul> : <p className="muted">Nothing matches.</p>}
      <p className="muted small">Drafts stay private to the person until they submit them.</p>
    </section>
  );
}
