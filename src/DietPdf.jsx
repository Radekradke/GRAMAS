import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { openDietPdf, pdfPageText } from './diet-pdf-reader.js';

export default function DietPdf({ blob }) {
  const [document, setDocument] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [status, setStatus] = useState('loading');
  const [text, setText] = useState('');
  const canvas = useRef(null);

  useEffect(() => {
    let closed = false;
    let loading;
    async function open() {
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (closed) return;
        loading = openDietPdf(bytes);
        const pdf = await loading.promise;
        if (!closed) setDocument(pdf);
      } catch {
        if (!closed) setStatus('error');
      }
    }
    open();
    return () => {
      closed = true;
      loading?.destroy().catch(() => {});
    };
  }, [blob]);

  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    let renderTask;
    async function render() {
      try {
        const page = await document.getPage(pageNumber);
        if (cancelled) return;
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2, 1400 / original.width, 2400 / original.height) });
        const surface = canvas.current;
        surface.width = Math.ceil(viewport.width);
        surface.height = Math.ceil(viewport.height);
        renderTask = page.render({ canvas: surface, viewport });
        await renderTask.promise;
        if (cancelled) return;
        setStatus('ready');
        page.getTextContent().then((content) => {
          if (!cancelled) setText(pdfPageText(content));
        }).catch(() => {});
      } catch {
        if (!cancelled) setStatus('error');
      }
    }
    render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [document, pageNumber]);

  function changePage(step) {
    setStatus('loading');
    setText('');
    setPageNumber((page) => page + step);
  }

  return <div className="diet-pdf">
    {document?.numPages > 1 && <div className="diet-pdf-nav">
      <button className="icon-button" type="button" aria-label="Página anterior" disabled={pageNumber === 1 || status === 'loading'} onClick={() => changePage(-1)}><ChevronLeft size={22} aria-hidden="true"/></button>
      <p role="status">Página {pageNumber} de {document.numPages}</p>
      <button className="icon-button" type="button" aria-label="Próxima página" disabled={pageNumber === document.numPages || status === 'loading'} onClick={() => changePage(1)}><ChevronRight size={22} aria-hidden="true"/></button>
    </div>}
    {status === 'loading' && <p className="feedback loading" role="status">Preparando página…</p>}
    {status === 'error' && <p className="feedback" role="alert">A prévia deste PDF não abriu. Use Baixar arquivo para abrir a versão original.</p>}
    <canvas ref={canvas} role="img" aria-label={'Prévia da página ' + pageNumber} hidden={status !== 'ready'}/>
    {status === 'ready' && text && <details className="diet-pdf-text"><summary><ChevronDown size={17} aria-hidden="true"/> Texto da página</summary><p>{text}</p></details>}
  </div>;
}
