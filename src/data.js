export const meals = [
  { id: 'breakfast', name: 'Café da manhã', icon: 'breakfast' },
  { id: 'lunch', name: 'Almoço', icon: 'meal' },
  { id: 'snack', name: 'Lanche', icon: 'snack' },
  { id: 'dinner', name: 'Jantar', icon: 'dinner' },
];

// The meal a new entry most likely belongs to, from the time of day.
export function mealForTime(date = new Date()) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes < 630 ? 'breakfast' : minutes < 900 ? 'lunch' : minutes < 1110 ? 'snack' : 'dinner';
}

export const nutrients = [
  { key: 'protein', label: 'Proteínas', short: 'Proteína', tone: 'protein' },
  { key: 'carbs', label: 'Carboidratos', short: 'Carboidrato', tone: 'carbs' },
  { key: 'fat', label: 'Gorduras', short: 'Gordura', tone: 'fat' },
];

export const emptyTotals = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
export const defaultGoal = { kcal: 2000, water: 8 };
export const defaults = { days: {}, recipes: [], goal: defaultGoal };
export const quantityFields = Object.keys(emptyTotals);
export const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
export const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
export const dayName = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
export const clean = (value) => value.replace(/\./g, '');
export const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const toKey = (date) => [
  date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0'),
].join('-');
export const fromKey = (key) => new Date(key + 'T12:00:00');
export function advance(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function emptyDay() {
  return { water: 0, entries: [] };
}

export function totals(entries) {
  return entries.reduce((result, entry) => {
    for (const field of quantityFields) result[field] += entry[field] * entry.grams / 100;
    return result;
  }, { ...emptyTotals });
}
