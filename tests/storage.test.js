import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import test from 'node:test';

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, String(value)),
  removeItem: (key) => memory.delete(key),
};
globalThis.window = { addEventListener() {}, removeEventListener() {} };
const { loadState, saveState } = await import('../src/storage.js');

test('moves the diary from localStorage into IndexedDB once and keeps later saves', async () => {
  const legacy = { days: { '2026-12-01': { water: 2, entries: [] } }, recipes: [], goal: { kcal: 1800, water: 8 } };
  memory.set('grama-v1', JSON.stringify(legacy));
  assert.deepEqual(await loadState(), legacy);
  assert.equal(memory.has('grama-v1'), false);
  assert.deepEqual(await loadState(), legacy);

  const first = { ...legacy, recipes: [{ id: 'a' }] };
  const second = { ...legacy, recipes: [{ id: 'b' }] };
  await Promise.all([saveState(first), saveState(second)]);
  assert.deepEqual((await loadState()).recipes, [{ id: 'b' }]);
});
