import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Doc, Stage } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading, PageHead } from '../../ui/bits';
import { readFile } from '../../ui/files';
import { DocList, DocReader, FolderNav, comingNext, filterDocs, type Place } from '../../ui/docs/centre';

/**
 * The family's document centre: folders the advisor files into, the family's own uploads, what is
 * coming next on their journey, and a search across all of it. Opening a document is recorded.
 */
export default function Documents() {
  const me = useUser();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useLoad(async () => {
    const fam = await api.myFamily();
    const folders = await api.documentFolders(fam.id); // first: files the demo's seeded documents
    const [docs, members] = await Promise.all([api.documents(fam.id), api.familyMembers(fam.id).catch(() => [])]);
    return { fam, folders, docs, members };
  }, []);
  const [q, setQ] = useState('');
  const place = (params.get('f') ?? 'all') as Place;
  const openId = params.get('d');
  const go = (next: { f?: Place; d?: string | null }) => {
    const p = new URLSearchParams(params);
    if (next.f !== undefined) { p.set('f', next.f); p.delete('d'); }
    if (next.d !== undefined) { if (next.d) p.set('d', next.d); else p.delete('d'); }
    setParams(p);
  };

  if (!data) return <Loading error={error} />;
  const { fam, folders, docs, members } = data;
  const nameOf = (uid?: string) => members.find((m) => m.id === uid)?.name.split(' ')[0] ?? 'A family member';
  const open = openId ? docs.find((d) => d.id === openId) : undefined;

  return (
    <>
      <PageHead label="Documents" title="Your family’s documents">Everything your advisor has prepared for you, and what you have sent them. Opening a document is recorded in your family’s access log.</PageHead>
      <div className="dc">
        <FolderNav folders={folders} docs={docs} place={place} onPlace={(f) => go({ f })} q={q} onQ={setQ}
          extra={[
            { id: 'uploads', label: 'Sent to your advisor', count: docs.filter((d) => d.status === 'submitted').length },
            { id: 'next', label: 'Coming next', count: comingNext(fam.stage as Stage, docs).length },
          ]}
          action={<button className="btn secondary dc-send" onClick={() => go({ f: 'send' })}>Send a document</button>} />
        <section className="dc-main" aria-live="polite">
          {open ? (
            <DocReader key={open.id} doc={open} me={me.id} nameOf={nameOf} onBack={() => go({ d: null })} onChanged={reload} />
          ) : place === 'send' ? (
            <Upload onDone={() => { reload(); go({ f: 'uploads' }); }} />
          ) : place === 'next' ? (
            <ComingNext stage={fam.stage as Stage} docs={docs} />
          ) : (
            <DocList docs={filterDocs(docs, folders, place, q)} folders={folders} place={place} q={q} me={me.id} nameOf={nameOf} onOpen={(d) => go({ d: d.id })} />
          )}
        </section>
      </div>
    </>
  );
}

function ComingNext({ stage, docs }: { stage: Stage; docs: Doc[] }) {
  const next = comingNext(stage, docs);
  return (
    <>
      <h2 className="dc-h">Coming next</h2>
      <p className="muted">What your advisor will prepare for you as your journey goes on. Each appears here, in its folder, when it is ready.</p>
      <ul className="dc-list">
        {next.map((n) => (
          <li key={n.kind}><div className="dc-row dc-soon"><span className="dc-icon" aria-hidden="true">·</span><span className="dc-what"><b>{n.title}</b><span className="muted small">{n.when}</span></span></div></li>
        ))}
      </ul>
      {next.length === 0 && <p className="muted">Everything planned so far is already here.</p>}
    </>
  );
}

function Upload({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [share, setShare] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { document.querySelector<HTMLInputElement>('.dc-upload input[type=file]')?.focus(); }, []);

  async function upload(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (!file) return setErr('Choose a file.');
    setBusy(true);
    try {
      await api.uploadDocument(title || file.name, await readFile(file), share);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="dc-upload" onSubmit={upload}>
      <h2 className="dc-h">Send a document to your advisor</h2>
      <label>File<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={file?.name ?? 'e.g. Shareholder agreement'} /></label>
      <label className="chk"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Also share with my family</label>
      <p className="muted small">{share ? 'Your family and your advisor will see it.' : 'Only you and your advisor will see it.'} Your advisor files it.</p>
      <p className="err" role="alert">{err}</p>
      <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
    </form>
  );
}
