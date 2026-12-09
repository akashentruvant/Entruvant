import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../data';
import { useLoad, fmtDate } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { ROADMAP } from '../../roadmap';
import { StatusIcon } from '../Roadmap';

const WHEN: Record<string, string> = { now: 'Now', next: 'Next', later: 'Later', shipped: 'Done' };

/** Feature requests: what families have asked for on the roadmap, most-asked first. Team only. */
export default function Requests() {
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
      <PageHead label="Roadmap" title="Feature requests">
        What families have asked for on the roadmap, ranked by how many families asked, then by votes. With only a few families,
        read the reasons as much as the numbers: one keen household can move the order.
      </PageHead>
      <div className="fr-sum">
        <p><b>{votes.length}</b> {votes.length === 1 ? 'vote' : 'votes'} from <b>{familyCount}</b> {familyCount === 1 ? 'family' : 'families'} on <b>{items.length}</b> {items.length === 1 ? 'item' : 'items'}</p>
        <label className="small"><input type="checkbox" checked={tests} onChange={(e) => setTests(e.target.checked)} /> Include test families</label>
      </div>
      {items.length === 0 ? (
        <section className="card"><p className="muted">No votes yet. Families vote from any roadmap item that is not built; open one to see the button.</p></section>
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
