import { useState, type FormEvent } from 'react';
import { useUser } from '../auth/AuthContext';
import { api } from '../data';
import { useLoad } from './hooks';
import { Initials, Loading } from './bits';

export default function Thread({ familyId, privateTo, note, onSent }: { familyId: string; privateTo?: string; note?: string; onSent?: () => void }) {
  const me = useUser();
  const [body, setBody] = useState('');
  const { data, error, reload } = useLoad(async () => {
    const msgs = await api.messages(familyId, privateTo);
    const ids = [...new Set(msgs.map((m) => m.fromUserId))];
    const names = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await api.userName(id).catch(() => 'Former member')])));
    return { msgs, names };
  }, [familyId, privateTo]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    await api.sendMessage(familyId, body, privateTo);
    setBody('');
    reload();
    onSent?.();
  }

  if (!data) return <Loading error={error} />;
  return (
    <section className="card thread">
      {note && <p className="muted small" style={{ margin: 0 }}>{note}</p>}
      {data.msgs.length === 0 && <p className="muted">No messages yet.</p>}
      {data.msgs.map((m) => (
        <div key={m.id} className={'msg' + (m.fromUserId === me.id ? ' mine' : '')}>
          <Initials name={data.names[m.fromUserId]} />
          <div>
            <small><b>{data.names[m.fromUserId]}</b> · {new Date(m.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</small>
            <p>{m.body}</p>
          </div>
        </div>
      ))}
      <form onSubmit={send} className="send">
        <textarea rows={2} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a message" aria-label="Message" />
        <button className="btn">Send</button>
      </form>
    </section>
  );
}
