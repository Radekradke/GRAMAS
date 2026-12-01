import assert from 'node:assert/strict';
import test from 'node:test';
import { dayScore, isPlant, macroSplit, streak, weeklyAverages } from '../src/score.js';

const goal = { kcal: 2000, water: 8, protein: 100 };
const food = (meal, name, kcal, protein = 0, id) => ({ meal, name, id, grams: 100, kcal, protein, carbs: 0, fat: 0 });
const complete = {
  water: 8,
  workouts: [{ id: 'w' }],
  entries: [food('breakfast', 'Banana-prata crua', 600, 30, 'banana'), food('lunch', 'Salada de alface', 700, 40), food('dinner', 'Frango', 700, 30)],
};

test('a day with every habit is complete', () => {
  const score = dayScore(complete, goal);
  assert.equal(score.done, score.total);
  assert.equal(score.level.name, 'Dia completo');
});

test('eating far less than the reference never earns the energy habit', () => {
  const little = { ...complete, entries: complete.entries.map((entry) => ({ ...entry, kcal: 100 })) };
  const energy = dayScore(little, goal).habits.find((habit) => habit.id === 'energy');
  assert.equal(energy.done, false);
  assert.equal(energy.progress, 'Abaixo da referência');
  const early = dayScore({ entries: [food('breakfast', 'Pão', 2000)] }, goal).habits.find((habit) => habit.id === 'energy');
  assert.equal(early.done, false);
  assert.equal(early.progress, 'Avaliada após 3 refeições');
});

test('an empty day starts at zero and protein is skipped without a goal', () => {
  assert.equal(dayScore(undefined, goal).done, 0);
  assert.equal(dayScore({}, { kcal: 2000, water: 8 }).habits.some((habit) => habit.id === 'protein'), false);
  assert.ok(isPlant({ name: 'Maçã Fuji' }));
  assert.ok(!isPlant({ name: 'Pão francês' }));
});

test('counts good days in a row and keeps the streak while today is in progress', () => {
  const days = { '2026-11-28': complete, '2026-11-29': complete, '2026-11-30': complete, '2026-12-01': {} };
  assert.equal(streak(days, goal, '2026-12-01'), 3);
  assert.equal(streak({ ...days, '2026-12-01': complete }, goal, '2026-12-01'), 4);
  assert.equal(streak({ '2026-11-29': complete }, goal, '2026-12-01'), 0);
});

test('averages only logged days and splits energy by macronutrient', () => {
  const averages = weeklyAverages({ '2026-12-01': complete, '2026-11-30': { entries: [food('lunch', 'x', 1000)] } }, '2026-12-01');
  assert.equal(averages.days, 2);
  assert.equal(averages.kcal, 1500);
  const split = macroSplit({ protein: 100, carbs: 200, fat: 50 });
  assert.equal(Math.round(split.fat * 100), 27);
  assert.equal(macroSplit({ protein: 0, carbs: 0, fat: 0 }), null);
});
