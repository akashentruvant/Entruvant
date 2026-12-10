import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Message } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Face } from '../../ui/people';
import Thread, { lastSeen } from '../../ui/Thread';

type Conv = { key: 'family' | 'private'; title: string; sub: string; note: string; privateTo?: string; people: { id?: string; name: string }[]; last?: Message; unread: number };

const when = (iso: string) => {
  const d = new Date(iso), t = new Date();
  return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/** The family's messages: the family conversation and a private one with their advisor, side by side. */
export default function Messages() {
  const me = useUser();
  // ?ask=<area> from Trusted partners: open the private conversation with a question ready to send.
  const [params] = useSearchParams();
  const ask = (params.get('ask') ?? '').slice(0, 80);
  const [open, setOpen] = useState<'family' | 'private'>(ask ? 'private' : 'family');
  const [tick, setTick] = useState(0);
  const { data, error } = useLoad(async () => {
    const f = await api.myFamily();
    const [advisor, members, fam, mine] = await Promise.all([
      api.userName(f.advisorId), api.familyMembers(f.id).catch(() => []), api.messages(f.id), api.messages(f.id, me.id),
    ]);
    return { f, advisor, members, fam, mine };
  }, [tick]);
  if (!data) return <Loading error={error} />;
  const { f, advisor, members } = data;
  const first = advisor.split(' ')[0];
  const unread = (ms: Message[], p?: string) => { const s = lastSeen(f.id, p); return ms.filter((m) => m.fromUserId !== me.id && (!s || m.at > s)).length; };
  const latest = (ms: Message[]) => [...ms].sort((a, b) => b.at.localeCompare(a.at))[0];
  const convs: Conv[] = [
    { key: 'family', title: `${f.name.replace(/^The /, '')}`, sub: 'Family conversation', note: `Everyone in ${f.name} and ${advisor} can read this.`,
      people: [{ id: f.advisorId, name: advisor }, ...members.filter((m) => m.id !== me.id).map((m) => ({ id: m.id, name: m.name }))], last: latest(data.fam), unread: open === 'family' ? 0 : unread(data.fam) },
    { key: 'private', title: `Just you and ${first}`, sub: 'Private', note: `Only you and ${advisor} can read this. Nobody else in your family sees it.`, privateTo: me.id,
      people: [{ id: f.advisorId, name: advisor }], last: latest(data.mine), unread: open === 'private' ? 0 : unread(data.mine, me.id) },
  ];
  const c = convs.find((x) => x.key === open)!;
  const sugs = c.key === 'private'
    ? ['Could we find a time to speak, just the two of us?', 'There is something I would rather not raise with the whole family.']
    : ['Could we arrange a call this week?', 'A question about our next session:', 'Thank you for today.'];
  return (
    <>
      <PageHead label="Messages" title="Your family and your advisor" />
      <div className="mc">
        <nav className="mc-list" aria-label="Conversations">
          {convs.map((x) => (
            <button key={x.key} className={`mc-item${open === x.key ? ' on' : ''}`} aria-current={open === x.key} onClick={() => { setOpen(x.key); setTick((t) => t + 1); }}>
              <span className="mc-stack sm">{x.people.slice(0, 3).map((p) => <Face key={p.id ?? p.name} id={p.id} name={p.name} size={30} />)}</span>
              <span className="mc-itxt">
                <span className="mc-irow"><b>{x.title}</b>{x.last && <time>{when(x.last.at)}</time>}</span>
                <span className="mc-irow"><small>{x.last ? x.last.body : x.sub}</small>{x.unread > 0 && <em aria-label={`${x.unread} new`}>{x.unread}</em>}</span>
              </span>
            </button>
          ))}
          <div className="mc-aside">
            <p className="lbl">Good to know</p>
            <p className="small">Your advisor reads every message and usually replies within a working day. For anything urgent, call them.</p>
            <p className="small">Messages are private to the people named on each conversation, and are kept with your family’s records.</p>
          </div>
        </nav>
        <Thread key={c.key} familyId={f.id} privateTo={c.privateTo} title={c.key === 'family' ? `${f.name} and ${first}` : c.title} people={c.people} note={c.note} suggestions={sugs} draft={c.key === 'private' && ask ? `Could you help us find someone for ${ask.toLowerCase()}?` : ''} onSent={() => setTick((t) => t + 1)} />
      </div>
    </>
  );
}
