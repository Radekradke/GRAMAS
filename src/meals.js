import { advance, displayName, fromKey, meals, toKey } from './data.js';

// Copies of entries for another day or a favorite: the new entries get their own ids when saved.
export function copyableItems(entries = []) {
  return entries.map(({ entryId, updatedAt, meal, fromPlan, ...item }) => item);
}

export const previousDay = (key) => toKey(advance(fromKey(key), -1));

export function mealEntries(day, mealId) {
  return (day?.entries || []).filter((entry) => entry.meal === mealId);
}

const signature = (items) => items.map((item) => `${item.name}|${item.grams}`).sort().join('\n');

export function matchingFavorite(recipes = [], mealId, items) {
  if (!items.length) return null;
  const wanted = signature(items);
  return recipes.find((recipe) => recipe.meal === mealId && signature(recipe.ingredients) === wanted) || null;
}

export function favoriteName(mealId, items) {
  const mealName = meals.find((meal) => meal.id === mealId)?.name || 'Refeição';
  const titles = [...new Set(items.map((item) => displayName(item.name).title))];
  const list = titles.slice(0, 3).join(', ') + (titles.length > 3 ? '…' : '');
  return `${mealName}: ${list}`.slice(0, 80);
}

export function newFavorite(mealId, entries) {
  const ingredients = copyableItems(entries);
  return { id: crypto.randomUUID(), name: favoriteName(mealId, ingredients), meal: mealId, favorite: true, ingredients };
}

export function favoritesFor(recipes = [], mealId) {
  return recipes.filter((recipe) => recipe.meal === mealId);
}
