import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** The top of each role's desk: four figures, then what to do next, most pressing first. Counts and names only, never what anyone wrote in full. */

export interface Tile { n: ReactNode; label: string; sub?: string; to?: string; warn?: boolean }
export function DeskTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <section className="dk-tiles" aria-label="Headlines">
      {tiles.map((t) => {
        const body = <><b className={t.warn ? 'warn' : ''}>{t.n}</b><span>{t.label}</span>{t.sub && <small>{t.sub}</small>}</>;
        return t.to ? <Link key={t.label} className="dk-tile" to={t.to}>{body}</Link> : <div key={t.label} className="dk-tile">{body}</div>;
      })}
    </section>
  );
}

export type Tone = 'red' | 'amber' | 'blue' | 'grey';
export interface NextItem { key: string; kind: string; tone: Tone; title: ReactNode; sub?: ReactNode; to?: string; /** a page outside the portal, such as a HubSpot record */ href?: string; action?: ReactNode; rank: number; at?: string }

/** Ranked by how pressing (rank), then oldest first. Shows eight, then the rest on request. */
export function NextUp({ items, empty, title = 'Do next' }: { items: NextItem[]; empty: string; title?: string }) {
  const [all, setAll] = useState(false);
  const sorted = [...items].sort((a, b) => a.rank - b.rank || (a.at ?? '').localeCompare(b.at ?? ''));
  const shown = all ? sorted : sorted.slice(0, 8);
  return (
    <section className="card dk-next" aria-labelledby="dk-next-h">
      <div className="hr-head"><h2 id="dk-next-h">{title}</h2><span className="muted small">{items.length ? `${items.length} ${items.length === 1 ? 'thing' : 'things'}, most pressing first` : ''}</span></div>
      {items.length === 0 ? <p className="dk-clear"><span aria-hidden="true">✓</span> {empty}</p> : (
        <ol className="dk-list">
          {shown.map((x) => (
            <li key={x.key}>
              <span className={`dk-kind ${x.tone}`}>{x.kind}</span>
              <div className="dk-what">
                {x.to ? <Link to={x.to}><b>{x.title}</b></Link> : x.href ? <a href={x.href} target="_blank" rel="noopener noreferrer"><b>{x.title}</b><span className="sr-only"> (opens HubSpot)</span></a> : <b>{x.title}</b>}
                {x.sub && <span className="muted small">{x.sub}</span>}
              </div>
              {x.action && <div className="dk-do">{x.action}</div>}
            </li>
          ))}
        </ol>
      )}
      {sorted.length > 8 && <button className="link small" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${sorted.length}`}</button>}
    </section>
  );
}

export const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / 86400000);
