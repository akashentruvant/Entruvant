// Motion kit. Our own components, matching the behaviour of eight Framer marketplace
// components (activity badge, typewriter, animated chart, highlight carousel,
// testimonial expand, scroll-synced text, wheel nav, social share). No Framer code is used:
// their licences (Single-Use / Limited) do not cover use outside Framer.
// Everything respects "reduce motion": the finished state is shown with no animation.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.32,.72,0,1)'; // fast off the mark, long settle, no bounce

/** True once the element has scrolled into view (stays true). */
export function useInView<T extends Element>(margin = '0px 0px -10% 0px') {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(() => reducedMotion() || typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !ref.current) return;
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); o.disconnect(); } }, { rootMargin: margin });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [seen, margin]);
  return [ref, seen] as const;
}

function useWidth<T extends Element>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(ref.current.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(([e]) => setW(e.contentRect.width));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, w] as const;
}

// ───────────────────────────────────────────── Status (activity badge)

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'gold' | 'grey';

/**
 * A status badge with a gently pulsing dot. Use it for any live state: active, vetted,
 * pending, on hold, invited, overdue. Grey (finished or inactive) never pulses.
 */
export function Status({ tone, children, pulse = tone !== 'grey', title }: { tone: Tone; children: ReactNode; pulse?: boolean; title?: string }) {
  return (
    <span className={`st st-${tone}${pulse ? ' st-live' : ''}`} title={title}>
      <i aria-hidden="true" />{children}
    </span>
  );
}

// ───────────────────────────────────────────── Greeting (typewriter)

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** A greeting that changes with the time of day and the day of the week. */
export function greetingFor(name: string, staff: boolean, now = new Date()) {
  const h = now.getHours();
  const day = now.getDay();
  const part = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
  const base: Record<string, string[]> = {
    night: [`Still up, ${name}?`, `Good evening, ${name}.`],
    morning: [`Good morning, ${name}.`, `Morning, ${name}.`],
    afternoon: [`Good afternoon, ${name}.`],
    evening: [`Good evening, ${name}.`],
  };
  const any = [`Welcome back, ${name}.`, `Hello, ${name}.`, `Good to see you, ${name}.`, `Hello again, ${name}.`];
  const team = [`Back at it, ${name}.`, `Ready when you are, ${name}.`, `Let’s get going, ${name}.`];
  const week = day === 1 ? [`A new week, ${name}.`] : day === 5 ? [`Happy Friday, ${name}.`] : day === 0 || day === 6 ? [`Happy weekend, ${name}.`] : [];
  const late = staff && part === 'evening' ? [`Working late, ${name}?`] : [];
  return pick([...base[part], ...base[part], ...any, ...week, ...late, ...(staff ? team : [])]);
}

/**
 * Types the text out once per visit, then shows it still. The same greeting stays for the
 * whole visit so it does not change on every page. Screen readers get the full text at once.
 */
export function Typewriter({ text, speed = 42, className }: { text: string; speed?: number; className?: string }) {
  const once = `tw_${text}`;
  const skip = reducedMotion() || sessionStorage.getItem(once) === '1';
  const [n, setN] = useState(skip ? text.length : 0);
  useEffect(() => {
    if (skip) return;
    let i = 0;
    const t = window.setInterval(() => {
      i += 1;
      setN(i);
      if (i >= text.length) { window.clearInterval(t); sessionStorage.setItem(once, '1'); }
    }, speed);
    return () => window.clearInterval(t);
  }, [text, speed, skip, once]);
  return (
    <span className={`tw ${className ?? ''}`} aria-label={text}>
      <span aria-hidden="true">{text.slice(0, n)}</span>
      <span className={`tw-caret${n >= text.length ? ' done' : ''}`} aria-hidden="true" />
    </span>
  );
}

/** The page greeting: chosen once per visit, typed once. */
export function Greeting({ name, staff = false }: { name: string; staff?: boolean }) {
  const text = useMemo(() => {
    const k = `greeting_${name}_${new Date().toDateString()}_${new Date().getHours() < 12 ? 'am' : new Date().getHours() < 18 ? 'pm' : 'eve'}`;
    const kept = sessionStorage.getItem(k);
    if (kept) return kept;
    const g = greetingFor(name, staff);
    sessionStorage.setItem(k, g);
    return g;
  }, [name, staff]);
  return <Typewriter text={text} />;
}

// ───────────────────────────────────────────── Chart (bar, horizontal bar, line, donut)

export const CHART_COLOURS = ['#0C2C55', '#C8871F', '#1E5631', '#6F8FB8', '#E0A845', '#8E5C12', '#7FA58B', '#5A6472'];

export interface Datum { label: string; value: number; colour?: string }
export interface Series { name: string; values: number[]; colour?: string }

type ChartProps = {
  type: 'bar' | 'hbar' | 'line' | 'donut';
  /** One series: labels and values. */
  data?: Datum[];
  /** Several series over the same labels (bar and line). */
  labels?: string[];
  series?: Series[];
  height?: number;
  suffix?: string;
  max?: number;
  /** Text in the middle of a donut, when no slice is hovered. */
  centre?: string;
  centreLabel?: string;
  legend?: boolean;
  title: string;
  onPick?: (label: string) => void;
};

/** A round top for the scale: 0, then steps of 1, 2, 2.5 or 5 × 10ⁿ. */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/**
 * Bar, line and donut charts that draw themselves when scrolled into view: bars grow from the
 * baseline, the line draws left to right, the donut sweeps round. Values sit above bars and
 * points, hovering shows a tooltip (a donut shows the slice in its centre). Screen readers get a
 * text summary; with reduce motion on, the finished chart is shown.
 */
export function Chart(p: ChartProps) {
  const [wrap, w] = useWidth<HTMLDivElement>();
  const [view, seen] = useInView<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const labels = p.labels ?? p.data?.map((d) => d.label) ?? [];
  const series: Series[] = p.series ?? [{ name: p.title, values: p.data?.map((d) => d.value) ?? [] }];
  const colourOf = (si: number, i: number) => (p.data && series.length === 1 ? p.data[i]?.colour : undefined) ?? series[si].colour ?? CHART_COLOURS[(p.series ? si : 0) % CHART_COLOURS.length];
  const fmt = (v: number) => `${Math.round(v * 10) / 10}${p.suffix ?? ''}`;
  const summary = `${p.title}: ` + labels.map((l, i) => `${l} ${series.map((s) => fmt(s.values[i] ?? 0)).join(' / ')}`).join(', ');
  const anim = (ms: number): CSSProperties => ({ transitionDelay: `${ms}ms` });

  if (p.type === 'donut') {
    const vals = series[0].values;
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    const R = 70, C = 2 * Math.PI * R;
    let at = 0;
    const h = hover;
    return (
      <div className={`ch ch-donut${seen ? ' in' : ''}`} ref={view} role="img" aria-label={summary}>
        <svg viewBox="0 0 180 180" width={180} height={180} aria-hidden="true">
          <circle cx="90" cy="90" r={R} fill="none" stroke="var(--sand)" strokeWidth="22" />
          {vals.map((v, i) => {
            const len = (v / total) * C;
            const off = at; at += len;
            return (
              <circle key={i} cx="90" cy="90" r={R} fill="none" stroke={colourOf(0, i)} strokeWidth={h === i ? 26 : 22}
                strokeDasharray={`${seen ? Math.max(0, len - 1.5) : 0} ${C}`} strokeDashoffset={-off}
                transform="rotate(-90 90 90)" style={{ ...anim(i * 90), cursor: 'pointer' }}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => p.onPick?.(labels[i])} />
            );
          })}
        </svg>
        <div className="ch-centre" aria-hidden="true">
          <b>{h === null ? p.centre ?? fmt(total) : fmt(vals[h])}</b>
          <span>{h === null ? p.centreLabel ?? 'Total' : labels[h]}</span>
        </div>
        {p.legend !== false && (
          <ul className="ch-legend" aria-hidden="true">
            {labels.map((l, i) => (
              <li key={l} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className={h === i ? 'on' : ''}>
                <i style={{ background: colourOf(0, i) }} /><span>{l}</span><b>{fmt(vals[i])}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (p.type === 'hbar') {
    const vals = series[0].values;
    const top = p.max ?? Math.max(1, ...vals);
    return (
      <div className={`ch ch-hbar${seen ? ' in' : ''}`} ref={view} role="img" aria-label={summary}>
        {labels.map((l, i) => (
          <button type="button" key={l} className="ch-hrow" onClick={() => p.onPick?.(l)} tabIndex={p.onPick ? 0 : -1} aria-hidden="true">
            <span className="ch-hl">{l}</span>
            <span className="ch-ht"><i style={{ width: `${(vals[i] / top) * 100}%`, background: colourOf(0, i), ...anim(i * 60) }} /></span>
            <b style={anim(i * 60 + 300)}>{fmt(vals[i])}</b>
          </button>
        ))}
      </div>
    );
  }

  // bar and line share axes
  const H = p.height ?? 220, padL = 30, padB = 26, padT = 22, W = Math.max(w, 240);
  const all = series.flatMap((s) => s.values);
  // Whole numbers (counts) get whole-number ticks: a top that divides by 4.
  const top = p.max ?? (all.every(Number.isInteger) ? Math.max(4, Math.ceil(Math.max(0, ...all) / 4) * 4) : niceMax(Math.max(0, ...all)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / top);
  const band = (W - padL) / Math.max(1, labels.length);
  const xMid = (i: number) => padL + band * i + band / 2;
  return (
    <div className={`ch ch-${p.type}${seen ? ' in' : ''}`} ref={(el) => { (wrap as React.MutableRefObject<HTMLDivElement | null>).current = el; (view as React.MutableRefObject<HTMLDivElement | null>).current = el; }}
      role="img" aria-label={summary} onMouseLeave={() => setHover(null)}>
      {w > 0 && (
        <svg width={W} height={H} aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="ch-grid" />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" className="ch-ax">{Math.round(t * 10) / 10}</text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={l + i} x={xMid(i)} y={H - 8} textAnchor="middle" className={`ch-ax${hover === i ? ' on' : ''}`}>{l.length > 14 && band < 90 ? l.slice(0, 12) + '…' : l}</text>
          ))}
          {p.type === 'bar' && series.map((s, si) => {
            const gw = Math.min(46, band * 0.62);
            const bw = gw / series.length;
            return s.values.map((v, i) => {
              const x = xMid(i) - gw / 2 + si * bw;
              const yy = y(v);
              return (
                <g key={`${si}-${i}`}>
                  <rect x={x + 1} width={Math.max(2, bw - 2)} y={yy} height={Math.max(0, y(0) - yy)} rx={4} fill={colourOf(si, i)}
                    className="ch-rect" style={{ transformOrigin: `0 ${y(0)}px`, ...anim(i * 70 + si * 40) }} opacity={hover === null || hover === i ? 1 : 0.45} />
                  <text x={x + bw / 2} y={yy - 6} textAnchor="middle" className="ch-val" style={anim(i * 70 + 380)}>{fmt(v)}</text>
                </g>
              );
            });
          })}
          {p.type === 'line' && series.map((s, si) => {
            const pts = s.values.map((v, i) => [xMid(i), y(v)] as const);
            const d = pts.map(([px, py], i) => {
              if (i === 0) return `M${px},${py}`;
              const [qx, qy] = pts[i - 1]; const cx = (qx + px) / 2;
              return `C${cx},${qy} ${cx},${py} ${px},${py}`;
            }).join(' ');
            const col = colourOf(si, 0);
            return (
              <g key={si}>
                {series.length === 1 && <path d={`${d} L${pts[pts.length - 1]?.[0]},${y(0)} L${pts[0]?.[0]},${y(0)} Z`} fill={col} className="ch-area" />}
                <path d={d} fill="none" stroke={col} strokeWidth={2.4} pathLength={1} className="ch-line" style={anim(si * 150)} />
                {pts.map(([px, py], i) => (
                  <g key={i} className="ch-pt" style={anim(300 + i * 80)}>
                    <circle cx={px} cy={py} r={hover === i ? 5.5 : 4} fill="#fff" stroke={col} strokeWidth={2} />
                    {series.length === 1 && <text x={px} y={py - 10} textAnchor="middle" className="ch-val">{fmt(s.values[i])}</text>}
                  </g>
                ))}
              </g>
            );
          })}
          {labels.map((l, i) => (
            <rect key={'h' + i} x={padL + band * i} y={0} width={band} height={H} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => p.onPick?.(l)} style={p.onPick ? { cursor: 'pointer' } : undefined} />
          ))}
        </svg>
      )}
      {hover !== null && w > 0 && (
        <div className="ch-tip" style={{ left: Math.min(Math.max(xMid(hover), 70), W - 70), top: Math.max(0, y(Math.max(...series.map((s) => s.values[hover] ?? 0))) - 12) }} aria-hidden="true">
          <b>{labels[hover]}</b>
          {series.map((s, si) => <span key={si}>{series.length > 1 && <i style={{ background: colourOf(si, hover) }} />}{series.length > 1 ? `${s.name}: ` : ''}{fmt(s.values[hover] ?? 0)}</span>)}
        </div>
      )}
      {p.series && p.series.length > 1 && p.legend !== false && (
        <ul className="ch-legend row-legend" aria-hidden="true">
          {p.series.map((s, si) => <li key={s.name}><i style={{ background: colourOf(si, 0) }} /><span>{s.name}</span></li>)}
        </ul>
      )}
    </div>
  );
}

// ───────────────────────────────────────────── Highlights (highlight carousel)

export interface Highlight {
  id: string;
  kicker: string;
  title: string;
  body: string;
  /** Vertical label when closed; the title if not given. */
  short?: string;
  link?: { to: string; label: string };
  tone?: 'navy' | 'gold' | 'green' | 'sand' | 'locked' | 'later';
  mark?: string;
  /** Photo behind the card, shaded in the card's tone. */
  img?: string;
  /** CSS background-position for the photo. */
  pos?: string;
  /** A link out, e.g. the stage's page on entruvant.com; opens in a new tab. */
  href?: { url: string; label: string };
}

/**
 * Every card is on show at once. Closed cards are narrow slices with a vertical label; open one
 * and it widens into a full card while the others make room. On phones the slices stack.
 */
export function Highlights({ items, start = 0, label }: { items: Highlight[]; start?: number; label: string }) {
  const [open, setOpen] = useState(Math.min(start, items.length - 1));
  const [wrap, w] = useWidth<HTMLDivElement>();
  const slice = 64, gap = 10;
  const openW = Math.max(240, w - (items.length - 1) * (slice + gap));
  const move = (d: number) => setOpen((o) => (o + d + items.length) % items.length);
  return (
    <div className="hl" ref={wrap} role="tablist" aria-label={label} style={{ ['--hl-open' as string]: `${openW}px`, ['--hl-ease' as string]: EASE }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(-1); } }}>
      {items.map((it, i) => {
        const on = i === open;
        return (
          <div key={it.id} className={`hl-card hl-${it.tone ?? 'navy'}${it.img ? ' has-img' : ''}${on ? ' on' : ''}`}
            style={it.img ? { ['--img' as string]: `url(${it.img})`, ['--pos' as string]: it.pos ?? '50% 40%' } : undefined}>
            <button type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} className="hl-hit" onClick={() => setOpen(i)} aria-label={`${it.kicker}: ${it.title}`}>
              <span className="hl-v" aria-hidden="true">{it.short ?? it.title}</span>
              <span className="hl-plus" aria-hidden="true">+</span>
            </button>
            {it.mark && <span className="hl-mark" aria-hidden="true">{it.mark}</span>}
            <div className="hl-body" role="tabpanel" aria-hidden={!on}>
              <p className="hl-k">{it.kicker}</p>
              <h3>{it.title}</h3>
              <p>{it.body}</p>
              {(it.link || it.href) && (
                <span className="hl-links">
                  {it.link && <Link to={it.link.to} tabIndex={on ? 0 : -1}>{it.link.label} ›</Link>}
                  {it.href && <a href={it.href.url} target="_blank" rel="noopener noreferrer" tabIndex={on ? 0 : -1}>{it.href.label} ↗</a>}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────────────────────────── Story tabs (testimonial expand)

export interface Story { id: string; name: string; sub?: string; kicker?: string; body: ReactNode; foot?: ReactNode; colour?: string; ink?: 'light' | 'dark'; avatar?: string }

/**
 * One story open as a large card; the rest wait beside it as narrow vertical tabs with a name and
 * an avatar. Click (or hover, when chosen) to swap. Optional autoplay pauses while hovered or focused.
 */
export function StoryTabs({ items, autoplay = 0, hover = false, label }: { items: Story[]; autoplay?: number; hover?: boolean; label: string }) {
  const [open, setOpen] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!autoplay || paused || reducedMotion() || items.length < 2) return;
    const t = window.setInterval(() => setOpen((o) => (o + 1) % items.length), autoplay);
    return () => window.clearInterval(t);
  }, [autoplay, paused, items.length]);
  if (!items.length) return null;
  const cur = items[Math.min(open, items.length - 1)];
  return (
    <div className="sx" role="tablist" aria-label={label} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      style={{ ['--hl-ease' as string]: EASE }}>
      {items.map((s, i) => {
        const on = s.id === cur.id;
        const ink = s.ink ?? 'light';
        return (
          <div key={s.id} className={`sx-card sx-${ink}${on ? ' on' : ''}`} style={{ background: s.colour ?? CHART_COLOURS[i % CHART_COLOURS.length] }}>
            <button type="button" role="tab" aria-selected={on} className="sx-tab" onClick={() => setOpen(i)} onMouseEnter={hover ? () => setOpen(i) : undefined} aria-label={s.name}>
              <span className="sx-name" aria-hidden="true">{s.name}</span>
              <span className="sx-av" aria-hidden="true">{s.avatar ?? s.name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2)}</span>
            </button>
            <div className="sx-body" role="tabpanel" aria-hidden={!on}>
              <div className="sx-top"><span className="sx-q" aria-hidden="true">“</span><span className="sx-n">{s.kicker ?? `${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`}</span></div>
              <div className="sx-text">{s.body}</div>
              <div className="sx-foot">
                <span className="sx-av big" aria-hidden="true">{s.avatar ?? s.name.split(/\s+/).map((x) => x[0]).join('').slice(0, 2)}</span>
                <span><b>{s.name}</b>{s.sub && <small>{s.sub}</small>}</span>
                {s.foot && <span className="sx-x">{s.foot}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────────────────────────── Scroll words (scroll-synced text)

/**
 * A prefix and a list of phrases. As the block scrolls up through the screen each phrase in turn
 * comes into the spotlight; the ones not yet reached stay faint. Not sticky, so it never traps the page.
 */
export function ScrollWords({ prefix, words, className }: { prefix: string; words: string[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(() => (reducedMotion() ? words.length - 1 : -1));
  useEffect(() => {
    if (reducedMotion()) return;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the block's top reaches 85% down the screen; 1 when its bottom reaches 45%.
      const prog = (vh * 0.85 - r.top) / Math.max(1, r.height + vh * 0.4);
      setAt(Math.min(words.length - 1, Math.floor(prog * words.length) ));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [words.length]);
  return (
    <div className={`sw ${className ?? ''}`} ref={ref} aria-label={`${prefix} ${words.join(', ')}.`} role="group">
      <span className="sw-pre" aria-hidden="true">{prefix}</span>
      <span className="sw-list" aria-hidden="true">
        {words.map((w, i) => <span key={w} className={i === at ? 'on' : i < at ? 'past' : ''}>{w}</span>)}
      </span>
    </div>
  );
}

// ───────────────────────────────────────────── Wheel nav

export interface WheelItem { to: string; label: string; icon?: ReactNode; current?: boolean }

/**
 * A menu laid out round a wheel, with numbered ticks. Scroll, drag, or use the arrow keys to turn
 * it; the item at the centre is in focus and larger. Each item is an ordinary link, in order.
 */
export function WheelNav({ items, onGo }: { items: WheelItem[]; onGo?: () => void }) {
  const startAt = Math.max(0, items.findIndex((i) => i.current));
  const [at, setAt] = useState(startAt);
  const [shown, setShown] = useState(reducedMotion());
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const drag = useRef<{ y: number; at: number } | null>(null);
  const acc = useRef(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(true)); links.current[startAt]?.focus({ preventScroll: true }); return () => cancelAnimationFrame(t); }, [startAt]);
  const clamp = (v: number) => Math.max(0, Math.min(items.length - 1, v));
  const go = (v: number) => { const n = clamp(v); setAt(n); links.current[n]?.focus({ preventScroll: true }); };
  const STEP = 17; // degrees between items
  const ticks = (items.length - 1) * 4 + 9;
  return (
    <div className={`wh${shown ? ' in' : ''}`} style={{ ['--hl-ease' as string]: EASE }}
      onWheel={(e) => { acc.current += e.deltaY; if (Math.abs(acc.current) > 40) { go(at + Math.sign(acc.current)); acc.current = 0; } }}
      onPointerDown={(e) => { drag.current = { y: e.clientY, at }; }}
      onPointerMove={(e) => { if (drag.current && e.buttons) { const d = Math.round((drag.current.y - e.clientY) / 46); if (d) setAt(clamp(drag.current.at + d)); } }}
      onPointerUp={() => { drag.current = null; }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
        if (e.key === 'Home') { e.preventDefault(); go(0); }
        if (e.key === 'End') { e.preventDefault(); go(items.length - 1); }
      }}>
      <div className="wh-ring" aria-hidden="true" style={{ transform: `rotate(${-at * STEP}deg)` }}>
        {Array.from({ length: ticks }, (_, k) => {
          const deg = (k - 4) * (STEP / 4);
          const major = (k - 4) % 4 === 0;
          const idx = (k - 4) / 4;
          return (
            <span key={k} className={`wh-tick${major ? ' major' : ''}${major && idx === at ? ' on' : ''}`} style={{ transform: `rotate(${deg}deg)` }}>
              {major && idx >= 0 && idx < items.length && <em style={{ transform: `rotate(${-deg + at * STEP}deg)` }}>{String(idx + 1).padStart(2, '0')}</em>}
            </span>
          );
        })}
      </div>
      <ul className="wh-items">
        {items.map((it, i) => {
          const d = i - at;
          const deg = d * STEP;
          const dist = Math.abs(d);
          return (
            <li key={it.to} style={{ transform: `rotate(${deg}deg)`, opacity: shown ? Math.max(0.12, 1 - dist * 0.2) : 0, transitionDelay: shown ? '0ms' : `${i * 40}ms` }}>
              <Link ref={(el) => { links.current[i] = el; }} to={it.to} className={`wh-link${d === 0 ? ' on' : ''}${it.current ? ' cur' : ''}`}
                style={{ transform: `rotate(${-deg}deg) scale(${Math.max(0.72, 1 - dist * 0.09)})` }}
                onFocus={() => setAt(i)} onMouseEnter={() => setAt(i)} onClick={onGo} aria-current={it.current ? 'page' : undefined}>
                <span>{it.label}</span>
                {it.icon && <i aria-hidden="true">{it.icon}</i>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ───────────────────────────────────────────── Share bar (social share)

export const CONTACT = {
  website: 'https://www.entruvant.com',
  linkedin: 'https://www.linkedin.com/company/entruvant/',
  // Heath Stone, as published on entruvant.com.
  whatsapp: '16043407188',
  whatsappName: 'Heath',
  email: 'heath@entruvant.com',
};

const ICONS: Record<string, ReactNode> = {
  linkedin: <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.8v1.6h.06c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.77 2.65 4.77 6.1V21h-4v-4.95c0-1.18-.02-2.7-1.65-2.7-1.65 0-1.9 1.29-1.9 2.62V21h-4V9.75Z" />,
  whatsapp: <path d="M12 2.2A9.8 9.8 0 0 0 3.6 17l-1.4 4.8 4.9-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.9c-1.5 0-3-.4-4.2-1.2l-.3-.2-2.9.8.8-2.8-.2-.3a8.1 8.1 0 1 1 6.8 3.7Zm4.5-6c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3Z" />,
  website: <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M3 12h18M12 3c2.6 2.4 3.9 5.4 3.9 9s-1.3 6.6-3.9 9c-2.6-2.4-3.9-5.4-3.9-9S9.4 5.4 12 3Z" fill="none" stroke="currentColor" strokeWidth="1.6" /></>,
  email: <><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" strokeWidth="1.8" /></>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" fill="none" stroke="currentColor" strokeWidth="1.8" /></>,
  message: <path d="M4 5h16v11H8l-4 4V5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
};

export type ShareKey = 'linkedin' | 'whatsapp' | 'website' | 'email' | 'copy' | 'message';

/**
 * A row of round icon buttons with tooltips and a spring lift on hover or focus. Copy shows
 * "Copied!" for two seconds. Brand gives each its own colour; mono keeps them navy.
 */
export function ShareBar({ show, style = 'mono', messageTo, copyText = CONTACT.website, dark = false }: { show: ShareKey[]; style?: 'mono' | 'brand'; messageTo?: string; copyText?: string; dark?: boolean }) {
  const [copied, setCopied] = useState(false);
  const wa = `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent('Hello Heath, I found you through the Entruvant portal.')}`;
  const spec: Record<ShareKey, { label: string; href?: string; to?: string; brand: string }> = {
    linkedin: { label: 'Entruvant on LinkedIn', href: CONTACT.linkedin, brand: '#0A66C2' },
    whatsapp: { label: `WhatsApp ${CONTACT.whatsappName}`, href: wa, brand: '#25D366' },
    website: { label: 'entruvant.com', href: CONTACT.website, brand: '#0C2C55' },
    email: { label: `Email ${CONTACT.whatsappName}`, href: `mailto:${CONTACT.email}`, brand: '#C8871F' },
    copy: { label: copied ? 'Copied!' : 'Copy link to entruvant.com', brand: '#5A6472' },
    message: { label: 'Message your advisor', to: messageTo, brand: '#1E5631' },
  };
  return (
    <div className={`sb sb-${style}${dark ? ' sb-dark' : ''}`}>
      {show.filter((k) => k !== 'message' || messageTo).map((k) => {
        const s = spec[k];
        const icon = <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">{ICONS[k]}</svg>;
        const common = { className: 'sb-b', 'aria-label': s.label, 'data-tip': s.label, style: { ['--sb' as string]: s.brand } };
        if (k === 'copy') return (
          <button key={k} type="button" {...common} onClick={async () => { try { await navigator.clipboard.writeText(copyText); } catch { /* clipboard blocked */ } setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
            {icon}<span className="sr-live" aria-live="polite">{copied ? 'Copied' : ''}</span>
          </button>
        );
        if (s.to) return <Link key={k} to={s.to} {...common}>{icon}</Link>;
        return <a key={k} href={s.href} target="_blank" rel="noopener noreferrer" {...common}>{icon}</a>;
      })}
    </div>
  );
}
