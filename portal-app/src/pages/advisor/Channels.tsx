import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import { REACTIONS, type Channel, type ChannelPost, type Reaction } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Face } from '../../ui/people';
import { ago } from '../../ui/notes';

/** Tell the sidebar's count to look again. */
const ping = () => window.dispatchEvent(new Event('entruvant-channels'));

/**
 * Staff channels: topic boards for the Entruvant team (never families, partners or charities).
 * Announcements is for Operations; the rest are open to everyone on the team. Opening a channel
 * marks it read. Mute a channel to stop its notifications.
 */
export default function Channels() {
  const me = useUser();
  const ops = me.teamRole === 'ops';
  const nav = useNavigate();
  const { name } = useParams();
  const [n, setN] = useState(0);
  const { data: channels, error } = useLoad(() => api.channels(), [n]);
  const [editing, setEditing] = useState<Channel | 'new' | null>(null);
  const current = channels?.find((c) => c.name === name) ?? channels?.find((c) => !c.archived);

  useEffect(() => {
    if (!current || current.unread === 0) return;
    api.channelSeen(current.id).then(() => { setN((x) => x + 1); ping(); }).catch(() => {});
  }, [current?.id, current?.unread]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!channels) return <Loading error={error} />;
  const open = channels.filter((c) => !c.archived);
  const archived = channels.filter((c) => c.archived);

  return (
    <div className="rm ch">
      <PageHead label="The team" title="Channels"
        actions={ops && <button className="btn secondary sm" onClick={() => setEditing('new')}>New channel</button>}>
        News and conversation for the Entruvant team only. Families, partners and charities never see channels.
      </PageHead>
      <div className="ch-split">
        <nav className="ch-nav" aria-label="Channels">
          {open.map((c) => <ChannelLink key={c.id} c={c} here={c.id === current?.id} />)}
          {archived.length > 0 && (
            <details className="ch-arch">
              <summary>Archived ({archived.length})</summary>
              {archived.map((c) => <ChannelLink key={c.id} c={c} here={c.id === current?.id} />)}
            </details>
          )}
        </nav>
        <section className="ch-main" aria-label={current ? `#${current.name}` : 'Channel'}>
          {editing && <ChannelForm c={editing === 'new' ? undefined : editing} onDone={(nm) => { setEditing(null); setN((x) => x + 1); if (nm) nav(`/advisor/channels/${nm}`); }} />}
          {current ? <Feed key={current.id} c={current} ops={ops} myId={me.id} onEdit={() => setEditing(current)}
            onMute={async (m) => { await api.channelSeen(current.id, m); setN((x) => x + 1); ping(); }} /> : <p className="lx-empty">No channels yet.</p>}
        </section>
      </div>
    </div>
  );
}

function ChannelLink({ c, here }: { c: Channel; here: boolean }) {
  return (
    <Link to={`/advisor/channels/${c.name}`} className={`ch-link${here ? ' on' : ''}${c.unread && !c.muted ? ' new' : ''}`} aria-current={here ? 'page' : undefined}>
      <span className="ch-hash" aria-hidden="true">#</span>
      <span className="ch-name">{c.name}</span>
      {c.muted && <span className="ch-muted" title="Muted">muted</span>}
      {c.unread > 0 && !c.muted && <span className="ch-count" aria-label={`${c.unread} new`}>{c.unread}</span>}
    </Link>
  );
}

function Feed({ c, ops, myId, onEdit, onMute }: { c: Channel; ops: boolean; myId: string; onEdit: () => void; onMute: (m: boolean) => void }) {
  const [n, setN] = useState(0);
  const { data: posts, error } = useLoad(() => api.channelFeed(c.id), [c.id, n]);
  const reload = () => setN((x) => x + 1);
  const canPost = !c.archived && (!c.opsOnly || ops);
  return (
    <>
      <header className="ch-head">
        <div>
          <h2><span aria-hidden="true">#</span>{c.name}</h2>
          {c.about && <p className="muted small">{c.about}</p>}
        </div>
        <div className="btn-row">
          <button className="btn secondary sm" aria-pressed={c.muted} onClick={() => onMute(!c.muted)}
            title={c.muted ? 'You get no notifications from this channel' : 'Stop notifications from this channel'}>{c.muted ? 'Unmute' : 'Mute'}</button>
          {ops && <button className="btn quiet sm" onClick={onEdit}>Edit channel</button>}
        </div>
      </header>
      {canPost ? <Composer channelId={c.id} name={c.name} onPosted={reload} />
        : <p className="ch-note">{c.archived ? 'This channel is archived: you can read it, but not post.' : 'Only Operations posts here. You will be notified of each post unless you mute the channel.'}</p>}
      {!posts ? <Loading error={error} /> : posts.length === 0 ? <p className="lx-empty">No posts yet.{canPost ? ' Start the conversation.' : ''}</p> : (
        <ol className="ch-posts">
          {posts.map((p) => <Post key={p.id} p={p} ops={ops} mine={p.authorId === myId} myId={myId} archived={c.archived} onChange={reload} />)}
        </ol>
      )}
    </>
  );
}

function Composer({ channelId, name, onPosted }: { channelId: string; name: string; onPosted: () => void }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const insert = (e: string) => {
    const t = area.current;
    const at = t ? t.selectionStart : body.length, to = t ? t.selectionEnd : body.length;
    setBody(body.slice(0, at) + e + body.slice(to));
    requestAnimationFrame(() => { if (t) { t.focus(); t.setSelectionRange(at + e.length, at + e.length); } });
  };
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true); setErr('');
    try { await api.channelPost(channelId, title, body); setTitle(''); setBody(''); onPosted(); ping(); }
    catch (x) { setErr((x as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <form className="ch-compose" onSubmit={send}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title (optional)" aria-label="Title (optional)" />
      <textarea ref={area} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} rows={3} placeholder={`Write to #${name}…`} aria-label={`Write to #${name}`}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(e); }} />
      <div className="ch-compose-foot">
        <EmojiButton label="Add an emoji" set={WRITE_EMOJI} onPick={insert} />
        <span className="small muted ch-hint">The team is notified that there is a new post, never what it says. ⌘ + Enter to post.</span>
        <button className="btn sm" disabled={busy || !body.trim()}>{busy ? 'Posting…' : 'Post'}</button>
      </div>
      {err && <p className="err small" role="alert">{err}</p>}
    </form>
  );
}

function Post({ p, ops, mine, myId, archived, onChange }: { p: ChannelPost; ops: boolean; mine: boolean; myId: string; archived: boolean; onChange: () => void }) {
  const [edit, setEdit] = useState(false);
  const [title, setTitle] = useState(p.title);
  const [body, setBody] = useState(p.body);
  const [replying, setReplying] = useState(false);
  const [reply, setReply] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); onChange(); } catch (x) { setErr((x as Error).message); } };
  const replies = showAll ? p.replies : p.replies.slice(-3);
  return (
    <li className={`ch-post${p.pinned ? ' pinned' : ''}`}>
      <div className="ch-by">
        <Face id={p.authorId} name={p.authorName} size={32} />
        <div>
          <b>{p.authorName}</b>
          <span className="muted small"> · {ago(p.at)}{p.editedAt ? ' · edited' : ''}</span>
          {p.pinned && <span className="ch-pin">Pinned</span>}
        </div>
      </div>
      {edit ? (
        <form className="ch-compose" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.channelEditPost(p.id, title, body); setEdit(false); }); }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Title (optional)" aria-label="Title (optional)" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} rows={4} aria-label="Post" />
          <div className="btn-row"><button className="btn sm" disabled={!body.trim()}>Save</button><button type="button" className="btn secondary sm" onClick={() => setEdit(false)}>Cancel</button></div>
        </form>
      ) : (
        <div className="ch-body">
          {p.title && <h3>{p.title}</h3>}
          <p>{p.body}</p>
        </div>
      )}
      {!edit && (p.reactions.length > 0 || !archived) && (
        <Reactions list={p.reactions} open={!archived} onReact={(e) => run(() => api.channelReact({ postId: p.id }, e))} />
      )}
      {!edit && <SeenBy p={p} mine={mine} />}
      {!edit && (
        <div className="ch-acts">
          {!archived && <button className="btn quiet sm" onClick={() => setReplying(!replying)}>Reply</button>}
          {ops && <button className="btn quiet sm" onClick={() => run(() => api.channelPin(p.id, !p.pinned))}>{p.pinned ? 'Unpin' : 'Pin'}</button>}
          {mine && <button className="btn quiet sm" onClick={() => setEdit(true)}>Edit</button>}
          {(mine || ops) && <button className="btn quiet sm danger" onClick={() => { if (confirm('Delete this post and its replies?')) run(() => api.channelDelete({ postId: p.id })); }}>Delete</button>}
        </div>
      )}
      {p.replies.length > 0 && (
        <ol className="ch-replies">
          {p.replies.length > 3 && !showAll && <li><button className="link small" onClick={() => setShowAll(true)}>Show all {p.replies.length} replies</button></li>}
          {replies.map((r) => (
            <li key={r.id} className="ch-reply">
              <Face id={r.authorId} name={r.authorName} size={24} />
              <div>
                <b>{r.authorName}</b><span className="muted small"> · {ago(r.at)}</span>
                <p>{r.body}</p>
                {(r.reactions.length > 0 || !archived) && <Reactions small list={r.reactions} open={!archived} onReact={(e) => run(() => api.channelReact({ replyId: r.id }, e))} />}
              </div>
              {(r.authorId === myId || ops) && (
                <button className="btn quiet icon sm" aria-label={`Delete reply from ${r.authorName}`} title="Delete reply"
                  onClick={() => { if (confirm('Delete this reply?')) run(() => api.channelDelete({ replyId: r.id })); }}>×</button>
              )}
            </li>
          ))}
        </ol>
      )}
      {replying && (
        <form className="ch-reply-form" onSubmit={(e) => { e.preventDefault(); if (reply.trim()) run(async () => { await api.channelReply(p.id, reply); setReply(''); setReplying(false); }); }}>
          <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={2000} placeholder="Write a reply…" aria-label="Write a reply" autoFocus />
          <button className="btn sm" disabled={!reply.trim()}>Reply</button>
        </form>
      )}
      {err && <p className="err small" role="alert">{err}</p>}
    </li>
  );
}

function ChannelForm({ c, onDone }: { c?: Channel; onDone: (name?: string) => void }) {
  const [name, setName] = useState(c?.name ?? '');
  const [about, setAbout] = useState(c?.about ?? '');
  const [opsOnly, setOpsOnly] = useState(c?.opsOnly ?? false);
  const [archived, setArchived] = useState(c?.archived ?? false);
  const [err, setErr] = useState('');
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    try { await api.channelSave({ id: c?.id, name, about, opsOnly, archived }); onDone(name.trim().toLowerCase()); }
    catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="ch-form card" onSubmit={save}>
      <h2>{c ? `Edit #${c.name}` : 'New channel'}</h2>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value.toLowerCase().replace(/\s+/g, '-'))} maxLength={40} required placeholder="events" /></label>
      <label>What it is for<input value={about} onChange={(e) => setAbout(e.target.value)} maxLength={200} placeholder="Dinners, gatherings and who is going" /></label>
      <label className="ch-check"><input type="checkbox" checked={opsOnly} onChange={(e) => setOpsOnly(e.target.checked)} /> Only Operations can post</label>
      {c && <label className="ch-check"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archived: kept to read, closed to new posts</label>}
      <div className="btn-row"><button className="btn sm">{c ? 'Save' : 'Add channel'}</button><button type="button" className="btn secondary sm" onClick={() => onDone()}>Cancel</button></div>
      {err && <p className="err small" role="alert">{err}</p>}
    </form>
  );
}

/** Emoji to write with, in the composer (reactions use the fixed set in REACTIONS). */
const WRITE_EMOJI = ['😀', '😊', '😂', '🙂', '😉', '😍', '🤔', '😅', '🙏', '👍', '👏', '🙌', '💪', '🎉', '🥳', '✨', '❤️', '💙', '🔥', '⭐', '✅', '❗', '👀', '📌', '📅', '📞', '✉️', '☕', '🌱', '🏡', '🎄', '🎁'];

/** A small round button that opens a grid of emoji; closes on a pick, Escape or a click elsewhere. */
function EmojiButton({ label, set, onPick, small }: { label: string; set: readonly string[]; onPick: (e: string) => void; small?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <span className="ch-emo" ref={box}>
      <button type="button" className={`ch-emo-btn${small ? ' sm' : ''}`} aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width={small ? 14 : 16} height={small ? 14 : 16} viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.4" /><circle cx="5.9" cy="6.6" r=".9" fill="currentColor" /><circle cx="10.1" cy="6.6" r=".9" fill="currentColor" /><path d="M5.3 9.6c.7 1 1.6 1.5 2.7 1.5s2-.5 2.7-1.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
        {small ? null : <span className="ch-plus" aria-hidden="true">+</span>}
      </button>
      {open && (
        <span className={`ch-emo-pop${set.length > 8 ? ' wide' : ''}`} role="menu">
          {set.map((e) => <button type="button" key={e} role="menuitem" onClick={() => { onPick(e); setOpen(false); }}>{e}</button>)}
        </span>
      )}
    </span>
  );
}

/** Reactions on a post or reply: one chip per emoji with its count (yours highlighted), and a button to add one. */
function Reactions({ list, open, onReact, small }: { list: Reaction[]; open: boolean; onReact: (e: string) => void; small?: boolean }) {
  const me = useUser().name;
  return (
    <div className={`ch-reacts${small ? ' sm' : ''}`}>
      {list.map((x) => {
        const who = x.names.map((n) => (x.mine && n === me ? 'You' : n));
        return (
          <button type="button" key={x.emoji} className={`ch-react${x.mine ? ' on' : ''}`} aria-pressed={x.mine} disabled={!open}
            title={`${listNames(who)} reacted with ${x.emoji}`} aria-label={`${x.emoji} ${x.n}: ${listNames(who)}`} onClick={() => onReact(x.emoji)}>
            <span aria-hidden="true">{x.emoji}</span><b aria-hidden="true">{x.n}</b>
          </button>
        );
      })}
      {open && <EmojiButton small={small} label="Add a reaction" set={REACTIONS} onPick={onReact} />}
    </div>
  );
}
const listNames = (ns: string[]) => ns.length <= 1 ? (ns[0] ?? '') : ns.length === 2 ? `${ns[0]} and ${ns[1]}` : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`;

/** Who on the team has opened the channel since this was posted (never the author). */
function SeenBy({ p, mine }: { p: ChannelPost; mine: boolean }) {
  const n = p.seenBy.length;
  if (n === 0) return mine ? <p className="ch-seen muted small">Not seen by anyone yet</p> : null;
  const first = p.seenBy.map((s) => s.name.split(/\s+/)[0]);
  const text = n <= 3 ? listNames(first) : `${first.slice(0, 2).join(', ')} and ${n - 2} others`;
  return (
    <p className="ch-seen small" title={`Seen by ${listNames(p.seenBy.map((s) => s.name))}`}>
      <span className="ch-seen-faces" aria-hidden="true">{p.seenBy.slice(0, 5).map((s) => <Face key={s.id} id={s.id} name={s.name} size={20} />)}</span>
      <span className="muted">Seen by {text}</span>
    </p>
  );
}
