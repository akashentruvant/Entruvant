import { useEffect, useState, type ReactNode } from 'react';
import { api } from '../data';
import type { FeedbackKind, MyFeedback } from '../data/types';
import { BusyButton, RATING_WORDS, StarRating, Stars } from './stars';

// One read of my ratings per page, shared by every card on it.
let mine: Promise<MyFeedback[]> | null = null;
const myRatings = () => (mine ??= api.myRatings().catch(() => []));
export const forgetMyRatings = () => { mine = null; };

/**
 * "How was it?" A card for rating one thing: a course, a document, a stage or the portal.
 * Stars first; the comment opens once a star is chosen. After sending it says thank you and shows what was given,
 * with a way to change it. Rating again replaces the earlier rating.
 */
export default function RateIt({ kind, target = '', title, question, compact = false, who = 'your advisor and our Operations lead', onlyIfNew = false }: {
  kind: FeedbackKind; target?: string; title: string; question?: ReactNode; compact?: boolean; who?: string;
  /** Show nothing if this was already rated before the page opened (for prompts such as the one on Home). */
  onlyIfNew?: boolean;
}) {
  const [hidden, setHidden] = useState(false);
  const [given, setGiven] = useState<MyFeedback | null | undefined>(undefined);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    myRatings().then((all) => {
      if (!live) return;
      const g = all.find((f) => f.kind === kind && f.target === target) ?? null;
      setGiven(g); setHidden(onlyIfNew && !!g);
    });
    return () => { live = false; };
  }, [kind, target, onlyIfNew]);

  if (given === undefined || hidden) return null;

  const send = async () => {
    setBusy(true); setErr('');
    try {
      await api.giveRating(kind, target, stars, text);
      forgetMyRatings();
      setGiven({ id: given?.id ?? '', kind, target, targetTitle: title, rating: stars, comment: text.trim(), createdAt: given?.createdAt ?? new Date().toISOString(), updatedAt: new Date().toISOString() });
      setEditing(false);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };

  if (given && !editing) {
    return (
      <section className={`ri ri-done${compact ? ' ri-compact' : ''}`} aria-label={`Your rating of ${title}`}>
        <div className="ri-thanks">
          <span className="ri-tick" aria-hidden="true">✓</span>
          <div>
            <p className="ri-h">Thank you for your feedback</p>
            <p className="ri-sum"><Stars value={given.rating} size={14} /> <span>{RATING_WORDS[given.rating]}</span>{given.comment && <span className="ri-q">“{given.comment}”</span>}</p>
          </div>
        </div>
        <button className="link" onClick={() => { setStars(given.rating); setText(given.comment); setEditing(true); }}>Change</button>
      </section>
    );
  }

  return (
    <section className={`ri${compact ? ' ri-compact' : ''}`} aria-label={`Rate ${title}`}>
      <div className="ri-top">
        <div>
          <p className="lbl">Your feedback</p>
          <p className="ri-h">{question ?? <>How was <i>{title}</i>?</>}</p>
        </div>
        <div className="ri-stars">
          <StarRating value={stars} onChange={setStars} label={`Rate ${title}`} size={compact ? 26 : 30} />
          {!stars && <span className="ri-word">Choose 1 to 5 stars</span>}
        </div>
      </div>
      {stars > 0 && (
        <div className="ri-more">
          <label className="ri-label">
            {stars <= 3 ? 'What would have made it better?' : 'What worked well? (optional)'}
            <textarea rows={3} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="A sentence is plenty." />
          </label>
          <div className="ri-foot">
            <span className="muted small">Read by {who}. {kind === 'portal' ? 'Never shared outside the team.' : 'Never shared with anyone else in your family.'}</span>
            <div className="ri-btns">
              {editing && <button className="btn secondary" onClick={() => setEditing(false)}>Cancel</button>}
              <BusyButton busy={busy} onClick={send}>Send feedback</BusyButton>
            </div>
          </div>
          {err && <p className="err" role="alert">{err}</p>}
        </div>
      )}
    </section>
  );
}
