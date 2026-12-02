import { advance, displayName, fromKey, integer, meals, number, toKey, totals } from './data.js';
import { activities, sumActivity } from './activity.js';
import { hydrationDefaults, hydrationTotals } from './hydration.js';
import { weeklyTrend, weightPoints } from './body.js';
import { macroSplit } from './score.js';

const fullDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const rowDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const average = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function reportRange(today, length) {
  return { from: toKey(advance(fromKey(today), -(length - 1))), to: today, length };
}

// Everything the nutritionist reads, computed from the diary for a closed range of days.
export function buildReport(state, { from, to }) {
  const goal = { ...hydrationDefaults, ...state.goal };
  const keys = [];
  for (let date = fromKey(from); toKey(date) <= to; date = advance(date, 1)) keys.push(toKey(date));
  const rows = keys.map((key) => {
    const day = state.days[key] || {};
    const entries = day.entries || [];
    const values = totals(entries);
    const fiber = entries.reduce((sum, entry) => sum + (Number(entry.fiber) || 0) * entry.grams / 100, 0);
    const exercise = sumActivity(day.workouts);
    return {
      key, label: rowDate.format(fromKey(key)).replace(/\./g, ''), logged: entries.length > 0,
      ...values, fiber, waterMl: hydrationTotals(day).ml, workouts: day.workouts || [], exercise, weight: day.bodyWeight ?? null,
      partial: entries.some((entry) => entry.nutritionMissing?.length), entries,
    };
  });
  const logged = rows.filter((row) => row.logged);
  const means = Object.fromEntries(['kcal', 'protein', 'carbs', 'fat', 'fiber'].map((key) => [key, average(logged.map((row) => row[key]))]));
  const watered = rows.filter((row) => row.waterMl > 0);

  // A meal follows the plan when every food in it was registered from the diet options.
  const mealsLogged = logged.flatMap((row) => meals.map((meal) => row.entries.filter((entry) => entry.meal === meal.id)).filter((items) => items.length));
  const planned = mealsLogged.filter((items) => items.every((entry) => entry.fromPlan));
  const partlyPlanned = mealsLogged.filter((items) => items.some((entry) => entry.fromPlan));
  const usesPlan = partlyPlanned.length > 0;

  const foods = new Map();
  for (const row of logged) for (const entry of row.entries) {
    const name = displayName(entry.name).title;
    const item = foods.get(name) || { name, times: 0, grams: 0 };
    item.times += 1;
    item.grams += entry.grams;
    foods.set(name, item);
  }

  const workouts = rows.flatMap((row) => row.workouts);
  const byActivity = new Map();
  for (const workout of workouts) {
    const label = activities.find((item) => item.id === workout.activityId)?.label || 'Atividade';
    const item = byActivity.get(label) || { label, sessions: 0, minutes: 0 };
    item.sessions += 1;
    item.minutes += workout.minutes;
    byActivity.set(label, item);
  }

  const points = weightPoints(state.days);
  const inRange = points.filter((point) => point.key >= from && point.key <= to);
  return {
    from, to, days: keys.length, loggedDays: logged.length, rows,
    profile: state.profile || null, goal,
    means, split: means.kcal ? macroSplit({ protein: means.protein, carbs: means.carbs, fat: means.fat }) : null,
    perKg: means.protein && points.length ? means.protein / points.at(-1).kg : null,
    partialDays: logged.filter((row) => row.partial).length,
    water: {
      meanMl: average(watered.map((row) => row.waterMl)),
      daysAtGoal: rows.filter((row) => row.waterMl >= goal.water * goal.waterMl).length,
      goalMl: goal.water * goal.waterMl, days: watered.length,
    },
    activity: { sessions: workouts.length, minutes: workouts.reduce((sum, item) => sum + item.minutes, 0), kcal: workouts.reduce((sum, item) => sum + item.kcal, 0), byActivity: [...byActivity.values()] },
    plan: usesPlan ? { meals: mealsLogged.length, followed: planned.length, partly: partlyPlanned.length - planned.length } : null,
    weight: inRange.length ? { first: inRange[0], last: inRange.at(-1), trend: weeklyTrend(points, to), count: inRange.length } : null,
    topFoods: [...foods.values()].sort((a, b) => b.times - a.times || b.grams - a.grams).slice(0, 10),
  };
}

export const periodText = (report) => `${fullDate.format(fromKey(report.from))} a ${fullDate.format(fromKey(report.to))}`;
const kcalText = (value) => value === null ? '—' : `${integer.format(value)} kcal`;
const gramsText = (value) => value === null ? '—' : `${number.format(value)} g`;
const litres = (ml) => `${number.format(ml / 1000)} L`;
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });
const signed = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1, signDisplay: 'exceptZero' });

// Short lines that read well in a chat message and in the PDF summary.
export function summaryLines(report) {
  const lines = [];
  const { means, goal } = report;
  lines.push(['Dias com registro alimentar', `${report.loggedDays} de ${report.days}`]);
  if (report.loggedDays) {
    lines.push(['Energia média', `${kcalText(means.kcal)}/dia (referência ${integer.format(goal.kcal)} kcal)`]);
    lines.push(['Proteína média', `${gramsText(means.protein)}/dia${goal.protein ? ` (meta ${integer.format(goal.protein)} g)` : ''}${report.perKg ? ` · ${number.format(report.perKg)} g/kg` : ''}`]);
    lines.push(['Carboidrato médio', `${gramsText(means.carbs)}/dia`]);
    lines.push(['Gordura média', `${gramsText(means.fat)}/dia`]);
    if (means.fiber) lines.push(['Fibras médias', `${gramsText(means.fiber)}/dia`]);
    if (report.split) lines.push(['Distribuição da energia', `proteína ${percent.format(report.split.protein)} · carboidrato ${percent.format(report.split.carbs)} · gordura ${percent.format(report.split.fat)}`]);
  }
  if (report.water.days) lines.push(['Água', `média de ${litres(report.water.meanMl)}/dia · meta (${litres(report.water.goalMl)}) atingida em ${report.water.daysAtGoal} de ${report.days} dias`]);
  lines.push(['Atividade física', report.activity.sessions ? `${report.activity.sessions} ${report.activity.sessions === 1 ? 'treino' : 'treinos'}, ${integer.format(report.activity.minutes)} min no total (${report.activity.byActivity.map((item) => `${item.label} ${item.sessions}×`).join(', ')})` : 'nenhum treino registrado']);
  if (report.weight) {
    const { first, last, trend } = report.weight;
    const change = last.kg - first.kg;
    lines.push(['Peso', first.key === last.key ? `${number.format(last.kg)} kg` : `${number.format(first.kg)} kg → ${number.format(last.kg)} kg (${signed.format(change)} kg)${trend !== null ? ` · tendência ${signed.format(trend)} kg/semana` : ''}`]);
  }
  if (report.plan) lines.push(['Adesão ao plano', `${report.plan.followed} de ${report.plan.meals} refeições registradas seguiram o plano (${percent.format(report.plan.followed / report.plan.meals)})${report.plan.partly ? `; ${report.plan.partly} em parte` : ''}`]);
  return lines;
}

export function reportText(report, name) {
  const lines = [`*Relatório GRAMA*${name ? ` · ${name}` : ''}`, periodText(report), ''];
  for (const [label, value] of summaryLines(report)) lines.push(`• ${label}: ${value}`);
  if (report.topFoods.length) {
    lines.push('', '*Alimentos mais frequentes*');
    lines.push(report.topFoods.slice(0, 8).map((item) => `${item.name} (${item.times}×)`).join(', '));
  }
  if (report.loggedDays) {
    lines.push('', '*Dia a dia*');
    for (const row of report.rows) {
      if (!row.logged && !row.waterMl && !row.workouts.length) continue;
      const parts = [row.logged ? `${integer.format(row.kcal)} kcal, P ${integer.format(row.protein)} g` : 'sem refeições'];
      if (row.waterMl) parts.push(`água ${litres(row.waterMl)}`);
      if (row.exercise.minutes) parts.push(`treino ${integer.format(row.exercise.minutes)} min`);
      if (row.weight) parts.push(`${number.format(row.weight)} kg`);
      lines.push(`${row.label}: ${parts.join(' · ')}`);
    }
  }
  if (report.partialDays) lines.push('', `Obs.: ${report.partialDays} ${report.partialDays === 1 ? 'dia tem' : 'dias têm'} alimentos sem todos os valores nutricionais.`);
  lines.push('', 'Valores estimados pela TACO, IBGE e rótulos (Open Food Facts).');
  return lines.join('\n');
}
