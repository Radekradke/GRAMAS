import test from 'node:test';
import assert from 'node:assert/strict';
import { copyableItems, favoriteName, matchingFavorite, previousDay } from '../src/meals.js';

const items = [
  { entryId: 'a', updatedAt: 1, meal: 'breakfast', fromPlan: true, name: 'Pão, francês', grams: 50, kcal: 300 },
  { entryId: 'b', updatedAt: 1, meal: 'breakfast', name: 'Café, infusão 10%', grams: 100, kcal: 9 },
];

test('copies drop ids so each copy is a new entry', () => {
  assert.deepEqual(copyableItems(items)[0], { name: 'Pão, francês', grams: 50, kcal: 300 });
});

test('the day before crosses months', () => {
  assert.equal(previousDay('2026-12-01'), '2026-11-30');
  assert.equal(previousDay('2026-01-01'), '2025-12-31');
});

test('a favorite is found again regardless of order', () => {
  const favorite = { id: 'f', meal: 'breakfast', ingredients: copyableItems(items).reverse() };
  assert.equal(matchingFavorite([favorite], 'breakfast', items), favorite);
  assert.equal(matchingFavorite([favorite], 'lunch', items), null);
  assert.equal(matchingFavorite([favorite], 'breakfast', items.slice(0, 1)), null);
  assert.equal(favoriteName('breakfast', items), 'Café da manhã: Pão, Café');
});
