import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { ROADMAP } from '../../roadmap';
import { StatusIcon } from '../Roadmap';
import { REQUEST_STATUS } from '../Suggest';
import type { FeatureRequestRow, RequestStatus } from '../../data/types';

const ROLE: Record<FeatureRequestRow['authorRole'], string> = { family: 'Family', partner: 'Partner', charity: 'Charity', advisor: 'Team' };

const WHEN: Record<string, string> = { now: 'Now', next: 'Next', later: 'Later', shipped: 'Done' };

/** Feature requests: suggestions from anyone, and roadmap votes from families. Team only. */
export default function Requests() {
  const [tab, setTab] = useState<'ideas' | 'votes'>('ideas');
  return (
    <>
      <PageHead label="Roadmap" title="Feature requests">
        Suggestions from anyone with an account, and families' votes on the roadmap. Each sender sees only their own suggestions and your reply.
      </PageHead>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'ideas'} className={tab === 'ideas' ? 'on' : ''} onClick={() => setTab('ideas')}>Suggestions</button>
        <button role="tab" aria-selected={tab === 'votes'} className={tab === 'votes' ? 'on' : ''} onClick={() => setTab('votes')}>Roadmap votes</button>
      </div>
      {tab === 'ideas' ? <Ideas /> : <Votes />}
    </>
  );
}

function Ideas() {
  const { data, error, reload } = useLoad(() => api.featureRequestList(), []);
  const [show, setShow] = useState<'open' | 'all'>('open');
  const [tests, setTests] = useState(false);
  if (!data) return <Loading error={error} />;
  const rows = data.filter((r) => (tests || !r.isTest) && (show === 'all' || ['new', 'considering'].includes(r.status)));
  const fresh = data.filter((r) => r.status === 'new' && !r.isTest).length;
  return (
    <>
      <div className="fr-sum">
        <p><b>{fresh}</b> new · <b>{data.filter((r) => !r.isTest).length}</b> in all</p>
        <span className="fr-filters">
          <select value={show} onChange={(e) => setShow(e.target.value as 'open' | 'all')} aria-label="Show">
            <option value="open">New and considering</option><option value="all">Everything</option>
          </select>
          <label className="small"><input type="checkbox" checked={tests} onChange={(e) => setTests(e.target.checked)} /> Include test accounts</label>
        </span>
      </div>
      {rows.length === 0 ? <section className="card"><p className="muted">Nothing waiting. Anyone can suggest a feature from the menu, under their account.</p></section> : (
        <ul className="ideas">{rows.map((r) => <Idea key={r.id} r={r} onSaved={reload} />)}</ul>
      )}
    </>
  );
}

function Idea({ r, onSaved }: { r: FeatureRequestRow; onSaved: () => void }) {
  const [status, setStatus] = useState<RequestStatus>(r.status);
  const [reply, setReply] = useState(r.reply ?? '');
  const [item, setItem] = useState(r.roadmapItem ?? '');
  const [msg, setMsg] = useState('');
  const dirty = status !== r.status || reply.trim() !== (r.reply ?? '') || item !== (r.roadmapItem ?? '');
  const save = async () => {
    setMsg('');
    try { await api.answerFeatureRequest(r.id, status, reply, item); setMsg('Saved. They have been told in the portal.'); onSaved(); }
    catch (e) { setMsg((e as Error).message); }
  };
  return (
    <li className="idea">
      <div className="between"><b className="idea-t">{r.title}</b><span className={`pill ${REQUEST_STATUS[r.status][1]}`}>{REQUEST_STATUS[r.status][0]}</span></div>
      <p className="small muted">
        {r.authorName} · {r.familyId ? <Link to={`/advisor/families/${r.familyId}`}>{r.orgName}</Link> : r.orgName} · {ROLE[r.authorRole]} · {fmtDate(r.at)}{r.isTest && ' · test'}
      </p>
      {r.body && <p className="idea-b">{r.body}</p>}
      <div className="idea-do">
        <label className="small">Status
          <select value={status} onChange={(e) => setStatus(e.target.value as RequestStatus)}>
            {(Object.keys(REQUEST_STATUS) as RequestStatus[]).map((k) => <option key={k} value={k}>{REQUEST_STATUS[k][0]}</option>)}
          </select>
        </label>
        <label className="small">Roadmap item
          <select value={item} onChange={(e) => setItem(e.target.value)}>
            <option value="">None</option>
            {ROADMAP.filter((i) => i.project.length === 1).map((i) => <option key={i.id} value={i.id}>{i.id} · {i.title}</option>)}
          </select>
        </label>
        <label className="small idea-reply"><span>Reply they will read <span className="muted">(optional)</span></span>
          <textarea rows={2} maxLength={1000} value={reply} onChange={(e) => setReply(e.target.value)} />
        </label>
      </div>
      <div className="idea-foot">
        {r.reply && r.repliedByName && <span className="small muted">Last reply by {r.repliedByName}{r.repliedAt ? `, ${fmtDate(r.repliedAt)}` : ''}</span>}
        <button className="btn" disabled={!dirty} onClick={save}>Save and tell them</button>
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
    </li>
  );
}

function Votes() {
  const { data, error } = useLoad(() => api.roadmapVoteList(), []);
  const [tests, setTests] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  const votes = data.filter((v) => tests || !v.isTest);
  const items = ROADMAP.filter((i) => i.project.length === 1 && votes.some((v) => v.itemId === i.id))
    .map((i) => {
      const vs = votes.filter((v) => v.itemId === i.id);
      return { i, vs, families: new Set(vs.map((v) => v.familyId)).size, latest: vs[0]?.at ?? '' };
    })
    .sort((a, b) => b.families - a.families || b.vs.length - a.vs.length || b.latest.localeCompare(a.latest));
  const familyCount = new Set(votes.map((v) => v.familyId)).size;

  return (
    <>
      <p className="muted small">Ranked by how many families asked, then by votes. With only a few families, read the reasons as much as the numbers: one keen household can move the order.</p>
      <div className="fr-sum">
        <p><b>{votes.length}</b> {votes.length === 1 ? 'vote' : 'votes'} from <b>{familyCount}</b> {familyCount === 1 ? 'family' : 'families'} on <b>{items.length}</b> {items.length === 1 ? 'item' : 'items'}</p>
        <label className="small"><input type="checkbox" checked={tests} onChange={(e) => setTests(e.target.checked)} /> Include test families</label>
      </div>
      {items.length === 0 ? (
        <section className="card"><p className="muted">{data.length ? <>{data.length} vote{data.length === 1 ? '' : 's'} from test families, hidden. <button className="link" onClick={() => setTests(true)}>Show them</button></> : 'No votes yet. Families vote from any roadmap item that is not built; open one to see the button.'}</p></section>
      ) : (
        <ol className="fr">
          {items.map(({ i, vs, families }, n) => {
            const own = i.family ?? { title: i.title, detail: i.detail };
            const isOpen = open === i.id;
            return (
              <li key={i.id} className={isOpen ? 'open' : ''}>
                <button className="fr-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i.id)}>
                  <span className="fr-rank">{String(n + 1).padStart(2, '0')}</span>
                  <span className="fr-title">
                    <b>{i.title}</b>
                    <span className="small muted"><StatusIcon s={i.status} /> {i.id} · {WHEN[i.horizon]}{i.target ? ` · ${i.target}` : ''}{own.title !== i.title ? ` · families see “${own.title}”` : ''}</span>
                  </span>
                  <span className="fr-num"><b>{families}</b><small>{families === 1 ? 'family' : 'families'}</small></span>
                  <span className="fr-num"><b>{vs.length}</b><small>{vs.length === 1 ? 'vote' : 'votes'}</small></span>
                </button>
                {isOpen && (
                  <div className="fr-who">
                    <ul>
                      {vs.map((v) => (
                        <li key={v.userId}>
                          <span><b>{v.name}</b> · <Link to={`/advisor/families/${v.familyId}`}>{v.familyName}</Link>{v.isTest && <span className="muted"> (test)</span>}</span>
                          <span className="small muted">{fmtDate(v.at)}</span>
                          {v.note && <q>{v.note}</q>}
                        </li>
                      ))}
                    </ul>
                    <Link to={`/roadmap?item=${encodeURIComponent(i.id)}`} className="small">Open on the roadmap</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
