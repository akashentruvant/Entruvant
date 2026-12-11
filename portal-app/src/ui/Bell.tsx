import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../data';
import type { PortalNotification } from '../data/types';
import { NoteRow, patchNotes } from './notes';

/**
 * The bell: what is waiting for you, newest first. Checked on every page change and every minute.
 * Opening an item takes you there and marks it read; each item can also be marked read or unread
 * and cleared. Everything, including what you cleared, is on the Notifications page.
 */
export default function Bell() {
  const [list, setList] = useState<PortalNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [only, setOnly] = useState<'unread' | 'all'>('all');
  const [top, setTop] = useState<number>();
  const loc = useLocation();
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const load = useCallback(() => { api.notifications().then(setList).catch(() => {}); }, []);
  useEffect(load, [load, loc.pathname, loc.search]);
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    const f = () => load();
    window.addEventListener('entruvant-notes', f);
    return () => window.removeEventListener('entruvant-notes', f);
  }, [load]);
  useEffect(() => { setOpen(false); }, [loc.pathname, loc.search]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const live = list.filter((n) => !n.cleared);
  const unread = live.filter((n) => !n.read).length;
  const shown = only === 'unread' ? live.filter((n) => !n.read) : live;
  const read = async (n: PortalNotification, r: boolean) => {
    setList((l) => patchNotes(l, [n.id], { read: r }));
    await (r ? api.markNotificationsRead([n.id]) : api.markNotificationsUnread([n.id])).catch(load);
  };
  const clear = async (n: PortalNotification, on: boolean) => {
    setList((l) => patchNotes(l, [n.id], on ? { cleared: true, read: true } : { cleared: false }));
    await api.clearNotifications([n.id], on).catch(load);
  };
  const go = async (n: PortalNotification) => {
    if (!n.read) await read(n, true);
    nav(n.link);
  };
  const all = async () => { setList((l) => patchNotes(l, null, { read: true })); await api.markNotificationsRead().catch(load); };

  return (
    <div className="bell" ref={box}>
      <button className="bell-btn" aria-expanded={open} aria-haspopup="dialog" onClick={(e) => { setTop(window.innerWidth <= 700 ? e.currentTarget.getBoundingClientRect().bottom + 8 : undefined); setOpen(!open); }}
        aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'} title="Notifications">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && <span className="bell-n">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications" style={top ? { top } : undefined}>
          <div className="bell-head">
            <span>Notifications</span>
            {unread > 0 && <button className="link" onClick={all}>Mark all read</button>}
          </div>
          <div className="bell-tabs" role="tablist" aria-label="Show">
            <button role="tab" aria-selected={only === 'all'} className={only === 'all' ? 'on' : ''} onClick={() => setOnly('all')}>All</button>
            <button role="tab" aria-selected={only === 'unread'} className={only === 'unread' ? 'on' : ''} onClick={() => setOnly('unread')}>Unread{unread ? ` (${unread})` : ''}</button>
          </div>
          {shown.length === 0 && <p className="bell-empty">{only === 'unread' && live.length ? 'You have read everything.' : 'Nothing new. We will let you know here when something needs you.'}</p>}
          <ul className="nt-list">
            {shown.slice(0, 12).map((n) => <NoteRow key={n.id} n={n} onOpen={go} onRead={read} onClear={clear} />)}
          </ul>
          <div className="bell-foot">
            <Link to="/notifications">See all notifications</Link>
            <span>Emails only say that something is waiting, never what.</span>
          </div>
        </div>
      )}
    </div>
  );
}
