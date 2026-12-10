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
  const staff = me.role === 'advisor';
  const { data, error, reload } = useLoad(async () => {
    const [marks, featured, counts, family] = await Promise.all([
      api.insightMarks(), soft(api.featuredInsight(), ''),
      staff ? soft(api.insightCounts(), [] as InsightCount[]) : Promise.resolve([] as InsightCount[]),
      me.role === 'family' ? soft(api.myFamily(), null) : Promise.resolve(null),
    ]);
    return { marks, featured, counts, family };
  }, [me.id]);
  const [show, setShow] = useState<'all' | 'unread' | 'saved'>('all');
  const [part, setPart] = useState('');
  const [q, setQ] = useState('');
  if (!data) return <Loading error={error} />;
  const mark = new Map(data.marks.map((m) => [m.slug, m]));
  const count = new Map(data.counts.map((c) => [c.slug, c]));
  const feat = INSIGHTS.find((a) => a.slug === data.featured) ?? INSIGHTS[0];
  const stage = data.family?.stage;
  const recommended = stage ? recommend(stage, data.family?.tracks ?? [], mark).filter((a) => a.slug !== feat.slug) : [];
  const read = INSIGHTS.filter((a) => mark.get(a.slug)?.readAt).length;
  const saved = INSIGHTS.filter((a) => mark.get(a.slug)?.savedAt).length;
  const save = async (slug: string, on: boolean) => { await api.markInsight(slug, undefined, on); reload(); };
  const parts = PARTS.filter((p) => INSIGHTS.some((a) => partOf(a) === p.id));
  // Browsing (any filter on) searches the whole library; otherwise the library is what the sections above do not show.
  const browsing = show !== 'all' || !!part || !!q.trim();
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = new Set([feat.slug, ...recommended.map((a) => a.slug)]);
  const library = [...INSIGHTS].sort((a, b) => b.date.localeCompare(a.date)).filter((a) => {
    if (!browsing) return !shown.has(a.slug);
    const m = mark.get(a.slug);
    if (show === 'unread' && m?.readAt) return false;
    if (show === 'saved' && !m?.savedAt) return false;
    if (part && partOf(a) !== part) return false;
    const hay = `${a.title} ${a.dek} ${a.kicker}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  const clear = () => { setShow('all'); setPart(''); setQ(''); };
  return (
    <div className="ix">
      <div className="ix-head">
        <PageHead label="Insights" title="Reading for the journey">
          Our articles on legacy, succession and stewardship{staff ? '. Reading counts are family members only, and never say who read what.' : ', with the ones that fit where your family is picked out for you.'}
        </PageHead>
        {!staff && (
          <div className="ix-tally" aria-label="Your reading">
            <span><b>{read}</b> of {INSIGHTS.length} read</span>
            <span className="ix-bar" aria-hidden="true"><i style={{ width: `${(read / INSIGHTS.length) * 100}%` }} /></span>
            <span className="muted">{saved} saved for later</span>
          </div>
        )}
      </div>
      {me.teamRole === 'ops' && <Featured current={data.featured} onDone={reload} />}

      {!browsing && (
        <>
          <Link to={`${base}/insights/${feat.slug}`} className="ix-feat">
            <span className="ix-feat-img"><img src={img(feat)} alt={feat.imageAlt} /></span>
            <span className="ix-feat-tx">
              <span className="lbl">Featured · {feat.kicker}</span>
              <b>{feat.title}</b>
              <span className="ix-dek">{feat.dek}</span>
              <Meta a={feat} m={mark.get(feat.slug)} c={count.get(feat.slug)} staff={staff} />
              <span className="ix-go">Read the article <span aria-hidden="true">→</span></span>
            </span>
          </Link>
          {recommended.length > 0 && stage && (
            <section className="ix-sec">
              <div className="ix-sh">
                <h2>Recommended for you</h2>
                <span className="muted">Picked for {STAGES.find((s) => s.id === stage)?.name} and what comes next</span>
              </div>
              <div className="ix-grid" style={{ gridTemplateColumns: `repeat(${recommended.length}, minmax(0, 1fr))` }}>
                {recommended.map((a) => <Card key={a.slug} a={a} base={base} m={mark.get(a.slug)} onSave={save} />)}
              </div>
            </section>
          )}
        </>
      )}

      <section className="ix-sec">
        <div className="ix-sh">
          <h2>{browsing ? `${library.length} ${library.length === 1 ? 'article' : 'articles'}` : 'The library'}</h2>
          {browsing ? <button className="link" onClick={clear}>Clear filters</button> : <span className="muted">Everything else, newest first</span>}
        </div>
        <div className="ix-tools" role="search">
          <label className="ix-q"><span className="sr-only">Search insights</span>
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M11 11l3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input type="search" placeholder="Search titles and summaries" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="ix-part"><span className="sr-only">Part of the journey</span>
            <select value={part} onChange={(e) => setPart(e.target.value)}>
              <option value="">Every part of the journey</option>
              {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="seg" role="group" aria-label="Show">
            {(['all', 'unread', 'saved'] as const).map((k) => (
              <button key={k} className={show === k ? 'on' : ''} aria-pressed={show === k} onClick={() => setShow(k)}>
                {k === 'all' ? 'All' : k === 'unread' ? `Unread (${INSIGHTS.length - read})` : `Saved (${saved})`}
              </button>
            ))}
          </div>
        </div>
        {library.length === 0
          ? <div className="ix-none"><p>{show === 'saved' && !part && !q ? 'Nothing saved yet. Use the bookmark on any article to keep it here.' : show === 'unread' && !part && !q ? 'You have read every article. New ones appear here first.' : 'No articles match. Try fewer words or another part of the journey.'}</p></div>
          : <ol className="ix-list">{library.map((a) => <Row key={a.slug} a={a} base={base} m={mark.get(a.slug)} c={count.get(a.slug)} staff={staff} onSave={save} />)}</ol>}
      </section>
    </div>
  );
}

/** The journey in order, for the filter. Each article belongs to one part. */
const PARTS = [
  { id: 'begin', name: 'Beginning: Snapshot, Discovery, Cornerstone', stages: ['snapshot', 'discovery', 'cornerstone'] },
  { id: 'build', name: 'Building: Blueprint and Academy', stages: ['blueprint', 'academy'] },
  { id: 'hand', name: 'Handing on: the Mantle and the Cadence', stages: ['mantle', 'cadence'] },
  { id: 'giving', name: 'Giving and stewardship', stages: ['giving'] },
];
const partOf = (a: Insight) => PARTS.find((p) => p.stages.includes(insightStage(a) ?? ''))?.id ?? '';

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
      {staff && <> · {c?.readers ?? 0} read, {c?.saves ?? 0} saved</>}
    </span>
  );
}

/** Bookmark toggle, kept outside the article link so it never opens the article. */
function SaveMark({ a, m, onSave }: { a: Insight; m?: InsightMark; onSave: (slug: string, on: boolean) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const on = !!m?.savedAt;
  return (
    <button className={`ix-save ${on ? 'on' : ''}`} aria-pressed={on} disabled={busy} title={on ? 'Saved' : 'Save for later'}
      aria-label={`${on ? 'Remove from saved' : 'Save for later'}: ${a.title}`}
      onClick={async () => { setBusy(true); try { await onSave(a.slug, !on); } finally { setBusy(false); } }}>
      <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M2 1.5h10v13L7 11l-5 3.5z" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
    </button>
  );
}

function Card({ a, base, m, onSave }: { a: Insight; base: string; m?: InsightMark; onSave?: (slug: string, on: boolean) => Promise<void> }) {
  return (
    <div className="ix-card">
      <Link to={`${base}/insights/${a.slug}`} className="ix-card-a">
        <span className="ix-card-img"><img src={img(a)} alt={a.imageAlt} loading="lazy" /></span>
        <span className="ix-card-tx">
          <span className="lbl">{a.kicker}</span>
          <b>{a.title}</b>
          <span className="ix-dek">{a.dek}</span>
          <Meta a={a} m={m} />
        </span>
      </Link>
      {onSave && <SaveMark a={a} m={m} onSave={onSave} />}
    </div>
  );
}

function Row({ a, base, m, c, staff, onSave }: { a: Insight; base: string; m?: InsightMark; c?: InsightCount; staff: boolean; onSave: (slug: string, on: boolean) => Promise<void> }) {
  return (
    <li className="ix-row">
      <Link to={`${base}/insights/${a.slug}`} className="ix-row-a">
        <span className="ix-row-img"><img src={img(a)} alt="" loading="lazy" /></span>
        <span className="ix-row-tx">
          <span className="lbl">{a.kicker}</span>
          <b>{a.title}</b>
          <span className="ix-dek">{a.dek}</span>
          <Meta a={a} m={m} c={c} staff={staff} />
        </span>
      </Link>
      <SaveMark a={a} m={m} onSave={onSave} />
    </li>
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
  const heads = a.blocks.filter((b): b is { t: 'h2'; text: string } => b.t === 'h2').map((b) => b.text);
  const i = INSIGHTS.indexOf(a);
  const prev = INSIGHTS[i - 1], next = INSIGHTS[i + 1];
  return (
    <>
      <Progress />
      <article className="ix-art">
        <Link className="ins-back" to={`${base}/insights`}>← All insights</Link>
        <header className="ix-art-h">
          <p className="lbl">{a.kicker}</p>
          <h1>{a.title}</h1>
          <p className="ix-art-dek">{a.dek}</p>
          <div className="ix-art-m">
            <span className="ins-m">Entruvant · {fmtDate(a.date)} · {a.minutes} min read</span>
            <button className={`btn ${saved ? '' : 'secondary'}`} disabled={busy || !data} onClick={toggle} aria-pressed={saved}>{saved ? 'Saved' : 'Save for later'}</button>
          </div>
        </header>
        <img className="ix-art-hero" src={img(a)} alt={a.imageAlt} />
        <div className="ix-art-cols">
          <div className="ins-body">{a.blocks.map((b, k) => <Block key={k} b={b} />)}</div>
          {heads.length > 1 && (
            <nav className="ix-toc" aria-label="In this article">
              <p className="lbl">In this article</p>
              <ol>{heads.map((h) => <li key={h}><a href={`#${anchor(h)}`} onClick={(e) => { e.preventDefault(); document.getElementById(anchor(h))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>{h}</a></li>)}</ol>
              <a className="small" href={a.url} target="_blank" rel="noopener noreferrer">Also on entruvant.com</a>
            </nav>
          )}
        </div>
        <footer className="ix-art-f">
          <div className="ix-pn">
            {prev ? <Link to={`${base}/insights/${prev.slug}`}><span className="lbl">Previous</span><b>{prev.title}</b></Link> : <span />}
            {next ? <Link to={`${base}/insights/${next.slug}`} className="nx"><span className="lbl">Next</span><b>{next.title}</b></Link> : <span />}
          </div>
          {more.length > 0 && <div><p className="lbl">Read next</p><div className="ix-grid" style={{ gridTemplateColumns: `repeat(${more.length}, minmax(0, 1fr))` }}>{more.map((x) => <Card key={x.slug} a={x} base={base} />)}</div></div>}
        </footer>
      </article>
    </>
  );
}

const anchor = (t: string) => 'h-' + t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A thin gold line under the header showing how far through the article you are. */
function Progress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const f = () => { const h = document.documentElement; const max = h.scrollHeight - h.clientHeight; setP(max > 0 ? Math.min(1, h.scrollTop / max) : 0); };
    f(); window.addEventListener('scroll', f, { passive: true }); window.addEventListener('resize', f);
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f); };
  }, []);
  return <div className="ix-prog" aria-hidden="true"><i style={{ transform: `scaleX(${p})` }} /></div>;
}

function Block({ b }: { b: InsightBlock }) {
  switch (b.t) {
    case 'p': return <p>{b.text}</p>;
    case 'h2': return <h2 id={anchor(b.text)}>{b.text}</h2>;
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
