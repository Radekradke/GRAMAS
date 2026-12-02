// Packaged foods by barcode: the reader runs on the device and the label data comes from Open Food Facts.

export const barcodeFormats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const wasmPath = '/vision/barcode/zxing_reader.wasm';
const lookupTimeoutMs = 9000;

// GTIN check digit: weights 3 and 1 alternate from the right, ignoring the check digit itself.
export function validBarcode(value) {
  const code = String(value || '').replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(code.length)) return null;
  const digits = [...code].map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check ? code : null;
}

// UPC-A and EAN-13 with a leading zero are the same product; Open Food Facts files them as 13 digits.
export function lookupCode(code) {
  return code.length === 12 ? '0' + code : code;
}

const round = (value, digits = 1) => Math.round(value * 10 ** digits) / 10 ** digits;

function per100(nutriments, key) {
  const value = Number(nutriments?.[key + '_100g']);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function cleanText(value, limit) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
}

// Turns an Open Food Facts product into the food shape the diary uses (values per 100 g or 100 mL).
export function productToFood(product, code) {
  const nutriments = product.nutriments || {};
  let kcal = per100(nutriments, 'energy-kcal');
  if (kcal === null) {
    const kilojoules = per100(nutriments, 'energy-kj') ?? per100(nutriments, 'energy');
    if (kilojoules !== null) kcal = kilojoules / 4.184;
  }
  const sodiumGrams = per100(nutriments, 'sodium') ?? (per100(nutriments, 'salt') !== null ? per100(nutriments, 'salt') / 2.5 : null);
  const title = cleanText(product.product_name_pt || product.product_name || product.generic_name_pt || product.generic_name, 70);
  const brand = cleanText(String(product.brands || '').split(',')[0], 30);
  const name = title ? (brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title}, ${brand}` : title) : '';
  const values = {
    kcal: kcal === null ? '' : Math.round(kcal),
    protein: per100(nutriments, 'proteins') === null ? '' : round(per100(nutriments, 'proteins')),
    carbs: per100(nutriments, 'carbohydrates') === null ? '' : round(per100(nutriments, 'carbohydrates')),
    fat: per100(nutriments, 'fat') === null ? '' : round(per100(nutriments, 'fat')),
  };
  const food = { id: 'off:' + code, barcode: code, source: 'OFF', name, ...values };
  const fiber = per100(nutriments, 'fiber');
  if (fiber !== null) food.fiber = round(fiber);
  if (sodiumGrams !== null) food.sodium = Math.round(sodiumGrams * 1000);
  const serving = Number(product.serving_quantity);
  const servingLabel = cleanText(product.serving_size, 40);
  food.measures = Number.isFinite(serving) && serving > 0 && serving <= 5000
    ? [{ label: servingLabel ? `Porção do rótulo (${servingLabel})` : 'Porção do rótulo', grams: round(serving) }] : [];
  return food;
}

// Resolves to a food, to null when the product is unknown, and rejects when the service cannot be reached.
export async function fetchProduct(code, fetcher = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), lookupTimeoutMs);
  const fields = 'code,product_name,product_name_pt,generic_name,generic_name_pt,brands,serving_size,serving_quantity,nutriments';
  try {
    const response = await fetcher(`https://world.openfoodfacts.org/api/v2/product/${lookupCode(code)}.json?fields=${fields}&lc=pt`, { signal: controller.signal });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('lookup-failed');
    const body = await response.json();
    if (body.status !== 1 || !body.product) return null;
    const food = productToFood(body.product, code);
    return food.name || food.kcal !== '' ? food : null;
  } finally {
    clearTimeout(timer);
  }
}

let detectorPromise = null;

// Uses the browser's own detector where it exists (Android, Chrome) and the bundled ZXing reader elsewhere (iPhone).
export function barcodeDetector() {
  detectorPromise ||= (async () => {
    const Native = globalThis.BarcodeDetector;
    if (Native) {
      try {
        const supported = await Native.getSupportedFormats();
        const formats = barcodeFormats.filter((format) => supported.includes(format));
        if (formats.length) return new Native({ formats });
      } catch {}
    }
    const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill');
    prepareZXingModule({
      overrides: { locateFile: (path, prefix) => path.endsWith('.wasm') ? wasmPath : prefix + path },
      fireImmediately: true,
    });
    return new BarcodeDetector({ formats: barcodeFormats });
  })().catch((error) => {
    detectorPromise = null;
    throw error;
  });
  return detectorPromise;
}

export async function readBarcode(detector, source) {
  const found = await detector.detect(source);
  for (const item of found) {
    const code = validBarcode(item.rawValue);
    if (code) return code;
  }
  return null;
}
