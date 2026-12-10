// Charts for the portal: a progress ring and a line chart (smooth or stepped), drawn in SVG from the data.
// One y-axis, thin marks, recessive grid, a crosshair and tooltip on hover, a legend for two or more series.
// Series colours are fixed in order and were checked for colour-blind separation (dataviz validator, light surface).
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { reducedMotion, useInView } from './motion';

// Motion: each chart draws itself once, when it first comes into view (rings sweep round and count up,
// lines reveal left to right), then follows changes smoothly. Off with "reduce motion" and when printing.
const EASE = 'cubic-bezier(.32,.72,0,1)';

/** Counts from 0 (or the last value) to `to` once `run` is true; jumps straight there with reduce motion. */
function useCount(to: number, run: boolean, ms = 1000) {
  const [v, setV] = useState(run && reducedMotion() ? to : 0);
  const from = useRef(0);
  useEffect(() => {
    if (!run) return;
    if (reducedMotion()) { setV(to); from.current = to; return; }
    const start = performance.now(), a = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms), e = 1 - Math.pow(1 - t, 4);
      setV(a + (to - a) * e);
      if (t < 1) raf = requestAnimationFrame(tick); else from.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = to; };
  }, [to, run, ms]);
  return v;
}

/** Categorical order: never cycled. A fourth series folds into the table, not a new hue. */
export const SERIES = ['#2F5D9E', '#C8871F', '#2E8B62'] as const;

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en-GB', { maximumFractionDigits: 1 });

// ---------------------------------------------------------------- ring

/**
 * A progress ring: the value as a share of the whole, the number in the middle.
 * `tone` 'over' paints the arc in the warning ink when the value passes 100%; a `target` draws a tick on the track.
 */
export function Ring({ value, of = 100, size = 96, stroke, label, sub, target, color = SERIES[0], children }: {
  value: number; of?: number; size?: number; stroke?: number; label?: string; sub?: string; target?: number; color?: string; children?: ReactNode;
}) {
  const sw = stroke ?? Math.max(6, Math.round(size / 11));
  const r = (size - sw) / 2, c = 2 * Math.PI * r;
  const pct = of > 0 ? (value / of) * 100 : 0;
  const shown = Math.max(0, Math.min(100, pct));
  const over = pct > 100;
  const tAngle = target != null ? (Math.min(100, target) / 100) * 2 * Math.PI - Math.PI / 2 : null;
  const big = size >= 120 ? 'ring-l' : size >= 84 ? 'ring-m' : 'ring-s';
  const [ref, seen] = useInView<HTMLElement>();
  const drawn = seen ? shown : 0;
  const n = useCount(pct, seen);
  return (
    <figure ref={ref} className={`ring ${big}`} style={{ width: size }} role="img" aria-label={`${label ? `${label}: ` : ''}${Math.round(pct)}%${target != null ? `, target ${target}%` : ''}`}>
      <div className="ring-svg" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sand)" strokeWidth={sw} />
          {shown > 0 && (
            <circle className="ring-arc" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={over ? 'var(--red)' : color} strokeWidth={sw} strokeLinecap="round"
              strokeDasharray={`${(drawn / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ opacity: drawn > 0 ? 1 : 0, transition: `stroke-dasharray 1s ${EASE}, opacity .2s` }} />
          )}
          {tAngle != null && (
            <line x1={size / 2 + (r - sw / 2 - 2) * Math.cos(tAngle)} y1={size / 2 + (r - sw / 2 - 2) * Math.sin(tAngle)}
              x2={size / 2 + (r + sw / 2 + 2) * Math.cos(tAngle)} y2={size / 2 + (r + sw / 2 + 2) * Math.sin(tAngle)} stroke="var(--ink)" strokeWidth={2} />
          )}
        </svg>
        <span className="ring-n">{children ?? <>{Math.round(n)}<small>%</small></>}</span>
      </div>
      {(label || sub) && <figcaption>{label && <b>{label}</b>}{sub && <span>{sub}</span>}</figcaption>}
    </figure>
  );
}

// ---------------------------------------------------------------- line chart

export interface LineSeries { name: string; values: (number | null)[]; color?: string; area?: boolean }

/**
 * A line chart. `labels` name the x positions; each series has a value per label (null for a gap).
 * `curve`: 'smooth' (monotone, never overshoots) or 'step' (for totals that hold, such as hours a day).
 * `total` shows a figure in the corner; `target` draws a dashed reference line; `unit` follows values in the tooltip.
 */
export function LineChart({ labels, series, curve = 'smooth', height = 220, total, target, targetLabel, unit = '', yMax, title, table = true }: {
  labels: string[]; series: LineSeries[]; curve?: 'smooth' | 'step'; height?: number; total?: ReactNode; target?: number; targetLabel?: string;
  unit?: string; yMax?: number; title?: string; table?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const wrap = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const [W, setW] = useState(640);
  const [view, seen] = useInView<HTMLElement>();
  useEffect(() => {
    const el = wrap.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [asTable]);
  const H = height, L = 40, R = 16, T = 14, B = 28;
  const n = labels.length;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const top = niceMax(Math.max(yMax ?? 0, target ?? 0, ...all, 1));
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top];
  const x = (i: number) => (n <= 1 ? L + (W - L - R) / 2 : L + (i / (n - 1)) * (W - L - R));
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const every = Math.max(1, Math.ceil(n / 8));

  const paths = useMemo(() => series.map((s) => {
    const segs: { i: number; v: number }[][] = [];
    let cur: { i: number; v: number }[] = [];
    s.values.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push({ i, v }); });
    if (cur.length) segs.push(cur);
    const line = segs.map((seg) => (curve === 'step' ? stepPath : smoothPath)(seg.map((p) => [x(p.i), y(p.v)]))).join(' ');
    const area = s.area ? segs.map((seg) => {
      const d = (curve === 'step' ? stepPath : smoothPath)(seg.map((p) => [x(p.i), y(p.v)]));
      return `${d} L${x(seg[seg.length - 1].i)},${y(0)} L${x(seg[0].i)},${y(0)} Z`;
    }).join(' ') : '';
    return { line, area };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [series, curve, top, n, H, W]);

  const sig = `${seen ? 1 : 0}|${labels.join(',')}|${series.map((s) => s.values.join(',')).join(';')}`;

  const onMove = (e: React.PointerEvent) => {
    const box = wrap.current?.getBoundingClientRect();
    if (!box || n === 0) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const tipLeft = hover == null ? 0 : (x(hover) / W) * 100;

  return (
    <figure ref={view} className={`lc${seen ? ' lc-in' : ''}`}>
      <div className="lc-head">
        <div>{title && <b className="lc-title">{title}</b>}{total != null && <span className="lc-total">{total}</span>}</div>
        <div className="lc-legend">
          {series.length > 1 && series.map((s, i) => <span key={s.name}><i style={{ background: s.color ?? SERIES[i] }} />{s.name}</span>)}
          {target != null && <span><i className="lc-dash" />{targetLabel ?? 'Target'}</span>}
          {table && <button type="button" className="link small" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</button>}
        </div>
      </div>
      {asTable ? (
        <table className="grid lc-table">
          <thead><tr><th />{series.map((s) => <th key={s.name} className="num">{s.name}</th>)}</tr></thead>
          <tbody>{labels.map((l, i) => <tr key={l + i}><td>{l}</td>{series.map((s) => <td key={s.name} className="num">{s.values[i] == null ? '—' : `${fmt(s.values[i]!)}${unit}`}</td>)}</tr>)}</tbody>
        </table>
      ) : (
        <div className="lc-plot" ref={wrap} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img"
            aria-label={`${title ?? 'Chart'}: ${series.map((s) => `${s.name} from ${labels[0]} to ${labels[n - 1]}`).join('; ')}`}>
            <defs>
              {series.map((s, i) => (
                <linearGradient key={i} id={`${uid}-a${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={s.color ?? SERIES[i]} stopOpacity=".16" />
                  <stop offset="1" stopColor={s.color ?? SERIES[i]} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--line)' : 'var(--rm-line)'} strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <text x={L - 8} y={y(t) + 4} textAnchor="end" className="lc-ax">{fmt(t)}</text>
              </g>
            ))}
            {labels.map((l, i) => ((i % every === 0 && n - 1 - i >= Math.ceil(every * 0.6)) || i === n - 1) && (
              <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="lc-ax">{l}</text>
            ))}
            {target != null && <line x1={L} x2={W - R} y1={y(target)} y2={y(target)} stroke="var(--ink)" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
            {/* The lines and areas reveal left to right: a clip that grows across the plot, replayed when the data changes. */}
            <clipPath id={`${uid}-rv`}><rect key={sig} className="lc-reveal" x={0} y={0} width={W} height={H} /></clipPath>
            <g clipPath={`url(#${uid}-rv)`}>
              {paths.map((p, i) => p.area && <path key={`a${i}`} d={p.area} fill={`url(#${uid}-a${i})`} stroke="none" />)}
              {paths.map((p, i) => <path key={`l${i}`} d={p.line} fill="none" stroke={series[i].color ?? SERIES[i]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />)}
            </g>
            {hover != null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--mute)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
          </svg>
          {/* Markers in HTML so they stay round when the plot stretches. */}
          {series.map((s, i) => {
            const lastI = lastIndex(s.values);
            const at = hover ?? lastI;
            const v = at == null ? null : s.values[at];
            if (at == null || v == null) return null;
            return <span key={s.name} className="lc-dot" style={{ left: `${(x(at) / W) * 100}%`, top: y(v), background: s.color ?? SERIES[i] }} />;
          })}
          {hover != null && (
            <div className={`lc-tip${tipLeft > 70 ? ' left' : ''}`} style={{ left: `${tipLeft}%` }}>
              <b>{labels[hover]}</b>
              {series.map((s, i) => (
                <span key={s.name}><i style={{ background: s.color ?? SERIES[i] }} />{s.name}<em>{s.values[hover] == null ? '—' : `${fmt(s.values[hover]!)}${unit}`}</em></span>
              ))}
              {target != null && <span><i className="lc-dash" />{targetLabel ?? 'Target'}<em>{fmt(target)}{unit}</em></span>}
            </div>
          )}
        </div>
      )}
    </figure>
  );
}

function lastIndex(v: (number | null)[]) { for (let i = v.length - 1; i >= 0; i--) if (v[i] != null) return i; return null; }

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Monotone cubic (Fritsch–Carlson): smooth, and never dips below a zero or above a peak that is not in the data. */
function smoothPath(p: [number, number][]) {
  if (p.length === 0) return '';
  if (p.length === 1) return `M${p[0][0]},${p[0][1]}`;
  const n = p.length, d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let out = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    out += ` C${p[i][0] + h},${p[i][1] + m[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - m[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`;
  }
  return out;
}

/** Steps centred on each point, with softly rounded corners. */
function stepPath(p: [number, number][]) {
  if (p.length === 0) return '';
  if (p.length === 1) return `M${p[0][0]},${p[0][1]}`;
  const r = 6;
  let out = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[i + 1], mx = (x0 + x1) / 2, dy = y1 - y0;
    if (dy === 0) { out += ` L${x1},${y1}`; continue; }
    const rr = Math.min(r, Math.abs(dy) / 2, (x1 - x0) / 4), s = Math.sign(dy);
    out += ` L${mx - rr},${y0} Q${mx},${y0} ${mx},${y0 + s * rr} L${mx},${y1 - s * rr} Q${mx},${y1} ${mx + rr},${y1} L${x1},${y1}`;
  }
  return out;
}
