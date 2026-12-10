import { useEffect, useRef, useState, type FormEvent } from 'react';
import { localDay } from './hooks';
import { api } from '../data';
import { useUser } from '../auth/AuthContext';
import type { Family, Stage, TaskPriority, TaskVisibility, User } from '../data/types';
import { STAGES, stageIndex } from '../content';
import { Seg } from './lin';
import { loadTeam, tasksChanged, type NewTaskPreset } from './team';
import type { TeamMember } from '../data/types';
import { DateInput } from './DateField';

// One form for every task the team gives: to a colleague, to a family member, or to the whole
// family; about a family or about nothing in particular. Opened from the + button in the header,
// the command menu, the Tasks page ("c") and a family's Tasks tab.

const day = (n: number) => localDay(n);
const nextMonday = () => localDay((8 - new Date().getDay()) % 7 || 7);
const EMPTY = { title: '', notes: '', familyId: '', assigneeId: '', due: '', priority: 'normal' as TaskPriority, visibility: 'team' as TaskVisibility, stage: '' as Stage | '', emailAssignee: false };

export default function NewTask() {
  const me = useUser();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [families, setFamilies] = useState<Family[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [made, setMade] = useState('');
  const title = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const show = (e: Event) => {
      const p = ((e as CustomEvent).detail ?? {}) as NewTaskPreset;
      setF({ ...EMPTY, familyId: p.familyId ?? '', assigneeId: p.assigneeId ?? '', visibility: p.familyId ? 'family' : 'team' });
      setErr(''); setMade(''); setOpen(true);
    };
    window.addEventListener('entruvant-new-task', show);
    return () => window.removeEventListener('entruvant-new-task', show);
  }, []);

  useEffect(() => {
    if (!open) return;
    setTimeout(() => title.current?.focus(), 0);
    // Advisers choose from their own families; the Ops lead from every family (0055).
    const own = api.myFamilies().catch(() => [] as Family[]);
    const all = me.teamRole === 'ops'
      ? api.hoursSummary().then((r) => r.map((x) => ({ id: x.familyId, name: x.familyName, stage: x.stage }) as Family)).catch(() => [] as Family[])
      : Promise.resolve([] as Family[]);
    Promise.all([own, all]).then(([a, b]) => {
      const m = new Map<string, Family>(); for (const f of [...b, ...a]) m.set(f.id, f);
      setFamilies([...m.values()].sort((x, y) => x.name.localeCompare(y.name)));
    });
    loadTeam(me.id).then(setTeam);
  }, [open, me.id, me.teamRole]);

  useEffect(() => {
    setMembers([]);
    if (open && f.familyId) api.familyMembers(f.familyId).then((m) => setMembers(m.filter((x) => x.role === 'family'))).catch(() => setMembers([]));
  }, [open, f.familyId]);

  if (!open) return null;

  const toFamily = !!f.familyId && (f.assigneeId === '' || members.some((m) => m.id === f.assigneeId));
  const toColleague = team.some((m) => m.id === f.assigneeId);
  // Who can see it: no family means team only; a family member's task must be visible to the family.
  const visibility: TaskVisibility = !f.familyId ? 'team' : members.some((m) => m.id === f.assigneeId) ? 'family' : f.visibility;
  // B13: email only when ticked, and only when there is someone other than you to tell.
  const canEmail = (!!f.assigneeId && f.assigneeId !== me.id) || (!!f.familyId && !f.assigneeId && visibility === 'family');
  const lockedVis = !f.familyId || members.some((m) => m.id === f.assigneeId);

  function pickAssignee(id: string) {
    const staff = team.some((m) => m.id === id);
    // A colleague's task is usually internal; a family's is usually for them to see. Either can be changed.
    setF({ ...f, assigneeId: id, visibility: staff ? 'team' : 'family' });
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!f.title.trim() || busy) return;
    if (f.familyId && !f.assigneeId && visibility === 'team') { setErr('Choose who it is for, or let the family see it.'); return; }
    setBusy(true); setErr('');
    try {
      const t = await api.createTask({ title: f.title, notes: f.notes, familyId: f.familyId || undefined, assigneeId: f.assigneeId || undefined, due: f.due || undefined, priority: f.priority, visibility, stage: f.stage || undefined, emailAssignee: canEmail && f.emailAssignee });
      tasksChanged();
      if (more) { setF({ ...f, title: '', notes: '' }); setMade(`Created “${t.title}”.`); title.current?.focus(); }
      else setOpen(false);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }

  const current = families.find((x) => x.id === f.familyId)?.stage;
  const later = !!current && !!f.stage && stageIndex(f.stage) > stageIndex(current);
  const who = f.assigneeId === me.id ? 'you' : team.find((m) => m.id === f.assigneeId)?.name ?? members.find((m) => m.id === f.assigneeId)?.name;
  const fam = families.find((x) => x.id === f.familyId)?.name;
  const summary = !f.familyId
    ? `${who ? `For ${who}` : 'Nobody yet'} · team only`
    : visibility === 'team' ? `For ${who ?? '…'} · about ${fam} · the family won’t see it`
    : later ? `For ${who ?? 'the whole family'} · ${fam} will see it when they reach ${STAGES.find((s) => s.id === f.stage)?.name}`
    : `For ${who ?? 'the whole family'} · ${fam} can see it`;

  return (
    <div className="cmdk-scrim" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <form className="cmdk nt" role="dialog" aria-label="New task" onSubmit={submit}
        onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(); }}>
        <div className="nt-top"><span className="lx-crumb">New task</span>{fam && <span className="rm-tag">{fam}</span>}<button type="button" className="rm-x" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
        <input ref={title} className="nt-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="What needs doing?" aria-label="Task" maxLength={300} />
        <textarea className="nt-notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Add details (optional)" aria-label="Details" rows={2} />

        <div className="nt-grid">
          <label>About
            <select value={f.familyId} onChange={(e) => setF({ ...f, stage: '', familyId: e.target.value, assigneeId: team.some((m) => m.id === f.assigneeId) ? f.assigneeId : '', visibility: e.target.value ? (toColleague ? 'team' : 'family') : 'team' })}>
              <option value="">No family (team task)</option>
              {families.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          <label>For
            <select value={f.assigneeId} onChange={(e) => pickAssignee(e.target.value)}>
              <option value="">{f.familyId ? 'Whole family' : 'Nobody yet'}</option>
              <optgroup label="Entruvant team">{team.map((m) => <option key={m.id} value={m.id}>{m.id === me.id ? `${m.name} (me)` : m.name}</option>)}</optgroup>
              {members.length > 0 && <optgroup label={fam ?? 'Family'}>{members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.status === 'invited' ? ' (invited)' : ''}</option>)}</optgroup>}
            </select>
          </label>
          <label>Due
            <DateInput value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
          </label>
          <div className="nt-field"><span>Priority</span>
            <Seg label="Priority" value={f.priority} onChange={(p) => setF({ ...f, priority: p })} options={[['high', 'High'], ['normal', 'Normal'], ['low', 'Low']]} />
          </div>
          {f.familyId && current && (
            <label className="nt-wide">Stage
              <select value={f.stage || current} onChange={(e) => setF({ ...f, stage: e.target.value === current ? '' : (e.target.value as Stage) })}>
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>{s.step} · {s.name}{s.id === current ? ' (current)' : stageIndex(s.id) > stageIndex(current) ? ' (hidden until they reach it)' : ''}</option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className="nt-chips" aria-label="Quick due dates">
          {[['Today', day(0)], ['Tomorrow', day(1)], ['Next Monday', nextMonday()], ['In 2 weeks', day(14)]].map(([l, d]) => (
            <button type="button" key={l} className={f.due === d ? 'on' : ''} onClick={() => setF({ ...f, due: f.due === d ? '' : d })}>{l}</button>
          ))}
        </div>

        <div className="nt-vis">
          <span>Who can see it</span>
          {lockedVis
            ? <b>{visibility === 'team' ? '🔒 Team only' : `The family and the team`}</b>
            : <Seg label="Who can see it" value={visibility} onChange={(v) => setF({ ...f, visibility: v })} options={[['family', 'Family and team'], ['team', '🔒 Team only']]} />}
        </div>

        {err && <p className="err small" role="alert" style={{ margin: '0 18px' }}>{err}</p>}
        <div className="nt-foot">
          <span className="small muted nt-sum">{made || summary}</span>
          {canEmail && <label className="nt-more" title="Sends one email saying a task is waiting: never what it is or who it is from"><input type="checkbox" checked={f.emailAssignee} onChange={(e) => setF({ ...f, emailAssignee: e.target.checked })} /> Tell them by email</label>}
          <label className="nt-more"><input type="checkbox" checked={more} onChange={(e) => setMore(e.target.checked)} /> Create more</label>
          <button className="lx-btn primary" disabled={!f.title.trim() || busy}>{busy ? 'Creating…' : 'Create task'} <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'}↵</kbd></button>
        </div>
        {toFamily && visibility === 'family' && !later && <p className="nt-note">The family will see this on their Tasks page.</p>}
      </form>
    </div>
  );
}
