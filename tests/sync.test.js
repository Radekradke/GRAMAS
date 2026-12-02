import test from 'node:test';
import assert from 'node:assert/strict';
import { changedRecords, createSync, mergeDays, recordsOf } from '../src/sync.js';

// A stand-in for the Supabase table: rows keyed by id, newer client_updated wins, server time ticks per write.
function memoryCloud() {
  const rows = new Map();
  let tick = 0;
  return {
    rows,
    online: true,
    async pull(since) {
      if (!this.online) throw new Error('offline');
      return [...rows.values()].filter((row) => !since || row.updated_at > since).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
    },
    async push(batch) {
      if (!this.online) throw new Error('offline');
      for (const row of batch) {
        const current = rows.get(row.id);
        if (current && current.client_updated > row.client_updated) continue;
        tick += 1;
        rows.set(row.id, { ...row, updated_at: new Date(Date.UTC(2026, 11, 2, 12, 0, tick)).toISOString() });
      }
    },
  };
}

function device(cloud, initial, clock) {
  let state = initial;
  let meta = null;
  const engine = createSync({
    remote: cloud,
    loadMeta: async () => meta,
    saveMeta: async (value) => { meta = structuredClone(value); },
    getState: () => state,
    applyState: async (next) => { state = next; },
    now: () => clock.time,
  });
  return {
    engine,
    get state() { return state; },
    async edit(mutate, user = 'ana') {
      const previous = state;
      state = mutate(state);
      await engine.track(previous, state, user);
    },
  };
}

const base = { days: {}, recipes: [], goal: { kcal: 2000 } };
const entry = (entryId, name, updatedAt = 1) => ({ entryId, name, kcal: 100, updatedAt });

test('records split the diary into days and shared settings', () => {
  const state = { ...base, days: { '2026-12-01': { entries: [], water: 2 } }, reminders: { on: true } };
  assert.deepEqual([...recordsOf(state).keys()], ['day:2026-12-01', 'meta:recipes', 'meta:goal']);
  const next = { ...state, goal: { kcal: 1800 } };
  assert.deepEqual(changedRecords(state, next), ['meta:goal']);
  assert.deepEqual(changedRecords(state, { ...state, reminders: { on: false } }), []);
});

test('an entry logged on one phone appears on the other', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const phone = device(cloud, base, clock);
  const tablet = device(cloud, base, clock);
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');

  clock.time = 2000;
  await phone.edit((state) => ({ ...state, days: { '2026-12-02': { entries: [entry('a', 'Arroz')], water: 1 } } }));
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');
  assert.equal(tablet.state.days['2026-12-02'].entries[0].name, 'Arroz');
});

test('the most recent change to the same day wins', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const phone = device(cloud, base, clock);
  const tablet = device(cloud, base, clock);
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');

  clock.time = 2000;
  await phone.edit((state) => ({ ...state, goal: { kcal: 1800 } }));
  clock.time = 3000;
  await tablet.edit((state) => ({ ...state, goal: { kcal: 2200 } }));
  await tablet.engine.sync('ana');
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');
  assert.equal(phone.state.goal.kcal, 2200);
  assert.equal(tablet.state.goal.kcal, 2200);
});

test('a deleted day stays deleted on the other device', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const phone = device(cloud, base, clock);
  const tablet = device(cloud, base, clock);
  await phone.engine.sync('ana');
  clock.time = 2000;
  await phone.edit((state) => ({ ...state, days: { '2026-12-02': { entries: [entry('a', 'Pão')], water: 0 } } }));
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');
  assert.ok(tablet.state.days['2026-12-02']);

  clock.time = 3000;
  await phone.edit((state) => ({ ...state, days: {} }));
  await phone.engine.sync('ana');
  await tablet.engine.sync('ana');
  assert.equal(tablet.state.days['2026-12-02'], undefined);
});

test('signing in joins the diary on this phone with the account, without losing either side', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const old = device(cloud, base, clock);
  await old.engine.sync('ana');
  await old.edit((state) => ({
    ...state,
    recipes: [{ id: 'r1', name: 'Vitamina' }],
    days: { '2026-12-01': { entries: [entry('a', 'Arroz')], water: 3 } },
  }));
  await old.engine.sync('ana');

  // A new phone was used offline before the person signed in.
  clock.time = 5000;
  const fresh = device(cloud, {
    ...base,
    goal: { kcal: 1500 },
    recipes: [{ id: 'r2', name: 'Omelete' }],
    days: { '2026-12-01': { entries: [entry('b', 'Feijão')], water: 1 }, '2026-12-02': { entries: [entry('c', 'Maçã')], water: 0 } },
  }, clock);
  await fresh.engine.sync('ana');

  const day = fresh.state.days['2026-12-01'];
  assert.deepEqual(day.entries.map((item) => item.name).sort(), ['Arroz', 'Feijão']);
  assert.equal(day.water, 3);
  assert.ok(fresh.state.days['2026-12-02']);
  assert.deepEqual(fresh.state.recipes.map((item) => item.id).sort(), ['r1', 'r2']);
  assert.equal(fresh.state.goal.kcal, 2000, 'the account settings win over a fresh phone');

  await old.engine.sync('ana');
  assert.deepEqual(old.state.days['2026-12-01'].entries.map((item) => item.name).sort(), ['Arroz', 'Feijão']);
  assert.ok(old.state.days['2026-12-02']);
  assert.equal(old.state.recipes.length, 2);
});

test('changes made offline wait and go up when the connection returns', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const phone = device(cloud, base, clock);
  await phone.engine.sync('ana');

  cloud.online = false;
  clock.time = 2000;
  await phone.edit((state) => ({ ...state, days: { '2026-12-02': { entries: [entry('a', 'Ovo')], water: 2 } } }));
  await assert.rejects(phone.engine.sync('ana'));
  assert.equal(phone.engine.pending(), 1);

  cloud.online = true;
  await phone.engine.sync('ana');
  assert.equal(phone.engine.pending(), 0);
  assert.equal(cloud.rows.get('day:2026-12-02').data.water, 2);
});

test('a different account on the same phone starts its own merge', async () => {
  const cloud = memoryCloud();
  const clock = { time: 1000 };
  const phone = device(cloud, { ...base, days: { '2026-12-02': { entries: [entry('a', 'Ovo')], water: 0 } } }, clock);
  await phone.engine.sync('ana');
  assert.equal(phone.engine.pending(), 0);
  await phone.engine.reset();
  const other = memoryCloud();
  const second = device(other, phone.state, clock);
  await second.engine.sync('bia');
  assert.ok(other.rows.get('day:2026-12-02'));
});

test('merging a day keeps the newer copy of an edited entry', () => {
  const merged = mergeDays(
    { entries: [entry('a', 'Arroz 150 g', 5)], water: 1, workouts: [{ id: 'w1' }] },
    { entries: [entry('a', 'Arroz 100 g', 2), entry('b', 'Salada', 3)], water: 4, workouts: [{ id: 'w2' }] },
  );
  assert.deepEqual(merged.entries.map((item) => item.name).sort(), ['Arroz 150 g', 'Salada']);
  assert.equal(merged.water, 4);
  assert.deepEqual(merged.workouts.map((item) => item.id).sort(), ['w1', 'w2']);
});
