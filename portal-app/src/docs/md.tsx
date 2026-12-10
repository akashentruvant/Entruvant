import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

/** The small format the guides are written in (see content.ts). Built as React elements, never as HTML. */
export type Block =
  | { t: 'h2' | 'h3'; text: string; id: string }
  | { t: 'p'; text: string }
  | { t: 'note'; text: string }
  | { t: 'ul' | 'ol'; items: string[] }
  | { t: 'shot'; id: string };

export const slugify = (s: string) => s.toLowerCase().replace(/\*\*/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function parse(body: string): Block[] {
  const out: Block[] = [];
  const used = new Map<string, number>();
  const id = (text: string) => { const b = slugify(text) || 'section'; const n = used.get(b) ?? 0; used.set(b, n + 1); return n ? `${b}-${n + 1}` : b; };
  let para: string[] = [];
  const flush = () => { if (para.length) out.push({ t: 'p', text: para.join(' ') }); para = []; };
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^!\[([a-z0-9-]+)\]$/))) { flush(); out.push({ t: 'shot', id: m[1] }); continue; }
    if ((m = line.match(/^(#{2,3}) (.+)$/))) { flush(); const t = m[1].length === 2 ? 'h2' : 'h3'; out.push({ t, text: m[2], id: id(m[2]) }); continue; }
    if ((m = line.match(/^> ?(.*)$/))) {
      flush();
      const last = out[out.length - 1];
      if (last?.t === 'note') last.text += ` ${m[1]}`; else out.push({ t: 'note', text: m[1] });
      continue;
    }
    const ul = line.match(/^- (.+)$/), ol = line.match(/^\d+\. (.+)$/);
    if (ul || ol) {
      flush();
      const t = ul ? 'ul' : 'ol';
      const last = out[out.length - 1];
      if (last?.t === t) last.items.push((ul ?? ol)![1]); else out.push({ t, items: [(ul ?? ol)![1]] });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

/** Text without the markup, for search and summaries. */
export const plain = (s: string) => s.replace(/\*\*/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');

/** Every link in a body, for the checks. */
export const links = (body: string) => [...body.matchAll(/\[[^\]]*\]\(([^)]*)\)/g)].map((m) => m[1]);

export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((\/[^)\s]*)\)/g;
  let at = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(text))) {
    if (m.index > at) parts.push(text.slice(at, m.index));
    parts.push(m[1] ? <strong key={k++}>{m[1]}</strong> : <Link key={k++} to={m[3]}>{m[2]}</Link>);
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}

export interface Figure { src: string; alt: string; caption?: string }

export function Body({ blocks, figure }: { blocks: Block[]; figure?: (id: string) => Figure | undefined }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case 'h2': return <h2 key={i} id={b.id}>{b.text}</h2>;
          case 'h3': return <h3 key={i} id={b.id}>{b.text}</h3>;
          case 'p': return <p key={i}><Inline text={b.text} /></p>;
          case 'note': return <aside key={i} className="dc-note"><Inline text={b.text} /></aside>;
          case 'ul': return <ul key={i}>{b.items.map((x, j) => <li key={j}><Inline text={x} /></li>)}</ul>;
          case 'ol': return <ol key={i}>{b.items.map((x, j) => <li key={j}><Inline text={x} /></li>)}</ol>;
          case 'shot': {
            const f = figure?.(b.id);
            if (!f) return null;
            return (
              <figure key={i} className="dc-shot">
                <div className="dc-mat"><img src={f.src} alt={f.alt} loading="lazy" width={1600} height={1025} /></div>
                {f.caption && <figcaption>{f.caption}</figcaption>}
              </figure>
            );
          }
        }
      })}
    </>
  );
}
