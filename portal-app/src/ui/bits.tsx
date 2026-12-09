import type { ReactNode } from 'react';
import { STAGES, stageIndex } from '../content';
import type { Stage } from '../data/types';

export function PageHead({ label, title, children }: { label: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="phead">
      <p className="lbl">{label}</p>
      <h1>{title}</h1>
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
