import { useEffect, useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { HourLine, PlanLine, Stage, TimeEntry } from '../../data/types';
import { STAGES, stageName } from '../../content';
import { fmtH, hoursText, standardPlan, TRACKS, type Track } from '../../hours';
import { LineChart, Ring } from '../../ui/charts';
import { BusyButton } from '../../ui/stars';
import { localDay, useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

const today = () => localDay();
const errText = (x: unknown) => (x as Error).message;

/** Family detail, Hours tab: the family's hours budget like a project in Productive — burn, by stage, by person, over time, booked ahead, the plan and the log. */
export function FamilyHours({ familyId }: { familyId: string }) {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const [lines, entries, booked] = await Promise.all([
      api.hourLines(familyId), api.timeEntries(familyId), api.bookings(today(), plusDays(today(), 120)).catch(() => []),
    ]);
    return { lines, entries, booked: booked.filter((b) => b.familyId === familyId) };
  }, [familyId]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [who, setWho] = useState('all'); const [bill, setBill] = useState('all'); const [stage, setStage] = useState('all');
  if (!data) return <Loading error={error} />;
  if (data.lines.length === 0 && data.entries.length === 0) return <StartPlan familyId={familyId} onDone={reload} />;

  const { lines, entries, booked } = data;
  const lineOf = (id?: string) => lines.find((l) => l.id === id);
  const once = lines.filter((l) => !l.perYear), yearly = lines.filter((l) => l.perYear);
  const alloc = once.reduce((n, l) => n + l.allocated, 0), allocHi = once.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);
  const yearHi = yearly.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);
  const yr = today().slice(0, 4);
  const usedOnce = entries.filter((t) => !lineOf(t.lineId)?.perYear).reduce((n, t) => n + t.hours, 0);
  const usedYear = entries.filter((t) => lineOf(t.lineId)?.perYear && t.workedOn.startsWith(yr)).reduce((n, t) => n + t.hours, 0);
  const logged = entries.reduce((n, t) => n + t.hours, 0);
  const billable = entries.filter((t) => t.billable).reduce((n, t) => n + t.hours, 0);
  const unbilled = entries.filter((t) => t.billable && !t.invoicedAt && !t.inDraft).reduce((n, t) => n + t.hours, 0);
  const inDraft = entries.filter((t) => t.inDraft).reduce((n, t) => n + t.hours, 0);
  const bookedHours = booked.reduce((n, b) => n + b.hoursDay * workdays(b.starts > today() ? b.starts : today(), b.ends), 0);
  const left = allocHi - usedOnce;
  const health = !allocHi ? null : usedOnce > allocHi ? 'over' : usedOnce + bookedHours > allocHi ? 'tight' : 'ok';

  // Burn: cumulative hours by week since the first entry, against the plan's range.
  const first = entries.map((t) => t.workedOn).sort()[0] ?? today();
  const weeks: string[] = [];
  for (let w = mondayOf(first); w <= today(); w = plusDays(w, 7)) weeks.push(w);
  const cum = weeks.map((w) => entries.filter((t) => t.workedOn <= plusDays(w, 6) && !lineOf(t.lineId)?.perYear).reduce((n, t) => n + t.hours, 0));
  const people = [...new Set(entries.map((t) => t.who))].sort();
  const byPerson = people.map((p) => ({ p, h: entries.filter((t) => t.who === p).reduce((n, t) => n + t.hours, 0), b: entries.filter((t) => t.who === p && t.billable).reduce((n, t) => n + t.hours, 0) }));
  const stages = STAGES.filter((s) => lines.some((l) => l.stage === s.id));
  const byStage = stages.map((s) => {
    const ls = lines.filter((l) => l.stage === s.id && !l.perYear), ids = new Set(ls.map((l) => l.id));
    return { s, top: ls.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0), used: entries.filter((t) => t.lineId && ids.has(t.lineId)).reduce((n, t) => n + t.hours, 0) };
  }).filter((x) => x.top > 0 || x.used > 0);
  const shown = entries.filter((t) => (who === 'all' || t.who === who) && (bill === 'all' || (bill === 'b' ? t.billable : !t.billable))
    && (stage === 'all' || (stage === 'none' ? !t.lineId : lineOf(t.lineId)?.stage === stage)));

  return (
    <div className="stack hb">
      <section className="card hb-top">
        <div className="hb-rings">
          <Ring value={usedOnce} of={allocHi || 1} size={132} color={health === 'over' ? undefined : '#2F5D9E'} label="One-off work" sub={allocHi ? `${fmtH(usedOnce)} of ${fmtH(alloc)}${allocHi !== alloc ? `–${fmtH(allocHi)}` : ''} h` : 'No one-off lines'} />
          {yearHi > 0 && <Ring value={usedYear} of={yearHi} size={132} color="#2E8B62" label={`Each year (${yr})`} sub={`${fmtH(usedYear)} of ${fmtH(yearHi)} h`} />}
          <Ring value={billable} of={logged || 1} size={132} color="#C8871F" label="Billable" sub={`${fmtH(billable)} of ${fmtH(logged)} h logged`} />
        </div>
        <dl className="hb-facts">
          <div><dt>Budget health</dt><dd>{health === null ? <span className="muted">No one-off budget</span> : <span className={`hb-health ${health}`}>{health === 'over' ? 'Over the plan' : health === 'tight' ? 'Booked time will pass the plan' : 'On track'}</span>}</dd></div>
          <div><dt>Left in the plan</dt><dd className={left < 0 ? 'hr-over' : ''}>{allocHi ? `${fmtH(left)} h` : '–'}</dd></div>
          <div><dt>Booked ahead</dt><dd>{fmtH(bookedHours)} h</dd></div>
          <div><dt>To invoice</dt><dd>{fmtH(unbilled)} h{inDraft ? <small> · {fmtH(inDraft)} in a draft</small> : null}</dd></div>
          <div><dt>Last worked</dt><dd>{entries[0] ? fmtDate(entries.map((t) => t.workedOn).sort().pop()!) : '–'}</dd></div>
        </dl>
      </section>

      <div className="db-grid db-two">
        <section className="card">
          <LineChart title="Burn" total={`${fmtH(usedOnce)} h`} unit=" h" labels={weeks.map((w) => new Date(`${w}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }))}
            series={[{ name: 'Used, one-off work', values: cum, area: true }]} target={allocHi || undefined} targetLabel={allocHi !== alloc ? `Top of the plan (${fmtH(allocHi)})` : 'The plan'} />
        </section>
        <section className="card">
          <p className="lbl">By stage</p>
          <div className="hb-stages">{byStage.map(({ s, top, used }) => (
            <div key={s.id} className="hb-r"><em>{s.name.replace(/^Stage \d+: /, '')}</em>
              <div className={`bar${used > top ? ' hb-overbar' : ''}`}><i style={{ width: `${top ? Math.min(100, (used / top) * 100) : 100}%` }} /></div>
              <b className={used > top ? 'hr-over' : ''}>{fmtH(used)}<small> / {fmtH(top)}</small></b></div>))}
          </div>
          <p className="lbl" style={{ marginTop: 10 }}>By person</p>
          <div className="hb-stages">{byPerson.map(({ p, h, b }) => (
            <div key={p} className="hb-r"><em>{p.split(' ')[0]}</em><div className="bar"><i style={{ width: `${logged ? (h / logged) * 100 : 0}%` }} /></div><b>{fmtH(h)}<small> · {fmtH(b)} billable</small></b></div>))}
          </div>
        </section>
      </div>

      <LogTime familyId={familyId} lines={lines} onDone={reload} />

      <div className="db-grid db-two">
        <section className="card">
          <div className="hr-head"><p className="lbl">Booked ahead</p><span className="muted small">Planned time the team has set aside.</span></div>
          {booked.length === 0 ? <p className="muted">Nothing booked.</p> : <ul className="plain db-list">{booked.map((b) => (
            <li key={b.id}><b>{b.who.split(' ')[0]}</b><span className="muted">{fmtH(b.hoursDay)} h a day · {fmtDate(b.starts)} to {fmtDate(b.ends)}{b.item ? ` · ${b.item}` : ''}</span></li>))}</ul>}
          <BookTime familyId={familyId} lines={lines} onDone={reload} />
        </section>
        <section className="card">
          <p className="lbl">What the family sees</p>
          <p className="small">Each line of the plan and its hours, under Hours on their Journey page. Never the log, who worked, or what has been invoiced.</p>
        </section>
      </div>

      <section className="card">
        <div className="hr-head"><p className="lbl">The plan</p><span className="muted small">The family sees each line and its hours, never what was logged.</span></div>
        <table className="grid hr-tbl">
          <thead><tr><th>Work</th><th className="num">Allocated</th><th className="num">Logged</th><th>Used</th><th /></tr></thead>
          <tbody>
            {stages.map((s) => [
              <tr key={s.id} className="hr-stage"><td colSpan={5}>{s.name}</td></tr>,
              ...lines.filter((l) => l.stage === s.id).map((l) => editing === l.id
                ? <tr key={l.id}><td colSpan={5}><LineForm familyId={familyId} line={l} onDone={() => { setEditing(null); reload(); }} /></td></tr>
                : <LineRow key={l.id} l={l} onEdit={() => setEditing(l.id)} />),
            ])}
            {entries.some((t) => !t.lineId) && <tr><td className="muted">Not against a line</td><td /><td className="num">{fmtH(entries.filter((t) => !t.lineId).reduce((n, t) => n + t.hours, 0))}</td><td /><td /></tr>}
          </tbody>
        </table>
        {editing === 'new'
          ? <LineForm familyId={familyId} onDone={() => { setEditing(null); reload(); }} />
          : <button className="link" onClick={() => setEditing('new')}>Add a line</button>}
      </section>

      <section className="card">
        <div className="hr-head">
          <p className="lbl">Time logged</p>
          <div className="hb-filters">
            <select aria-label="Who" value={who} onChange={(e) => setWho(e.target.value)}><option value="all">Everyone</option>{people.map((p) => <option key={p} value={p}>{p}</option>)}</select>
            <select aria-label="Stage" value={stage} onChange={(e) => setStage(e.target.value)}><option value="all">All stages</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name.replace(/^Stage \d+: /, '')}</option>)}<option value="none">Not against a line</option></select>
            <select aria-label="Billing" value={bill} onChange={(e) => setBill(e.target.value)}><option value="all">Billable or not</option><option value="b">Billable</option><option value="n">Not billable</option></select>
          </div>
        </div>
        {shown.length === 0 ? <p className="muted">Nothing logged{entries.length ? ' that matches' : ' yet'}.</p> : (
          <table className="grid hr-log">
            <thead><tr><th>Date</th><th>Who</th><th>Work</th><th className="num">Hours</th><th>Billing</th><th /></tr></thead>
            <tbody>{shown.map((t) => <EntryRow key={t.id} t={t} canRemove={t.editable ?? (!t.invoicedAt && (t.userId === me.id || me.teamRole === 'ops'))} onDone={reload} />)}</tbody>
            <tfoot><tr><th colSpan={3}>{shown.length} {shown.length === 1 ? 'entry' : 'entries'}</th><th className="num">{fmtH(shown.reduce((n, t) => n + t.hours, 0))}</th><th colSpan={2} /></tr></tfoot>
          </table>
        )}
      </section>
    </div>
  );
}

function BookTime({ familyId, lines, onDone }: { familyId: string; lines: HourLine[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ lineId: '', starts: today(), ends: plusDays(today(), 14), hoursDay: '2', note: '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  if (!open) return <button className="link" onClick={() => setOpen(true)}>Book time ahead</button>;
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.saveBooking(null, { familyId, lineId: f.lineId || undefined, starts: f.starts, ends: f.ends, hoursDay: Number(f.hoursDay), note: f.note }); setOpen(false); onDone(); }
    catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <form className="hr-linef" onSubmit={save}>
      <div className="hr-row">
        <label className="hr-w">Work<select value={f.lineId} onChange={(e) => setF({ ...f, lineId: e.target.value })}><option value="">Any</option>{lines.map((l) => <option key={l.id} value={l.id}>{l.item}</option>)}</select></label>
        <label>From<input type="date" required value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
        <label>To<input type="date" required min={f.starts} value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
        <label>Hours a day<input type="number" min="0.25" max="12" step="0.25" required value={f.hoursDay} onChange={(e) => setF({ ...f, hoursDay: e.target.value })} /></label>
      </div>
      <label>Note<input maxLength={300} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></label>
      <div className="cal-btns"><BusyButton busy={busy}>Book</BusyButton><button type="button" className="btn ghost" onClick={() => setOpen(false)}>Cancel</button></div>
      {err && <p className="err" role="alert">{err}</p>}
    </form>
  );
}

const plusDays = (d: string, n: number) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const mondayOf = (d: string) => plusDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const workdays = (a: string, b: string) => { let n = 0; for (let d = a; d <= b; d = plusDays(d, 1)) { const w = new Date(`${d}T12:00:00`).getDay(); if (w !== 0 && w !== 6) n++; } return n; };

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
  const [children, setChildren] = useState(0);
  const [tracks, setTracks] = useState<Track[]>(['family']);
  useEffect(() => { api.myFamilies().then((fs) => { const t = fs.find((f) => f.id === familyId)?.tracks; if (t?.length) setTracks(t); }).catch(() => {}); }, [familyId]);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const plan = standardPlan(children, tracks);
  const once = plan.filter((l) => !l.perYear), yearly = plan.filter((l) => l.perYear);
  const lo = once.reduce((n, l) => n + l.allocated, 0), hi = once.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);
  const ylo = yearly.reduce((n, l) => n + l.allocated, 0), yhi = yearly.reduce((n, l) => n + (l.allocatedMax ?? l.allocated), 0);
  const go = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      // Saved line by line so the plan follows the family's Discovery tracks.
      for (const [i, l] of plan.entries()) await api.saveHourLine(null, familyId, { ...l, position: i + 1 });
      onDone();
    } catch (x) { setErr(errText(x)); } finally { setBusy(false); }
  };
  return (
    <div className="stack hb">
      <section className="card hb-start">
        <div>
          <p className="lbl">No hours plan yet</p>
          <h2>Set out this family’s hours budget</h2>
          <p className="muted">Start from the standard client journey, then change any line. Once it is set out, this tab tracks the budget like a project: hours used against the plan, burn over time, by stage and by person, time booked ahead, and what is ready to invoice.</p>
        </div>
        <form className="hb-startf" onSubmit={go}>
          <label>Children taking part in Discovery
            <span className="hb-step"><button type="button" aria-label="Fewer" onClick={() => setChildren(Math.max(0, children - 1))}>−</button><b>{children}</b><button type="button" aria-label="More" onClick={() => setChildren(Math.min(20, children + 1))}>+</button></span>
          </label>
          <fieldset className="hb-tracks"><legend>Discovery tracks</legend>
            {TRACKS.map(([t, n]) => <label key={t} className="tt-chk"><input type="checkbox" checked={tracks.includes(t)} disabled={t === 'family' && tracks.length === 1 && tracks[0] === 'family'}
              onChange={(e) => setTracks(e.target.checked ? [...tracks, t] : tracks.filter((x) => x !== t).length ? tracks.filter((x) => x !== t) : ['family'])} /> {n}</label>)}
          </fieldset>
          <div className="hb-tot"><span>One-off work</span><b>{fmtH(lo)}{hi !== lo ? `–${fmtH(hi)}` : ''} h</b><small>plus travel for Cornerstone and the Mantle</small></div>
          <div className="hb-tot"><span>Each year after</span><b>{fmtH(ylo)}–{fmtH(yhi)} h</b><small>check-ins and specialist coordination</small></div>
          <BusyButton busy={busy}>Set out the standard plan</BusyButton>
          {err && <p className="err" role="alert">{err}</p>}
        </form>
      </section>
      <section className="card">
        <div className="hr-head"><p className="lbl">The plan you will start with</p><span className="muted small">The family sees each line and its hours once it is set out.</span></div>
        <div className="hb-preview">
          {STAGES.filter((s) => plan.some((l) => l.stage === s.id)).map((s) => {
            const ls = plan.filter((l) => l.stage === s.id);
            return (
              <div key={s.id}>
                <h3>{s.name.replace(/^Stage \d+: /, '')}</h3>
                <ul className="plain">{ls.map((l) => <li key={l.item}><span>{l.item}{l.note && <span className="muted"> · {l.note}</span>}</span><b>{hoursText(l).replace(' hours', ' h').replace(' hour', ' h')}</b></li>)}</ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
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
