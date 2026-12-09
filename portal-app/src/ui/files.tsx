import { lazy, Suspense } from 'react';
import { MAX_FILE_BYTES } from '../data/api';
import type { FileRef } from '../data/types';

export function readFile(f: File): Promise<FileRef> {
  return new Promise((resolve, reject) => {
    if (f.size > MAX_FILE_BYTES) return reject(new Error('Files over 2 MB cannot be uploaded in the preview.'));
    const r = new FileReader();
    r.onload = () => resolve({ name: f.name, type: f.type || 'application/octet-stream', size: f.size, data: String(r.result) });
    r.onerror = () => reject(new Error('Could not read that file.'));
    r.readAsDataURL(f);
  });
}

export const fmtSize = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const PdfViewer = lazy(() => import('./docs/PdfViewer'));
const isPdf = (f: FileRef) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/** Shows an attached file: PDFs and images inline, everything else as a download link. */
export function FileView({ file }: { file: FileRef }) {
  if (isPdf(file) && file.data) return <Suspense fallback={<p className="muted small">Opening {file.name}…</p>}><PdfViewer src={file.data} name={file.name} /></Suspense>;
  return (
    <div className="file">
      {file.type.startsWith('image/') && <img src={file.data} alt={file.name} />}
      <a href={file.data} download={file.name}>{file.name}</a> <span className="muted small">{fmtSize(file.size)}</span>
    </div>
  );
}
