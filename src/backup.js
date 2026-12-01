import { dietLimits } from './diet.js';

export const backupFormat = 'grama-backup';
export const backupVersion = 1;
const dietTypes = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const maxBackupBytes = 80 * 1024 * 1024;

export function encodeBytes(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

export function decodeBytes(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

export function createBackup({ state, diet, theme }, now = new Date()) {
  const plan = diet ? { ...diet, files: (diet.files || []).map((file) => ({ ...file, bytes: encodeBytes(file.bytes) })) } : null;
  return JSON.stringify({ format: backupFormat, version: backupVersion, exportedAt: now.toISOString(), theme: theme === 'dark' ? 'dark' : 'light', state, diet: plan });
}

export function backupFileName(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  return `grama-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function validState(state) {
  return isObject(state) && isObject(state.days) && Array.isArray(state.recipes) && isObject(state.goal)
    && Object.values(state.days).every((day) => isObject(day) && (day.entries === undefined || Array.isArray(day.entries)));
}

function readDiet(diet) {
  if (diet === null || diet === undefined) return null;
  if (!isObject(diet) || !Array.isArray(diet.files) || diet.files.length > dietLimits.files) throw new Error('backup-invalid');
  let total = 0;
  const files = diet.files.map((file) => {
    if (!isObject(file) || typeof file.bytes !== 'string' || !dietTypes.has(file.type) || typeof file.name !== 'string') throw new Error('backup-invalid');
    const bytes = decodeBytes(file.bytes);
    total += bytes.byteLength;
    return { ...file, bytes };
  });
  if (total > dietLimits.totalBytes) throw new Error('backup-invalid');
  if (diet.menu !== undefined && !Array.isArray(diet.menu)) throw new Error('backup-invalid');
  return { ...diet, files };
}

export function parseBackup(text) {
  if (typeof text !== 'string' || text.length > maxBackupBytes) throw new Error('backup-invalid');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('backup-invalid');
  }
  if (!isObject(data) || data.format !== backupFormat) throw new Error('backup-invalid');
  if (typeof data.version !== 'number' || data.version > backupVersion) throw new Error('backup-newer');
  if (!validState(data.state)) throw new Error('backup-invalid');
  let diet;
  try {
    diet = readDiet(data.diet);
  } catch {
    throw new Error('backup-invalid');
  }
  const exportedAt = new Date(data.exportedAt);
  return {
    state: data.state,
    diet,
    theme: data.theme === 'dark' ? 'dark' : 'light',
    exportedAt: Number.isNaN(exportedAt.getTime()) ? null : exportedAt,
  };
}

export function backupSummary(state) {
  const days = Object.values(state.days).filter((day) => day.entries?.length || day.water || day.workouts?.length).length;
  return { days, recipes: state.recipes.length };
}
