export function parseGrams(input) {
  const value = String(input).trim();
  if (!/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(value)) return null;
  const grams = Number(value.replace(',', '.'));
  return grams >= 0.1 && grams <= 100000 ? grams : null;
}

export function gramText(grams) {
  return grams == null ? '' : String(grams).replace('.', ',');
}

export function parseScaleReading(text, confidence) {
  if (!Number.isFinite(confidence) || confidence < 65) return null;
  const reading = text.toLowerCase().trim();
  const match = /^(\d{1,6}(?:[.,]\d{1,2})?)(?:[ \t]*g)?$/.exec(reading);
  return match ? parseGrams(match[1]) : null;
}
