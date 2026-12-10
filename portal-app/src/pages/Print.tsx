import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../data';
import type { Family, GivingStrategy } from '../data/types';
import { useLoad, fmtDate } from '../ui/hooks';
import { Loading } from '../ui/bits';
import { colour } from '../ui/Giving';

// B2.6 and B4: a printable sheet for the Giving Strategy and for documents written in the portal. The browser's own
// "Save as PDF" makes the file, so nothing is generated on a server and no copy is kept anywhere but the person's
// device. Same calls and rules as the pages: someone who cannot open the document cannot print it.

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

async function familyFor(fid: string, role: string): Promise<Family> {
  if (role === 'family') return api.myFamily();
  const f = (await api.myFamilies()).find((x) => x.id === fid);
  if (!f) throw new Error('You do not have access to this family.');
  return f;
}

function Sheet({ kicker, title, meta, family, back, children }: { kicker: string; title: string; meta: string; family: string; back: string; children: ReactNode }) {
  return (
    <div className="pr-wrap">
      <div className="pr-bar no-print">
        <Link to={back}>‹ Back</Link>
        <span className="muted small">Choose “Save as PDF” as the printer to keep a copy.</span>
        <button className="btn" onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <article className="pr-sheet">
        <header className="pr-head">
          <img src={`${import.meta.env.BASE_URL}logo-dark.webp`} alt="Entruvant" />
          <span>Prepared for {family}</span>
        </header>
        <p className="pr-kicker">{kicker}</p>
        <h1 className="pr-title">{title}</h1>
        <p className="pr-meta">{meta}</p>
        <div className="pr-body">{children}</div>
        <footer className="pr-foot">
          <span>Confidential. Prepared by Entruvant for {family} and not to be shared beyond the family.</span>
          <span>Faith · Family · Legacy</span>
        </footer>
      </article>
    </div>
  );
}

export function PrintStrategy() {
  const { session } = useAuth();
  const { fid = '', sid = '' } = useParams();
  const { data, error } = useLoad(async () => {
    const role = session!.user.role;
    const [family, list] = await Promise.all([familyFor(fid, role), api.givingStrategies(fid)]);
    const s = list.find((x) => x.id === sid);
    if (!s) throw new Error('This strategy is not available to you.');
    return { family, s };
  }, [fid, sid]);
  if (!session || session.pending) return <Navigate to="/" replace />;
  if (!data) return <div className="pr-wrap"><Loading error={error} /></div>;
  const { family, s } = data;
  const back = session.user.role === 'family' ? '/family/giving' : `/advisor/families/${fid}`;
  return (
    <Sheet kicker="Giving Strategy" title={s.title || `${family.name} Giving Strategy`} family={family.name} back={back}
      meta={`${s.status === 'final' ? `Agreed ${fmtDate(s.finalisedAt ?? s.createdAt)}` : s.status === 'shared' ? `Draft shared ${fmtDate(s.sharedAt ?? s.createdAt)}, for comment` : 'Working draft, not yet shared'} · Version ${s.version}`}>
      <StrategySheet s={s} />
    </Sheet>
  );
}

function StrategySheet({ s }: { s: GivingStrategy }) {
  const principles = lines(s.principles).map((p) => { const k = p.indexOf(':'); return k > 0 ? [p.slice(0, k).trim(), p.slice(k + 1).trim()] : ['', p]; });
  return (
    <>
      {s.purpose && <section className="pr-sec"><h2>Our purpose</h2><p className="pr-quote">“{s.purpose}”</p></section>}
      {principles.length > 0 && (
        <section className="pr-sec">
          <h2>How we give</h2>
          <ol className="pr-prin">{principles.map(([t, d], i) => <li key={i}>{t && <b>{t}. </b>}{d}</li>)}</ol>
        </section>
      )}
      {s.areas.length > 0 && (
        <section className="pr-sec">
          <h2>Where it goes</h2>
          <div className="pr-split" aria-label="Shares of the family's giving">
            {s.areas.map((a, i) => <i key={a.id} style={{ width: `${a.percent}%`, background: colour(i) }} />)}
          </div>
          <table className="pr-table">
            <tbody>{s.areas.map((a, i) => <tr key={a.id}><td><span className="pr-dot" style={{ background: colour(i) }} />{a.name}</td><td>{a.percent}%</td></tr>)}</tbody>
          </table>
          <p className="pr-note">Shares of the family’s giving, in percentages. Amounts are agreed with the family and are not recorded here.</p>
        </section>
      )}
      {s.areas.map((a, i) => (
        <section key={a.id} className="pr-sec pr-area">
          <h2><span className="pr-dot" style={{ background: colour(i) }} />{i + 1}. {a.name} <small>{a.percent}%</small></h2>
          {a.champions && <p className="pr-meta">Champions: {a.champions}</p>}
          {a.description && <p>{a.description}</p>}
          {lines(a.organisations).length > 0 && (
            <>
              <h3>Organisations</h3>
              <ul>{lines(a.organisations).map((o, k) => { const [n, where, what] = o.split('·').map((x) => x.trim()); return <li key={k}><b>{n}</b>{where && `, ${where}`}{what && `: ${what}`}</li>; })}</ul>
            </>
          )}
          {lines(a.success).length > 0 && <><h3>What success looks like</h3><ul>{lines(a.success).map((m, k) => <li key={k}>{m}</li>)}</ul></>}
          {a.nextStep && <p><b>Next step:</b> {a.nextStep}</p>}
        </section>
      ))}
    </>
  );
}

export function PrintDocument() {
  const { session } = useAuth();
  const { fid = '', did = '' } = useParams();
  const { data, error } = useLoad(async () => {
    const role = session!.user.role;
    const [family, docs] = await Promise.all([familyFor(fid, role), api.documents(fid)]);
    const d = docs.find((x) => x.id === did);
    if (!d || !d.body.trim()) throw new Error('This document is not available to print.');
    api.recordDocumentView(d.id).catch(() => {});
    return { family, d };
  }, [fid, did]);
  if (!session || session.pending) return <Navigate to="/" replace />;
  if (!data) return <div className="pr-wrap"><Loading error={error} /></div>;
  const { family, d } = data;
  const back = session.user.role === 'family' ? '/family/documents' : `/advisor/families/${fid}`;
  const KIND: Record<string, string> = { snapshot: 'Legacy Snapshot', discovery: 'Discovery Report', blueprint: 'Blueprint', agreement: 'Agreement', giving: 'Giving', other: 'Document', submission: 'Document' };
  return (
    <Sheet kicker={KIND[d.kind] ?? 'Document'} title={d.title} family={family.name} back={back}
      meta={`${d.status === 'draft' ? 'Draft, not yet shared with the family' : `Version ${d.version ?? 1} · ${fmtDate(d.updatedAt ?? d.publishedAt ?? d.createdAt)}`}`}>
      <div className="pr-text">{d.body}</div>
    </Sheet>
  );
}
