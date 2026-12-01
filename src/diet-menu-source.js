import { extractDietOptions } from './diet-menu.js';

function throwIfCancelled(signal) {
  signal.throwIfAborted();
}

async function extractPdf(attachment, signal) {
  const { openDietPdf, pdfPageText } = await import('./diet-pdf-reader.js');
  throwIfCancelled(signal);
  const loading = openDietPdf(new Uint8Array(attachment.bytes.slice(0)));
  const stop = () => { loading.destroy().catch(() => {}); };
  signal.addEventListener('abort', stop, { once: true });
  try {
    const document = await loading.promise;
    const pages = [];
    for (let index = 1; index <= document.numPages; index++) {
      throwIfCancelled(signal);
      const page = await document.getPage(index);
      const text = pdfPageText(await page.getTextContent());
      if (text) pages.push(text);
      page.cleanup();
    }
    return pages.join('\n');
  } finally {
    signal.removeEventListener('abort', stop);
    await loading.destroy().catch(() => {});
  }
}

export async function readMenuSource(plan, signal, onProgress) {
  const texts = [plan.text || ''];
  let missed = 0;
  let missingOcr = false;
  let worker;
  const stop = () => { worker?.terminate(); };
  const cancelled = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  cancelled.catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  try {
    for (const attachment of plan.files) {
      throwIfCancelled(signal);
      onProgress('Lendo ' + attachment.name + '…');
      try {
        let text;
        if (attachment.type === 'application/pdf') {
          text = await Promise.race([extractPdf(attachment, signal), cancelled]);
        } else {
          const { loadOcrReader, prepareOcrPhoto } = await import('./ocr.js');
          if (!worker) {
            const opening = loadOcrReader('por', '3', signal).then((reader) => {
              if (signal.aborted) reader.terminate();
              return reader;
            });
            worker = await Promise.race([opening, cancelled]);
          }
          const canvas = await prepareOcrPhoto(new Blob([attachment.bytes], { type: attachment.type }), 2000);
          throwIfCancelled(signal);
          const { data } = await Promise.race([worker.recognize(canvas), cancelled]);
          text = data.text.trim();
        }
        if (text) texts.push(text);
        else missed++;
      } catch (error) {
        throwIfCancelled(signal);
        if (error?.message === 'ocr-model-offline') missingOcr = true;
        missed++;
      }
    }
    return { options: extractDietOptions(texts.filter(Boolean).join('\nOrientações:\n')), missed, missingOcr };
  } finally {
    signal.removeEventListener('abort', stop);
    if (!signal.aborted) stop();
  }
}
