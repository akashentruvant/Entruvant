import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useUser } from '../auth/AuthContext';
import { api } from '../data';
import type { Message } from '../data/types';
import { useLoad } from './hooks';
import { Loading } from './bits';
import { Face } from './people';
import { BusyButton } from './stars';

const dayLabel = (iso: string) => {
  const d = new Date(iso), t = new Date(), y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== t.getFullYear() ? { year: 'numeric' } : {}) });
};
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/** When the viewer last opened a conversation, kept in this browser only. */
export const seenKey = (familyId: string, privateTo?: string) => `entruvant:seen:${familyId}:${privateTo ?? 'family'}`;
export const markSeen = (familyId: string, privateTo?: string) => { try { localStorage.setItem(seenKey(familyId, privateTo), new Date().toISOString()); } catch { /* private mode */ } };
export const lastSeen = (familyId: string, privateTo?: string) => { try { return localStorage.getItem(seenKey(familyId, privateTo)) ?? ''; } catch { return ''; } };

/**
 * A conversation: messages grouped by day and by sender, newest at the bottom, a composer that grows as you write.
 * Enter sends; Shift+Enter starts a new line. New messages are fetched every twenty seconds while it is open.
 */
export default function Thread({ familyId, privateTo, note, onSent, title, people, suggestions, draft = '' }: {
  familyId: string; privateTo?: string; note?: string; onSent?: () => void; draft?: string;
  title?: ReactNode; people?: { id?: string; name: string }[]; suggestions?: string[];
}) {
  const me = useUser();
  const [body, setBody] = useState(draft); // a draft is only ever filled in, never sent on its own
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const { data, error, reload } = useLoad(async () => {
    const msgs = await api.messages(familyId, privateTo);
    const ids = [...new Set(msgs.map((m) => m.fromUserId))];
    const names = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await api.userName(id).catch(() => 'Former member')])));
    return { msgs: [...msgs].sort((a, b) => a.at.localeCompare(b.at)), names: names as Record<string, string> };
  }, [familyId, privateTo]);
  const seenAt = useRef(lastSeen(familyId, privateTo));

  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 20000); return () => clearInterval(t); }, [reload]);
  useEffect(() => { if (data) markSeen(familyId, privateTo); }, [data, familyId, privateTo]);
  useLayoutEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [data?.msgs.length]);
  useLayoutEffect(() => { const t = box.current; if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(220, t.scrollHeight)}px`; } }, [body]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    if (!body.trim() || busy) return;
    setErr(''); setBusy(true);
    try { await api.sendMessage(familyId, body.trim(), privateTo); setBody(''); reload(); onSent?.(); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); box.current?.focus(); }
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };

  if (!data) return <Loading error={error} />;
  const groups = group(data.msgs);
  const firstNew = data.msgs.find((m) => m.fromUserId !== me.id && seenAt.current && m.at > seenAt.current)?.id;

  return (
    <section className="mc-thread">
      {(title || people) && (
        <header className="mc-thead">
          {people && <span className="mc-stack">{people.slice(0, 4).map((p) => <Face key={p.id ?? p.name} id={p.id} name={p.name} size={34} />)}</span>}
          <div><b>{title}</b>{note && <small>{privateTo ? <LockIcon /> : null}{note}</small>}</div>
        </header>
      )}
      {!title && !people && note && <p className="mc-note">{privateTo ? <LockIcon /> : null}{note}</p>}

      <div className="mc-scroll" ref={scroller} aria-live="polite">
        {data.msgs.length === 0 && (
          <div className="mc-empty">
            <span className="mc-emptyicon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg></span>
            <b>Start the conversation</b>
            <p>Questions, dates, a thought after a session: write as you would to someone you trust. Replies usually come within a working day.</p>
            {suggestions && <div className="mc-sugs">{suggestions.map((s) => <button key={s} type="button" onClick={() => { setBody(s); box.current?.focus(); }}>{s}</button>)}</div>}
          </div>
        )}
        {groups.map((g) => (
          <div key={g.day} className="mc-day">
            <div className="mc-dayl"><span>{dayLabel(g.day)}</span></div>
            {g.runs.map((run) => {
              const mine = run[0].fromUserId === me.id, name = data.names[run[0].fromUserId] ?? '';
              return (
                <div key={run[0].id} className={`mc-run${mine ? ' mine' : ''}`}>
                  {!mine && <Face id={run[0].fromUserId} name={name} size={32} />}
                  <div className="mc-bubbles">
                    {!mine && <span className="mc-who">{name}</span>}
                    {run.map((m) => (
                      <div key={m.id}>
                        {m.id === firstNew && <div className="mc-new"><span>New</span></div>}
                        <div className="mc-b" title={new Date(m.at).toLocaleString('en-GB')}><p>{m.body}</p><time>{time(m.at)}</time></div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <form onSubmit={send} className="mc-compose">
        <textarea ref={box} rows={1} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} onKeyDown={onKey}
          placeholder={privateTo ? 'Write privately…' : 'Write a message…'} aria-label="Message" />
        <BusyButton busy={busy} disabled={!body.trim()} className="btn mc-send" aria-label="Send">Send</BusyButton>
        <small className="mc-hint">Enter to send · Shift + Enter for a new line{body.length > 3500 ? ` · ${4000 - body.length} characters left` : ''}</small>
        {err && <p className="err" role="alert">{err}</p>}
      </form>
    </section>
  );
}

function LockIcon() {
  return <svg className="mc-lock" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>;
}

/** By day, then runs of messages from the same person within ten minutes of each other. */
function group(msgs: Message[]) {
  const days: { day: string; runs: Message[][] }[] = [];
  for (const m of msgs) {
    const day = new Date(m.at).toDateString();
    let g = days[days.length - 1];
    if (!g || new Date(g.day).toDateString() !== day) { g = { day: m.at, runs: [] }; days.push(g); }
    const run = g.runs[g.runs.length - 1], last = run?.[run.length - 1];
    if (last && last.fromUserId === m.fromUserId && Date.parse(m.at) - Date.parse(last.at) < 10 * 60e3) run.push(m);
    else g.runs.push([m]);
  }
  return days;
}
