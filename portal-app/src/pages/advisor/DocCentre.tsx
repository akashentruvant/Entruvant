import { useState, type FormEvent } from 'react';
import { useUser } from '../../auth/AuthContext';
import { api } from '../../data';
import type { Doc, DocFolder, User } from '../../data/types';
import { useLoad } from '../../ui/hooks';
import { Loading } from '../../ui/bits';
import { readFile } from '../../ui/files';
import { ACTION_LABEL } from '../../ui/audit';
import { DocList, DocReader, FolderNav, KIND_LABEL, filterDocs, type Place } from '../../ui/docs/centre';

type Draft = Partial<Doc> & { title: string; body: string; kind: Doc['kind'] };
const BLANK: Draft = { title: '', body: '', kind: 'snapshot' };

/**
 * The team's view of a family's document centre: the same folders the family sees, plus filing,
 * folder management, drafting, revising (each revision keeps the last version) and publishing.
 */
export default function DocCentre({ familyId, members }: { familyId: string; members: User[] }) {
  const me = useUser();
  const { data, error, reload } = useLoad(async () => {
    const folders = await api.documentFolders(familyId);
    const [docs, log] = await Promise.all([api.documents(familyId), api.activity(familyId)]);
    return { folders, docs, log };
  }, [familyId]);
  const [place, setPlace] = useState<Place>('all');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  if (!data) return <Loading error={error} />;
  const { folders, docs, log } = data;
  const nameOf = (uid?: string) => members.find((m) => m.id === uid)?.name ?? 'Advisor';
  const open = openId ? docs.find((d) => d.id === openId) : undefined;
  const to = (p: Place) => { setPlace(p); setOpenId(null); setDraft(null); };
  const folderOf = (p: Place) => (folders.some((f) => f.id === p) ? p : undefined);

  return (
    <div className="dc">
      <FolderNav folders={folders} docs={docs} place={place} onPlace={to} q={q} onQ={setQ}
        extra={[
          { id: 'uploads', label: 'Sent by the family', count: docs.filter((d) => d.status === 'submitted').length },
          { id: 'folders', label: 'Manage folders', count: 0 },
        ]}
        action={<button className="btn secondary dc-send" onClick={() => { setOpenId(null); setDraft({ ...BLANK, folderId: folderOf(place) }); }}>New document</button>} />
      <section className="dc-main" aria-live="polite">
        {draft ? (
          <Editor draft={draft} familyId={familyId} folders={folders} members={members} nameOf={nameOf}
            onCancel={() => setDraft(null)} onSaved={(id) => { setDraft(null); setOpenId(id); reload(); }} />
        ) : open ? (
          <DocReader key={open.id} doc={open} me={me.id} nameOf={nameOf} staff onBack={() => setOpenId(null)} onChanged={reload}
            tools={<StaffTools doc={open} folders={folders} nameOf={nameOf} log={log.filter((e) => e.targetId === open.id)}
              onEdit={() => setDraft({ ...open })} onChanged={reload} />} />
        ) : place === 'folders' ? (
          <Folders familyId={familyId} folders={folders} docs={docs} onChanged={reload} />
        ) : (
          <DocList docs={filterDocs(docs, folders, place, q)} folders={folders} place={place} q={q} me={me.id} nameOf={nameOf} staff onOpen={(d) => setOpenId(d.id)} />
        )}
      </section>
    </div>
  );
}

function StaffTools({ doc, folders, nameOf, log, onEdit, onChanged }: {
  doc: Doc; folders: DocFolder[]; nameOf: (id?: string) => string; log: { id: string; at: string; actorName: string; action: keyof typeof ACTION_LABEL }[];
  onEdit: () => void; onChanged: () => void;
}) {
  const [showLog, setShowLog] = useState(false);
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); onChanged(); } catch (x) { setErr((x as Error).message); } };
  return (
    <>
      <label className="dc-move">Folder
        <select value={doc.folderId ?? ''} onChange={(e) => run(() => api.fileDocument(doc.id, e.target.value || null))}>
          <option value="">Not filed</option>
          {folders.filter((f) => !f.parentId).map((f) => [
            <option key={f.id} value={f.id}>{f.name}</option>,
            ...folders.filter((c) => c.parentId === f.id).map((c) => <option key={c.id} value={c.id}>{f.name} › {c.name}</option>),
          ])}
        </select>
      </label>
      {doc.status !== 'submitted' && <button className="btn secondary" onClick={onEdit}>{doc.status === 'draft' ? 'Edit draft' : 'Revise'}</button>}
      {doc.status === 'draft' && <PublishButton to={doc.forUserId ? nameOf(doc.forUserId) : undefined} onPublish={() => run(() => api.publishDocument(doc.id))} />}
      <button className="btn secondary" onClick={() => setShowLog(!showLog)} aria-expanded={showLog}>Access log</button>
      {err && <p className="err" role="alert">{err}</p>}
      {showLog && (
        <div className="hist" style={{ flexBasis: '100%' }}>
          {log.map((e) => <div key={e.id} className="small">{new Date(e.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · <b>{e.actorName}</b> {ACTION_LABEL[e.action]}</div>)}
          {log.length === 0 && <p className="muted small">No activity yet.</p>}
        </div>
      )}
    </>
  );
}

function Editor({ draft, familyId, folders, members, nameOf, onCancel, onSaved }: {
  draft: Draft; familyId: string; folders: DocFolder[]; members: User[]; nameOf: (id?: string) => string; onCancel: () => void; onSaved: (id: string) => void;
}) {
  const [d, setD] = useState<Draft>(draft);
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const published = d.status === 'published';
  const readers = d.forUserId ? (d.sharedWithFamily ? 'the family' : nameOf(d.forUserId)) : 'the family';

  async function save(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (!d.title.trim()) return setErr('Give the document a title.');
    setBusy(true);
    try {
      const saved = await api.saveDocument({ ...d, familyId, folderId: d.folderId ?? null, file: file ? await readFile(file) : d.file } as Draft & { familyId: string });
      onSaved(saved.id);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="dc-upload" onSubmit={save}>
      <h2 className="dc-h">{published ? `Revise “${draft.title}”` : d.id ? 'Edit draft' : 'New document'}</h2>
      {published && <p className="dc-oldnote">Saving keeps version {d.version ?? 1} for anyone who could read it, and tells {readers} the document was updated (never what changed).</p>}
      <label>Title<input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></label>
      <div className="dc-two">
        <label>Type
          <select value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as Doc['kind'] })}>
            {(['snapshot', 'discovery', 'blueprint', 'giving', 'agreement', 'other'] as Doc['kind'][]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </label>
        <label>Folder
          <select value={d.folderId ?? ''} onChange={(e) => setD({ ...d, folderId: e.target.value || undefined })}>
            <option value="">Not filed</option>
            {folders.filter((f) => !f.parentId).map((f) => [
              <option key={f.id} value={f.id}>{f.name}</option>,
              ...folders.filter((c) => c.parentId === f.id).map((c) => <option key={c.id} value={c.id}>{f.name} › {c.name}</option>),
            ])}
          </select>
        </label>
      </div>
      <label>For
        <select value={d.forUserId ?? ''} disabled={published} onChange={(e) => setD({ ...d, forUserId: e.target.value || undefined })}>
          <option value="">The whole family</option>
          {members.filter((m) => m.role === 'family').map((m) => <option key={m.id} value={m.id}>{m.name} only</option>)}
        </select>
      </label>
      {published && <p className="muted small">Who a published document is for cannot change. To write for someone else, start a new document.</p>}
      <label>Content<textarea rows={10} value={d.body} onChange={(e) => setD({ ...d, body: e.target.value })} /></label>
      <label>{d.file ? `Replace the file (now: ${d.file.name})` : 'Attach a file, such as the finished PDF (optional)'}<input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      <p className="err" role="alert">{err}</p>
      <div className="qrow">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : published ? 'Save as a new version' : 'Save draft'}</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
      {!published && <p className="muted small">Drafts stay with you. Publishing shows the document to {d.forUserId ? `${nameOf(d.forUserId)} only` : 'the whole family'}.</p>}
    </form>
  );
}

function Folders({ familyId, folders, docs, onChanged }: { familyId: string; folders: DocFolder[]; docs: Doc[]; onChanged: () => void }) {
  const [name, setName] = useState('');
  const [parent, setParent] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});
  const [err, setErr] = useState('');
  const run = async (f: () => Promise<unknown>) => { setErr(''); try { await f(); onChanged(); return true; } catch (x) { setErr((x as Error).message); return false; } };
  const inside = (f: DocFolder) => docs.filter((d) => d.folderId === f.id).length + folders.filter((c) => c.parentId === f.id).length;
  const row = (f: DocFolder, sub: boolean) => (
    <li key={f.id} className={sub ? 'sub' : ''}>
      <input value={names[f.id] ?? f.name} onChange={(e) => setNames({ ...names, [f.id]: e.target.value })} aria-label={`Rename ${f.name}`} />
      {(names[f.id] ?? f.name) !== f.name && <button className="btn secondary" onClick={() => run(() => api.saveFolder({ id: f.id, familyId, parentId: f.parentId, name: names[f.id] }))}>Rename</button>}
      <span className="muted small">{inside(f) ? `${inside(f)} inside` : 'empty'}</span>
      {inside(f) === 0 && <button className="link danger" onClick={() => run(() => api.deleteFolder(f.id))}>Remove</button>}
    </li>
  );
  return (
    <>
      <h2 className="dc-h">Folders</h2>
      <p className="muted">A family member sees a folder only once it holds a document they may read, so a folder’s name never reaches someone it is not about.</p>
      <ul className="dc-folders">
        {folders.filter((f) => !f.parentId).map((f) => [row(f, false), ...folders.filter((c) => c.parentId === f.id).map((c) => row(c, true))])}
      </ul>
      <form className="dc-newfolder" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.saveFolder({ familyId, parentId: parent || undefined, name }))) { setName(''); setParent(''); } }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New folder name" aria-label="New folder name" maxLength={60} />
        <select value={parent} onChange={(e) => setParent(e.target.value)} aria-label="Inside">
          <option value="">At the top</option>
          {folders.filter((f) => !f.parentId).map((f) => <option key={f.id} value={f.id}>Inside {f.name}</option>)}
        </select>
        <button className="btn">Add folder</button>
      </form>
      <p className="err" role="alert">{err}</p>
    </>
  );
}

/** Two clicks to publish: publishing shows a document to the whole family, or to the one person it is for. */
export function PublishButton({ onPublish, to }: { onPublish: () => void; to?: string }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <span className="qrow">
      <button className="btn" onClick={onPublish}>{to ? `Show to ${to} only` : 'Show to whole family'}</button>
      <button className="link" onClick={() => setArmed(false)}>Cancel</button>
    </span>
  ) : (
    <button className="btn secondary" onClick={() => setArmed(true)}>Publish…</button>
  );
}
