import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Doc } from '../../data/types';
import { fmtDate, useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { FileView, readFile } from '../../ui/files';

export default function Documents() {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const fid = (await api.myFamily()).id;
    const [docs, members] = await Promise.all([api.documents(fid), api.familyMembers(fid).catch(() => [])]);
    return { docs, members };
  }, []);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [share, setShare] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  async function upload(e: FormEvent) {
    e.preventDefault();
    setErr('');
    setOk('');
    if (!file) return setErr('Choose a file.');
    try {
      await api.uploadDocument(title || file.name, await readFile(file), share);
      setOk(share ? 'Uploaded. Your family and advisor can see it.' : 'Uploaded. Only you and your advisor can see it.');
      setTitle('');
      setFile(null);
      (e.target as HTMLFormElement).reset();
      reload();
    } catch (x) {
      setErr((x as Error).message);
    }
  }

  async function toggle(d: Doc) {
    if (open === d.id) return setOpen(null);
    setOpen(d.id);
    await api.recordDocumentView(d.id);
  }

  async function setShared(d: Doc, share: boolean) {
    setBusy(true);
    setErr('');
    try {
      await api.shareMyDocument(d.id, share);
      setAsking(null);
      reload();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Loading error={error} />;
  const nameOf = (uid?: string) => data.members.find((m) => m.id === uid)?.name.split(' ')[0] ?? 'A family member';
  const personal = (d: Doc) => {
    if (!d.forUserId) return '';
    if (d.forUserId !== me.id) return ` · ${nameOf(d.forUserId)} shared this with the family`;
    return d.sharedWithFamily ? ' · written for you; you shared it with your family' : ' · written for you; only you and your advisor see it';
  };
  const fromAdvisor = data.docs.filter((d) => d.status === 'published');
  const uploads = data.docs.filter((d) => d.status === 'submitted');
  const row = (d: Doc) => (
    <section key={d.id} className="card">
      <div className="between">
        <div>
          <p className="lbl">{d.kind === 'submission' ? (d.authorId === me.id ? 'Your upload' : 'Family upload') : d.kind}</p>
          <h3>{d.title}</h3>
          <small className="muted">
            {d.status === 'published' ? `Published ${fmtDate(d.publishedAt)}${personal(d)}` : `Uploaded ${fmtDate(d.createdAt)} · ${d.audience === 'family' ? 'shared with family' : 'only you and your advisor'}`}
          </small>
        </div>
        <div style={{ display: 'flex', gap: 8, flex: 'none', flexWrap: 'wrap' }}>
          {d.forUserId === me.id && d.status === 'published' && asking !== d.id && (
            <button className="btn ghost" onClick={() => setAsking(d.id)}>{d.sharedWithFamily ? 'Stop sharing' : 'Share with my family'}</button>
          )}
          <button className="btn ghost" onClick={() => toggle(d)}>{open === d.id ? 'Close' : 'Open'}</button>
        </div>
      </div>
      {asking === d.id && (
        <div className="confirm-share">
          <p>{d.sharedWithFamily
            ? 'Your family will no longer see this document. Your advisor still will.'
            : 'Everyone in your family on the portal will be able to read this document. They will be told you shared it. You can stop sharing at any time.'}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" disabled={busy} onClick={() => setShared(d, !d.sharedWithFamily)}>{d.sharedWithFamily ? 'Stop sharing' : 'Share with my family'}</button>
            <button className="btn ghost" disabled={busy} onClick={() => setAsking(null)}>Cancel</button>
          </div>
        </div>
      )}
      {open === d.id && (
        <>
          {d.body && <div className="doc">{d.body}</div>}
          {d.file && <FileView file={d.file} />}
        </>
      )}
    </section>
  );

  return (
    <>
      <PageHead label="Documents" title="Your family’s documents">From your advisor, and anything you send them. Opening a document is recorded.</PageHead>
      <div className="grid2">
        <div className="stack">
          <p className="lbl">From your advisor</p>
          {fromAdvisor.length === 0 && <p className="muted">Nothing published yet.</p>}
          {fromAdvisor.map(row)}
          <p className="lbl" style={{ marginTop: 8 }}>Uploads</p>
          {uploads.length === 0 && <p className="muted">Nothing uploaded yet.</p>}
          {uploads.map(row)}
        </div>
        <form className="card" onSubmit={upload}>
          <p className="lbl">Send a document to your advisor</p>
          <label>File<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={file?.name ?? 'e.g. Shareholder agreement'} /></label>
          <label className="chk"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also share with my family</label>
          <p className="err" role="alert">{err}</p>
          {ok && <p className="ok">{ok}</p>}
          <button className="btn">Upload</button>
          <p className="muted small">Up to 2 MB in this preview.</p>
        </form>
      </div>
    </>
  );
}
