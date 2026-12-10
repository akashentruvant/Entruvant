import { Fragment, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import type { DealDetail } from '../../data/types';

// Everything HubSpot holds about one deal, read live and shown here so the team works in one place.
// Nothing on this page is stored in the portal.

const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: 0 });
const KEY = ['Deal Stage', 'Pipeline', 'Amount', 'Close Date', 'Deal owner', 'Deal Description', 'Last Activity Date', 'Next Activity Date', 'Create Date', 'Deal Type', 'Priority'];
const CONTACT_KEY = ['Job Title', 'Company Name', 'Phone Number', 'Mobile Phone Number', 'City', 'Country/Region', 'Lifecycle Stage', 'Lead Status', 'Relationship role', 'LinkedIn URL', 'Last Activity Date'];
// Website-analytics and housekeeping fields: kept out of the way.
const NOISE = /traffic source|clicks|pageview|sessions|event (completions|revenue)|number of|has last|is closed|is closed lost|deal split|registrations|followers|time in current stage|time first seen|cumulative time|latest time in|date (entered|exited)|prospecting|unworked|owner assigned date|days to close|closed won count|deal probability|deal score|time between|first deal created|last modified/i;

type Field = { label: string; value: string };
const pick = (fields: Field[], keys: string[]) => keys.map((k) => fields.find((f) => f.label === k)).filter((f): f is Field => !!f);

function Fields({ fields }: { fields: Field[] }) {
  return (
    <dl style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, max-content) 1fr', gap: '6px 16px', margin: 0 }}>
      {fields.map((f, i) => <Fragment key={i}><dt className="small muted">{f.label}</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{f.value}</dd></Fragment>)}
    </dl>
  );
}

function AllFields({ fields, keys }: { fields: Field[]; keys: string[] }) {
  const rest = fields.filter((f) => !keys.includes(f.label));
  const useful = rest.filter((f) => !NOISE.test(f.label));
  const noise = rest.filter((f) => NOISE.test(f.label));
  if (!rest.length) return null;
  return (
    <details style={{ marginTop: 12 }}>
      <summary className="small">All HubSpot fields ({rest.length})</summary>
      <div style={{ marginTop: 8 }}><Fields fields={useful} /></div>
      {noise.length > 0 && <details style={{ marginTop: 8 }}><summary className="small muted">Website and housekeeping fields ({noise.length})</summary><div style={{ marginTop: 8 }}><Fields fields={noise} /></div></details>}
    </details>
  );
}

export default function Deal() {
  const { dealId = '' } = useParams();
  const [n, setN] = useState(0);
  const { data: d, error } = useLoad(() => api.deal(dealId), [dealId, n]);
  if (!d) return <><p><Link to="/advisor/hubspot">← Pipeline</Link></p><Loading error={error} /></>;
  return <View d={d} onRefresh={() => setN(n + 1)} />;
}

/** The deal inside a side panel (Pipeline page). */
export function DealBody({ dealId }: { dealId: string }) {
  const [n, setN] = useState(0);
  const { data: d, error } = useLoad(() => api.deal(dealId), [dealId, n]);
  if (!d) return <Loading error={error} />;
  return <View d={d} onRefresh={() => setN(n + 1)} panel />;
}

function View({ d, onRefresh, panel }: { d: DealDetail; onRefresh: () => void; panel?: boolean }) {
  const [kind, setKind] = useState('All');
  const kinds = ['All', ...new Set(d.activity.map((a) => a.kind))];
  const shown = d.activity.filter((a) => kind === 'All' || a.kind === kind);
  return (
    <>
      <PageHead crumbs={panel ? undefined : [{ to: '/advisor/hubspot', label: 'Pipeline' }, { label: d.name.replace(/: journey$/, '') }]}
        label={`${d.pipeline} · ${d.stage}`} title={d.name.replace(/: journey$/, '')}
        actions={<>
          <button className="btn secondary sm" onClick={onRefresh}>Refresh</button>
          <a className="btn secondary sm" href={d.url} target="_blank" rel="noreferrer">Open in HubSpot ↗</a>
          {d.familyId && <Link className="btn sm" to={`/advisor/families/${d.familyId}`}>Open family</Link>}
        </>}>
        {d.amount ? <>{money(d.amount)} · </> : null}Live from HubSpot at {new Date(d.fetchedAt).toLocaleTimeString('en-GB', { timeStyle: 'short' })}.
      </PageHead>

      <div style={{ display: 'grid', gridTemplateColumns: panel ? '1fr' : 'repeat(auto-fit, minmax(min(320px, 100%), 1fr))', gap: 16 }}>
        <section className="card" style={{ margin: 0 }}>
          <p className="lbl">Deal</p>
          <Fields fields={pick(d.fields, KEY)} />
          <AllFields fields={d.fields} keys={KEY} />
        </section>

        <section className="card" style={{ margin: 0 }}>
          <p className="lbl">People ({d.contacts.length})</p>
          {d.contacts.length === 0 && <p className="muted">No contacts on this deal.</p>}
          {d.contacts.map((c) => (
            <div key={c.id} style={{ marginBottom: 16 }}>
              <p style={{ margin: '0 0 4px' }}><b>{c.name}</b>{c.title && <span className="muted"> · {c.title}</span>}</p>
              <p className="small" style={{ margin: '0 0 8px' }}>
                {c.email && <a href={`mailto:${c.email}`}>{c.email}</a>}{c.phone && <> · <a href={`tel:${c.phone}`}>{c.phone}</a></>} · <a href={c.url} target="_blank" rel="noreferrer">HubSpot ↗</a>
              </p>
              <Fields fields={pick(c.fields, CONTACT_KEY).filter((f) => f.label !== 'Job Title')} />
              <AllFields fields={c.fields} keys={CONTACT_KEY} />
            </div>
          ))}
          {d.companies.map((c) => (
            <div key={c.id} style={{ borderTop: '1px solid var(--line, #E3DBCD)', paddingTop: 12 }}>
              <p className="lbl">Organisation</p>
              <p style={{ margin: '0 0 8px' }}><b>{c.name}</b>{c.domain && <> · <a href={`https://${c.domain}`} target="_blank" rel="noreferrer">{c.domain}</a></>} · <a className="small" href={c.url} target="_blank" rel="noreferrer">HubSpot ↗</a></p>
              <Fields fields={pick(c.fields, ['Industry', 'City', 'Country/Region', 'Phone Number', 'Type', 'Description'])} />
              <AllFields fields={c.fields} keys={['Industry', 'City', 'Country/Region', 'Phone Number', 'Type', 'Description']} />
            </div>
          ))}
        </section>
      </div>

      <section className="card">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <p className="lbl" style={{ margin: 0, flex: 1 }}>Activity ({d.activity.length})</p>
          {kinds.length > 2 && <div className="seg" role="group" aria-label="Show">{kinds.map((k) => <button key={k} className={k === kind ? 'on' : ''} aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}</div>}
        </div>
        <p className="small muted">Notes, emails, calls, meetings and tasks logged in HubSpot on this deal or its people. Add new ones in HubSpot for now.</p>
        {shown.length === 0 && <p className="muted">Nothing logged yet.</p>}
        {shown.map((a) => (
          <div key={a.id} style={{ borderTop: '1px solid var(--line, #E3DBCD)', padding: '10px 0' }}>
            <p style={{ margin: 0 }}><span className="pill p-next">{a.kind}</span> <b>{a.title}</b> <span className="small muted">· {fmtDate(a.at)}</span></p>
            {a.body && <p style={{ margin: '6px 0 0', whiteSpace: 'pre-wrap' }}>{a.body}</p>}
          </div>
        ))}
        {d.activityHidden.length > 0 && <p className="small muted">Not shown: {d.activityHidden.join(', ')} (the portal’s HubSpot key cannot read them).</p>}
      </section>
    </>
  );
}
