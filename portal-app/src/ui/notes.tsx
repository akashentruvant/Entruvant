import type { PortalNotification } from '../data/types';

export const KIND: Record<PortalNotification['kind'], string> = {
  task: 'Task', message: 'Message', comment: 'Comment', document: 'Document', community: 'Community', due: 'Due date', request: 'Suggestion',
  academy: 'Academy', form: 'Form', feedback: 'Feedback', expense: 'Expense', finance: 'Finance', channel: 'Channel',
};

export function ago(at: string) {
  const m = Math.max(0, Math.round((Date.now() - Date.parse(at)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Today, Last 7 days, Earlier: the groups of the notification centre, in order. */
export function groupNotes(list: PortalNotification[]): [string, PortalNotification[]][] {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const week = start.getTime() - 6 * 86400000;
  const out: [string, PortalNotification[]][] = [['Today', []], ['Last 7 days', []], ['Earlier', []]];
  for (const n of list) {
    const t = Date.parse(n.at);
    out[t >= start.getTime() ? 0 : t >= week ? 1 : 2][1].push(n);
  }
  return out.filter(([, l]) => l.length > 0);
}

const I = {
  read: 'M4 12l5 5L20 6',
  unread: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  clear: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
  restore: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4',
};
const Glyph = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/**
 * One notification: open it, or use the actions beside it (read or unread, clear or bring back).
 * The actions show on hover and keyboard focus, and always on touch screens.
 */
export function NoteRow({ n, onOpen, onRead, onClear }: {
  n: PortalNotification; onOpen: (n: PortalNotification) => void;
  onRead: (n: PortalNotification, read: boolean) => void; onClear: (n: PortalNotification, on: boolean) => void;
}) {
  return (
    <li className={`nt${n.read ? '' : ' new'}${n.cleared ? ' cleared' : ''}`}>
      <button className="nt-open" onClick={() => onOpen(n)}>
        <span className="nt-k">{KIND[n.kind]} · {ago(n.at)}</span>
        <span className="nt-t">{n.title}</span>
      </button>
      <span className="nt-acts">
        {!n.cleared && (
          <button className="btn quiet icon sm" onClick={() => onRead(n, !n.read)} title={n.read ? 'Mark unread' : 'Mark read'} aria-label={`${n.read ? 'Mark unread' : 'Mark read'}: ${n.title}`}>
            <Glyph d={n.read ? I.unread : I.read} />
          </button>
        )}
        <button className="btn quiet icon sm" onClick={() => onClear(n, !n.cleared)} title={n.cleared ? 'Bring back' : 'Clear'} aria-label={`${n.cleared ? 'Bring back' : 'Clear'}: ${n.title}`}>
          <Glyph d={n.cleared ? I.restore : I.clear} />
        </button>
      </span>
    </li>
  );
}

/** Apply a change to the list straight away; the server catches up. */
export function patchNotes(list: PortalNotification[], ids: string[] | null, change: Partial<PortalNotification>) {
  return list.map((x) => (ids === null || ids.includes(x.id) ? { ...x, ...change } : x));
}
