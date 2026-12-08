import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { ago, myFamiliesWithMembers, threads } from './staff';

export default function Inbox() {
  const [only, setOnly] = useState(true);
  const { data, error } = useLoad(async () => {
    const [{ families, membersOf }, messages] = await Promise.all([myFamiliesWithMembers(), api.allMessages()]);
    return threads(messages, families, membersOf);
  }, []);
  if (!data) return <Loading error={error} />;
  const shown = only ? data.filter((t) => t.waiting) : data;
  return (
    <>
      <PageHead label="Advisor console" title="Inbox">Every conversation with the families you look after. “Waiting for you” means the family had the last word.</PageHead>
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <button className={only ? 'btn' : 'btn ghost'} onClick={() => setOnly(true)} aria-pressed={only}>Waiting for you ({data.filter((t) => t.waiting).length})</button>
        <button className={!only ? 'btn' : 'btn ghost'} onClick={() => setOnly(false)} aria-pressed={!only}>All conversations ({data.length})</button>
      </div>
      <section className="card">
        {shown.length === 0 && <p className="muted">{only ? 'Nobody is waiting for a reply.' : 'No conversations yet.'}</p>}
        {shown.map((t) => (
          <Link key={t.key} to={`/advisor/families/${t.family.id}?tab=messages`} className="tr" style={{ display: 'block', padding: '12px 0', borderTop: '1px solid var(--line, #E3DBCD)', textDecoration: 'none', color: 'inherit' }}>
            <p style={{ margin: 0 }}>
              <b>{t.family.name}</b>{t.privateTo ? <span className="muted"> · private with {t.privateTo.name}</span> : <span className="muted"> · whole family</span>}
              {t.waiting && <span className="pill" style={{ marginLeft: 8, background: '#F6E7C8' }}>Waiting for you</span>}
              <span className="small muted" style={{ float: 'right' }}>{ago(t.last.at)}</span>
            </p>
            <p className="small" style={{ margin: '4px 0 0', color: 'var(--mute, #5A6472)' }}>
              <b>{t.from?.name ?? 'You'}:</b> {t.last.body.length > 160 ? t.last.body.slice(0, 160) + '…' : t.last.body}
            </p>
          </Link>
        ))}
      </section>
      <p className="small muted">The portal does not track “read” yet; a conversation stays waiting until someone at Entruvant replies.</p>
    </>
  );
}
