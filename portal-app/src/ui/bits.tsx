import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { STAGES, stageIndex } from '../content';
import type { Stage } from '../data/types';

export type Crumb = { to?: string; label: ReactNode; onClick?: () => void };

/** Where a detail page sits: each step back is a link, the last step is this page. */
export function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={i}>
              {last ? <span aria-current="page">{c.label}</span>
                : c.to ? <Link to={c.to}>{c.label}</Link>
                : <button type="button" className="crumb-btn" onClick={c.onClick}>{c.label}</button>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * The page header: eyebrow label, the one h1, a lead line, and the page's actions on the right
 * (the primary action last, nearest the edge). Detail pages pass crumbs instead of relying on Back.
 */
export function PageHead({ label, title, children, actions, crumbs }: { label?: string; title: ReactNode; children?: ReactNode; actions?: ReactNode; crumbs?: Crumb[] }) {
  return (
    <div className={`phead${actions ? ' has-acts' : ''}`}>
      {crumbs && crumbs.length > 0 && <Crumbs items={crumbs} />}
      <div className="phead-row">
        <div className="phead-txt">
          {label && <p className="lbl">{label}</p>}
          <h1>{title}</h1>
        </div>
        {actions && <div className="phead-acts">{actions}</div>}
      </div>
      {children && <p className="muted lead">{children}</p>}
    </div>
  );
}

export function Loading({ error }: { error?: string | null }) {
  return error ? <p className="err" role="alert">{error}</p> : <p className="muted">Loading…</p>;
}

export function StagePill({ stage }: { stage: Stage }) {
  return <span className="pill p-now">{STAGES[stageIndex(stage)]?.name}</span>;
}

/**
 * The journey. Families see what they have done, where they are and what is next;
 * later stages stay closed until they reach them. Advisors pass showAll.
 */
export function StageTrack({ stage, showAll = false, vertical = false }: { stage: Stage; showAll?: boolean; vertical?: boolean }) {
  const at = stageIndex(stage);
  const visible = showAll ? STAGES : STAGES.slice(0, at + 2);
  const hidden = STAGES.length - visible.length;
  return (
    <ol className={vertical ? 'track track-v' : 'track'} aria-label="Journey" style={vertical ? undefined : { gridTemplateColumns: `repeat(${visible.length + (hidden ? 1 : 0)}, minmax(0, 1fr))` }}>
      {visible.map((s, i) => (
        <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : 'next'} aria-current={i === at ? 'step' : undefined}>
          <b>{s.name}</b>
          <small>{i === at + 1 && !showAll ? 'Next' : s.blurb}</small>
        </li>
      ))}
      {hidden > 0 && (
        <li className="locked">
          <b>{hidden} more</b>
          <small>Open as you reach them</small>
        </li>
      )}
    </ol>
  );
}

export function Initials({ name }: { name: string }) {
  const i = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return <span className="av" aria-hidden="true">{i}</span>;
}
