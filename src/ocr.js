import { createWorker, OEM } from 'tesseract.js';

const assetRoot = '/vision/scale';

export async function loadOcrReader(language, pageMode, signal) {
  const workerPath = assetRoot + '/worker.min.js';
  const corePath = assetRoot + '/tesseract-core-lstm.wasm.js';
  if (!navigator.onLine) {
    const assets = [workerPath, corePath, assetRoot + '/' + language + '.traineddata.gz'];
    const available = await Promise.all(assets.map((asset) => caches.match(asset)));
    if (available.some((asset) => !asset)) throw new Error('ocr-model-offline');
  }

  signal?.throwIfAborted();
  let rejectSetup;
  const setupFailure = new Promise((_, reject) => { rejectSetup = reject; });
  const opening = createWorker(language, OEM.LSTM_ONLY, {
    workerPath,
    langPath: assetRoot,
    corePath,
    cacheMethod: 'none',
    workerBlobURL: false,
    errorHandler: (error) => rejectSetup(new Error(String(error))),
  });
  const worker = await Promise.race([opening, setupFailure]);
  try {
    signal?.throwIfAborted();
    await worker.setParameters({ tessedit_pageseg_mode: pageMode });
    return worker;
  } catch (error) {
    await worker.terminate();
    throw error;
  }
}

export async function prepareOcrPhoto(file, maxSide = 1400) {
  const bitmap = await createImageBitmap(file);
  try {
    const factor = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}
