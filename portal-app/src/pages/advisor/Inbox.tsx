import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import Thread from '../../ui/Thread';
import { Avatar, Peek, Seg, Toolbar, useListKeys, useWide } from '../../ui/lin';
import { ago, myFamiliesWithMembers, threads, type Thread as T } from './staff';

// Every conversation with the families you look after. Wide screens: list and
// thread side by side. Phones: the thread opens in a sheet.
export default function Inbox() {
  const wide = useWide();
  const [only, setOnly] = useState<'waiting' | 'all'>('waiting');
  const [sel, setSel] = useState<string | null>(null);
  const [n, setN] = useState(0);
  const { data, error } = useLoad(async () => {
    const [{ families, membersOf }, messages] = await Promise.all([myFamiliesWithMembers(), api.allMessages()]);
    return threads(messages, families, membersOf);
  }, [n]);
  // The open conversation stays in the list after you reply, even though it is no
  // longer waiting: replying should not close what you are reading.
  const shown = (data ?? []).filter((t) => only === 'all' || t.waiting || t.key === sel);
  const [cursor, setCursor] = useListKeys(shown.length, (i) => shown[i] && setSel(shown[i].key), {
    onEscape: () => setSel(null), onMove: (i) => (wide || sel) && shown[i] && setSel(shown[i].key),
  });
  if (!data) return <Loading error={error} />;
  const current = shown.find((t) => t.key === sel) ?? (wide ? shown[cursor] : undefined);

  const list = (
    <div className="rm-list lx-inbox-list">
      {shown.length === 0 && <p className="lx-empty">{only === 'waiting' ? 'Nobody is waiting for a reply.' : 'No conversations yet.'}</p>}
      {shown.map((t, i) => (
        <button key={t.key} data-i={i} className={`lx-thread ${i === cursor ? 'cur' : ''} ${current?.key === t.key ? 'sel' : ''}`}
          onClick={() => { setCursor(i); setSel(t.key); }}>
          <span className="lx-thread-top">
            {t.waiting && <i className="lx-unread" aria-label="Waiting for you" />}
            <b>{t.family.name}</b>
            <span className="muted small">{t.privateTo ? `· ${t.privateTo.name.split(' ')[0]} (private)` : '· whole family'}</span>
            <span className="rm-date">{ago(t.last.at)}</span>
          </span>
          <span className="lx-thread-body"><span className="muted">{t.from?.name.split(' ')[0] ?? 'You'}:</span> {t.last.body}</span>
        </button>
      ))}
    </div>
  );

  const pane = (t: T) => (
    <>
      <div className="lx-pane-head">
        <Avatar id={t.privateTo?.id} name={t.privateTo?.name ?? t.family.name} />
        <div style={{ flex: 1 }}>
          <b>{t.family.name}</b>
          <div className="small muted">{t.privateTo ? `Private with ${t.privateTo.name}` : 'Whole family thread'} · {t.count} message{t.count > 1 ? 's' : ''}</div>
        </div>
        <Link className="btn secondary sm" to={`/advisor/families/${t.family.id}`}>Open family</Link>
      </div>
      <Thread key={t.key} familyId={t.family.id} privateTo={t.privateTo?.id} onSent={() => { setSel(t.key); setN((x) => x + 1); }} />
    </>
  );

  return (
    <div className="rm">
      <PageHead label="Your day" title="Inbox">{data.filter((t) => t.waiting).length} waiting for you</PageHead>
      <Toolbar>
        <Seg label="Show" value={only} onChange={(v) => { setOnly(v); setCursor(0); setSel(null); }}
          options={[['waiting', `Waiting for you (${data.filter((t) => t.waiting).length})`], ['all', `All (${data.length})`]]} />
      </Toolbar>
      {wide ? (
        <div className="lx-split">
          {list}
          <section className="lx-pane">{current ? pane(current) : <p className="lx-empty">Choose a conversation.</p>}</section>
        </div>
      ) : (
        <>
          {list}
          {current && <Peek label="Conversation" onClose={() => setSel(null)}>{pane(current)}</Peek>}
        </>
      )}
      <p className="small muted">“Waiting” means the family had the last word. It clears when someone at Entruvant replies.</p>
    </div>
  );
}
