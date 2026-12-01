import assert from 'node:assert/strict';
import test from 'node:test';
import { reminderList, waterTimes } from '../src/reminders.js';

test('spreads water reminders every two hours inside the hydration window', () => {
  assert.deepEqual(waterTimes('08:00', '22:00'), ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']);
  assert.deepEqual(waterTimes('07:10', '12:00'), ['09:15', '11:15']);
  assert.deepEqual(waterTimes('bad', '12:00'), []);
});

test('combines meal and water reminders without repeating a time', () => {
  const list = reminderList({ meal: { on: true, times: ['08:00', '12:00', '19:30'] }, water: { on: true } }, { hydrationStart: '08:00', hydrationEnd: '14:00' });
  assert.deepEqual(list, [{ time: '08:00', kind: 'meal' }, { time: '12:00', kind: 'meal' }, { time: '19:30', kind: 'meal' }, { time: '10:00', kind: 'water' }, { time: '14:00', kind: 'water' }]);
  assert.deepEqual(reminderList({ meal: { on: false, times: [] }, water: { on: false } }, {}), []);
});
