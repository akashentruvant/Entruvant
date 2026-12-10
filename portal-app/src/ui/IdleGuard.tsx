import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

/**
 * Signs people out after 30 minutes without activity, with a two-minute warning, and after 12 hours at most.
 * Activity in any open tab counts for all of them (shared through localStorage).
 * Before an idle sign-out, text typed into open forms is kept in sessionStorage for this tab only,
 * and put back when the person signs in again and returns to the same page. Passwords and codes are never kept.
 *
 * This is the browser half. The server half (Supabase Auth inactivity timeout and session time-box) is a
 * project setting, so a stolen token cannot outlive these limits even if this code never runs.
 */
export const IDLE_MS = 30 * 60_000;
export const WARN_MS = 2 * 60_000;
export const MAX_MS = 12 * 3_600_000;
const ACTIVE = 'ent_last_active';
const STARTED = 'ent_session_started';
const DRAFTS = 'ent_drafts';
const EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

const num = (k: string) => Number(localStorage.getItem(k)) || 0;

export default function IdleGuard() {
  const { signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const box = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState<number | null>(null);
  const lastWrite = useRef(0);
  const busy = useRef(false);

  const touch = useCallback((force = false) => {
    const now = Date.now();
    if (force || now - lastWrite.current > 10_000) { lastWrite.current = now; localStorage.setItem(ACTIVE, String(now)); }
  }, []);

  const path = useRef(loc.pathname);
  path.current = loc.pathname;
  const leave = useCallback(async (why: 'idle' | 'max' | 'self') => {
    if (busy.current) return;
    busy.current = true;
    if (why === 'idle') keepDrafts(path.current);
    localStorage.removeItem(STARTED);
    localStorage.removeItem(ACTIVE);
    await signOut().catch(() => {});
    nav(why === 'self' ? '/' : `/?signedout=${why}`);
  }, [signOut, nav]);

  useEffect(() => {
    // A session restored from an earlier visit keeps its clocks: reopening the tab is not activity.
    if (!num(STARTED)) localStorage.setItem(STARTED, String(Date.now()));
    if (num(ACTIVE)) lastWrite.current = num(ACTIVE); else touch(true);
    // While the warning is open, only the buttons count: a stray mouse move should not dismiss it silently.
    const on = () => { if (!box.current?.open) touch(); };
    EVENTS.forEach((e) => window.addEventListener(e, on, { passive: true }));
    const tick = window.setInterval(() => {
      const now = Date.now();
      if (num(STARTED) && now - num(STARTED) >= MAX_MS) { leave('max'); return; }
      const idle = now - Math.max(num(ACTIVE), lastWrite.current);
      if (busy.current) return;
      if (idle >= IDLE_MS) { leave('idle'); return; }
      const warn = idle >= IDLE_MS - WARN_MS;
      setLeft(warn ? IDLE_MS - idle : null);
    }, 1000);
    return () => { EVENTS.forEach((e) => window.removeEventListener(e, on)); window.clearInterval(tick); };
  }, [touch, leave]);

  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (left !== null && !d.open) d.showModal();
    if (left === null && d.open) d.close();
  }, [left]);

  // Put back anything kept from before an idle sign-out, once the page has drawn its form.
  useEffect(() => {
    const t = window.setTimeout(() => restoreDrafts(loc.pathname), 600);
    return () => window.clearTimeout(t);
  }, [loc.pathname]);

  const stay = () => { touch(true); setLeft(null); };
  const secs = Math.max(0, Math.ceil((left ?? 0) / 1000));

  return (
    <dialog ref={box} className="idle" aria-labelledby="idle-h" aria-describedby="idle-d"
      onCancel={(e) => { e.preventDefault(); stay(); }}>
      <h2 id="idle-h">Are you still there?</h2>
      <p id="idle-d">For your security you will be signed out after 30 minutes without activity.</p>
      <p className="idle-t" role="timer" aria-live="off">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</p>
      <p className="sr-only" aria-live="assertive">{secs > 0 && secs % 30 === 0 ? `${secs} seconds left` : ''}</p>
      <div className="idle-b">
        <button className="btn" autoFocus onClick={stay}>Stay signed in</button>
        <button className="btn secondary" onClick={() => leave('self')}>Sign out now</button>
      </div>
      <p className="idle-n">Shown 2 minutes before the idle limit. Everyone is signed out after 12 hours at most, even when active. Unsaved form text is kept in this browser tab only.</p>
    </dialog>
  );
}

type Draft = { path: string; fields: { key: string; value: string }[] };

function fieldsOf(): HTMLInputElement[] {
  return [...document.querySelectorAll<HTMLInputElement>('main textarea, main input')].filter((el) => {
    if (el.tagName === 'TEXTAREA') return true;
    const t = (el.type || 'text').toLowerCase();
    return ['text', 'search', 'email', 'url', 'tel'].includes(t) && el.autocomplete !== 'one-time-code' && el.inputMode !== 'numeric';
  });
}
const keyOf = (el: HTMLElement, i: number) => el.id || el.getAttribute('name') || el.getAttribute('aria-label') || `#${i}`;

function keepDrafts(path: string) {
  const fields = fieldsOf().map((el, i) => ({ key: keyOf(el, i), value: el.value })).filter((f) => f.value.trim());
  if (fields.length) sessionStorage.setItem(DRAFTS, JSON.stringify({ path, fields } satisfies Draft));
}

function restoreDrafts(path: string) {
  const raw = sessionStorage.getItem(DRAFTS);
  if (!raw) return;
  let d: Draft;
  try { d = JSON.parse(raw); } catch { sessionStorage.removeItem(DRAFTS); return; }
  if (d.path !== path) return;
  const els = fieldsOf();
  d.fields.forEach((f) => {
    const el = els.find((e, i) => keyOf(e, i) === f.key);
    if (!el || el.value) return;
    // Set through the native setter so React's controlled inputs see the change.
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, f.value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  sessionStorage.removeItem(DRAFTS);
}

/** Where to land after signing in: back to the page with kept form text, if it is in this person's area. */
export function resumeTo(home: string): string {
  try {
    const d = JSON.parse(sessionStorage.getItem(DRAFTS) ?? 'null') as Draft | null;
    return d && (d.path === home || d.path.startsWith(home + '/')) ? d.path : home;
  } catch { return home; }
}
