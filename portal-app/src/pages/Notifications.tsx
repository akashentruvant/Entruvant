import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../data';
import type { PortalNotification } from '../data/types';
import { useLoad } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';
import { Seg } from '../ui/lin';
import { KIND, NoteRow, groupNotes, patchNotes } from '../ui/notes';

type View = 'unread' | 'all' | 'cleared';

/**
 * Everything the bell has told you: unread, everything, or what you cleared. Each can be opened,
 * marked read or unread, cleared, or brought back. Grouped by Today, Last 7 days and Earlier.
 */
export default function Notifications() {
  const nav = useNavigate();
  const { data, error } = useLoad(() => api.notifications(), []);
  const [list, setList] = useState<PortalNotification[] | null>(null);
  const [view, setView] = useState<View>('unread');
  const [kind, setKind] = useState<PortalNotification['kind'] | ''>('');
  const notes = list ?? data;
  const kinds = useMemo(() => [...new Set((notes ?? []).map((n) => n.kind))], [notes]);
  if (!notes) return <Loading error={error} />;

  const ping = () => window.dispatchEvent(new Event('entruvant-notes'));
  const change = (ids: string[] | null, c: Partial<PortalNotification>) => setList(patchNotes(notes, ids, c));
  const live = notes.filter((n) => !n.cleared);
  const counts = { unread: live.filter((n) => !n.read).length, all: live.length, cleared: notes.length - live.length };
  const shown = notes.filter((n) => (view === 'cleared' ? n.cleared : !n.cleared && (view === 'all' || !n.read)) && (!kind || n.kind === kind));

  const read = async (n: PortalNotification, r: boolean) => {
    change([n.id], { read: r });
    await (r ? api.markNotificationsRead([n.id]) : api.markNotificationsUnread([n.id]));
    ping();
  };
  const clear = async (n: PortalNotification, on: boolean) => {
    change([n.id], on ? { cleared: true, read: true } : { cleared: false });
    await api.clearNotifications([n.id], on);
    ping();
  };
  const open = async (n: PortalNotification) => {
    if (!n.read) await read(n, true);
    nav(n.link);
  };
  const allRead = async () => { change(live.map((n) => n.id), { read: true }); await api.markNotificationsRead(); ping(); };
  const clearShown = async () => {
    const ids = shown.map((n) => n.id);
    change(ids, { cleared: true, read: true });
    await api.clearNotifications(ids);
    ping();
  };

  return (
    <div className="rm nc">
      <PageHead title="Notifications"
        actions={view !== 'cleared' && shown.length > 0 && (
          <div className="btn-row">
            {counts.unread > 0 && <button className="btn secondary sm" onClick={allRead}>Mark all read</button>}
            <button className="btn secondary sm" onClick={clearShown}>Clear {kind || view === 'unread' ? 'these' : 'all'}</button>
          </div>
        )}>
        Everything we have let you know about. Clear what you have dealt with; you can bring it back from Cleared.
      </PageHead>
      <div className="nc-bar">
        <Seg label="Show" value={view} onChange={setView}
          options={[['unread', `Unread (${counts.unread})`], ['all', `All (${counts.all})`], ['cleared', `Cleared (${counts.cleared})`]]} />
        {kinds.length > 1 && (
          <label className="nc-kind">
            <span className="sr-only">Kind</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as PortalNotification['kind'] | '')}>
              <option value="">Every kind</option>
              {kinds.map((k) => <option key={k} value={k}>{KIND[k]}</option>)}
            </select>
          </label>
        )}
      </div>
      {shown.length === 0 ? (
        <p className="nc-empty">
          {view === 'unread' ? 'You are up to date.' : view === 'cleared' ? 'Nothing cleared.' : 'No notifications yet.'}
          {view === 'unread' && counts.all > 0 && <> <button className="link" onClick={() => setView('all')}>See everything</button></>}
        </p>
      ) : groupNotes(shown).map(([title, items]) => (
        <section key={title} className="nc-group">
          <h2 className="nc-h">{title}</h2>
          <ul className="nt-list nc-list">
            {items.map((n) => <NoteRow key={n.id} n={n} onOpen={open} onRead={read} onClear={clear} />)}
          </ul>
        </section>
      ))}
      <p className="small muted">Emails only say that something is waiting, never what. <Link to="/security">Change emails on your Security page.</Link> Read notifications are removed after 90 days.</p>
    </div>
  );
}
