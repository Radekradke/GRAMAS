import assert from 'node:assert/strict';
import test from 'node:test';
import { hydrationPace, hydrationTotals, updateHydration } from '../src/hydration.js';

test('keeps old cups unassigned and preserves the measured volume and time of new records', () => {
  const old = { water: 2, entries: [{ name: 'refeição' }] };
  const morning = updateHydration(old, 3, 200, 595);
  const afternoon = updateHydration(morning, 5, 300, 960);
  const totals = hydrationTotals(afternoon);
  assert.equal(totals.legacyCups, 2);
  assert.equal(totals.ml, 1300);
  assert.deepEqual(totals.periods.map(({ ml }) => ml), [0, 200, 600, 0]);
  assert.equal(totals.latestMinute, 960);
  assert.deepEqual(updateHydration(afternoon, 2, 500, null).waterEvents, []);
  assert.deepEqual(updateHydration(afternoon, 4, 500, null).waterEvents.at(-1), { cups: 1, sizeMl: 300, minute: 960 });
  assert.deepEqual(afternoon.entries, old.entries);
  assert.equal(hydrationTotals(updateHydration({ water: 0 }, 1, 300, null)).untrackedMl, 300);
});

test('clock reference is constrained to the configured window', () => {
  assert.equal(hydrationPace(960, '08:00', '22:00', 2000), 1143);
  assert.equal(hydrationPace(300, '08:00', '22:00', 2000), 0);
  assert.equal(hydrationPace(1370, '08:00', '22:00', 2000), 2000);
  assert.equal(hydrationPace(600, '22:00', '08:00', 2000), null);
});
