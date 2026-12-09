import { useEffect, useRef, useState } from 'react';

/**
 * Shows a PDF inside the page, every page, the same on every device (the browser's own viewer shows
 * only the first page on iPhone and iPad). pdf.js loads only when a PDF is first opened.
 * Script evaluation inside PDFs is switched off.
 */
export default function PdfViewer({ src, name }: { src: string; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [err, setErr] = useState('');
  const doc = useRef<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = worker;
        const source = src.startsWith('data:') ? { data: dataToBytes(src) } : { url: src };
        const d = await pdfjs.getDocument({ ...source, isEvalSupported: false, enableXfa: false }).promise;
        if (!live) return void d.destroy();
        doc.current = d;
        setPages(d.numPages);
      } catch {
        if (live) setErr('This PDF could not be shown here. Download it to read it.');
      }
    })();
    return () => { live = false; doc.current?.destroy(); doc.current = null; };
  }, [src]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="pdfv">
      <div className="pdfv-bar">
        <span className="pdfv-name">{name}</span>
        <span className="muted small">{pages ? `${pages} page${pages === 1 ? '' : 's'}` : err ? '' : 'Opening…'}</span>
        <span className="pdfv-tools">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))} aria-label="Smaller" disabled={zoom <= 0.5}>−</button>
          <button type="button" onClick={() => setZoom(1)} aria-label="Fit to width">{Math.round(zoom * 100)}%</button>
          <button type="button" onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))} aria-label="Larger" disabled={zoom >= 3}>+</button>
          <a href={src} download={name}>Download</a>
        </span>
      </div>
      <div className="pdfv-pages" ref={box}>
        {err && <p className="muted">{err}</p>}
        {width > 0 && doc.current && Array.from({ length: pages }, (_, i) => (
          <Page key={`${i}-${src}`} doc={doc.current!} n={i + 1} width={Math.round((width - 34) * zoom)} />
        ))}
      </div>
    </div>
  );
}

/** One page, drawn only when it scrolls near view, sharp on high-density screens. */
function Page({ doc, n, width }: { doc: import('pdfjs-dist').PDFDocumentProxy; n: number; width: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(n <= 2);
  const [ratio, setRatio] = useState(1.414);

  useEffect(() => {
    if (near || !canvas.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: '600px' });
    io.observe(canvas.current);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return;
    let task: { cancel: () => void } | null = null;
    let live = true;
    (async () => {
      const page = await doc.getPage(n);
      if (!live || !canvas.current) return;
      const base = page.getViewport({ scale: 1 });
      setRatio(base.height / base.width);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale: (width / base.width) * dpr });
      const c = canvas.current;
      c.width = Math.floor(vp.width);
      c.height = Math.floor(vp.height);
      const t = page.render({ canvasContext: c.getContext('2d')!, viewport: vp });
      task = t;
      await t.promise.catch(() => {});
    })();
    return () => { live = false; task?.cancel(); };
  }, [doc, n, width, near]);

  return <canvas ref={canvas} className="pdfv-page" style={{ width, height: Math.round(width * ratio) }} aria-label={`Page ${n}`} />;
}

function dataToBytes(dataUrl: string): Uint8Array {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
