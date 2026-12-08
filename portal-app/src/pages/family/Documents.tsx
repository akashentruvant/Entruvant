import { useState } from 'react';
import { api } from '../../data';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';

export default function Documents() {
  const { data, error } = useLoad(async () => api.documents((await api.myFamily()).id), []);
  const [open, setOpen] = useState<string | null>(null);
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHead label="Documents" title="Your family’s documents">Published by your advisor. Drafts appear here once they are ready for you.</PageHead>
      {data.length === 0 && <p className="muted">Nothing published yet.</p>}
      {data.map((d) => (
        <section key={d.id} className="card">
          <div className="between">
            <div><p className="lbl">{d.kind}</p><h3>{d.title}</h3><small className="muted">Published {fmtDate(d.publishedAt)}</small></div>
            <button className="btn ghost" onClick={() => setOpen(open === d.id ? null : d.id)}>{open === d.id ? 'Close' : 'Read'}</button>
          </div>
          {open === d.id && <div className="doc">{d.body}</div>}
        </section>
      ))}
    </>
  );
}
