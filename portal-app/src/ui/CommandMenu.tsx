import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../data';
import type { Family } from '../data/types';
import { STAGES, stageIndex } from '../content';
import { typing } from './lin';
import { openNewTask } from './team';

// ⌘K / Ctrl+K: jump to any page or family, or start an action. Staff only.
// Also "g" then a letter: g h This week, g f Families, g t Tasks, g i Inbox, g g Giving, g p Pipeline.

type Cmd = { id: string; group: string; label: string; hint?: string; keys?: string; run: () => void };

const GO: [string, string, string][] = [
  ['h', '/advisor', 'This week'], ['f', '/advisor/families', 'Families'], ['t', '/advisor/tasks', 'Tasks'], ['i', '/advisor/inbox', 'Inbox'],
  ['g', '/advisor/giving', 'Giving'], ['p', '/advisor/hubspot', 'Pipeline'], ['a', '/advisor/academy', 'Academy'], ['r', '/roadmap', 'Roadmap'],
];

export const openCommandMenu = () => window.dispatchEvent(new Event('entruvant-cmdk'));

export default function CommandMenu() {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const [families, setFamilies] = useState<Family[] | null>(null);
  const [advised, setAdvised] = useState<Set<string>>(new Set());
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let g = 0;
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); return; }
      if (typing(e) || document.querySelector('.cmdk, .rm-panel')) return;
      if (e.key === '/') { e.preventDefault(); setOpen(true); return; }
      if (e.key === 'g') { g = Date.now(); return; }
      if (Date.now() - g < 1000) {
        const hit = GO.find(([k]) => k === e.key);
        if (hit) { e.preventDefault(); nav(hit[1]); }
        g = 0;
      }
    }
    const show = () => setOpen(true);
    window.addEventListener('keydown', key);
    window.addEventListener('entruvant-cmdk', show);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('entruvant-cmdk', show); };
  }, [nav]);

  useEffect(() => {
    if (!open) return;
    setQ(''); setI(0);
    setTimeout(() => input.current?.focus(), 0);
    if (!families) {
      Promise.all([api.myFamilies(), api.givingFamilies().catch(() => [])]).then(([a, b]) => {
        setAdvised(new Set(a.map((f) => f.id)));
        const all = new Map([...a, ...b].map((f) => [f.id, f]));
        setFamilies([...all.values()].sort((x, y) => x.name.localeCompare(y.name)));
      }).catch(() => setFamilies([]));
    }
  }, [open, families]);

  const cmds: Cmd[] = useMemo(() => {
    const go = (to: string) => () => { setOpen(false); nav(to); };
    return [
      ...(families ?? []).map((f) => ({ id: `f-${f.id}`, group: 'Families', label: f.name, hint: STAGES[stageIndex(f.stage)]?.name, run: go(`/advisor/families/${f.id}`) })),
      ...(families ?? []).flatMap((f) => [
        { id: `fm-${f.id}`, group: 'Families', label: `${f.name}: messages`, run: go(`/advisor/families/${f.id}?tab=messages`) },
        { id: `ft-${f.id}`, group: 'Families', label: `${f.name}: tasks`, run: go(`/advisor/families/${f.id}?tab=tasks`) },
        { id: `fg-${f.id}`, group: 'Families', label: `${f.name}: giving`, run: go(`/advisor/giving/${f.id}`) },
      ]),
      ...GO.map(([k, to, label]) => ({ id: `p-${to}`, group: 'Go to', label, keys: `g ${k}`, run: go(to) })),
      { id: 'p-intros', group: 'Go to', label: 'Introductions', run: go('/advisor/introductions') },
      { id: 'p-team', group: 'Go to', label: 'Team', run: go('/advisor/team') },
      { id: 'p-new', group: 'Go to', label: 'What’s new', run: go('/updates') },
      { id: 'p-sec', group: 'Go to', label: 'Security', run: go('/security') },
      { id: 'a-task', group: 'Actions', label: 'New task', keys: 'c on Tasks', run: () => { setOpen(false); openNewTask(); } },
      ...(families ?? []).filter((f) => advised.has(f.id)).map((f) => ({ id: `fn-${f.id}`, group: 'Actions', label: `New task for ${f.name}`, run: () => { setOpen(false); openNewTask({ familyId: f.id }); } })),
      { id: 'a-fam', group: 'Actions', label: 'New family', keys: 'c on Families', run: go('/advisor/families?new=1') },
    ];
  }, [families, advised, nav]);

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = cmds.filter((c) => words.every((w) => `${c.label} ${c.hint ?? ''} ${c.group}`.toLowerCase().includes(w)));
    // With no query, keep it short: families' main entries, pages, actions.
    return words.length ? hit.slice(0, 40) : hit.filter((c) => !/^f[mtgn]-/.test(c.id));
  }, [cmds, q]);

  useEffect(() => { list.current?.querySelector(`[data-c="${i}"]`)?.scrollIntoView({ block: 'nearest' }); }, [i]);

  if (!open) return null;
  let last = '';
  return (
    <div className="cmdk-scrim" onClick={() => setOpen(false)}>
      <div className="cmdk" role="dialog" aria-label="Command menu" onClick={(e) => e.stopPropagation()}>
        <input ref={input} value={q} placeholder="Jump to a family or page, or type a command…" aria-label="Search"
          onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(shown.length - 1, i + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); }
            else if (e.key === 'Enter') { e.preventDefault(); shown[i]?.run(); }
            else if (e.key === 'Escape') setOpen(false);
          }} />
        <div className="cmdk-list" ref={list}>
          {families === null && <p className="cmdk-empty">Loading families…</p>}
          {shown.length === 0 && families !== null && <p className="cmdk-empty">No match.</p>}
          {shown.map((c, k) => {
            const head = c.group !== last ? <p className="cmdk-group">{c.group}</p> : null;
            last = c.group;
            return (
              <div key={c.id}>
                {head}
                <button data-c={k} className={`cmdk-item ${k === i ? 'on' : ''}`} onMouseMove={() => k !== i && setI(k)} onClick={c.run}>
                  <span>{c.label}</span>
                  {c.hint && <span className="cmdk-hint">{c.hint}</span>}
                  {c.keys && <span className="cmdk-keys">{c.keys.split(' ').map((x, n) => <kbd key={n}>{x}</kbd>)}</span>}
                </button>
              </div>
            );
          })}
        </div>
        <div className="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> open</span><span><kbd>esc</kbd> close</span></div>
      </div>
    </div>
  );
}
