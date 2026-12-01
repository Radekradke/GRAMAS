export const meals = [
  { id: 'breakfast', name: 'Café da manhã', icon: 'breakfast' },
  { id: 'lunch', name: 'Almoço', icon: 'meal' },
  { id: 'snack', name: 'Lanche', icon: 'snack' },
  { id: 'dinner', name: 'Jantar', icon: 'dinner' },
];

export const nutrients = [
  { key: 'protein', label: 'Proteínas', short: 'Proteína', tone: 'protein' },
  { key: 'carbs', label: 'Carboidratos', short: 'Carboidrato', tone: 'carbs' },
  { key: 'fat', label: 'Gorduras', short: 'Gordura', tone: 'fat' },
];

export const source = 'https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/';

const taco = [
  ['rice', 'Arroz branco cozido', 128, 2.5, 28.1, 0.2],
  ['beans', 'Feijão carioca cozido', 76, 4.8, 13.6, 0.5],
  ['chicken', 'Peito de frango grelhado', 159, 32, 0, 2.5],
  ['egg', 'Ovo de galinha cozido', 146, 13.3, 0.6, 9.5],
  ['avocado', 'Abacate cru', 96, 1.2, 6, 8.4],
  ['banana', 'Banana-prata crua', 98, 1.3, 26, 0.1, 'banana'],
  ['apple', 'Maçã Fuji com casca', 56, 0.3, 15.2, 0],
  ['orange', 'Laranja-pera crua', 37, 1, 8.9, 0.1, 'orange'],
  ['pineapple', 'Abacaxi cru', 48, 0.9, 12.3, 0.1, 'pineapple'],
  ['broccoli', 'Brócolis cru', 25, 3.6, 4, 0.3, 'broccoli'],
  ['broccoli-boiled', 'Brócolis cozido', 25, 2.1, 4.4, 0.5],
  ['cucumber', 'Pepino cru', 10, 0.9, 2, 0, 'cucumber'],
  ['carrot', 'Cenoura crua', 34, 1.3, 7.7, 0.2],
  ['lettuce', 'Alface crespa crua', 11, 1.3, 1.7, 0.2],
  ['tomato', 'Tomate cru com semente', 15, 1.1, 3.1, 0.2],
  ['potato', 'Batata inglesa cozida', 52, 1.2, 11.9, 0],
  ['sweet-potato', 'Batata-doce cozida', 77, 0.6, 18.4, 0.1],
  ['oats', 'Aveia em flocos crua', 394, 13.9, 66.6, 8.5],
  ['yogurt', 'Iogurte natural', 51, 4.1, 1.9, 3],
  ['bread', 'Pão francês', 300, 8, 58.6, 3.1],
  ['strawberry', 'Morango cru', 30, 0.9, 6.8, 0.3, 'strawberry'],
  ['cauliflower', 'Couve-flor crua', 23, 1.9, 4.5, 0.2, 'cauliflower'],
  ['zucchini', 'Abobrinha italiana crua', 19, 1.1, 4.3, 0.1, 'zucchini'],
  ['cabbage', 'Repolho branco cru', 17, 0.9, 3.9, 0.1, 'head cabbage'],
  ['green-pepper', 'Pimentão verde cru', 21, 1.1, 4.9, 0.2, 'bell pepper'],
  ['fig', 'Figo cru', 41, 1.0, 10.2, 0.2, 'fig'],
  ['jackfruit', 'Jaca crua', 88, 1.4, 22.5, 0.3, 'jackfruit'],
  ['pomegranate', 'Romã crua', 56, 0.4, 15.1, 0, 'pomegranate'],
  ['olive-oil', 'Azeite de oliva extravirgem', 884, 0, 0, 100],
];

export const foods = taco.map(([id, name, kcal, protein, carbs, fat, label]) => ({
  id, name, kcal, protein, carbs, fat, label,
}));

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

export function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem('grama-v1'));
    if (saved && saved.days && Array.isArray(saved.recipes) && saved.goal) return saved;
  } catch {}
  return defaults;
}
