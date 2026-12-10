// From Uiverse.io by SelfMadeSystem - https://uiverse.io/SelfMadeSystem/selfish-starfish-40
// MIT License, Copyright (c) SelfMadeSystem (SelfMadeSystem)
// Adapted for the portal: React, scoped class names (st-*), the portal's gold, a keyboard focus ring, a read-only display, and a loader built from the same star.
import { Fragment, useId, type ButtonHTMLAttributes, type ReactNode } from 'react';

const STAR = 'M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z';
const Star = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="360" d={STAR} /></svg>;
export const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** Five stars to choose from (radio buttons). `value` 0 means none chosen yet. */
export function StarRating({ value, onChange, label = 'Your rating', size = 32, name }: {
  value: number; onChange: (n: number) => void; label?: string; size?: number; name?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const group = name ?? `st-${uid}`;
  return (
    <fieldset className="st-field">
      <legend className="st-legend">{label}</legend>
      <div className="st-rating" style={{ ['--st-size' as string]: `${size}px` }}>
        {/* Highest first: the row is reversed so a chosen star lights every star before it. */}
        {[5, 4, 3, 2, 1].map((n) => (
          <Fragment key={n}>
            <input type="radio" id={`${group}-${n}`} name={group} value={n} checked={value === n} onChange={() => onChange(n)} />
            <label htmlFor={`${group}-${n}`} title={RATING_WORDS[n]}><Star /><span className="sr-only">{n} of 5, {RATING_WORDS[n]}</span></label>
          </Fragment>
        ))}
      </div>
      {value > 0 && <span className="st-word" aria-live="polite">{RATING_WORDS[value]}</span>}
    </fieldset>
  );
}

/** A rating shown, not chosen (averages included: a part-filled star for the fraction). */
export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  return (
    <span className="st-show" role="img" aria-label={`${(Math.round(value * 10) / 10).toLocaleString('en-GB')} out of 5`} style={{ ['--st-size' as string]: `${size}px` }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="st-cell"><Star /><span className="st-fillpart" style={{ width: `${Math.max(0, Math.min(1, value - n + 1)) * 100}%` }}><Star /></span></span>
      ))}
    </span>
  );
}

/** The loader: the five stars light in turn while something is being saved. */
export function StarLoader({ label = 'Saving', size = 14, inline = false }: { label?: string; size?: number; inline?: boolean }) {
  return (
    <span className={`st-load${inline ? ' inline' : ''}`} role="status" style={{ ['--st-size' as string]: `${size}px` }}>
      {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ ['--st-i' as string]: i }}><Star /></span>)}
      <span className="sr-only">{label}…</span>
    </span>
  );
}

/** A submit (or any) button that shows the star loader while busy and cannot be pressed twice. */
export function BusyButton({ busy, children, className = 'btn', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; children: ReactNode }) {
  return (
    <button {...rest} className={`${className} st-busybtn${busy ? ' is-busy' : ''}`} disabled={busy || rest.disabled} aria-busy={busy}>
      <span className="st-btxt">{children}</span>
      {busy && <StarLoader inline />}
    </button>
  );
}
