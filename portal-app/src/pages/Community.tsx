import { useState, type FormEvent } from 'react';
import { useUser } from '../auth/AuthContext';
import { api } from '../data';
import type { CommunityPost, CommunityQueueItem, CommunityTopic, NewCommunityPost } from '../data/types';
import { useLoad, fmtDate } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';

export const TOPICS: [CommunityTopic, string][] = [
  ['general', 'General'], ['faith', 'Faith'], ['family', 'Family life'], ['giving', 'Giving'], ['business', 'The family business'], ['next_generation', 'The next generation'],
];
const topicLabel = (t: CommunityTopic) => TOPICS.find(([k]) => k === t)?.[1] ?? t;
const day = (iso: string) => fmtDate(iso.slice(0, 10));

/** The community: a private, moderated place for Entruvant families. Family posts to everyone are read by the team first. */
export default function Community() {
  const me = useUser();
  const team = me.role === 'advisor';
  const { data, error, reload } = useLoad(async () => {
    const open = await api.communityOpen();
    if (!open && !team) return { open, posts: [] as CommunityPost[], queue: [] as CommunityQueueItem[] };
    const [posts, queue] = await Promise.all([api.communityFeed(), team ? api.communityQueue() : Promise.resolve([] as CommunityQueueItem[])]);
    return { open, posts, queue };
  }, [me.id]);
  const [where, setWhere] = useState<'community' | 'family'>('community');
  const [topic, setTopic] = useState<'' | CommunityTopic>('');
  const [writing, setWriting] = useState(false);
  if (!data) return <Loading error={error} />;

  if (!data.open && !team) {
    return (
      <>
        <PageHead label="Community" title="The community opens soon">
          A private place for Entruvant families to share what they are learning, with each other and with your own family. Every post is read by the team before other families see it.
        </PageHead>
      </>
    );
  }

  const shown = data.posts.filter((p) => (team ? true : p.audience === where) && (!topic || p.topic === topic));

  return (
    <>
      <PageHead label="Community" title={team ? 'Community' : 'Among Entruvant families'}>
        {team
          ? <>What families share with each other, and the queue of posts waiting for one of the team. {data.open ? 'Open to families.' : 'Closed to families: only the team sees this.'}</>
          : <>Share what you are learning and ask what others have found. Posts for all families are read by the Entruvant team first. You can post without your name; the team still knows it is you.</>}
      </PageHead>

      {team && <Queue items={data.queue} reload={reload} />}

      <div className="cm-bar">
        {!team && (
          <div className="tabs" role="tablist" aria-label="Where">
            <button role="tab" aria-selected={where === 'community'} className={where === 'community' ? 'on' : ''} onClick={() => setWhere('community')}>All families</button>
            <button role="tab" aria-selected={where === 'family'} className={where === 'family' ? 'on' : ''} onClick={() => setWhere('family')}>Your family only</button>
          </div>
        )}
        <div className="cm-act">
          <label className="cm-topic">Topic
            <select value={topic} onChange={(e) => setTopic(e.target.value as CommunityTopic | '')}>
              <option value="">Every topic</option>
              {TOPICS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <button className="btn" onClick={() => setWriting(!writing)} aria-expanded={writing}>Start a conversation</button>
        </div>
      </div>

      {writing && <NewPost team={team} audience={where} onDone={() => { setWriting(false); reload(); }} />}

      {shown.length === 0 && <p className="muted">{where === 'family' && !team ? 'Nothing here yet. Posts here are for your family and your advisor only.' : 'No conversations yet. Start the first.'}</p>}
      <div className="cm-feed">
        {shown.map((p) => <Post key={p.id} p={p} team={team} reload={reload} />)}
      </div>
    </>
  );
}

function NewPost({ team, audience, onDone }: { team: boolean; audience: 'community' | 'family'; onDone: () => void }) {
  const [f, setF] = useState<NewCommunityPost>({ title: '', body: '', topic: 'general', audience: team ? 'community' : audience, anonymous: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api.communityPost(f); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const held = !team && f.audience === 'community';
  return (
    <form className="card cm-form" onSubmit={save}>
      <p className="lbl">A new conversation</p>
      <label>Title<input required maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="When did you first talk to your children about money?" /></label>
      <label>What would you like to say?<textarea required rows={5} maxLength={4000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></label>
      <div className="cal-two">
        <label>Topic
          <select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value as CommunityTopic })}>{TOPICS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        {!team && (
          <label>Who sees it
            <select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value as 'community' | 'family', anonymous: e.target.value === 'family' ? false : f.anonymous })}>
              <option value="community">All Entruvant families</option>
              <option value="family">Only my family and our advisor</option>
            </select>
          </label>
        )}
      </div>
      {held && (
        <label className="chk pf-pub"><input type="checkbox" checked={f.anonymous} onChange={(e) => setF({ ...f, anonymous: e.target.checked })} />
          <span>Post without my name. Other families see “A member of the community”; the Entruvant team still sees it is you.</span></label>
      )}
      <p className="small muted">{held ? 'One of the team reads it before other families see it, usually within a day.' : team ? 'Posts from the team appear straight away, with your name and “Entruvant”.' : 'Your family and your advisor see it straight away. Nobody else does.'}</p>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="cal-btns"><button className="btn" disabled={busy}>{held ? 'Send for approval' : 'Post'}</button><button type="button" className="btn secondary" onClick={onDone}>Cancel</button></div>
    </form>
  );
}

function Post({ p, team, reload }: { p: CommunityPost; team: boolean; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState('');
  const { data: replies, reload: again } = useLoad(async () => (open ? api.communityReplies(p.id) : []), [open, p.id]);
  const withdraw = async (kind: 'post' | 'reply', id: string) => {
    if (!confirm(kind === 'post' ? 'Take this conversation down? Its replies go with it.' : 'Take your reply down?')) return;
    try { await api.communityWithdraw(kind, id); kind === 'post' ? reload() : again(); } catch (x) { setErr((x as Error).message); }
  };
  const report = async (kind: 'post' | 'reply', id: string) => {
    const reason = prompt('What is wrong with it? The team reads every report. It is hidden from other families until they have looked.');
    if (!reason?.trim()) return;
    try { await api.communityReport(kind, id, reason); kind === 'post' ? reload() : again(); } catch (x) { setErr((x as Error).message); }
  };

  return (
    <article className={`cm-post${p.status !== 'approved' ? ' held' : ''}`}>
      <p className="cm-meta">
        <span className="cm-topic-l">{topicLabel(p.topic)}</span>
        {p.audience === 'family' && <span className="pill p-later">{team && p.familyName ? `${p.familyName} only` : 'Your family only'}</span>}
        {p.status === 'held' && <span className="pill p-next">{p.mine ? 'Awaiting approval' : 'To approve'}</span>}
        {p.status === 'declined' && <span className="pill p-warn">Not published</span>}
      </p>
      <h3><button className="cm-title" onClick={() => setOpen(!open)} aria-expanded={open}>{p.title}</button></h3>
      <p className="small muted">{p.author}{team && p.familyName && p.audience === 'community' ? ` · ${p.familyName}` : ''} · {day(p.createdAt)} · {p.replies === 1 ? 'one reply' : `${p.replies} replies`}</p>
      <p className={`cm-body${open ? '' : ' clamp'}`}>{p.body}</p>
      {p.reviewNote && <p className="small cm-note"><b>From the team:</b> {p.reviewNote}</p>}

      {open && (
        <div className="cm-replies">
          {replies?.map((r) => (
            <div key={r.id} className={`cm-reply${r.status !== 'approved' ? ' held' : ''}`}>
              <p className="small"><b>{r.author}</b> <span className="muted">· {day(r.createdAt)}</span>
                {r.status === 'held' && <span className="pill p-next" style={{ marginLeft: 8 }}>{r.mine ? 'Awaiting approval' : 'To approve'}</span>}
                {r.status === 'declined' && <span className="pill p-warn" style={{ marginLeft: 8 }}>Not published</span>}</p>
              <p className="cm-rbody">{r.body}</p>
              {r.reviewNote && <p className="small cm-note"><b>From the team:</b> {r.reviewNote}</p>}
              <div className="cm-links">
                {r.mine ? <button className="link" onClick={() => withdraw('reply', r.id)}>Take down</button> : !team && <button className="link" onClick={() => report('reply', r.id)}>Report</button>}
              </div>
            </div>
          ))}
          {p.status === 'approved' && <ReplyForm post={p} team={team} onDone={() => { again(); reload(); }} />}
        </div>
      )}

      <div className="cm-links">
        <button className="link" onClick={() => setOpen(!open)}>{open ? 'Close' : p.replies ? 'Read and reply' : 'Reply'}</button>
        {p.mine ? <button className="link" onClick={() => withdraw('post', p.id)}>Take down</button> : !team && <button className="link" onClick={() => report('post', p.id)}>Report</button>}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </article>
  );
}

function ReplyForm({ post, team, onDone }: { post: CommunityPost; team: boolean; onDone: () => void }) {
  const [body, setBody] = useState('');
  const [anon, setAnon] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState('');
  const held = !team && post.audience === 'community';
  const send = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setSent('');
    try { await api.communityReply(post.id, body, anon); setBody(''); if (held) setSent('Sent. One of the team reads it before other families see it.'); onDone(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <form className="cm-rform" onSubmit={send}>
      <label>Your reply<textarea rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} required /></label>
      {held && <label className="chk pf-pub"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} /><span>Reply without my name</span></label>}
      {err && <p className="err" role="alert">{err}</p>}
      {sent && <p className="small" role="status">{sent}</p>}
      <button className="btn secondary">{held ? 'Send for approval' : 'Reply'}</button>
    </form>
  );
}

/** Team only: posts and replies held for approval, and anything reported. */
function Queue({ items, reload }: { items: CommunityQueueItem[]; reload: () => void }) {
  const [err, setErr] = useState('');
  const decide = async (q: CommunityQueueItem, decision: 'approved' | 'declined') => {
    let note: string | undefined;
    if (decision === 'declined') {
      const n = prompt('A short note to the person who wrote it (optional). Only they and the team see it.');
      if (n === null) return;
      note = n.trim() || undefined;
    }
    setErr('');
    try { await api.communityModerate(q.kind, q.id, decision, note); reload(); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <section className="card cm-queue">
      <div className="between"><p className="lbl">Waiting for the team</p><span className="small muted">{items.length ? (items.length === 1 ? 'One item' : `${items.length} items`) : 'Nothing waiting'}</span></div>
      {items.length === 0 && <p className="muted">Every post and reply has been read.</p>}
      {items.map((q) => (
        <div key={`${q.kind}${q.id}`} className="cm-qi">
          <p className="small">
            <b>{q.kind === 'post' ? 'New conversation' : `Reply to “${q.title}”`}</b> · {q.author}{q.familyName ? `, ${q.familyName}` : ''} · {day(q.createdAt)}
            {q.reports > 0 && <span className="pill p-warn" style={{ marginLeft: 8 }}>{q.reports === 1 ? 'Reported' : `Reported ${q.reports} times`}</span>}
          </p>
          {q.kind === 'post' && <p className="cm-qt">{q.title}</p>}
          <p className="cm-rbody">{q.body}</p>
          {q.reportReasons && <p className="small cm-note"><b>Why it was reported:</b> {q.reportReasons}</p>}
          <div className="cal-btns">
            <button className="btn" onClick={() => decide(q, 'approved')}>Publish</button>
            <button className="btn secondary" onClick={() => decide(q, 'declined')}>Do not publish</button>
          </div>
        </div>
      ))}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
