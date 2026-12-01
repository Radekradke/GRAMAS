import { totals } from './data.js';

export const activities = [
  {
    id: 'spinning', label: 'Spinning', caption: 'Bicicleta indoor', image: '/activity/spinning.webp',
    source: 'https://pacompendium.com/bicycling/',
    efforts: [
      { label: 'Leve', met: 4, detail: 'Pedalada leve, cerca de 50 W' },
      { label: 'Moderado', met: 6, detail: 'Pedalada contínua, cerca de 90 a 100 W' },
      { label: 'Intenso', met: 9, detail: 'Aula de spinning em ritmo intenso' },
    ],
  },
  {
    id: 'strength', label: 'Musculação', caption: 'Treino de academia', image: '/activity/strength.webp',
    source: 'https://pacompendium.com/conditioning-exercise/',
    efforts: [
      { label: 'Leve', met: 3.5, detail: 'Séries tradicionais com intervalos' },
      { label: 'Moderado', met: 5, detail: 'Treino com cargas e exercícios compostos' },
      { label: 'Intenso', met: 6, detail: 'Treino vigoroso de força' },
    ],
  },
  {
    id: 'running', label: 'Corrida', caption: 'Rua, pista ou esteira', image: '/activity/running.webp',
    source: 'https://pacompendium.com/running/',
    efforts: [
      { label: 'Leve', met: 6.5, detail: 'Trote a cerca de 6,5 km/h' },
      { label: 'Moderado', met: 8.5, detail: 'Corrida a cerca de 8 km/h' },
      { label: 'Intenso', met: 11, detail: 'Corrida a cerca de 11 km/h' },
    ],
  },
  {
    id: 'jump', label: 'Jump', caption: 'Minicama elástica', image: '/activity/jump.webp',
    source: 'https://pacompendium.com/sports/',
    efforts: [
      { label: 'Leve', met: 4.8, detail: 'Saltos baixos e pausas frequentes' },
      { label: 'Moderado', met: 6.3, detail: 'Sequência contínua de saltos' },
      { label: 'Intenso', met: 8, detail: 'Sequência rápida e poucas pausas' },
    ],
  },
];

export function activeCalories(met, weight, minutes) {
  return (met - 1) * 3.5 * weight / 200 * minutes;
}

export function activityDecimal(value, min, max) {
  const input = String(value).trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(input)) return null;
  const number = Number(input.replace(',', '.'));
  return number >= min && number <= max ? number : null;
}

export function sumActivity(workouts = []) {
  return workouts.reduce((total, workout) => ({
    minutes: total.minutes + workout.minutes,
    kcal: total.kcal + workout.kcal,
  }), { minutes: 0, kcal: 0 });
}

export function dailyBalance(entries, exerciseKcal, baselineKcal) {
  const knownEntries = entries.filter((entry) => !entry.nutritionMissing?.includes('kcal'));
  const consumed = knownEntries.length ? totals(knownEntries).kcal : null;
  const expenditure = Number.isFinite(baselineKcal) && baselineKcal > 0 ? baselineKcal + exerciseKcal : null;
  return {
    consumed,
    expenditure,
    balance: consumed === null || expenditure === null ? null : Math.round(consumed - expenditure),
    partial: knownEntries.length < entries.length,
  };
}
