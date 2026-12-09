import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

/**
 * The desktop menu. It shows as many links as truly fit and puts the rest under "More",
 * measured rather than guessed from the screen width, so zoom, font size or a longer list
 * can never push a link under the buttons beside it.
 */
export default function DeskNav({ items, end }: { items: [string, string][]; end: (to: string) => boolean }) {
  const box = useRef<HTMLElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(items.length);
  const [open, setOpen] = useState(false);
  const loc = useLocation();

  useLayoutEffect(() => {
    const measure = () => {
      const nav = box.current, r = ruler.current;
      if (!nav || !r) return;
      const room = nav.clientWidth;
      const kids = [...r.children] as HTMLElement[];
      const more = kids[kids.length - 1].offsetWidth;
      const gap = 2;
      let used = 0, n = 0;
      for (let i = 0; i < items.length; i++) {
        const w = kids[i].offsetWidth + gap;
        const needMore = i < items.length - 1 ? more : 0;
        if (used + w + needMore > room) break;
        used += w; n++;
      }
      setFit(n);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [items]);

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const shown = items.slice(0, fit);
  const rest = items.slice(fit);
  const restHere = rest.some(([to]) => (end(to) ? loc.pathname === to : loc.pathname.startsWith(to)));

  return (
    <nav aria-label="Main" className="desk" ref={box}>
      <div className="desk-ruler" ref={ruler} aria-hidden="true">
        {items.map(([to, label]) => <a key={to}>{label}</a>)}
        <button type="button" className="desk-more">More ▾</button>
      </div>
      {shown.map(([to, label]) => <NavLink key={to} to={to} end={end(to)}>{label}</NavLink>)}
      {rest.length > 0 && (
        <div className="desk-morewrap">
          <button type="button" className={`desk-more${restHere ? ' active' : ''}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}>
            More <span aria-hidden="true">▾</span>
          </button>
          {open && (
            <div className="desk-pop">
              {rest.map(([to, label]) => <NavLink key={to} to={to} end={end(to)}>{label}</NavLink>)}
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
