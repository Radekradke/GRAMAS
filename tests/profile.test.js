import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateTargets } from '../src/profile.js';

const base = { sex: 'female', age: 30, heightCm: 165, weightKg: 65, routine: 'sedentary', objective: 'maintain' };

test('uses Mifflin-St Jeor with the routine factor, excluding logged workouts', () => {
  // 10×65 + 6,25×165 − 5×30 − 161 = 1370,25 kcal
  const result = calculateTargets(base);
  assert.equal(result.bmr, 1370);
  assert.equal(result.baselineKcal, 1640);
  assert.equal(result.kcal, 1640);
  assert.equal(result.protein, 80);
  assert.equal(calculateTargets({ ...base, sex: 'male' }).bmr, 1536);
});

test('applies a moderate deficit or surplus and never goes below the resting expenditure', () => {
  assert.equal(calculateTargets({ ...base, objective: 'lose' }).kcal, 1390);
  assert.equal(calculateTargets({ ...base, objective: 'gain' }).kcal, 1800);
  const result = calculateTargets({ ...base, objective: 'lose' });
  assert.ok(result.kcal >= Math.round(result.bmr / 10) * 10);
});

test('bases protein on a reference weight above a BMI of 30 and rejects invalid data', () => {
  const result = calculateTargets({ ...base, weightKg: 110, objective: 'lose' });
  assert.equal(result.referenceWeight, 68);
  assert.equal(result.protein, 110);
  for (const change of [{ age: 15 }, { heightCm: 0 }, { weightKg: NaN }, { sex: '' }, { routine: 'x' }]) {
    assert.equal(calculateTargets({ ...base, ...change }), null);
  }
});
