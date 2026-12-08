import type { ReactNode } from 'react';
import { STAGES, stageIndex } from '../content';
import type { Stage } from '../data/types';

export function PageHead({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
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

export function StageTrack({ stage }: { stage: Stage }) {
  const at = stageIndex(stage);
  return (
    <ol className="track" aria-label="Journey">
      {STAGES.map((s, i) => (
        <li key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot" />
          <b>{s.name}</b>
          <small>{s.blurb}</small>
        </li>
      ))}
    </ol>
  );
}

export function Initials({ name }: { name: string }) {
  const i = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  return <span className="av" aria-hidden="true">{i}</span>;
}
