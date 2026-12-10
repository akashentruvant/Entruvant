import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useUser } from '../auth/AuthContext';
import { SPACES, shotFile, type DocPage, type DocSpace, type Space } from '../docs/content';
import { Body, links, parse, plain } from '../docs/md';
import { CHANGELOG, type Audience } from '../changelog';
import { menuFor } from '../ui/Layout';
import { fmtDate } from '../ui/hooks';
import type { Role } from '../data/types';

/** Which docs each kind of account may open. The team reads them all, to help the people they serve. */
export const SPACES_FOR: Record<Role, Space[]> = { family: ['family'], partner: ['partner'], charity: ['charity'], advisor: ['team', 'family', 'partner', 'charity'] };

export function spacesFor(role: Role): DocSpace[] {
  return SPACES_FOR[role].map((id) => SPACES.find((s) => s.id === id)!);
}

const ROLE_OF: Record<Space, Role> = { family: 'family', partner: 'partner', charity: 'charity', team: 'advisor' };

/** Where the page's main screen sits in its readers' menu, read from the menu itself so it never drifts. */
export function menuPath(space: Space, page: DocPage): string | null {
  const { groups, utility } = menuFor(ROLE_OF[space], false, true);
  for (const to of [...(page.screens ?? []).filter((x) => x.startsWith('/')), ...links(page.body)]) {
    for (const g of groups) { const hit = g.items.find(([t]) => t === to); if (hit) return groups.length > 1 ? `${g.title} › ${hit[1]}` : hit[1]; }
    const u = utility.find(([t]) => t === to); if (u) return u[1];
  }
  return null;
}

/** Released changes that name this guide page, newest first. Unreleased work ('next') is not shown. */
export function changesFor(space: Space, slug: string) {
  const aud: Audience = space;
  return CHANGELOG.filter((r) => r.date !== 'next').flatMap((r) => r.changes
    .filter((c) => c.audience === aud && c.docs?.includes(`${space}/${slug}`)).map((c) => ({ date: r.date, text: c.text })));
}

const flat = (s: DocSpace) => s.sections.flatMap((sec) => sec.pages.map((p) => ({ ...p, section: sec.title })));

/** Pages matching every word of the query, title matches first. */
export function searchDocs(spaces: DocSpace[], q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return spaces.flatMap((s) => flat(s).map((p) => {
    const title = p.title.toLowerCase(), all = `${title} ${p.summary.toLowerCase()} ${plain(p.body).toLowerCase()}`;
    if (!words.every((w) => all.includes(w))) return null;
    const text = plain(p.body).replace(/^(#+ .*|!\[[^\]]*\])$/gm, '').replace(/\s+/g, ' ');
    const at = text.toLowerCase().indexOf(words[0]);
    // A snippet around the first match, cut at word edges.
    const from = at > 40 ? text.indexOf(' ', at - 40) + 1 : 0;
    const to = text.lastIndexOf(' ', at + 110);
    const snip = at < 0 ? p.summary : `${from ? '…' : ''}${text.slice(from, to > at ? to : undefined).trim().replace(to > at ? /[.,;:]$/ : /$^/, '')}${to > at ? '…' : ''}`;
    return { space: s, page: p, snip, score: words.filter((w) => title.includes(w)).length };
  }).filter((x) => x !== null)).sort((a, b) => b.score - a.score);
}

export default function Docs() {
  const me = useUser();
  const { space: sid, slug } = useParams();
  const mine = spacesFor(me.role);
  const space = mine.find((s) => s.id === sid);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const page = space && slug ? flat(space).find((p) => p.slug === slug) : undefined;

  useEffect(() => { window.scrollTo(0, 0); setOpen(false); }, [sid, slug]);

  if (!space) return <Navigate to={`/docs/${mine[0].id}`} replace />;
  if (slug && !page) return <Navigate to={`/docs/${space.id}`} replace />;

  const hits = searchDocs(mine, q);
  return (
    <div className="dc">
      <aside className="dc-side" aria-label="Docs">
        <button className="dc-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{page ? page.title : space.title}</span><span aria-hidden>{open ? '–' : '+'}</span>
        </button>
        <div className={`dc-sidein${open ? ' open' : ''}`}>
          <input className="dc-search" type="search" placeholder="Search the docs" aria-label="Search the docs" value={q} onChange={(e) => setQ(e.target.value)} />
          {mine.length > 1 && (
            <nav className="dc-spaces" aria-label="Docs for">
              {mine.map((s) => <Link key={s.id} to={`/docs/${s.id}`} className={s.id === space.id ? 'on' : ''} aria-current={s.id === space.id ? 'true' : undefined}>{s.title}</Link>)}
            </nav>
          )}
          {q.trim() ? (
            <div className="dc-hits" role="region" aria-live="polite" aria-label="Search results">
              <p className="dc-sec">{hits.length ? `${hits.length} found` : 'Nothing found'}</p>
              {hits.map((h) => (
                <Link key={`${h.space.id}/${h.page.slug}`} to={`/docs/${h.space.id}/${h.page.slug}`} onClick={() => setQ('')}>
                  <b>{h.page.title}</b>
                  {mine.length > 1 && <small className="dc-in">{h.space.title}</small>}
                  <span>{h.snip}</span>
                </Link>
              ))}
            </div>
          ) : (
            <nav className="dc-tree" aria-label={space.title}>
              <Link to={`/docs/${space.id}`} className={`dc-home${!page ? ' on' : ''}`}>Overview</Link>
              {space.sections.map((sec) => (
                <div key={sec.title}>
                  <p className="dc-sec">{sec.title}</p>
                  {sec.pages.map((p) => (
                    <Link key={p.slug} to={`/docs/${space.id}/${p.slug}`} className={p.slug === slug ? 'on' : ''} aria-current={p.slug === slug ? 'page' : undefined}>{p.title}</Link>
                  ))}
                </div>
              ))}
            </nav>
          )}
        </div>
      </aside>
      {page ? <Article space={space} page={page} /> : <SpaceHome space={space} />}
    </div>
  );
}

function SpaceHome({ space }: { space: DocSpace }) {
  return (
    <article className="dc-main">
      <p className="lbl">Docs</p>
      <h1>{space.title}</h1>
      <p className="dc-lead">{space.tagline} Choose a topic, or search the docs.</p>
      {space.sections.map((sec) => (
        <section key={sec.title} className="dc-group">
          <h2>{sec.title}</h2>
          <div className="dc-cards">
            {sec.pages.map((p) => (
              <Link key={p.slug} to={`/docs/${space.id}/${p.slug}`} className="dc-card">
                <b>{p.title}</b><span>{p.summary}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}

function Article({ space, page }: { space: DocSpace; page: DocPage & { section: string } }) {
  const blocks = useMemo(() => parse(page.body), [page.body]);
  const toc = blocks.filter((b): b is Extract<typeof b, { t: 'h2' | 'h3' }> => b.t === 'h2' || b.t === 'h3');
  const where = menuPath(space.id, page);
  const recent = changesFor(space.id, page.slug);
  const all = flat(space);
  const i = all.findIndex((p) => p.slug === page.slug);
  const prev = all[i - 1], next = all[i + 1];
  const jump = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ block: 'start' });
    history.replaceState(null, '', `#${id}`);
  };
  return (
    <>
      <article className="dc-main">
        <p className="dc-crumb"><Link to={`/docs/${space.id}`}>{space.title}</Link><span aria-hidden> / </span>{page.section}</p>
        <h1>{page.title}</h1>
        <p className="dc-lead">{page.summary}</p>
        {where && <p className="dc-where">In the menu: <b>{where}</b></p>}
        <div className="dc-body"><Body blocks={blocks} figure={(id) => {
          const s = page.shots?.find((x) => x.id === id);
          return s && { src: `${import.meta.env.BASE_URL}${shotFile(space.id, page.slug, s.id)}`, alt: s.alt, caption: s.caption };
        }} /></div>
        {recent.length > 0 && (
          <section className="dc-recent" aria-labelledby="dc-recent-h">
            <h2 id="dc-recent-h">Recent changes</h2>
            <ul>{recent.slice(0, 4).map((c, k) => <li key={k}><time>{fmtDate(c.date)}</time><span>{c.text}</span></li>)}</ul>
            {recent.length > 4 && <Link to="/updates">Everything that has changed</Link>}
          </section>
        )}
        <nav className="dc-pn" aria-label="Previous and next">
          {prev ? <Link to={`/docs/${space.id}/${prev.slug}`} className="dc-prev"><small>Previous</small><b>{prev.title}</b></Link> : <span />}
          {next ? <Link to={`/docs/${space.id}/${next.slug}`} className="dc-next"><small>Next</small><b>{next.title}</b></Link> : <span />}
        </nav>
        <p className="dc-help muted small">Something unclear or missing? <Link to="/suggest">Tell us</Link>.</p>
      </article>
      {toc.length > 1 && (
        <nav className="dc-toc" aria-label="On this page">
          <p className="dc-sec">On this page</p>
          {toc.map((h) => <a key={h.id} href={`#${h.id}`} className={h.t} onClick={jump(h.id)}>{h.text}</a>)}
        </nav>
      )}
    </>
  );
}
