import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { airportLabel, searchAirports } from '../data/airports';

/** A text field that suggests airports as you type a code, city or name. Anything typed is still kept. */
export function AirportField({ value, onChange, maxLength = 60, placeholder = 'Type a code, city or airport' }: {
  value: string; onChange: (v: string) => void; maxLength?: number; placeholder?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = value.includes(' · ') ? '' : value; // a picked airport is not searched again
  const hits = useMemo(() => searchAirports(query), [query]);
  const show = open && hits.length > 0;

  const pick = (i: number) => { const a = hits[i]; if (a) { onChange(airportLabel(a).slice(0, maxLength)); setOpen(false); } };
  const key = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => Math.min(i + 1, hits.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && show) { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape' && show) { e.preventDefault(); setOpen(false); }
  };

  return (
    <span className="af">
      <input value={value} maxLength={maxLength} placeholder={placeholder} autoComplete="off"
        role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={show ? `${id}-${active}` : undefined}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }}
        onFocus={(e) => { setOpen(true); if (window.innerWidth <= 640) e.currentTarget.scrollIntoView({ block: 'start' }); }} onBlur={() => setOpen(false)} onKeyDown={key} />
      {show && (
        <ul className="af-list" id={`${id}-list`} role="listbox">
          {hits.map((a, i) => (
            <li key={a.code} id={`${id}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : undefined}
              onMouseDown={(e) => { e.preventDefault(); pick(i); }} onMouseEnter={() => setActive(i)}>
              <b>{a.code}</b>
              <span>{a.name}{a.city !== a.name ? `, ${a.city}` : ''}<small>{a.country}{a.private ? ' · private aviation' : ''}</small></span>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
