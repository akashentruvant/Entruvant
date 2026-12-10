import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../data';
import { useUser } from '../auth/AuthContext';
import { Link } from 'react-router-dom';
import type { AssistantTurn } from '../data/types';
import { matchIntent, quickAnswer, QUICK_TOPICS, type QuickLink } from './quickAnswers';

// C1: the assistant on every page, a round button bottom right. It answers only from what the person may see.
// First from the portal itself (quickAnswers.ts: in the browser, through the same calls and rules as the pages, no AI,
// nothing sent anywhere). Only a question it does not recognise goes to the AI, and only where the AI is switched on
// (VITE_ASSISTANT; off on live until the no-retention agreement, C2). The conversation lives in this component only.

const STARTERS: Record<'family' | 'advisor', string[]> = {
  family: ['What is coming up for me this month?', 'What should I prepare for my next monthly connection?', 'Which tasks are waiting for me?'],
  advisor: ['Which monthly connections are still to record?', 'What is due this week across my families?', 'Who has prepared for their connection?'],
};

export default function Assistant() {
  const user = useUser();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<(AssistantTurn & { used?: string[]; links?: QuickLink[]; source?: 'portal' | 'ai' })[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [turns, busy]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  if (!user || (user.role !== 'family' && user.role !== 'advisor')) return null;
  const role = user.role;
  const aiOn = api.assistantOn();

  async function send(q: string) {
    q = q.trim();
    if (!q || busy) return;
    setErr('');
    const next = [...turns, { role: 'user' as const, text: q }];
    setTurns(next);
    setText('');
    setBusy(true);
    try {
      const intent = matchIntent(q, role);
      if (intent) {
        const r = await quickAnswer(intent, user!);
        setTurns([...next, { role: 'assistant', text: r.text, used: r.used, links: r.links, source: 'portal' }]);
      } else if (aiOn) {
        const r = await api.ask(next.map(({ role, text }) => ({ role, text })));
        setTurns([...next, { role: 'assistant', text: r.text, used: r.used, source: 'ai' }]);
      } else {
        setTurns([...next, { role: 'assistant', source: 'portal',
          text: `I can only answer from the portal for now, about ${QUICK_TOPICS[role]}. Try asking one of those another way${role === 'family' ? ', or write to your advisor' : ''}.`,
          links: role === 'family' ? [{ to: '/family/messages', label: 'Message your advisor' }] : [] }]);
      }
    } catch (x) {
      setErr((x as Error).message);
      setTurns(turns);
      setText(q);
    } finally {
      setBusy(false);
    }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); };

  return (
    <>
      {!open && (
        <button className="as-fab" onClick={() => setOpen(true)} aria-label="Ask the assistant" title="Ask the assistant">
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /><path d="M8.5 9.5h7M8.5 12.5h4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      )}
      {open && (
        <section className="as-panel" role="dialog" aria-label="Assistant">
          <header className="as-head">
            <div><p className="lbl">Assistant</p><p className="small as-note">Answers from what you can see in the portal. It reads, never changes anything.</p></div>
            <button className="as-x" onClick={() => setOpen(false)} aria-label="Close the assistant">×</button>
          </header>
          <div className="as-list" ref={list} aria-live="polite">
            {turns.length === 0 && (
              <div className="as-start">
                <p className="small muted">Ask about your tasks, dates, documents, messages, giving or the Academy.</p>
                {STARTERS[role].map((s) => <button key={s} className="as-chip" onClick={() => send(s)}>{s}</button>)}
              </div>
            )}
            {turns.map((t, i) => (
              <div key={i} className={`as-msg ${t.role === 'user' ? 'me' : 'it'}`}>
                <p className="as-text">{t.text}</p>
                {t.links && t.links.length > 0 && <p className="as-links">{t.links.map((l) => <Link key={l.to} to={l.to} onClick={() => setOpen(false)}>{l.label}</Link>)}</p>}
                {t.role === 'assistant' && <p className="as-used">{t.source === 'ai' ? 'Answered by the AI' : 'Answered from your portal'}{t.used && t.used.length > 0 ? ` · looked at ${t.used.join(', ')}` : ''}</p>}
              </div>
            ))}
            {busy && <div className="as-msg it"><p className="muted">Looking…</p></div>}
          </div>
          <p className="err" role="alert">{err}</p>
          <form className="as-form" onSubmit={submit}>
            <textarea ref={input} rows={2} maxLength={2000} value={text} placeholder="Ask a question" aria-label="Your question"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }} />
            <button className="btn" disabled={busy || !text.trim()}>Ask</button>
          </form>
          <p className="as-foot">{aiOn ? 'Questions only the AI can answer are kept for 90 days, closed to the team, and opened only to look into a problem.' : 'Answered in your browser from your portal. Nothing you ask is sent or kept.'}</p>
        </section>
      )}
    </>
  );
}
