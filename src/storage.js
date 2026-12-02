import { defaults } from './data.js';

const legacyKey = 'grama-v1';
const databaseName = 'grama-data';
const channelName = 'grama-state';

export function validState(value) {
  return Boolean(value && typeof value === 'object' && value.days && typeof value.days === 'object'
    && Array.isArray(value.recipes) && value.goal && typeof value.goal === 'object');
}

function readLegacy() {
  try {
    const saved = JSON.parse(localStorage.getItem(legacyKey));
    if (validState(saved)) return saved;
  } catch {}
  return null;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('state');
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  });
}

async function run(mode, action) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('state', mode);
      const request = action(transaction.objectStore('state'));
      transaction.oncomplete = () => resolve(request?.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

let useLegacy = typeof indexedDB === 'undefined';

// Loads the diary and moves data saved by older versions from localStorage into IndexedDB.
export async function loadState() {
  if (useLegacy) return readLegacy() || defaults;
  let stored;
  try {
    stored = await run('readonly', (store) => store.get('current'));
  } catch {
    useLegacy = true;
    return readLegacy() || defaults;
  }
  if (validState(stored)) return stored;
  const legacy = readLegacy();
  if (!legacy) return defaults;
  try {
    await run('readwrite', (store) => store.put(legacy, 'current'));
    try { localStorage.removeItem(legacyKey); } catch {}
  } catch {
    useLegacy = true;
  }
  return legacy;
}

let queue = Promise.resolve();

function broadcast() {
  try {
    const channel = new BroadcastChannel(channelName);
    channel.postMessage('saved');
    channel.close();
  } catch {}
}

// Writes run one after another so an older state never lands after a newer one.
export function saveState(state) {
  const write = queue.then(async () => {
    if (useLegacy) localStorage.setItem(legacyKey, JSON.stringify(state));
    else await run('readwrite', (store) => store.put(state, 'current'));
    broadcast();
  });
  queue = write.catch(() => {});
  return write;
}

export function onExternalChange(listener) {
  let listen;
  try {
    listen = new BroadcastChannel(channelName);
    listen.onmessage = () => listener();
  } catch {}
  const legacy = (event) => { if (event.key === legacyKey) listener(); };
  window.addEventListener('storage', legacy);
  return () => {
    listen?.close();
    window.removeEventListener('storage', legacy);
  };
}

// Sync bookkeeping lives beside the diary, under its own key, so a restore never carries it.
export async function loadSyncMeta() {
  try {
    if (useLegacy) return JSON.parse(localStorage.getItem('grama-sync')) || null;
    return (await run('readonly', (store) => store.get('sync'))) || null;
  } catch {
    return null;
  }
}

export function saveSyncMeta(meta) {
  const write = queue.then(async () => {
    if (useLegacy) localStorage.setItem('grama-sync', JSON.stringify(meta));
    else await run('readwrite', (store) => store.put(meta, 'sync'));
  });
  queue = write.catch(() => {});
  return write;
}
