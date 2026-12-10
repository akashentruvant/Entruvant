import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { DDRequest } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { Comments, DDCard, DDForm, Reviews, StrategyView, SuggestSplit, strategyLine } from '../../ui/Giving';

// The family's Giving Strategy (shared drafts and the final version) and their due diligence requests.
export default function Giving() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const family = await api.myFamily();
    const [strategies, members, dd, advisor] = await Promise.all([
      api.givingStrategies(family.id), api.familyMembers(family.id), api.ddRequests(family.id),
      family.givingAdvisorId ? api.userName(family.givingAdvisorId).catch(() => undefined) : Promise.resolve(undefined),
    ]);
    const s = strategies[0];
    const [reviews, comments] = s ? await Promise.all([api.givingReviews(s.id), api.givingComments(s.id)]) : [[], []];
    return { family, strategies, s, members, dd, advisor, reviews, comments };
  }, []);
  const [err, setErr] = useState('');

  if (!data) return <Loading error={error} />;
  const { s, members, dd, advisor, reviews, comments } = data;
  const first = advisor?.split(' ')[0] ?? 'Entruvant';
  const mine = reviews.find((r) => r.userId === me.id);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? (id === me.id ? me.name : 'A family member');

  async function review(decision: 'agreed' | 'changes') {
    setErr('');
    try {
      await api.reviewGivingStrategy(s!.id, decision);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  async function withdraw(r: DDRequest) {
    setErr('');
    if (!confirm(`Withdraw your request about ${r.organisation}?`)) return;
    try {
      await api.updateDueDiligence(r.id, { stage: 'withdrawn' });
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  return (
    <>
      <PageHead label={s ? `Giving · ${strategyLine(s)}${advisor ? ` by ${advisor}` : ''}` : 'Giving'} title={s?.title ?? 'Your family’s giving'}>
        {s ? 'Written with you from your Giving Discovery. What your giving is for, before where it goes.'
          : `Your Giving Strategy appears here once ${first} shares the first draft. You can ask for due diligence on an organisation at any time.`}
      </PageHead>
      <p className="small"><Link to="/family/giving/charities">The charities you give to: gifts, updates and volunteering →</Link></p>
      <p className="err" role="alert">{err}</p>

      {s && (
        <>
          <p className="small no-print" style={{ margin: 0 }}><Link to={`/print/strategy/${s.familyId}/${s.id}`}>Print or save as PDF</Link></p>
          <StrategyView s={s} />
          {s.status === 'shared' && (
            <>
              <SuggestSplit s={s} onPosted={reload} />
              <div className="grid2">
                <section className="card">
                  <p className="lbl">Comments</p>
                  <Comments s={s} comments={comments} onAdded={reload} />
                </section>
                <section className="card">
                  <p className="lbl">Your review</p>
                  <p className="small muted" style={{ margin: 0 }}>Tell {first} where you stand. You can change your answer until the strategy is final.</p>
                  <div className="inl" style={{ flexWrap: 'wrap' }}>
                    <button className={mine?.decision === 'agreed' ? 'btn' : 'btn ghost'} onClick={() => review('agreed')}>I am happy with this draft</button>
                    <button className={mine?.decision === 'changes' ? 'btn' : 'btn ghost'} onClick={() => review('changes')}>I would like changes</button>
                  </div>
                  {mine?.decision === 'changes' && <p className="small muted" style={{ margin: 0 }}>Say what you would change in a comment, or suggest a different split above.</p>}
                  <p className="lbl" style={{ marginTop: 8 }}>The family</p>
                  <Reviews members={members} reviews={reviews} />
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
        </>
      )}

      <div className="phead" style={{ marginTop: 24 }}>
        <p className="lbl">Due diligence</p>
        <h2>Organisations we are looking into</h2>
      </div>
      <div className="grid2">
        <div className="stack">
          {dd.length === 0 && <p className="muted">No requests yet.</p>}
          {dd.map((r) => (
            <DDCard key={r.id} r={r} who={r.requestedBy === me.id ? 'you' : name(r.requestedBy)} advisor={advisor}
              actions={r.requestedBy === me.id && ['requested', 'scoping'].includes(r.stage)
                ? <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => withdraw(r)}>Withdraw this request</button> : undefined} />
          ))}
        </div>
        <DDForm advisor={advisor} onSent={reload} />
      </div>
    </>
  );
}
