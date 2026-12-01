export const dietLimits = { files: 8, totalBytes: 30 * 1024 * 1024, text: 50000 };
export const acceptedDietFiles = '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp';

export function parseDietLink(input) {
  const value = input.trim();
  if (!/^https:\/\//i.test(value) || value.length > 4096 || /[\s\u0000-\u001f]/u.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return null;
}

export async function dietFileType(file) {
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const startsWith = (bytes) => bytes.every((byte, index) => header[index] === byte);
  if (startsWith([37, 80, 68, 70, 45])) return 'application/pdf';
  if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) return 'image/png';
  if (startsWith([255, 216, 255])) return 'image/jpeg';
  if (startsWith([82, 73, 70, 70]) && header[8] === 87 && header[9] === 69 && header[10] === 66 && header[11] === 80) return 'image/webp';
  return null;
}

export function dietFileName(name, type) {
  const extensions = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  const extension = extensions[type];
  const safe = name.replace(/[\u0000-\u001f\u007f/\\]/g, '').trim();
  const stem = safe.replace(/\.[^.]+$/, '').slice(0, 100).trim() || 'Anexo';
  return stem + '.' + extension;
}

export function readableFileSize(bytes) {
  const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  return bytes < 1048576 ? format.format(bytes / 1024) + ' KB' : format.format(bytes / 1048576) + ' MB';
}

function openDietDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('grama-diet', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('plans');
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
}

async function readDietRecord(key) {
  const database = await openDietDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('plans', 'readonly');
      const request = transaction.objectStore('plans').get(key);
      transaction.oncomplete = () => resolve(request.result || null);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const readDiet = () => readDietRecord('current');
export const readDietMenu = () => readDietRecord('meal-options');

export async function restoreDiet(plan) {
  const database = await openDietDatabase();
  const saved = plan ? { ...plan, revision: crypto.randomUUID(), updatedAt: Date.now() } : null;
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('plans', 'readwrite');
      const plans = transaction.objectStore('plans');
      if (saved) plans.put(saved, 'current');
      else plans.delete('current');
      if (saved?.menu?.length) plans.put(saved.menu, 'meal-options');
      else plans.delete('meal-options');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function writeDiet(draft, expectedRevision) {
  const database = await openDietDatabase();
  const saved = draft ? { ...draft, revision: crypto.randomUUID(), updatedAt: Date.now() } : null;
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('plans', 'readwrite');
      const plans = transaction.objectStore('plans');
      const existing = plans.get('current');
      let conflict = false;
      existing.onsuccess = () => {
        if ((existing.result?.revision ?? null) !== expectedRevision) {
          conflict = true;
          transaction.abort();
          return;
        }
        if (saved) plans.put(saved, 'current');
        else plans.delete('current');
        if (saved?.menu?.length) plans.put(saved.menu, 'meal-options');
        else plans.delete('meal-options');
      };
      transaction.oncomplete = () => resolve(saved);
      transaction.onabort = () => {
        if (conflict) reject(new Error('diet-conflict'));
        else reject(transaction.error);
      };
    });
  } finally {
    database.close();
  }
}
