import { advance, fromKey, toKey, totals } from './data.js';

const dayMs = 86400000;
const daysBetween = (from, to) => Math.round((fromKey(to) - fromKey(from)) / dayMs);

export function parseKg(input) {
  const value = Number(String(input).trim().replace(',', '.'));
  return /^\d{2,3}(?:[.,]\d{1,2})?$/.test(String(input).trim()) && value >= 25 && value <= 350 ? Math.round(value * 100) / 100 : null;
}

export function weightPoints(days = {}) {
  return Object.entries(days).filter(([, day]) => Number.isFinite(day?.bodyWeight))
    .map(([key, day]) => ({ key, kg: day.bodyWeight })).sort((a, b) => a.key.localeCompare(b.key));
}

// Daily weight swings with water and salt; the average of the last 7 days shows the direction.
export function movingAverage(points, windowDays = 7) {
  return points.map((point) => {
    const inside = points.filter((other) => other.key <= point.key && daysBetween(other.key, point.key) < windowDays);
    return { key: point.key, kg: inside.reduce((sum, other) => sum + other.kg, 0) / inside.length };
  });
}

// Least-squares slope in kg per week over the last weeks, or null without enough data to mean anything.
export function weeklyTrend(points, endKey, windowDays = 28) {
  const inside = points.filter((point) => point.key <= endKey && daysBetween(point.key, endKey) < windowDays);
  if (inside.length < 3 || daysBetween(inside[0].key, inside.at(-1).key) < 10) return null;
  const xs = inside.map((point) => daysBetween(inside[0].key, point.key));
  const meanX = xs.reduce((a, b) => a + b, 0) / xs.length;
  const meanY = inside.reduce((sum, point) => sum + point.kg, 0) / inside.length;
  let top = 0;
  let bottom = 0;
  inside.forEach((point, index) => {
    top += (xs[index] - meanX) * (point.kg - meanY);
    bottom += (xs[index] - meanX) ** 2;
  });
  return bottom ? top / bottom * 7 : null;
}

// Average energy over the days that have food logged, in the same window as the trend.
export function energyAverage(days, endKey, windowDays = 28) {
  const values = [];
  for (let offset = 0; offset < windowDays; offset += 1) {
    const day = days[toKey(advance(fromKey(endKey), -offset))];
    if (day?.entries?.length) values.push(totals(day.entries).kcal);
  }
  return values.length ? { kcal: values.reduce((a, b) => a + b, 0) / values.length, days: values.length } : null;
}

// Weekly blocks for the chart, oldest first, each with its average weight and average energy.
export function weeklySeries(days, endKey, weeks = 12) {
  const points = weightPoints(days);
  return Array.from({ length: weeks }, (_, index) => {
    const end = toKey(advance(fromKey(endKey), -7 * (weeks - 1 - index)));
    const start = toKey(advance(fromKey(end), -6));
    const weights = points.filter((point) => point.key >= start && point.key <= end);
    return {
      start, end,
      kg: weights.length ? weights.reduce((sum, point) => sum + point.kg, 0) / weights.length : null,
      energy: energyAverage(days, end, 7)?.kcal ?? null,
    };
  });
}

// A plain reading of the trend against the objective chosen in the profile.
export function trendReading(trend, objective) {
  if (trend === null) return null;
  if (trend < -1) return { tone: 'warn', text: 'Queda rápida, acima de 1 kg por semana. Vale conversar com seu nutricionista.' };
  if (objective === 'lose') return trend <= -0.15 ? { tone: 'good', text: 'O ritmo combina com o objetivo de perder peso.' } : { tone: 'neutral', text: 'O peso está estável. Se o objetivo continua sendo perder, revise a referência com seu nutricionista.' };
  if (objective === 'gain') return trend >= 0.1 ? { tone: 'good', text: 'O ritmo combina com o objetivo de ganhar massa.' } : { tone: 'neutral', text: 'O peso não está subindo. Se o objetivo é ganhar massa, revise a referência com seu nutricionista.' };
  if (objective === 'maintain') return Math.abs(trend) < 0.2 ? { tone: 'good', text: 'Peso estável, como no objetivo de manter.' } : { tone: 'neutral', text: 'O peso está mudando. Se o objetivo é manter, acompanhe as próximas semanas.' };
  return null;
}
