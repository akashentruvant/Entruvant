import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../data';
import type { PortalNotification } from '../data/types';

const KIND: Record<PortalNotification['kind'], string> = { task: 'Task', message: 'Message', comment: 'Comment', document: 'Document', community: 'Community', due: 'Due date', request: 'Suggestion', academy: 'Academy', form: 'Form', feedback: 'Feedback', expense: 'Expense', finance: 'Finance' };

function ago(at: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/**
 * The bell: what is waiting for you, newest first. Checked on every page change and every minute.
 * Opening an item takes you there and marks it read.
 */
export default function Bell() {
  const [list, setList] = useState<PortalNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [top, setTop] = useState<number>();
  const loc = useLocation();
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const load = useCallback(() => { api.notifications().then(setList).catch(() => {}); }, []);
  useEffect(load, [load, loc.pathname, loc.search]);
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => { setOpen(false); }, [loc.pathname, loc.search]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  const unread = list.filter((n) => !n.read).length;
  const go = async (n: PortalNotification) => {
    if (!n.read) { setList((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x))); await api.markNotificationsRead([n.id]).catch(() => {}); }
    nav(n.link);
  };
  const all = async () => { setList((l) => l.map((x) => ({ ...x, read: true }))); await api.markNotificationsRead().catch(() => {}); };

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
          {list.length === 0 && <p className="bell-empty">Nothing new. We will let you know here when something needs you.</p>}
          <ul>
            {list.slice(0, 12).map((n) => (
              <li key={n.id}>
                <button className={`bell-item${n.read ? '' : ' new'}`} onClick={() => go(n)}>
                  <span className="bell-k">{KIND[n.kind]} · {ago(n.at)}</span>
                  <span className="bell-t">{n.title}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="bell-foot">Emails only say that something is waiting, never what. Change this on your Security page.</p>
        </div>
      )}
    </div>
  );
}
