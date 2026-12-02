// Local-first sync. The device keeps the full diary; the cloud keeps one row per record.
// A record is a day of the diary ("day:2026-12-02") or a shared setting ("meta:goal").
// Conflicts resolve per record: the most recent change wins.

const metaKeys = ['recipes', 'goal', 'profile', 'activitySettings', 'products'];
const dayPrefix = 'day:';
const metaPrefix = 'meta:';
// Rows written at the same moment can commit out of order, so each pull re-reads a short overlap.
const pullOverlapMs = 2 * 60 * 1000;
// Marks local records that existed before the first sign-in: they merge instead of losing to the cloud.
export const unsynced = 1;

export function recordsOf(state) {
  const records = new Map();
  for (const [key, day] of Object.entries(state.days || {})) records.set(dayPrefix + key, day);
  for (const key of metaKeys) if (state[key] !== undefined) records.set(metaPrefix + key, state[key]);
  return records;
}

const same = (first, second) => JSON.stringify(first) === JSON.stringify(second);

export function changedRecords(previous, next) {
  const before = recordsOf(previous);
  const after = recordsOf(next);
  const ids = new Set([...before.keys(), ...after.keys()]);
  return [...ids].filter((id) => !same(before.get(id), after.get(id)));
}

function byKey(items = [], key) {
  return new Map(items.map((item) => [item[key], item]));
}

// Joins two versions of the same day, used only when a device links its existing diary to an account.
export function mergeDays(local = {}, remote = {}) {
  // Entries saved by early versions have no id; their content stands in for one.
  const keyOf = (entry) => entry.entryId || JSON.stringify(entry);
  const entries = new Map((remote.entries || []).map((entry) => [keyOf(entry), entry]));
  for (const entry of local.entries || []) {
    const other = entries.get(keyOf(entry));
    if (!other || (entry.updatedAt || 0) > (other.updatedAt || 0)) entries.set(keyOf(entry), entry);
  }
  const workouts = byKey(remote.workouts, 'id');
  for (const workout of local.workouts || []) if (!workouts.has(workout.id)) workouts.set(workout.id, workout);
  const merged = { ...remote, ...local, entries: [...entries.values()], water: Math.max(local.water || 0, remote.water || 0) };
  if (local.workouts || remote.workouts) merged.workouts = [...workouts.values()];
  return merged;
}

// Recipes from both sides are kept; the cloud copy wins when the same recipe exists on both.
export function mergeFirstLink(id, local, remote) {
  if (id.startsWith(dayPrefix)) return mergeDays(local, remote);
  if (id === metaPrefix + 'recipes') {
    const recipes = byKey(local, 'id');
    for (const recipe of remote) recipes.set(recipe.id, recipe);
    return [...recipes.values()];
  }
  // Packaged products are keyed by barcode; both sides are kept and the cloud copy wins on the same code.
  if (id === metaPrefix + 'products') return { ...local, ...remote };
  return remote;
}

export function applyRecord(state, id, data) {
  if (id.startsWith(dayPrefix)) {
    const key = id.slice(dayPrefix.length);
    const days = { ...state.days };
    if (data === null || data === undefined) delete days[key];
    else days[key] = data;
    return { ...state, days };
  }
  const key = id.slice(metaPrefix.length);
  if (!metaKeys.includes(key) || data === null || data === undefined) return state;
  return { ...state, [key]: data };
}

export function emptyMeta(userId = null) {
  return { userId, stamps: {}, dirty: [], cursor: null, lastSync: null };
}

export function createSync({ remote, loadMeta, saveMeta, getState, applyState, now = Date.now, onStatus = () => {} }) {
  let meta = null;
  let running = null;
  let again = false;
  let timer = null;

  async function ready(userId) {
    if (!meta) meta = (await loadMeta()) || emptyMeta();
    if (meta.userId !== userId) {
      // A new account on this device: everything already here is offered to the cloud and merged with it.
      meta = emptyMeta(userId);
      for (const id of recordsOf(getState()).keys()) meta.stamps[id] = unsynced;
      meta.dirty = Object.keys(meta.stamps);
      await saveMeta(meta);
    }
    return meta;
  }

  async function pull() {
    const since = meta.cursor && new Date(Date.parse(meta.cursor) - pullOverlapMs).toISOString();
    const rows = await remote.pull(since);
    let state = getState();
    let changed = false;
    for (const row of rows) {
      const local = meta.stamps[row.id] || 0;
      if (local === unsynced) {
        // First sign-in on this device: what is here joins what the account already has.
        if (row.data === null || row.data === undefined) continue;
        const current = recordsOf(state).get(row.id);
        const merged = current === undefined ? row.data : mergeFirstLink(row.id, current, row.data);
        state = applyRecord(state, row.id, merged);
        changed = true;
        if (same(merged, row.data)) {
          meta.stamps[row.id] = row.client_updated;
          meta.dirty = meta.dirty.filter((id) => id !== row.id);
        } else {
          meta.stamps[row.id] = Math.max(now(), row.client_updated + 1);
        }
      } else if (row.client_updated > local) {
        state = applyRecord(state, row.id, row.data);
        meta.stamps[row.id] = row.client_updated;
        meta.dirty = meta.dirty.filter((id) => id !== row.id);
        changed = true;
      }
      if (!meta.cursor || row.updated_at > meta.cursor) meta.cursor = row.updated_at;
    }
    if (changed) await applyState(state);
  }

  async function push() {
    if (!meta.dirty.length) return;
    const records = recordsOf(getState());
    const sent = meta.dirty.map((id) => ({ id, data: records.get(id) ?? null, client_updated: meta.stamps[id] > unsynced ? meta.stamps[id] : now() }));
    for (const row of sent) meta.stamps[row.id] = row.client_updated;
    await remote.push(sent);
    const pushed = new Map(sent.map((row) => [row.id, row.client_updated]));
    // A record edited while the request was in flight stays queued for the next round.
    meta.dirty = meta.dirty.filter((id) => pushed.get(id) !== meta.stamps[id]);
  }

  async function round(userId) {
    await ready(userId);
    onStatus({ state: 'syncing' });
    try {
      await pull();
      await push();
      meta.lastSync = new Date(now()).toISOString();
      onStatus({ state: 'synced', lastSync: meta.lastSync, pending: meta.dirty.length });
    } catch (error) {
      onStatus({ state: 'error', error, lastSync: meta.lastSync, pending: meta.dirty.length });
      throw error;
    } finally {
      await saveMeta(meta);
    }
  }

  // One round at a time; a request made during a round runs once it ends.
  function sync(userId) {
    if (running) {
      again = true;
      return running;
    }
    running = round(userId).finally(() => {
      running = null;
      if (again) {
        again = false;
        sync(userId).catch(() => {});
      }
    });
    return running;
  }

  return {
    sync,
    // Marks what a local edit changed and syncs shortly after the typing stops.
    async track(previous, next, userId) {
      const ids = changedRecords(previous, next);
      if (!ids.length) return;
      await ready(userId ?? meta?.userId ?? null);
      const time = now();
      for (const id of ids) meta.stamps[id] = Math.max(time, (meta.stamps[id] || 0) + 1);
      meta.dirty = [...new Set([...meta.dirty, ...ids])];
      await saveMeta(meta);
      if (!meta.userId) return;
      clearTimeout(timer);
      timer = setTimeout(() => sync(meta.userId).catch(() => {}), 1500);
    },
    pending: () => meta?.dirty.length || 0,
    async reset() {
      clearTimeout(timer);
      meta = emptyMeta();
      await saveMeta(meta);
    },
  };
}
