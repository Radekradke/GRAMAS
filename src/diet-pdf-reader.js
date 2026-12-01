import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

export function openDietPdf(bytes) {
  return getDocument({
    data: bytes,
    standardFontDataUrl: location.origin + (import.meta.env.DEV ? '/node_modules/pdfjs-dist/standard_fonts/' : '/pdf-fonts/'),
    isEvalSupported: false,
    useWasm: false,
  });
}

export function pdfPageText(content) {
  return content.items.map((item) => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
}
