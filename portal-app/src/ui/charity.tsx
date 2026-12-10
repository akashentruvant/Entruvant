import { useState, type FormEvent } from 'react';
import { api } from '../data';
import type { CharityGift, CharityReport, DdItem, DdItemKind, GivingVisit, VisitKind, VisitStatus, VolunteerSlot } from '../data/types';
import { fmtDate, useLoad } from './hooks';
import { Loading } from './bits';

export const GIFT_KIND: Record<CharityGift['kind'], string> = { gift: 'Gift', pledge: 'Pledge', recurring: 'Regular gift' };
export const GIFT_STATUS: Record<CharityGift['status'], string> = { pledged: 'Pledged', sent: 'On its way', received: 'Received', thanked: 'Thanked' };
export const DD_KIND: Record<DdItemKind, string> = {
  registration: 'Registration', accounts: 'Accounts', annual_report: 'Annual report', safeguarding: 'Safeguarding policy', governance: 'Governance', other: 'Other',
};
export const DD_STATUS = { provided: 'Waiting for review', reviewed: 'Reviewed', questions: 'Questions from Entruvant' } as const;
export const ANON = 'A family giving through Entruvant';

const t = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const slotWhen = (s: VolunteerSlot) =>
  `${new Date(s.startsAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${t(s.startsAt)} to ${t(s.endsAt)}`;

/** The documents every charity provides before Entruvant recommends it. 'other' is optional. */
export const REQUIRED_DD: DdItemKind[] = ['registration', 'accounts', 'annual_report', 'safeguarding', 'governance'];
export const DD_HINT: Record<DdItemKind, string> = {
  registration: 'Your entry on the charity register, or the certificate.',
  accounts: 'Your most recent filed accounts. Give the date they stop counting, usually a year after the next ones are due.',
  annual_report: 'Your trustees’ annual report.',
  safeguarding: 'Your safeguarding policy, with the date it is next reviewed.',
  governance: 'Your governing document and a list of trustees.',
  other: '',
};

export type CheckState = 'missing' | 'provided' | 'questions' | 'reviewed' | 'lapsing' | 'lapsed';
export const CHECK_LABEL: Record<CheckState, string> = {
  missing: 'Still needed', provided: 'Waiting for review', questions: 'Questions from Entruvant', reviewed: 'Reviewed', lapsing: 'Lapses within 30 days', lapsed: 'Lapsed: send a new one',
};
const today = () => new Date().toISOString().slice(0, 10);
const in30 = () => new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

/** One line per required document: the most recent one sent, and where it stands. */
export function ddChecklist(items: DdItem[]): { kind: DdItemKind; state: CheckState; latest?: DdItem }[] {
  return REQUIRED_DD.map((kind) => {
    const latest = items.filter((d) => d.item === kind).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    if (!latest) return { kind, state: 'missing' as const };
    if (latest.expiresOn && latest.expiresOn < today()) return { kind, state: 'lapsed' as const, latest };
    if (latest.expiresOn && latest.expiresOn <= in30()) return { kind, state: 'lapsing' as const, latest };
    return { kind, state: latest.status, latest };
  });
}

export function DdChecklist({ items, onSend }: { items: DdItem[]; onSend?: (k: DdItemKind) => void }) {
  return (
    <div className="ch-check">
      {ddChecklist(items).map(({ kind, state, latest }) => (
        <div key={kind} className="row">
          <span style={{ flex: 1 }}><b>{DD_KIND[kind]}</b>
            {latest && <span className="muted small"> · {latest.title}{latest.expiresOn ? ` · counts until ${fmtDate(latest.expiresOn)}` : ''}</span>}</span>
          <span className={`tv-pill cs-${state}`}>{CHECK_LABEL[state]}</span>
          {onSend && ['missing', 'lapsed', 'lapsing', 'questions'].includes(state) && <button className="btn secondary" onClick={() => onSend(kind)}>Send</button>}
        </div>
      ))}
    </div>
  );
}

export function ApprovedMark({ approved, at }: { approved: boolean; at?: string }) {
  return approved
    ? <span className="tv-pill cs-reviewed">Approved by Entruvant{at ? ` · ${fmtDate(at)}` : ''}</span>
    : <span className="tv-pill">Not yet approved</span>;
}

/** The thread between a charity and the Giving team, used on both sides. */
export function CharityThread({ charityId, side }: { charityId?: string; side: 'charity' | 'team' }) {
  const { data, error, reload } = useLoad(() => api.charityMessages(charityId), [charityId]);
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');
  if (!data) return <Loading error={error} />;
  async function send(e: FormEvent) {
    e.preventDefault(); setErr('');
    try { await api.postCharityMessage(charityId ?? null, body); setBody(''); reload(); } catch (x) { setErr((x as Error).message); }
  }
  return (
    <div className="ch-thread">
      {data.length === 0 && <p className="muted">{side === 'charity' ? 'No messages yet. Ask the Giving team anything here.' : 'No messages with this charity yet.'}</p>}
      {data.map((m) => (
        <div key={m.id} className={`ch-msg ${m.mine ? 'mine' : ''}`}>
          <p className="small muted" style={{ margin: 0 }}>{m.fromCharity ? m.author : `${m.author}, Entruvant`} · {fmtDate(m.createdAt)}</p>
          <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{m.body}</p>
        </div>
      ))}
      <form className="tv-form" onSubmit={send} style={{ marginTop: 12 }}>
        <label>{side === 'charity' ? 'Write to the Giving team' : 'Reply to the charity'}<textarea required rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn" style={{ alignSelf: 'flex-start' }}>Send</button>
      </form>
    </div>
  );
}

export const VISIT_KIND: Record<VisitKind, string> = { handover: 'Hand over a gift in person', visit: 'Visit and see the work', serve: 'Serve alongside the charity' };
export const VISIT_STATUS: Record<VisitStatus, string> = {
  requested: 'With the Giving team', proposed: 'With the charity', confirmed: 'Confirmed', declined: 'Could not be arranged', done: 'Done', cancelled: 'Cancelled',
};
const when = (iso: string) => `${new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, ${new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;

/** What everyone involved needs to know about a visit. `side` decides which name leads. */
export function VisitSummary({ v, side }: { v: GivingVisit; side: 'family' | 'charity' | 'team' }) {
  return (
    <div>
      <div className="between">
        <div><p className="lbl">{VISIT_KIND[v.kind]}</p>
          <h3 style={{ margin: '4px 0 0' }}>{side === 'family' ? v.charityName : side === 'charity' ? v.familyName : `${v.familyName} → ${v.charityName}`}</h3></div>
        <span className={`tv-pill vs-${v.status}`}>{VISIT_STATUS[v.status]}</span>
      </div>
      <p className="small" style={{ margin: '8px 0 0' }}>
        {v.status === 'confirmed' || v.status === 'done'
          ? <><b>{when(v.startsAt!)}</b>{v.place ? ` · ${v.place}` : ''}</>
          : <>Preferred: {v.dates.map((d) => fmtDate(d)).join(', ')}</>}
        {' · '}{v.attendees.join(', ')}
      </p>
      {v.arrival && (v.status === 'confirmed') && <p className="tv-note small" style={{ marginTop: 8 }}><b>On arrival:</b> {v.arrival}</p>}
      {v.needs && <p className="small muted" style={{ margin: '6px 0 0' }}>Needs: {v.needs}</p>}
      <p className="small muted" style={{ margin: '6px 0 0' }}>{v.photosOk ? 'The family is happy to be photographed.' : 'No photographs or publicity.'}</p>
      {side !== 'charity' && v.teamNote && <p className="small muted" style={{ margin: '6px 0 0' }}>Note to the charity: {v.teamNote}</p>}
      {v.charityNote && <p className="small" style={{ margin: '6px 0 0' }}><b>From the charity:</b> {v.charityNote}</p>}
    </div>
  );
}

export function ReportCard({ r, showCharity }: { r: CharityReport; showCharity?: boolean }) {
  return (
    <section className="card">
      <p className="lbl">{showCharity ? `${r.charityName} · ` : ''}{r.period || fmtDate(r.createdAt)}</p>
      <h3 style={{ margin: '4px 0 12px' }}>{r.title}</h3>
      {r.outcomes.length > 0 && (
        <div className="pp-kpis" style={{ marginBottom: 12 }}>
          {r.outcomes.map((o, i) => <div key={i}><b>{o.value}</b><span>{o.label}</span></div>)}
        </div>
      )}
      <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{r.summary}</p>
      {r.link && <p className="small" style={{ margin: '8px 0 0' }}><a href={r.link} target="_blank" rel="noopener noreferrer">Read more</a></p>}
    </section>
  );
}
