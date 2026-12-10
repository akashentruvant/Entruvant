import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useUser } from '../auth/AuthContext';
import { api } from '../data';
import type { RoadmapVote, RoadmapVoteRow } from '../data/types';
import type { Audience } from '../changelog';
import { PROJECTS, ROADMAP, type Horizon, type RItem, type RStatus } from '../roadmap';
import { MORE } from '../roadmapMore';

// Roadmap, in the spirit of a fast issue tracker: dense rows, status icons, a
// side panel, keyboard navigation (j/k or arrows, Enter, Esc).

type View = 'list' | 'board';
type Filter = 'all' | Audience;

const STATUS: Record<RStatus, string> = { done: 'Done', in_progress: 'In progress', planned: 'Planned', exploring: 'Exploring', parked: 'Parked' };
const HORIZON: { id: Horizon; label: string; hint: string }[] = [
  { id: 'now', label: 'Now', hint: 'Being built' },
  { id: 'next', label: 'Next', hint: 'Coming soon' },
  { id: 'later', label: 'Later', hint: 'On the horizon' },
  { id: 'shipped', label: 'Done', hint: 'Already in the portal' },
];
const AUD: Record<Audience, string> = { family: 'Families', partner: 'Partners', charity: 'Charities', team: 'Team' };

export function StatusIcon({ s }: { s: RStatus }) {
  const c = { done: '#1E5631', in_progress: '#C8871F', planned: '#8A94A3', exploring: '#8A94A3', parked: '#B4BAC3' }[s];
  return (
    <svg className="rm-si" viewBox="0 0 16 16" width="15" height="15" aria-label={STATUS[s]} role="img">
      {s === 'exploring' && <circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" strokeDasharray="2.2 2.2" />}
      {s === 'planned' && <circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" />}
      {s === 'in_progress' && <><circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" /><path d="M8 4a4 4 0 0 1 0 8z" fill={c} /></>}
      {s === 'done' && <><circle cx="8" cy="8" r="7" fill={c} /><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>}
      {s === 'parked' && <><circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" /><path d="M4.5 11.5l7-7" stroke={c} strokeWidth="1.6" /></>}
    </svg>
  );
}

const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export default function Roadmap() {
  const me = useUser();
  const team = me.role === 'advisor';
  const audience: Audience | null = me.role === 'family' ? 'family' : me.role === 'partner' ? 'partner' : null;
  const [view, setView] = useState<View>(() => (localStorage.getItem('rm_view') as View) || (team ? 'list' : 'board'));
  const [filter, setFilter] = useState<Filter>('all');
  const [params] = useSearchParams();
  const [open, setOpen] = useState<string | null>(() => params.get('item'));
  // Votes: a family sees its own family's; the team sees everyone's.
  const [mine, setMine] = useState<RoadmapVote[]>([]);
  const [all, setAll] = useState<RoadmapVoteRow[]>([]);
  const loadVotes = useCallback(() => {
    if (me.role === 'family') api.myRoadmapVotes().then(setMine).catch(() => {});
    if (me.role === 'advisor') api.roadmapVoteList().then(setAll).catch(() => {});
  }, [me.role]);
  useEffect(loadVotes, [loadVotes]);
  const familyVotes = (id: string) => mine.filter((v) => v.itemId === id);
  const iVoted = (id: string) => mine.some((v) => v.itemId === id && v.mine);
  const teamVotes = (id: string) => all.filter((v) => v.itemId === id && !v.isTest);
  const canVote = (i: RItem) => me.role === 'family' && i.status !== 'done';
  const [cursor, setCursor] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => localStorage.setItem('rm_view', view), [view]);

  /** What this person sees, in their own words. */
  const items = useMemo(() => ROADMAP
    .filter((i) => (audience ? i.for.includes(audience) : filter === 'all' || (filter === 'team' ? i.for.length === 1 : i.for.includes(filter))))
    .map((i) => {
      const own = audience === 'family' ? i.family : audience === 'partner' ? i.partner : undefined;
      return own ? { ...i, ...own } : i;
    }), [audience, filter]);

  // Groups: the team sees projects; families and partners see Now / Next / Later / Done.
  const groups = useMemo(() => (team
    ? PROJECTS.map((p) => ({ key: p.id, title: `${p.name}`, sub: p.when, items: items.filter((i) => i.project === p.id) }))
    : HORIZON.map((h) => ({ key: h.id, title: h.label, sub: h.hint, items: items.filter((i) => i.horizon === h.id) }))
  ).filter((g) => g.items.length), [team, items]);

  const flat = useMemo(() => (view === 'list' ? groups.flatMap((g) => g.items) : HORIZON.flatMap((h) => items.filter((i) => i.horizon === h.id))), [view, groups, items]);
  const current = flat.find((i) => i.id === open);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if (e.key === 'Escape' && open) { setOpen(null); return; }
      if (['j', 'ArrowDown'].includes(e.key)) { e.preventDefault(); const n = Math.min(flat.length - 1, cursor + 1); setCursor(n); if (open) setOpen(flat[n].id); }
      if (['k', 'ArrowUp'].includes(e.key)) { e.preventDefault(); const n = Math.max(0, cursor - 1); setCursor(n); if (open) setOpen(flat[n].id); }
      if (e.key === 'Enter' && flat[cursor]) setOpen(flat[cursor].id);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [flat, cursor, open]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${cursor}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [cursor]);

  const select = (i: RItem) => { setCursor(flat.findIndex((x) => x.id === i.id)); setOpen(i.id); };
  const shipped = items.filter((i) => i.status === 'done').length;

  return (
    <div className={`rm ${current ? 'rm-has-panel' : ''}`}>
      <div className="rm-head">
        <div>
          <p className="lbl">Roadmap</p>
          <h1>{team ? 'What we are building' : audience === 'family' ? 'What is coming for your family' : 'What is coming for partners'}</h1>
          <p className="muted rm-lead">
            {team ? `${items.length} items · ${shipped} done. Families and partners see only their items, in their words, without dates.`
              : 'What we are working on and what comes next. Plans can change; we will tell you here when they do.'}
          </p>
          <p className="small"><Link to="/suggest">Something missing? Suggest a feature</Link>{team && <> · <Link to="/advisor/requests">Feature requests</Link></>}</p>
        </div>
      </div>

      <div className="rm-bar">
        <div className="rm-seg" role="tablist" aria-label="View">
          {(['list', 'board'] as View[]).map((v) => (
            <button key={v} role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>
              {v === 'list' ? 'List' : 'Board'}
            </button>
          ))}
        </div>
        {team && (
          <div className="rm-chips" role="group" aria-label="Who it affects">
            {(['all', 'family', 'partner', 'team'] as Filter[]).map((f) => (
              <button key={f} className={filter === f ? 'on' : ''} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {f === 'all' ? 'Everything' : f === 'team' ? 'Team only' : `Seen by ${AUD[f].toLowerCase()}`}
              </button>
            ))}
          </div>
        )}
        <span className="rm-keys" aria-hidden="true"><kbd>j</kbd><kbd>k</kbd> move · <kbd>↵</kbd> open · <kbd>esc</kbd> close</span>
      </div>

      {view === 'list' ? (
        <div className="rm-list" ref={listRef}>
          {groups.map((g) => {
            const done = g.items.filter((i) => i.status === 'done').length;
            return (
              <section key={g.key} className="rm-group">
                <header>
                  <b>{g.title}</b><span className="rm-count">{g.items.length}</span>
                  {team && <span className="rm-prog" title={`${done} of ${g.items.length} done`}><i style={{ width: `${(done / g.items.length) * 100}%` }} /></span>}
                  <span className="rm-sub">{g.sub}</span>
                </header>
                {g.items.map((i) => {
                  const n = flat.indexOf(i);
                  return (
                    <button key={i.id} data-i={n} className={`rm-row ${n === cursor ? 'cur' : ''} ${open === i.id ? 'sel' : ''}`}
                      onClick={() => select(i)} onMouseMove={() => n !== cursor && setCursor(n)}>
                      <StatusIcon s={i.status} />
                      {team && <span className="rm-id">{i.id}</span>}
                      <span className="rm-title">{i.title}</span>
                      <span className="rm-meta">
                        {team && i.for.filter((a) => a !== 'team').map((a) => <span key={a} className={`rm-tag t-${a}`}>{AUD[a]}</span>)}
                        {!team && <span className="rm-tag">{STATUS[i.status]}</span>}
                        {canVote(i) && iVoted(i.id) && <span className="rm-voted">You asked for this</span>}
                        {team && teamVotes(i.id).length > 0 && <span className="rm-votes" title="Families who asked for this">{teamVotes(i.id).length} {teamVotes(i.id).length === 1 ? 'vote' : 'votes'}</span>}
                        {team && i.target && <span className="rm-date" title={i.target}>{i.target}</span>}
                        {team && (i.owner ? <span className="rm-av" title={i.owner}>{initials(i.owner)}</span> : <span className="rm-av empty" />)}
                      </span>
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="rm-board">
          {HORIZON.map((h) => {
            const col = items.filter((i) => i.horizon === h.id);
            return (
              <section key={h.id} className="rm-col">
                <header><b>{h.label}</b><span className="rm-count">{col.length}</span></header>
                <p className="rm-sub">{h.hint}</p>
                {col.map((i) => {
                  const n = flat.indexOf(i);
                  return (
                    <button key={i.id} className={`rm-card ${n === cursor ? 'cur' : ''} ${open === i.id ? 'sel' : ''}`} onClick={() => select(i)}>
                      <span className="rm-card-top">{team && <span className="rm-id">{i.id}</span>}<StatusIcon s={i.status} /></span>
                      <span className="rm-title">{i.title}</span>
                      {!team && <span className="rm-card-detail">{i.detail}</span>}
                      <span className="rm-meta">
                        {!team && <span className="rm-tag">{STATUS[i.status]}</span>}
                        {canVote(i) && iVoted(i.id) && <span className="rm-voted">You asked for this</span>}
                        {team && teamVotes(i.id).length > 0 && <span className="rm-votes">{teamVotes(i.id).length} {teamVotes(i.id).length === 1 ? 'vote' : 'votes'}</span>}
                        {team && i.for.filter((a) => a !== 'team').map((a) => <span key={a} className={`rm-tag t-${a}`}>{AUD[a]}</span>)}
                        {team && i.target && <span className="rm-date" title={i.target}>{i.target}</span>}
                        {team && i.owner && <span className="rm-av" title={i.owner}>{initials(i.owner)}</span>}
                      </span>
                    </button>
                  );
                })}
                {col.length === 0 && <p className="rm-empty">Nothing here.</p>}
              </section>
            );
          })}
        </div>
      )}

      {current && (
        <>
          <div className="rm-scrim" onClick={() => setOpen(null)} />
          <aside className="rm-panel" role="dialog" aria-label={current.title}>
            <div className="rm-panel-top">
              {team && <span className="rm-id">{current.id}</span>}
              <button className="rm-x" onClick={() => setOpen(null)} aria-label="Close">×</button>
            </div>
            <h2>{current.title}</h2>
            <p className="rm-detail">{current.detail}</p>
            <dl className="rm-props">
              <dt>Status</dt><dd><StatusIcon s={current.status} /> {STATUS[current.status]}</dd>
              <dt>When</dt><dd>{HORIZON.find((h) => h.id === current.horizon)?.label}{team && current.target ? ` · ${current.target}` : ''}</dd>
              {team && <><dt>Project</dt><dd>{PROJECTS.find((p) => p.id === current.project)?.name}</dd></>}
              {team && <><dt>Owner</dt><dd>{current.owner ?? <span className="muted">Not set</span>}</dd></>}
              {team && <><dt>Seen by</dt><dd>{['Team', ...current.for.filter((a) => a !== 'team').map((a) => AUD[a])].join(', ')}</dd></>}
            </dl>
            <MorePanel item={current} audience={audience} onOpen={(id) => { const n = flat.findIndex((x) => x.id === id); if (n >= 0) { setCursor(n); setOpen(id); } }} known={(id) => flat.some((x) => x.id === id)} />
            {canVote(current) && <VoteBox key={current.id} item={current.id} votes={familyVotes(current.id)} onChange={loadVotes} />}
            {team && (
              <div className="rm-asked">
                <p className="lbl">Asked for by families</p>
                {teamVotes(current.id).length === 0 ? <p className="muted small">No votes yet.</p> : (
                  <ul>
                    {teamVotes(current.id).map((v) => (
                      <li key={v.userId}><b>{v.familyName}</b> · {v.name}{v.note && <q>{v.note}</q>}</li>
                    ))}
                  </ul>
                )}
                <Link to="/advisor/requests" className="small">All feature requests</Link>
              </div>
            )}
            {team && (current.family || current.partner) && (
              <div className="rm-views">
                {current.family && <div><p className="lbl">How families see it</p><b>{current.family.title}</b><p>{current.family.detail}</p></div>}
                {current.partner && <div><p className="lbl">How partners see it</p><b>{current.partner.title}</b><p>{current.partner.detail}</p></div>}
              </div>
            )}
          </aside>
        </>
      )}
    </div>
  );
}

/** The fuller description of an item. Families and partners read only their own block. */
function MorePanel({ item, audience, onOpen, known }: { item: RItem; audience: Audience | null; onOpen: (id: string) => void; known: (id: string) => boolean }) {
  const m = MORE[item.id];
  if (!m) return null;
  const team = audience === null;
  const own = team ? m.team : audience === 'family' ? m.family : audience === 'partner' ? m.partner : undefined;
  if (!own) return null;
  const done = item.status === 'done';
  const t = team ? m.team : null;
  const needs = (t?.needs ?? []).filter(known);
  return (
    <div className="rm-more">
      <section>
        <p className="lbl">{done ? 'What it does' : team ? 'What it will do' : 'What you will be able to do'}</p>
        <ul className="rm-pts">{own.what.map((w) => <li key={w}>{w}</li>)}</ul>
      </section>
      {own.why && <section><p className="lbl">Why it matters</p><p className="rm-why">{own.why}</p></section>}
      {t?.left && t.left.length > 0 && (
        <section><p className="lbl">Still to do</p><ul className="rm-pts rm-todo">{t.left.map((w) => <li key={w}>{w}</li>)}</ul></section>
      )}
      {needs.length > 0 && (
        <section><p className="lbl">Waits on</p>
          <div className="rm-needs">{needs.map((id) => { const n = ROADMAP.find((x) => x.id === id)!; return (
            <button key={id} className="rm-need" onClick={() => onOpen(id)}><StatusIcon s={n.status} /><span className="rm-id">{id}</span><span>{n.title}</span></button>
          ); })}</div>
        </section>
      )}
      {t?.ref && <p className="rm-ref"><span className="lbl">Reference</span>{t.ref}</p>}
      {done && own.open && <Link className="btn secondary rm-open" to={own.open}>Open it in the portal</Link>}
    </div>
  );
}

/** "Would this help your family?": one vote per person, with an optional line only Entruvant reads. */
function VoteBox({ item, votes, onChange }: { item: string; votes: RoadmapVote[]; onChange: () => void }) {
  const mineV = votes.find((v) => v.mine);
  const others = votes.filter((v) => !v.mine).map((v) => v.name.split(/\s+/)[0]);
  const [note, setNote] = useState(mineV?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const go = async (on: boolean) => {
    setBusy(true); setMsg('');
    try { await api.roadmapVote(item, on, note); if (!on) setNote(''); setMsg(on ? (mineV ? 'Saved.' : 'Thank you. Your advisor will see this.') : 'Vote taken back.'); onChange(); }
    catch (e) { setMsg((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <section className="rm-vote">
      <p className="lbl">Would this help your family?</p>
      {mineV ? <p className="rm-vote-yes">You asked for this.</p> : <p className="small muted">Tell us you would use it. It helps us decide what to build first. Open anything not yet built to do the same.</p>}
      <label className="small rm-vote-why"><span>Why it matters to you <span className="muted">(optional)</span></span>
        <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: we would use this when the grandchildren visit" />
      </label>
      <div className="rm-vote-do">
        {mineV ? (
          <>
            {note.trim() !== (mineV.note ?? '') && <button className="btn" disabled={busy} onClick={() => go(true)}>Save</button>}
            <button className="link" disabled={busy} onClick={() => go(false)}>Take my vote back</button>
          </>
        ) : <button className="btn" disabled={busy} onClick={() => go(true)}>Yes, we would use this</button>}
      </div>
      {others.length > 0 && <p className="small muted">Also asked for by {others.join(' and ')} in your family.</p>}
      <p className="small muted">Only your family and the Entruvant team see your vote. Other families never do.</p>
      {msg && <p className="small" role="status">{msg}</p>}
    </section>
  );
}
