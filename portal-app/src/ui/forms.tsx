import type { FormAnswerValue, FormQuestion, FormQuestionKind } from '../data/types';
import { fmtDate } from './hooks';
import { DateInput } from './DateField';

// Forms (0049): one way to show a question, for answering, previewing and reading answers.

export const KIND_LABEL: Record<FormQuestionKind, string> = {
  short: 'Short answer', long: 'Paragraph', choice: 'One choice', multi: 'Several choices', scale: 'Scale of 1 to 10', yesno: 'Yes or no', date: 'Date',
};

export function isAnswered(_q: FormQuestion, v: FormAnswerValue | undefined) {
  if (v === undefined || v === null) return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === 'string') return v.trim() !== '';
  return true;
}

export function FormField({ q, n, value, onChange, disabled }: { q: FormQuestion; n: number; value: FormAnswerValue | undefined; onChange: (v: FormAnswerValue | undefined) => void; disabled?: boolean }) {
  const lid = `fq-${q.id}`;
  return (
    <fieldset className="fq" disabled={disabled}>
      <legend id={lid}><span className="fq-n">{n}</span>{q.label}{q.required && <span className="fq-req" aria-label="required"> *</span>}</legend>
      {q.help && <p className="fq-help">{q.help}</p>}
      {q.kind === 'short' && <input aria-labelledby={lid} value={(value as string) ?? ''} maxLength={400} onChange={(e) => onChange(e.target.value)} />}
      {q.kind === 'long' && <textarea aria-labelledby={lid} rows={5} value={(value as string) ?? ''} maxLength={8000} onChange={(e) => onChange(e.target.value)} />}
      {q.kind === 'date' && <DateInput aria-labelledby={lid} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)} style={{ maxWidth: 220 }} />}
      {q.kind === 'choice' && (
        <div className="fq-opts">
          {q.options.map((o) => (
            <label key={o} className={`fq-opt${value === o ? ' on' : ''}`}><input type="radio" name={lid} checked={value === o} onChange={() => onChange(o)} />{o}</label>
          ))}
        </div>
      )}
      {q.kind === 'multi' && (
        <div className="fq-opts">
          {q.options.map((o) => {
            const cur = Array.isArray(value) ? value : [];
            const on = cur.includes(o);
            return <label key={o} className={`fq-opt${on ? ' on' : ''}`}><input type="checkbox" checked={on} onChange={() => onChange(on ? cur.filter((x) => x !== o) : [...cur, o])} />{o}</label>;
          })}
        </div>
      )}
      {q.kind === 'yesno' && (
        <div className="fq-opts">
          {([['Yes', true], ['No', false]] as const).map(([l, v]) => (
            <label key={l} className={`fq-opt${value === v ? ' on' : ''}`}><input type="radio" name={lid} checked={value === v} onChange={() => onChange(v)} />{l}</label>
          ))}
        </div>
      )}
      {q.kind === 'scale' && (
        <div className="fq-scale" role="radiogroup" aria-labelledby={lid}>
          {Array.from({ length: 10 }, (_, i) => i + 1).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(value === k ? undefined : k)}>{k}</button>
          ))}
        </div>
      )}
    </fieldset>
  );
}

/** An answer as read back (by the person, or their advisor). */
export function AnswerText({ q, v }: { q: FormQuestion; v: FormAnswerValue | undefined }) {
  if (!isAnswered(q, v)) return <span className="muted">No answer</span>;
  if (Array.isArray(v)) return <>{v.join(', ')}</>;
  if (typeof v === 'boolean') return <>{v ? 'Yes' : 'No'}</>;
  if (q.kind === 'scale') return <><b>{String(v)}</b> <span className="muted">of 10</span></>;
  if (q.kind === 'date') return <>{fmtDate(String(v))}</>;
  return <span style={{ whiteSpace: 'pre-wrap' }}>{String(v)}</span>;
}
