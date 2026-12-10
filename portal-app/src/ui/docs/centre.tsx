import { Link } from 'react-router-dom';
import RateIt from '../RateIt';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from '../../data';
import type { Doc, DocFolder, DocVersion, Stage } from '../../data/types';
import { STAGES } from '../../content';
import { fmtDate } from '../hooks';
import { FileView } from '../files';

/** Where the document centre is looking: a folder id, or one of the fixed places. */
export type Place = 'all' | 'uploads' | 'other' | 'next' | 'send' | string;

export const KIND_LABEL: Record<Doc['kind'], string> = {
  snapshot: 'Legacy Snapshot', discovery: 'Discovery', blueprint: 'Blueprint', agreement: 'Agreement',
  giving: 'Giving', submission: 'Upload', other: 'Document',
};

/** The documents each family receives on the journey, and when. */
const PLANNED: { kind: Doc['kind']; title: string; stage: Stage; when: string }[] = [
  { kind: 'snapshot', title: 'Your Legacy Snapshot', stage: 'snapshot', when: 'After your Snapshot questions' },
  { kind: 'discovery', title: 'Your Discovery Report', stage: 'discovery', when: 'Written for each of you after your Discovery conversations' },
  { kind: 'blueprint', title: 'Your Family Blueprint', stage: 'blueprint', when: 'Within two weeks of Cornerstone' },
  { kind: 'giving', title: 'Your Giving Strategy', stage: 'blueprint', when: 'When your family’s giving plan is agreed' },
];

/** The planned documents not yet published, in journey order. */
export function comingNext(_stage: Stage, docs: Doc[]) {
  const order = (s: Stage) => STAGES.findIndex((x) => x.id === s);
  return PLANNED.filter((p) => !docs.some((d) => d.kind === p.kind && d.status === 'published')).sort((a, b) => order(a.stage) - order(b.stage));
}

/** The folder list down the side: search, every folder with its subfolders, and fixed places. */
export function FolderNav({ folders, docs, place, onPlace, q, onQ, extra = [], action, manage }: {
  folders: DocFolder[]; docs: Doc[]; place: Place; onPlace: (p: Place) => void; q: string; onQ: (q: string) => void;
  extra?: { id: Place; label: string; count: number }[]; action?: ReactNode; manage?: (f: DocFolder) => ReactNode;
}) {
  const count = (fid: string) => docs.filter((d) => d.folderId === fid || folders.some((c) => c.parentId === fid && c.id === d.folderId)).length;
  const unfiled = docs.filter((d) => !d.folderId && d.status !== 'submitted').length;
  const item = (id: Place, label: string, n: number, sub = false, f?: DocFolder) => (
    <li key={id} className={sub ? 'sub' : ''}>
      <button className={place === id && !q ? 'on' : ''} aria-current={place === id && !q ? 'true' : undefined} onClick={() => { onQ(''); onPlace(id); }}>
        <span>{label}</span><span className="n">{n || ''}</span>
      </button>
      {f && manage?.(f)}
    </li>
  );
  return (
    <nav className="dc-nav" aria-label="Folders">
      <input className="dc-search" type="search" placeholder="Search documents" value={q} onChange={(e) => onQ(e.target.value)} aria-label="Search documents" />
      <ul>
        {item('all', 'All documents', docs.length)}
        {folders.filter((f) => !f.parentId).map((f) => (
          [item(f.id, f.name, count(f.id), false, f), ...folders.filter((c) => c.parentId === f.id).map((c) => item(c.id, c.name, count(c.id), true, c))]
        ))}
        {unfiled > 0 && item('other', 'Other documents', unfiled)}
      </ul>
      {extra.length > 0 && <ul className="dc-extra">{extra.map((x) => item(x.id, x.label, x.count))}</ul>}
      {action}
    </nav>
  );
}

export function filterDocs(docs: Doc[], folders: DocFolder[], place: Place, q: string): Doc[] {
  const term = q.trim().toLowerCase();
  let out = docs;
  if (term) out = docs.filter((d) => `${d.title} ${d.body} ${d.file?.name ?? ''}`.toLowerCase().includes(term));
  else if (place === 'uploads') out = docs.filter((d) => d.status === 'submitted');
  else if (place === 'other') out = docs.filter((d) => !d.folderId && d.status !== 'submitted');
  else if (place !== 'all') {
    const inside = new Set([place, ...folders.filter((f) => f.parentId === place).map((f) => f.id)]);
    out = docs.filter((d) => d.folderId && inside.has(d.folderId));
  }
  return [...out].sort((a, b) => (b.updatedAt ?? b.publishedAt ?? b.createdAt).localeCompare(a.updatedAt ?? a.publishedAt ?? a.createdAt));
}

export function DocList({ docs, folders, place, q, me, nameOf, onOpen, staff }: {
  docs: Doc[]; folders: DocFolder[]; place: Place; q: string; me: string; nameOf: (id?: string) => string; onOpen: (d: Doc) => void; staff?: boolean;
}) {
  const title = q.trim() ? `Results for “${q.trim()}”` : place === 'all' ? 'All documents' : place === 'uploads' ? (staff ? 'Sent by the family' : 'Sent to your advisor')
    : place === 'other' ? 'Other documents' : folders.find((f) => f.id === place)?.name ?? 'Documents';
  return (
    <>
      <h2 className="dc-h">{title}</h2>
      {docs.length === 0 && <p className="muted">{q.trim() ? 'Nothing matches that.' : 'Nothing here yet.'}</p>}
      <ul className="dc-list">
        {docs.map((d) => (
          <li key={d.id}>
            <button className="dc-row" onClick={() => onOpen(d)}>
              <span className="dc-icon" aria-hidden="true">{d.file && /pdf/i.test(d.file.type + d.file.name) ? 'PDF' : d.file ? 'FILE' : 'DOC'}</span>
              <span className="dc-what">
                <b>{d.title}</b>
                <span className="muted small">
                  {d.status === 'submitted' ? `${d.authorId === me ? 'You sent this' : `${nameOf(d.authorId)} sent this`} · ${fmtDate(d.createdAt)}` : `${KIND_LABEL[d.kind]} · ${fmtDate(d.updatedAt ?? d.publishedAt ?? d.createdAt)}`}
                  {(d.version ?? 1) > 1 ? ` · version ${d.version}` : ''}
                  {d.forUserId ? (staff ? ` · for ${nameOf(d.forUserId)}${d.sharedWithFamily ? ', shared with the family' : ' only'}` : d.forUserId === me ? (d.sharedWithFamily ? ' · for you, shared with your family' : ' · for you only') : ` · ${nameOf(d.forUserId)} shared this`) : ''}
                  {staff && d.status === 'draft' ? ' · draft, not visible to the family' : ''}
                  {staff && d.status === 'submitted' ? (d.audience === 'family' ? ' · shared with the family' : ' · private to you') : ''}
                </span>
              </span>
              <span className="dc-go" aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** One document, read in full: its text, its file inline, and every earlier version. */
export function DocReader({ doc, me, nameOf, onBack, onChanged, staff, tools }: {
  doc: Doc; me: string; nameOf: (id?: string) => string; onBack: () => void; onChanged: () => void; staff?: boolean; tools?: ReactNode;
}) {
  const [versions, setVersions] = useState<DocVersion[] | null>(null);
  const [old, setOld] = useState<DocVersion | null>(null);
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState('');
  const top = useRef<HTMLElement>(null);
  useEffect(() => { if (window.innerWidth < 860) top.current?.scrollIntoView({ block: 'start' }); }, [doc.id]);
  useEffect(() => {
    api.recordDocumentView(doc.id).catch(() => {});
    api.documentHistory(doc.id).then(setVersions, () => setVersions([]));
  }, [doc.id, doc.version]);

  async function share(on: boolean) {
    setErr('');
    try { await api.shareMyDocument(doc.id, on); setAsking(false); onChanged(); } catch (x) { setErr((x as Error).message); }
  }
  const shown = old ?? doc;
  return (
    <article className="dc-doc" ref={top}>
      <button className="link dc-back" onClick={onBack}>‹ Back to the list</button>
      <p className="lbl">{doc.status === 'submitted' ? 'Upload' : KIND_LABEL[doc.kind]}</p>
      <h2 className="dc-title">{shown.title}</h2>
      <p className="muted small">
        {doc.status === 'submitted' ? `Sent by ${doc.authorId === me ? 'you' : nameOf(doc.authorId)} on ${fmtDate(doc.createdAt)}`
          : old ? `Version ${old.version} · replaced ${fmtDate(old.replacedAt)}`
          : `Version ${doc.version ?? 1} · ${doc.updatedAt ? `updated ${fmtDate(doc.updatedAt)}` : `published ${fmtDate(doc.publishedAt)}`}`}
        {doc.forUserId && (doc.forUserId === me ? (doc.sharedWithFamily ? ' · written for you; you shared it with your family' : ' · written for you; only you and your advisor see it')
          : staff ? ` · for ${nameOf(doc.forUserId)}${doc.sharedWithFamily ? ', who shared it with the family' : ' only'}` : ` · ${nameOf(doc.forUserId)} shared this with the family`)}
      </p>
      {old && <p className="dc-oldnote">You are reading an earlier version. <button className="link" onClick={() => setOld(null)}>Back to the current version</button></p>}
      {(tools || (doc.forUserId === me && doc.status === 'published' && !old)) && (
        <div className="dc-tools">
          {doc.forUserId === me && doc.status === 'published' && !old && !asking && (
            <button className="btn secondary" onClick={() => setAsking(true)}>{doc.sharedWithFamily ? 'Stop sharing' : 'Share with my family'}</button>
          )}
          {tools}
        </div>
      )}
      {asking && (
        <div className="confirm-share">
          <p>{doc.sharedWithFamily ? 'Your family will no longer see this document. Your advisor still will.'
            : 'Everyone in your family on the portal will be able to read this document. They will be told you shared it. You can stop sharing at any time.'}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => share(!doc.sharedWithFamily)}>{doc.sharedWithFamily ? 'Stop sharing' : 'Share with my family'}</button>
            <button className="btn secondary" onClick={() => setAsking(false)}>Cancel</button>
          </div>
        </div>
      )}
      <p className="err" role="alert">{err}</p>
      {shown.body && !old && <p className="small" style={{ margin: 0 }}><Link to={`/print/document/${doc.familyId}/${doc.id}`}>Print or save as PDF</Link></p>}
      {shown.body && <div className="doc">{shown.body}</div>}
      {shown.file && <FileView file={shown.file} />}
      {!staff && !old && doc.status === 'published' && doc.audience === 'family' && doc.kind !== 'submission' && (
        <RateIt kind="document" target={doc.id} title={doc.title} question="How useful was this document?" />
      )}
      {versions && versions.length > 0 && (
        <section className="dc-versions">
          <p className="lbl">Earlier versions</p>
          <ul>
            {versions.map((v) => (
              <li key={v.id}>
                <span>Version {v.version}{v.title !== doc.title ? `: ${v.title}` : ''} <span className="muted small">· replaced {fmtDate(v.replacedAt)}</span></span>
                <button className="link" onClick={() => { setOld(old?.id === v.id ? null : v); window.scrollTo({ top: 0 }); }}>{old?.id === v.id ? 'Reading' : 'Read'}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
