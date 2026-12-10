import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { TaskPriority, TaskStatus } from '../data/types';
import { Face } from './people';

// The staff console's fast-list kit: dense rows, a side panel ("peek"), keyboard
// navigation and small status icons. Styles: .rm-* and .lx-* in styles.css.

/** True when typing in a field, so single-key shortcuts must not fire. */
export const typing = (e: KeyboardEvent) => !!(e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable=true]') || e.metaKey || e.ctrlKey || e.altKey;

/** j/k or arrows move, Enter opens, Esc closes. Returns the cursor. */
export function useListKeys(count: number, onOpen: (i: number) => void, opts: { onEscape?: () => void; follow?: boolean; onMove?: (i: number) => void } = {}) {
  const [cursor, setCursor] = useState(0);
  const ref = useRef({ cursor, count, onOpen, ...opts });
  ref.current = { cursor, count, onOpen, ...opts };
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (typing(e) || document.querySelector('.cmdk')) return;
      const r = ref.current;
      if (!r.count) return;
      let n = r.cursor;
      if (e.key === 'j' || e.key === 'ArrowDown') n = Math.min(r.count - 1, r.cursor + 1);
      else if (e.key === 'k' || e.key === 'ArrowUp') n = Math.max(0, r.cursor - 1);
      else if (e.key === 'Enter') { r.onOpen(r.cursor); return; }
      else if (e.key === 'Escape') { r.onEscape?.(); return; }
      else return;
      e.preventDefault();
      setCursor(n);
      r.onMove?.(n);
      document.querySelector(`[data-i="${n}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => { if (cursor >= count && count) setCursor(count - 1); }, [count, cursor]);
  return [cursor, setCursor] as const;
}

/** A side panel on desktop, a bottom sheet on phones. Esc or a click outside closes it. */
export function Peek({ onClose, children, label, wide }: { onClose: () => void; children: ReactNode; label: string; wide?: boolean }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement)?.closest?.('textarea, input')) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <>
      <div className="rm-scrim" onClick={onClose} />
      <aside ref={box} className={`rm-panel ${wide ? 'lx-wide' : ''}`} role="dialog" aria-label={label}>
        <div className="rm-panel-top"><span className="lx-crumb">{label}</span><button className="rm-x" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </aside>
    </>
  );
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="rm-seg" role="tablist" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

/** The toolbar under a page title: controls on the left, shortcut hints on the right. */
export function Toolbar({ children, keys = true }: { children: ReactNode; keys?: boolean }) {
  return (
    <div className="rm-bar">
      {children}
      {keys && <span className="rm-keys" aria-hidden="true"><kbd>j</kbd><kbd>k</kbd> move · <kbd>↵</kbd> open · <kbd>esc</kbd> close · <kbd>⌘K</kbd> jump</span>}
    </div>
  );
}

export function TaskIcon({ s }: { s: TaskStatus }) {
  const c = s === 'done' ? '#1E5631' : s === 'doing' ? '#C8871F' : '#8A94A3';
  return (
    <svg className="rm-si" viewBox="0 0 16 16" width="15" height="15" role="img" aria-label={s === 'done' ? 'Done' : s === 'doing' ? 'In progress' : 'To do'}>
      {s === 'todo' && <circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" />}
      {s === 'doing' && <><circle cx="8" cy="8" r="6" fill="none" stroke={c} strokeWidth="1.6" /><path d="M8 4a4 4 0 0 1 0 8z" fill={c} /></>}
      {s === 'done' && <><circle cx="8" cy="8" r="7" fill={c} /><path d="M5 8.2l2 2 4-4.2" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>}
    </svg>
  );
}

export function PriorityIcon({ p }: { p: TaskPriority }) {
  const on = p === 'high' ? 3 : p === 'normal' ? 2 : 1;
  return (
    <svg className="rm-si" viewBox="0 0 16 16" width="14" height="14" role="img" aria-label={`${p} priority`}>
      {[0, 1, 2].map((i) => <rect key={i} x={2 + i * 4.5} y={10 - i * 3} width="3" height={4 + i * 3} rx="0.8" fill={i < on ? (p === 'high' ? '#9B2C2C' : '#5A6472') : '#D9DDE3'} />)}
    </svg>
  );
}

export const initials = (n = '') => n.split(/\s+/).filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

export function Avatar({ name, title, id }: { name?: string; title?: string; id?: string }) {
  if (!name) return <span className="rm-av empty" title="Whole family" />;
  return <span title={title ?? name} className="rm-avw"><Face id={id} name={name} size={22} className="rm-av" /></span>;
}

/** Wide screens get two panes; phones get a sheet. */
export function useWide(px = 1100) {
  const q = `(min-width:${px}px)`;
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setWide(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return wide;
}
