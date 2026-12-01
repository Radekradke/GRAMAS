import assert from 'node:assert/strict';
import test from 'node:test';
import { activities, activityDecimal, activeCalories, dailyBalance, sumActivity } from '../src/activity.js';

test('estimates different active calories by modality for the same duration and weight', () => {
  const values = activities.map((item) => Math.round(activeCalories(item.efforts[1].met, 70, 30)));
  assert.deepEqual(values, [184, 147, 276, 195]);
  assert.equal(Math.round(activeCalories(6, 70, 60)), 368);
  assert.equal(activeCalories(1, 70, 30), 0);
});

test('accepts decimal commas and checks workout input bounds', () => {
  assert.equal(activityDecimal('70,5', 1, 500), 70.5);
  for (const input of ['', '0', '-72', '1e2', '501']) assert.equal(activityDecimal(input, 1, 500), null);
});

test('uses active calories in the balance and distinguishes unknown energy from zero', () => {
  const logged = [{ minutes: 30, kcal: 184 }, { minutes: 45, kcal: 300 }];
  assert.deepEqual(sumActivity(logged), { minutes: 75, kcal: 484 });
  assert.deepEqual(sumActivity(), { minutes: 0, kcal: 0 });
  const items = [{ kcal: 250, grams: 100 }, { kcal: 0, grams: 80, nutritionMissing: ['kcal'] }];
  assert.deepEqual(dailyBalance(items, 484, 1700), {
    consumed: 250, expenditure: 2184, balance: -1934, partial: true,
  });
  assert.equal(dailyBalance(items, 484, null).balance, null);
  assert.equal(dailyBalance([], 484, 1700).balance, null);
  assert.equal(dailyBalance([{ kcal: 0, grams: 100 }], 0, 1700).balance, -1700);
});
