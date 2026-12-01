import { loadAndCompile, loadLiteRt, Tensor } from '@litertjs/core';
import classifierLabels from './vision-labels.txt?raw';

const edge = 224;
const labels = classifierLabels.trim().split(/\r?\n/);

function pixels(bitmap) {
  const canvas = new OffscreenCanvas(edge, edge);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, edge, edge);
  const rgba = context.getImageData(0, 0, edge, edge).data;
  const rgb = new Uint8Array(edge * edge * 3);
  for (let index = 0, target = 0; index < rgba.length; index += 4) {
    rgb[target++] = rgba[index];
    rgb[target++] = rgba[index + 1];
    rgb[target++] = rgba[index + 2];
  }
  return rgb;
}

self.onmessage = async ({ data: { bitmap } }) => {
  let model;
  let input;
  let outputs = [];
  try {
    // This CPU runtime uses neither WebGL nor WebGPU. The image stays in the worker.
    self.Module = { locateFile: (name) => new URL('/vision/' + name, self.location.origin).href };
    await loadLiteRt(new URL('/vision/litert_wasm_compat_internal.js', self.location.origin).href);
    model = await loadAndCompile(new URL('/vision/efficientnet.tflite', self.location.origin), { accelerator: 'wasm' });
    self.postMessage({ status: 'classifying' });
    input = new Tensor(pixels(bitmap), [1, edge, edge, 3]);
    outputs = await model.run(input);
    const confidence = outputs[0].toTypedArray();
    const categories = labels.map((categoryName, index) => ({ categoryName, score: confidence[index] / 256 }))
      .filter(({ score }) => score >= 0.2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    self.postMessage({ categories });
  } catch (error) {
    console.warn('Grama Vision:', error);
    self.postMessage({ failed: true });
  } finally {
    bitmap.close();
    for (const output of outputs) output.delete();
    input?.delete();
    model?.delete();
  }
};
