// The LiteRT WASM loader calls importScripts, so load the application worker inside a classic worker.
self.onmessage = async ({ data: { bitmap, moduleUrl } }) => {
  try {
    await import(moduleUrl);
    await self.onmessage({ data: { bitmap } });
  } catch (error) {
    bitmap.close();
    console.warn('Grama Vision:', error);
    self.postMessage({ failed: true });
  }
};
