import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { CharityGift, DDRequest, GivingStrategy, Stage } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { Comments, DDCard, DDForm, Donut, Reviews, StrategyView, SuggestSplit, colour, strategyLine } from '../../ui/Giving';
import { stageIndex } from '../../content';
import { TRACKS } from '../../discovery';
import { initials, photoOf } from '../../team';

// The family's giving, as a living picture rather than a form: what it is for (in their words), where they are on
// the Giving path, where it goes (charities, their news, chances to serve), and organisations being looked into.
// No amounts anywhere: shares in percentages only.

const soft = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

/** Lawrence's Giving path (8 Dec), alongside the family's journey. */
const PATH: { id: string; name: string; from: Stage; now: string; later: string }[] = [
  { id: 'overview', name: 'Why we give', from: 'snapshot', now: 'A first conversation about what generosity means in your family.', later: 'A first conversation about what generosity means to you.' },
  { id: 'discovery', name: 'Giving Discovery', from: 'discovery', now: 'Each of you answers the giving questions in your own words: first the principal, then the other generations.', later: 'Each of you puts your hopes for giving into words.' },
  { id: 'cornerstone', name: 'Shared at Cornerstone', from: 'cornerstone', now: 'What you each said is brought together, without names if you prefer, and the family agrees a purpose.', later: 'Your answers come together into one purpose, agreed as a family.' },
  { id: 'strategy', name: 'Your Giving Strategy', from: 'blueprint', now: 'Purpose, principles, focus areas and champions, written with you. You review the draft together.', later: 'A written strategy: what it is for, how you give, and where it goes.' },
  { id: 'living', name: 'Giving together', from: 'academy', now: 'Gifts, visits and serving in person, with due diligence before you give.', later: 'Gifts, visits and serving together, with checks before you give.' },
  { id: 'review', name: 'Review each year', from: 'mantle', now: 'At the Mantle you look back on the year’s giving and set the next.', later: 'Each year, look back together and set the next.' },
];

function pathStep(stage: Stage, s?: GivingStrategy): number {
  const byStage = Math.max(0, PATH.reduce((at, p, i) => (stageIndex(stage) >= stageIndex(p.from) ? i : at), 0));
  if (s?.status === 'final') return Math.max(byStage, 4);
  if (s) return Math.max(byStage, 3);
  return Math.min(byStage, 2);
}

const GIFT_STEPS: CharityGift['status'][] = ['pledged', 'sent', 'received', 'thanked'];
const GIFT_LABEL: Record<CharityGift['status'], string> = { pledged: 'Pledged', sent: 'Sent', received: 'Received', thanked: 'Thanked' };

export default function Giving() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const family = await api.myFamily();
    const [strategies, members, dd, advisor, answers, gifts, updates, rota] = await Promise.all([
      api.givingStrategies(family.id), api.familyMembers(family.id), api.ddRequests(family.id),
      family.givingAdvisorId ? api.userName(family.givingAdvisorId).catch(() => undefined) : Promise.resolve(undefined),
      soft(api.answers(family.id), []), soft(api.giftList(), []), soft(api.charityUpdates(), []), soft(api.volunteerRota(), []),
    ]);
    const s = [...strategies].sort((a, b) => b.version - a.version)[0];
    const [reviews, comments] = s ? await Promise.all([api.givingReviews(s.id), api.givingComments(s.id)]) : [[], []];
    return { family, s, members, dd, advisor, reviews, comments, answers, gifts, updates, rota };
  }, []);
  const [err, setErr] = useState('');
  const [asking, setAsking] = useState(false);

  if (!data) return <Loading error={error} />;
  const { family, s, members, dd, advisor, reviews, comments, answers, gifts, updates, rota } = data;
  const first = advisor?.split(' ')[0] ?? 'your advisor';
  const mine = reviews.find((r) => r.userId === me.id);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? (id === me.id ? me.name : 'A family member');
  const at = pathStep(family.stage, s);

  // In your own words, until the family has agreed a purpose: your answer to the first giving question.
  const ownWords = answers.find((a) => a.userId === me.id && (a.questionId === 'giv.01.01' || a.questionId === 'q10') && a.text.trim())?.text;
  // The Giving Discovery questions if the family walks that track; otherwise the giving question in the Snapshot.
  const givingTrack = (family.tracks ?? []).includes('giving');
  const givingQs = givingTrack ? TRACKS.find((t) => t.id === 'giving')!.areas.reduce((n, a) => n + a.questions.length, 0) : 1;
  const givingDone = givingTrack ? answers.filter((a) => a.userId === me.id && a.questionId.startsWith('giv.') && a.text.trim()).length
    : answers.some((a) => a.userId === me.id && a.questionId === 'q10' && a.text.trim()) ? 1 : 0;

  const charities = [...new Map(gifts.map((g) => [g.charityId, g.charityName])).entries()];
  const thanked = gifts.filter((g) => g.status === 'thanked').length;
  const serving = rota.filter((v) => v.startsAt >= new Date().toISOString()).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const openDD = dd.filter((r) => !['withdrawn', 'report_ready'].includes(r.stage)).length;
  const ph = advisor ? photoOf(advisor) : undefined;

  async function review(decision: 'agreed' | 'changes') {
    setErr('');
    try { await api.reviewGivingStrategy(s!.id, decision); reload(); } catch (x) { setErr((x as Error).message); }
  }
  async function withdraw(r: DDRequest) {
    setErr('');
    if (!confirm(`Withdraw your request about ${r.organisation}?`)) return;
    try { await api.updateDueDiligence(r.id, { stage: 'withdrawn' }); reload(); } catch (x) { setErr((x as Error).message); }
  }

  return (
    <>
      {/* What it is for */}
      <section className="gv-hero">
        <div className="gv-hero-text">
          <p className="lbl">{family.name} · Giving{s ? ` · ${strategyLine(s)}` : ''}</p>
          {(s?.purpose || ownWords) && <h1 className="sr-only">Your family’s giving</h1>}
          {s?.purpose ? (
            <>
              <p className="gv-k">Our purpose</p>
              <blockquote className="gv-purpose">“{s.purpose}”</blockquote>
            </>
          ) : ownWords ? (
            <>
              <p className="gv-k">In your own words</p>
              <blockquote className="gv-purpose">“{ownWords}”</blockquote>
              <p className="gv-sub">Your answer to the first giving question. Only you and your advisers see it; it becomes part of a purpose the family agrees together.</p>
            </>
          ) : (
            <>
              <h1 className="gv-h1">What is your family’s giving for?</h1>
              <p className="gv-sub">Before where it goes. Your Giving Strategy starts with that question, answered by each of you in your own words.</p>
            </>
          )}
          <div className="gv-acts">
            {s ? <a className="btn" href="#strategy">{s.status === 'shared' && !mine ? 'Review the draft' : 'Read the strategy'}</a>
              : givingTrack ? <Link className="btn" to="/family/discovery">{givingDone ? 'Continue your giving answers' : 'Answer the giving questions'}</Link>
              : <Link className="btn" to="/family/questions">{givingDone ? 'Read your answer' : 'Answer the giving question'}</Link>}
            {s && <Link className="btn light" to={`/print/strategy/${s.familyId}/${s.id}`}>Print or save as PDF</Link>}
          </div>
        </div>
        <aside className="gv-hero-side">
          {s && s.areas.length > 0 ? (
            <div className="gv-mini-split">
              <Donut areas={s.areas} />
            </div>
          ) : (
            <dl className="gv-facts">
              <div><dt>{givingDone}</dt><dd>{givingTrack ? `of ${givingQs} giving questions answered` : givingDone ? 'giving question answered' : 'giving question to answer'}</dd></div>
              <div><dt>{charities.length}</dt><dd>{charities.length === 1 ? 'charity' : 'charities'} you give to</dd></div>
            </dl>
          )}
          {advisor && (
            <div className="gv-advisor">
              <span className={`av lg${ph ? ' ph' : ''}`} aria-hidden="true">{ph ? <img src={ph} alt="" /> : initials(advisor)}</span>
              <span><b>{advisor}</b><small>Your Giving advisor</small></span>
              <Link to="/family/messages" className="gv-msg">Message</Link>
            </div>
          )}
        </aside>
      </section>

      <p className="err" role="alert">{err}</p>

      {/* A decision waiting */}
      {s?.status === 'shared' && !mine && (
        <a href="#review" className="gv-callout">
          <span className="gv-callout-k">Waiting for you</span>
          <span><b>Draft {s.version} of your Giving Strategy is ready for your review.</b> Read it, then tell {first} whether you are happy or would like changes.</span>
          <span aria-hidden="true">→</span>
        </a>
      )}

      {/* Where you are */}
      <section className="gv-path" aria-label="Your Giving path">
        <div className="between"><h2 className="gv-h2">Your Giving path</h2><span className="muted small">Alongside your family’s journey</span></div>
        <ol>
          {PATH.map((p, i) => (
            <li key={p.id} className={i < at ? 'done' : i === at ? 'now' : ''}>
              <span className="gv-dot">{i < at ? '✓' : i + 1}</span>
              <b>{p.name}</b>
              <small>{i === at ? p.now : p.later}</small>
            </li>
          ))}
        </ol>
      </section>

      {/* The strategy */}
      {s && (
        <section id="strategy" className="gv-sec">
          <div className="between"><h2 className="gv-h2">{s.title}</h2><span className="muted small">{strategyLine(s)}{advisor ? ` · written with ${advisor}` : ''}</span></div>
          <StrategyView s={s} compact={!!s.purpose} />
          {s.status === 'shared' && (
            <>
              <SuggestSplit s={s} onPosted={reload} />
              <div className="grid2" id="review">
                <section className="card">
                  <p className="lbl">Your review</p>
                  <p className="small muted" style={{ margin: 0 }}>Tell {first} where you stand. You can change your answer until the strategy is final.</p>
                  <div className="inl" style={{ flexWrap: 'wrap' }}>
                    <button className={mine?.decision === 'agreed' ? 'btn' : 'btn secondary'} onClick={() => review('agreed')}>I am happy with this draft</button>
                    <button className={mine?.decision === 'changes' ? 'btn' : 'btn secondary'} onClick={() => review('changes')}>I would like changes</button>
                  </div>
                  {mine?.decision === 'changes' && <p className="small muted" style={{ margin: 0 }}>Say what you would change in a comment, or suggest a different split above.</p>}
                  <p className="lbl" style={{ marginTop: 8 }}>The family</p>
                  <Reviews members={members} reviews={reviews} />
                </section>
                <section className="card">
                  <p className="lbl">Comments</p>
                  <Comments s={s} comments={comments} onAdded={reload} />
                </section>
              </div>
            </>
          )}
          {s.status === 'final' && comments.length > 0 && (
            <details className="card">
              <summary><b>Comments on this version ({comments.length})</b></summary>
              <Comments s={s} comments={comments} onAdded={reload} />
            </details>
          )}
        </section>
      )}

      {/* Where it goes */}
      <section className="gv-sec">
        <div className="between"><h2 className="gv-h2">Where your giving goes</h2><Link to="/family/giving/charities" className="small">Gifts, updates and volunteering →</Link></div>
        <div className="gv-three">
          <div className="gv-panel">
            <p className="lbl">The charities you give to</p>
            {charities.length === 0 && <p className="muted small">Gifts appear here once they are made, with each one followed from pledge to thanks. No amounts are shown.</p>}
            {charities.slice(0, 5).map(([cid, cname], i) => {
              const latest = gifts.filter((g) => g.charityId === cid).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
              const k = GIFT_STEPS.indexOf(latest.status);
              return (
                <div key={cid} className="gv-gift">
                  <span className="gv-gift-mark" style={{ background: colour(i) }} aria-hidden="true">{cname.slice(0, 1)}</span>
                  <span className="gv-gift-body">
                    <b>{cname}</b>
                    <small>{latest.purpose || (latest.kind === 'recurring' ? 'Regular gift' : latest.kind === 'pledge' ? 'Pledge' : 'Gift')}</small>
                    <span className="gv-steps" aria-label={`${GIFT_LABEL[latest.status]}`}>{GIFT_STEPS.map((st, j) => <i key={st} className={j <= k ? 'on' : ''} title={GIFT_LABEL[st]} />)}<em>{GIFT_LABEL[latest.status]}</em></span>
                  </span>
                </div>
              );
            })}
            {thanked > 0 && <p className="small muted" style={{ margin: 0 }}>{thanked} gift{thanked === 1 ? '' : 's'} thanked by the charity.</p>}
          </div>
          <div className="gv-panel">
            <p className="lbl">News from them</p>
            {updates.length === 0 && <p className="muted small">When a charity you support writes to its donors, it appears here.</p>}
            {[...updates].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3).map((u) => (
              <Link key={u.id} to="/family/giving/charities" className="gv-news">
                <small>{u.charityName} · {fmtDate(u.createdAt)}</small>
                <b>{u.title}</b>
                <span>{u.body.length > 120 ? `${u.body.slice(0, 120)}…` : u.body}</span>
              </Link>
            ))}
          </div>
          <div className="gv-panel">
            <p className="lbl">Give your time</p>
            {serving.length === 0 && <p className="muted small">Chances to serve alongside the charities you support will appear here.</p>}
            {serving.slice(0, 3).map((v) => {
              const d = new Date(v.startsAt);
              return (
                <Link key={v.id} to="/family/giving/charities" className="gv-serve">
                  <span className="gv-date"><b>{d.getDate()}</b><small>{d.toLocaleString('en-GB', { month: 'short' })}</small></span>
                  <span><b>{v.title}</b><small>{v.charityName}{v.place ? ` · ${v.place}` : ''}</small>
                    <small className={v.mine ? 'gv-in' : ''}>{v.mine ? 'You are going' : `${Math.max(0, v.spots - v.taken)} of ${v.spots} places left`}</small></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Before you give */}
      <section className="gv-sec">
        <div className="gv-dd-head">
          <div>
            <h2 className="gv-h2">Before you give</h2>
            <p className="muted" style={{ margin: '4px 0 0', maxWidth: 640 }}>
              {first === 'your advisor' ? 'Entruvant' : first} can look into any organisation for you: how it is run, its finances, its faith alignment and the difference it makes.
              {openDD ? ` ${openDD} being looked into now.` : ''}
            </p>
          </div>
          {!asking && <button className="btn" onClick={() => setAsking(true)}>Ask us to look into an organisation</button>}
        </div>
        {asking && (
          <div className="gv-ask">
            <DDForm advisor={advisor} onSent={() => { setAsking(false); reload(); }} />
            <button className="link small" onClick={() => setAsking(false)}>Cancel</button>
          </div>
        )}
        {dd.length > 0 && (
          <div className="gv-dd">
            {dd.map((r) => (
              <DDCard key={r.id} r={r} who={r.requestedBy === me.id ? 'you' : name(r.requestedBy)} advisor={advisor}
                actions={r.requestedBy === me.id && ['requested', 'scoping'].includes(r.stage)
                  ? <button className="link small danger" style={{ alignSelf: 'flex-start' }} onClick={() => withdraw(r)}>Withdraw this request</button> : undefined} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
