import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useUser } from '../auth/AuthContext';
import { api } from '../data';
import type { Stage } from '../data/types';
import { STAGES, stageIndex } from '../content';
import { INSIGHTS } from '../insights';
import { insightStage, type Insight, type InsightBlock, type InsightCount, type InsightMark } from '../insightTypes';
import { fmtDate, useLoad } from '../ui/hooks';
import { Loading, PageHead } from '../ui/bits';

const img = (a: Insight) => `${import.meta.env.BASE_URL}insights/${a.image}`;
const soft = <T,>(p: Promise<T>, d: T) => p.catch(() => d);

/** Insights (D4): the entruvant.com articles, for families and the team. Same page under /family and /advisor. */
export default function Insights() {
  const me = useUser();
  const base = me.role === 'family' ? '/family' : '/advisor';
  const { data, error, reload } = useLoad(async () => {
    const [marks, featured, counts, family] = await Promise.all([
      api.insightMarks(), soft(api.featuredInsight(), ''),
      me.role === 'advisor' ? soft(api.insightCounts(), [] as InsightCount[]) : Promise.resolve([] as InsightCount[]),
      me.role === 'family' ? soft(api.myFamily(), null) : Promise.resolve(null),
    ]);
    return { marks, featured, counts, family };
  }, [me.id]);
  const [show, setShow] = useState<'all' | 'saved'>('all');
  if (!data) return <Loading error={error} />;
  const mark = new Map(data.marks.map((m) => [m.slug, m]));
  const count = new Map(data.counts.map((c) => [c.slug, c]));
  const feat = INSIGHTS.find((a) => a.slug === data.featured) ?? INSIGHTS[0];
  const stage = data.family?.stage;
  const recommended = stage ? recommend(stage, data.family?.tracks ?? [], mark).filter((a) => a.slug !== feat.slug) : [];
  const saved = INSIGHTS.filter((a) => mark.get(a.slug)?.savedAt);
  const list = show === 'saved' ? saved : INSIGHTS.filter((a) => a.slug !== feat.slug);
  return (
    <>
      <PageHead label="Insights" title="Reading for the journey">
        Our articles on legacy, succession and stewardship{me.role === 'family' ? ', with the ones that fit where your family is picked out for you.' : '. Reading counts are family members only, and never say who read what.'}
      </PageHead>
      {me.teamRole === 'ops' && <Featured current={data.featured} onDone={reload} />}
      <Link to={`${base}/insights/${feat.slug}`} className="ins-feat">
        <span className="ins-feat-img"><img src={img(feat)} alt={feat.imageAlt} /></span>
        <span className="ins-feat-tx">
          <span className="lbl">Featured · {feat.kicker}</span>
          <b>{feat.title}</b>
          <span className="ins-dek">{feat.dek}</span>
          <Meta a={feat} m={mark.get(feat.slug)} c={count.get(feat.slug)} staff={me.role === 'advisor'} />
        </span>
      </Link>
      {recommended.length > 0 && stage && (
        <section className="ins-sec">
          <p className="lbl">Recommended for you · {STAGES.find((s) => s.id === stage)?.name}</p>
          <div className="ins-grid">{recommended.map((a) => <Card key={a.slug} a={a} base={base} m={mark.get(a.slug)} />)}</div>
        </section>
      )}
      <section className="ins-sec">
        <div className="between">
          <p className="lbl">{show === 'saved' ? 'Saved for later' : 'All insights'}</p>
          <div className="seg" role="group" aria-label="Show">
            <button className={show === 'all' ? 'on' : ''} onClick={() => setShow('all')}>All</button>
            <button className={show === 'saved' ? 'on' : ''} onClick={() => setShow('saved')}>Saved ({saved.length})</button>
          </div>
        </div>
        {list.length === 0 ? <p className="muted">Nothing saved yet. Use “Save for later” on any article.</p>
          : <div className="ins-grid">{list.map((a) => <Card key={a.slug} a={a} base={base} m={mark.get(a.slug)} c={count.get(a.slug)} staff={me.role === 'advisor'} />)}</div>}
      </section>
    </>
  );
}

/** The article for this stage, then the next stage's, then Giving if the family walks that track; unread first. */
function recommend(stage: Stage, tracks: string[], mark: Map<string, InsightMark>): Insight[] {
  const next = STAGES[stageIndex(stage) + 1]?.id;
  const want: (Stage | 'giving')[] = [stage, ...(next ? [next] : []), ...(tracks.includes('giving') ? ['giving' as const] : [])];
  const picks = want.flatMap((w) => INSIGHTS.filter((a) => insightStage(a) === w));
  return picks.sort((a, b) => Number(!!mark.get(a.slug)?.readAt) - Number(!!mark.get(b.slug)?.readAt)).slice(0, 3);
}

function Meta({ a, m, c, staff }: { a: Insight; m?: InsightMark; c?: InsightCount; staff?: boolean }) {
  return (
    <span className="ins-m">
      {fmtDate(a.date)} · {a.minutes} min read
      {m?.readAt && <> · <span className="ins-read">Read</span></>}
      {m?.savedAt && <> · Saved</>}
      {staff && <> · {c?.readers ?? 0} read, {c?.saves ?? 0} saved</>}
    </span>
  );
}

function Card({ a, base, m, c, staff }: { a: Insight; base: string; m?: InsightMark; c?: InsightCount; staff?: boolean }) {
  return (
    <Link to={`${base}/insights/${a.slug}`} className="ins-card">
      <span className="ins-card-img"><img src={img(a)} alt={a.imageAlt} loading="lazy" /></span>
      <span className="ins-card-tx">
        <span className="lbl">{a.kicker}</span>
        <b>{a.title}</b>
        <span className="ins-dek">{a.dek}</span>
        <Meta a={a} m={m} c={c} staff={staff} />
      </span>
    </Link>
  );
}

function Featured({ current, onDone }: { current: string; onDone: () => void }) {
  const [err, setErr] = useState('');
  return (
    <div className="ins-pick">
      <label>Featured article
        <select value={current} onChange={async (e) => { setErr(''); try { await api.setFeaturedInsight(e.target.value); onDone(); } catch (x) { setErr((x as Error).message); } }}>
          <option value="">The newest article</option>
          {INSIGHTS.map((a) => <option key={a.slug} value={a.slug}>{a.title}</option>)}
        </select>
      </label>
      {err && <span className="err">{err}</span>}
    </div>
  );
}

/** One article, read in the portal. Opening it marks it read. */
export function InsightArticle() {
  const me = useUser();
  const base = me.role === 'family' ? '/family' : '/advisor';
  const { slug = '' } = useParams();
  const a = INSIGHTS.find((x) => x.slug === slug);
  const { data, reload } = useLoad(() => api.insightMarks(), [slug]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (a) api.markInsight(a.slug, true).catch(() => {}); window.scrollTo(0, 0); }, [a]);
  if (!a) return <><PageHead label="Insights" title="Article not found" /><Link to={`${base}/insights`}>All insights</Link></>;
  const saved = !!data?.find((m) => m.slug === a.slug)?.savedAt;
  const more = INSIGHTS.filter((x) => x.slug !== a.slug && insightStage(x) === insightStage(a)).concat(INSIGHTS.filter((x) => x.slug !== a.slug)).filter((x, i, l) => l.indexOf(x) === i).slice(0, 2);
  async function toggle() { setBusy(true); try { await api.markInsight(a!.slug, undefined, !saved); reload(); } finally { setBusy(false); } }
  return (
    <article className="ins-art">
      <Link className="ins-back" to={`${base}/insights`}>← All insights</Link>
      <header>
        <p className="lbl">Insights · {a.kicker}</p>
        <h1>{a.title}</h1>
        <p className="ins-dek">{a.dek}</p>
        <div className="between">
          <span className="ins-m">{fmtDate(a.date)} · {a.minutes} min read</span>
          <button className={`btn ${saved ? '' : 'ghost'}`} disabled={busy || !data} onClick={toggle} aria-pressed={saved}>{saved ? 'Saved' : 'Save for later'}</button>
        </div>
      </header>
      <img className="ins-hero" src={img(a)} alt={a.imageAlt} />
      <div className="ins-body">{a.blocks.map((b, i) => <Block key={i} b={b} />)}</div>
      <footer className="ins-foot">
        <a href={a.url} target="_blank" rel="noopener noreferrer">Read on entruvant.com</a>
        {more.length > 0 && <div><p className="lbl">Read next</p><div className="ins-grid">{more.map((x) => <Card key={x.slug} a={x} base={base} />)}</div></div>}
      </footer>
    </article>
  );
}

function Block({ b }: { b: InsightBlock }) {
  switch (b.t) {
    case 'p': return <p>{b.text}</p>;
    case 'h2': return <h2>{b.text}</h2>;
    case 'h3': return <h3>{b.text}</h3>;
    case 'brief': return <aside className="ins-brief"><p className="lbl">In brief</p><ul>{b.items.map((x) => <li key={x}>{x}</li>)}</ul></aside>;
    case 'list': return b.ordered ? <ol>{b.items.map((x) => <li key={x}>{x}</li>)}</ol> : <ul>{b.items.map((x) => <li key={x}>{x}</li>)}</ul>;
    case 'quote': return <blockquote><p>{b.text}</p>{b.cite && <cite>{b.cite}</cite>}</blockquote>;
    case 'figure': return (
      <figure className="ins-fig">
        {b.title && <figcaption className="lbl">{b.title}</figcaption>}
        <ul>{b.items.map((x) => <li key={x}>{x}</li>)}</ul>
        {b.note && <p className="ins-note">{b.note}</p>}
        {b.source && <p className="muted small">{b.source}</p>}
      </figure>
    );
    case 'sources': return (
      <div className="ins-src"><p className="lbl">Sources</p><ul>{b.items.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener noreferrer">{x.label}</a></li>)}</ul></div>
    );
  }
}
