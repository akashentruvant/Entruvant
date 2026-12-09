import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { HourLine, PlanLine, Stage, TimeEntry } from '../../data/types';
import { STAGES, stageName } from '../../content';
import { fmtH, hoursText } from '../../hours';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const today = () => new Date().toISOString().slice(0, 10);
const errText = (x: unknown) => (x as Error).message;

/** Family detail, Hours tab: the plan (allocated) against time logged, the log, and a form to log time. */
export function FamilyHours({ familyId }: { familyId: string }) {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const [lines, entries] = await Promise.all([api.hourLines(familyId), api.timeEntries(familyId)]);
    return { lines, entries };
  }, [familyId]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  if (!data) return <Loading error={error} />;
  if (data.lines.length === 0 && data.entries.length === 0) return <StartPlan familyId={familyId} onDone={reload} />;

  const once = data.lines.filter((l) => !l.perYear);
  const alloc = once.reduce((n, l) => n + l.allocated, 0), allocHi = once.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);
  const logged = data.entries.reduce((n, t) => n + t.hours, 0);
  const unbilled = data.entries.filter((t) => t.billable && !t.invoicedAt).reduce((n, t) => n + t.hours, 0);
  const off = data.entries.filter((t) => !t.lineId).reduce((n, t) => n + t.hours, 0);

  return (
    <div className="stack">
      <div className="hr-kpis">
        <div><span>Allocated</span><b>{fmtH(alloc)}{allocHi !== alloc ? `–${fmtH(allocHi)}` : ''}</b><small>hours, one-off work</small></div>
        <div><span>Logged</span><b>{fmtH(logged)}</b><small>hours in all</small></div>
        <div><span>Not yet invoiced</span><b>{fmtH(unbilled)}</b><small>billable hours</small></div>
      </div>

      <LogTime familyId={familyId} lines={data.lines} onDone={reload} />

      <section className="card">
        <div className="hr-head"><p className="lbl">The plan</p><span className="small muted">The family sees each line and its hours, never what was logged.</span></div>
        <table className="grid hr-tbl">
          <thead><tr><th>Work</th><th className="num">Allocated</th><th className="num">Logged</th><th>Used</th><th /></tr></thead>
          <tbody>
            {STAGES.filter((s) => data.lines.some((l) => l.stage === s.id)).map((s) => [
              <tr key={s.id} className="hr-stage"><td colSpan={5}>{s.name}</td></tr>,
              ...data.lines.filter((l) => l.stage === s.id).map((l) => editing === l.id
                ? <tr key={l.id}><td colSpan={5}><LineForm familyId={familyId} line={l} onDone={() => { setEditing(null); reload(); }} /></td></tr>
                : <LineRow key={l.id} l={l} onEdit={() => setEditing(l.id)} />),
            ])}
            {off > 0 && <tr><td className="muted">Not against a line</td><td /><td className="num">{fmtH(off)}</td><td /><td /></tr>}
          </tbody>
        </table>
        {editing === 'new'
          ? <LineForm familyId={familyId} onDone={() => { setEditing(null); reload(); }} />
          : <button className="link" onClick={() => setEditing('new')}>Add a line</button>}
      </section>

      <section className="card">
        <p className="lbl">Time logged</p>
        {data.entries.length === 0 ? <p className="muted">Nothing logged yet.</p> : (
          <table className="grid hr-log">
            <thead><tr><th>Date</th><th>Who</th><th>Work</th><th className="num">Hours</th><th>Billing</th><th /></tr></thead>
            <tbody>{data.entries.map((t) => <EntryRow key={t.id} t={t} canRemove={!t.invoicedAt && (t.userId === me.id || me.teamRole === 'ops')} onDone={reload} />)}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function LineRow({ l, onEdit }: { l: HourLine; onEdit: () => void }) {
  const top = l.allocatedMax ?? l.allocated;
  const pct = top ? Math.min(100, (l.logged / top) * 100) : l.logged ? 100 : 0;
  const over = l.logged > top && !l.perYear;
  return (
    <tr>
      <td>{l.item}{l.note && <span className="muted small"> · {l.note}</span>}</td>
      <td className="num">{hoursText(l).replace(/ hours?/, '')}</td>
      <td className={`num${over ? ' hr-over' : ''}`}>{fmtH(l.logged)}</td>
      <td><div className={`bar hr-bar${over ? ' over' : ''}`}><i style={{ width: `${pct}%` }} /></div></td>
      <td><button className="link" onClick={onEdit}>Edit</button></td>
    </tr>
  );
}

function EntryRow({ t, canRemove, onDone }: { t: TimeEntry; canRemove: boolean; onDone: () => void }) {
  const [err, setErr] = useState('');
  const remove = async () => {
    if (!confirm(`Remove ${fmtH(t.hours)} hours on ${fmtDate(t.workedOn)}?`)) return;
    try { await api.deleteTime(t.id); onDone(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <tr>
      <td>{fmtDate(t.workedOn)}</td>
      <td>{t.who.split(' ')[0]}</td>
      <td>{t.item ?? <span className="muted">Other</span>}{t.note && <span className="muted small"> · {t.note}</span>}{err && <span className="err small"> {err}</span>}</td>
      <td className="num">{fmtH(t.hours)}</td>
      <td>{!t.billable ? <span className="pill p-later">Not billable</span> : t.invoicedAt ? <span className="pill p-done">{t.invoiceRef}</span> : <span className="pill p-next">To invoice</span>}</td>
      <td>{canRemove && <button className="link" onClick={remove}>Remove</button>}</td>
    </tr>
  );
}

function LogTime({ familyId, lines, onDone }: { familyId: string; lines: HourLine[]; onDone: () => void }) {
  const [f, setF] = useState({ lineId: '', workedOn: today(), hours: '', billable: true, note: '' });
  const [err, setErr] = useState(''); const [ok, setOk] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setOk('');
    const h = Number(f.hours);
    if (!(h > 0 && h <= 24)) return setErr('Hours are more than 0 and at most 24 (use 0.25 for a quarter of an hour).');
    try {
      await api.logTime({ familyId, lineId: f.lineId || undefined, workedOn: f.workedOn, hours: h, billable: f.billable, note: f.note });
      setF({ ...f, hours: '', note: '' }); setOk(`${fmtH(h)} hours logged.`); onDone();
    } catch (x) { setErr(errText(x)); }
  };
  return (
    <form className="card hr-logf" onSubmit={save}>
      <p className="lbl">Log time</p>
      <div className="hr-row">
        <label className="hr-w">Work
          <select value={f.lineId} onChange={(e) => setF({ ...f, lineId: e.target.value })}>
            <option value="">Other (not in the plan)</option>
            {STAGES.filter((s) => lines.some((l) => l.stage === s.id)).map((s) => (
              <optgroup key={s.id} label={s.name}>{lines.filter((l) => l.stage === s.id).map((l) => <option key={l.id} value={l.id}>{l.item}</option>)}</optgroup>
            ))}
          </select>
        </label>
        <label>Date<input type="date" required max={today()} value={f.workedOn} onChange={(e) => setF({ ...f, workedOn: e.target.value })} /></label>
        <label>Hours<input type="number" required min="0.25" max="24" step="0.25" inputMode="decimal" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} /></label>
      </div>
      <div className="hr-row">
        <label className="hr-w">Note (team only)<input maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        <label><input type="checkbox" checked={f.billable} onChange={(e) => setF({ ...f, billable: e.target.checked })} /> Billable</label>
        <button className="btn">Log</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}{ok && <p className="ok" role="status">{ok}</p>}
    </form>
  );
}

function LineForm({ familyId, line, onDone }: { familyId: string; line?: HourLine; onDone: () => void }) {
  const [f, setF] = useState<PlanLine>(line ?? { stage: 'discovery', item: '', allocated: 1, perYear: false, note: '' });
  const [err, setErr] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (f.allocatedMax != null && f.allocatedMax < f.allocated) return setErr('The top of the range is below the bottom.');
    try { await api.saveHourLine(line?.id ?? null, familyId, f); onDone(); } catch (x) { setErr(errText(x)); }
  };
  const remove = async () => {
    if (!line || !confirm(`Remove “${line.item}” from the plan? Time already logged against it stays, as “Other”.`)) return;
    try { await api.deleteHourLine(line.id); onDone(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <form className="hr-linef" onSubmit={save}>
      <div className="hr-row">
        <label>Stage<select value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Stage })}>{STAGES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label className="hr-w">Work (the family reads this)<input required minLength={2} maxLength={120} value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} /></label>
      </div>
      <div className="hr-row">
        <label>Hours<input type="number" required min="0" max="500" step="0.5" value={f.allocated} onChange={(e) => setF({ ...f, allocated: Number(e.target.value) })} /></label>
        <label>Up to (optional)<input type="number" min="0" max="500" step="0.5" value={f.allocatedMax ?? ''} onChange={(e) => setF({ ...f, allocatedMax: e.target.value === '' ? undefined : Number(e.target.value) })} /></label>
        <label className="hr-w">Note for the family<input maxLength={300} value={f.note} placeholder="plus travel" onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
        <label><input type="checkbox" checked={f.perYear} onChange={(e) => setF({ ...f, perYear: e.target.checked })} /> Each year</label>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="cal-btns"><button className="btn">{line ? 'Save' : 'Add line'}</button><button type="button" className="btn ghost" onClick={onDone}>Cancel</button>{line && <button type="button" className="link" onClick={remove}>Remove line</button>}</div>
    </form>
  );
}

function StartPlan({ familyId, onDone }: { familyId: string; onDone: () => void }) {
  const [children, setChildren] = useState('0');
  const [err, setErr] = useState('');
  const go = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api.applyStandardHours(familyId, Math.max(0, Math.min(20, Number(children) || 0))); onDone(); } catch (x) { setErr(errText(x)); }
  };
  return (
    <form className="card" onSubmit={go}>
      <p className="lbl">No plan yet</p>
      <p>Start from the standard client journey: Snapshot 7 hours, Discovery 8 hours for the leader and 8 for their spouse, 8 for every two children, Cornerstone 10 to 16 hours plus travel, Blueprint 5, then quarterly check-ins (16 a year), specialist coordination (20 to 40 a year) and the Mantle (10 to 16 plus travel). Change any line afterwards.</p>
      <div className="hr-row">
        <label>Children taking part in Discovery<input type="number" min="0" max="20" value={children} onChange={(e) => setChildren(e.target.value)} /></label>
        <button className="btn">Set out the standard plan</button>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

/** Ops lead: every family's plan against time logged, and what is ready to invoice. */
export default function HoursOverview() {
  const me = useUser();
  const { data, error, reload } = useLoad(() => api.hoursSummary(), [me.id]);
  const [inv, setInv] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  if (me.teamRole !== 'ops') return <><PageHead label="Hours" title="Hours and invoicing" /><p className="muted">Invoicing is with the Ops lead. Log your time on each family’s Hours tab.</p></>;
  if (!data) return <Loading error={error} />;
  const total = data.reduce((n, r) => n + r.unbilled, 0);
  return (
    <>
      <PageHead label="Hours" title="Hours and invoicing">
        Each family’s plan against the time the team has logged. Raise the invoice in the accounts system, then mark the hours here with its number. Hours only: no rates are kept in the portal.
      </PageHead>
      <div className="hr-kpis"><div><span>Ready to invoice</span><b>{fmtH(total)}</b><small>billable hours, all families</small></div></div>
      <section className="card">
        <table className="grid hr-sum">
          <thead><tr><th>Family</th><th>Stage</th><th className="num">Allocated</th><th className="num">Logged</th><th className="num">To invoice</th><th>Last work</th><th /></tr></thead>
          <tbody>
            {data.map((r) => [
              <tr key={r.familyId}>
                <td><button className="link" aria-expanded={open === r.familyId} onClick={() => setOpen(open === r.familyId ? null : r.familyId)}>{r.familyName}</button></td>
                <td>{stageName(r.stage)}</td>
                <td className="num">{r.allocated ? `${fmtH(r.allocated)}${r.allocatedMax !== r.allocated ? `–${fmtH(r.allocatedMax)}` : ''}` : <span className="muted">No plan</span>}</td>
                <td className="num">{fmtH(r.logged)}</td>
                <td className="num"><b>{fmtH(r.unbilled)}</b></td>
                <td>{r.lastWorked ? fmtDate(r.lastWorked) : ''}</td>
                <td>{r.unbilled > 0 && <button className="link" onClick={() => setInv(inv === r.familyId ? null : r.familyId)}>Mark invoiced</button>}</td>
              </tr>,
              inv === r.familyId && <tr key={r.familyId + '-i'}><td colSpan={7}><Invoice familyId={r.familyId} name={r.familyName} onDone={() => { setInv(null); reload(); }} /></td></tr>,
              open === r.familyId && <tr key={r.familyId + '-h'} className="hr-open"><td colSpan={7}><FamilyHours familyId={r.familyId} /></td></tr>,
            ])}
          </tbody>
        </table>
      </section>
    </>
  );
}

function Invoice({ familyId, name, onDone }: { familyId: string; name: string; onDone: () => void }) {
  const [upto, setUpto] = useState(today());
  const [ref, setRef] = useState('');
  const [err, setErr] = useState('');
  const go = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try {
      const n = await api.markInvoiced(familyId, upto, ref);
      if (n === 0) return setErr('No billable hours to that date.');
      onDone();
    } catch (x) { setErr(errText(x)); }
  };
  return (
    <form className="hr-row hr-inv" onSubmit={go}>
      <label>Billable hours for {name} up to<input type="date" required value={upto} onChange={(e) => setUpto(e.target.value)} /></label>
      <label>Invoice number<input required maxLength={60} value={ref} onChange={(e) => setRef(e.target.value)} placeholder="INV-2027-001" /></label>
      <button className="btn">Mark invoiced</button>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}
