import { advance, fromKey, normalize, toKey, totals } from './data.js';

// The day score rewards habits, never restriction: eating less than the reference earns nothing.

const plantIds = new Set(['avocado', 'banana', 'apple', 'orange', 'pineapple', 'broccoli', 'broccoli-boiled', 'cucumber', 'carrot',
  'lettuce', 'tomato', 'strawberry', 'cauliflower', 'zucchini', 'cabbage', 'green-pepper', 'fig', 'jackfruit', 'pomegranate']);
const plantWords = /\b(fruta|salada|legume|verdura|alface|rucula|agriao|espinafre|couve|repolho|brocolis|tomate|cenoura|beterraba|pepino|abobrinha|abobora|berinjela|chuchu|vagem|quiabo|jilo|pimentao|cebola|banana|maca|laranja|tangerina|mexerica|abacaxi|mamao|manga|melancia|melao|morango|uva|pera|kiwi|goiaba|acai|abacate|ameixa|caqui|figo|jaca|roma|maracuja|limao|acerola|pessego|framboesa|mirtilo)\b/;

export function isPlant(entry) {
  if (typeof entry.plant === 'boolean') return entry.plant;
  return plantIds.has(entry.id) || plantWords.test(normalize(entry.name || ''));
}

export function dayHabits(day = {}, goal = {}) {
  const entries = day.entries || [];
  const meals = new Set(entries.map((entry) => entry.meal)).size;
  const plants = entries.filter(isPlant).length;
  const values = totals(entries);
  const habits = [
    { id: 'meals', label: 'Refeições registradas', done: meals >= 3, progress: `${Math.min(meals, 3)} de 3` },
    { id: 'water', label: 'Água na meta', done: (day.water || 0) >= (goal.water || 8), progress: `${day.water || 0} de ${goal.water || 8} copos` },
    { id: 'plants', label: 'Frutas e verduras', done: plants >= 2, progress: `${Math.min(plants, 2)} de 2 porções` },
  ];
  if (goal.protein) habits.push({ id: 'protein', label: 'Proteína suficiente', done: values.protein >= goal.protein * 0.9, progress: values.protein >= goal.protein * 0.9 ? 'Feito' : values.protein >= goal.protein * 0.5 ? 'Quase lá' : 'Ainda pouco' });
  habits.push({ id: 'move', label: 'Corpo em movimento', done: (day.workouts || []).length > 0, progress: (day.workouts || []).length ? 'Treino registrado' : 'Nenhum treino' });
  // Energy is judged only once the day has three meals, and only a range around the reference counts.
  const ratio = goal.kcal ? values.kcal / goal.kcal : 0;
  const judged = meals >= 3;
  habits.push({ id: 'energy', label: 'Energia na medida', done: judged && ratio >= 0.85 && ratio <= 1.15,
    progress: !judged ? 'Avaliada após 3 refeições' : ratio < 0.85 ? 'Abaixo da referência' : ratio > 1.15 ? 'Acima da referência' : 'Na medida' });
  return habits;
}

const levels = [
  { min: 1, name: 'Dia completo', message: 'Todos os hábitos cuidados. Seu gramado agradece.' },
  { min: 0.67, name: 'Dia muito bom', message: 'Falta pouco para fechar o dia com tudo em dia.' },
  { min: 0.34, name: 'Crescendo bem', message: 'Bom ritmo. Cada hábito a mais faz a grama crescer.' },
  { min: 0.01, name: 'Brotando', message: 'Já começou. Um copo de água ou uma fruta já contam.' },
  { min: 0, name: 'Comece seu dia', message: 'Registre a primeira refeição ou um copo de água.' },
];

export function dayScore(day, goal) {
  const habits = dayHabits(day, goal);
  const done = habits.filter((habit) => habit.done).length;
  const ratio = done / habits.length;
  const started = Boolean((day?.entries || []).length || day?.water || (day?.workouts || []).length);
  // Something logged already counts as a start, even before a habit is complete.
  const level = levels.find((item) => (started ? Math.max(ratio, 0.01) : ratio) >= item.min);
  return { habits, done, total: habits.length, ratio, level };
}

export const goodDay = 0.5;

export function gardenWeek(days, goal, today) {
  return Array.from({ length: 7 }, (_, index) => {
    const date = advance(fromKey(today), index - 6);
    const key = toKey(date);
    return { key, date, ratio: dayScore(days[key], goal).ratio };
  });
}

// Today still counts as in progress, so a streak survives until the day ends.
export function streak(days, goal, today) {
  let count = 0;
  let cursor = fromKey(today);
  if (dayScore(days[today], goal).ratio < goodDay) cursor = advance(cursor, -1);
  while (dayScore(days[toKey(cursor)], goal).ratio >= goodDay) {
    count++;
    cursor = advance(cursor, -1);
  }
  return count;
}

export function weeklyAverages(days, today) {
  const logged = Array.from({ length: 7 }, (_, index) => days[toKey(advance(fromKey(today), -index))])
    .filter((day) => day?.entries?.length);
  if (!logged.length) return null;
  const sum = logged.reduce((result, day) => {
    const values = totals(day.entries);
    for (const key of Object.keys(result)) result[key] += values[key];
    return result;
  }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  return { days: logged.length, ...Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, value / logged.length])) };
}

export function macroSplit(values) {
  const energy = values.protein * 4 + values.carbs * 4 + values.fat * 9;
  if (!energy) return null;
  return { protein: values.protein * 4 / energy, carbs: values.carbs * 4 / energy, fat: values.fat * 9 / energy };
}
