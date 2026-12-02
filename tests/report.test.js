import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, reportRange, reportText, summaryLines } from '../src/report.js';

const food = (meal, name, kcal, protein, grams, extra = {}) => ({ entryId: name + meal, meal, name, kcal, protein, carbs: 10, fat: 2, grams, ...extra });
const state = {
  goal: { kcal: 1800, water: 8, protein: 100 },
  profile: { objective: 'lose' },
  recipes: [],
  days: {
    '2026-11-30': { entries: [food('breakfast', 'Pão, francês', 300, 8, 50, { fromPlan: true }), food('lunch', 'Arroz, tipo 1, cozido', 128, 2.5, 200)], water: 6, waterEvents: [{ cups: 6, sizeMl: 250, minute: 600 }], bodyWeight: 80, workouts: [{ id: 'w', activityId: 'running', minutes: 30, kcal: 280 }] },
    '2026-12-02': { entries: [food('breakfast', 'Pão, francês', 300, 8, 50, { fromPlan: true }), food('dinner', 'Ovo, cozido', 146, 13.3, 100, { fromPlan: true })], water: 8, waterEvents: [{ cups: 8, sizeMl: 250, minute: 700 }], bodyWeight: 79.4 },
  },
};

test('the report averages logged days and counts the plan by meal', () => {
  const report = buildReport(state, reportRange('2026-12-02', 7));
  assert.equal(report.days, 7);
  assert.equal(report.loggedDays, 2);
  assert.equal(Math.round(report.means.kcal), Math.round((150 + 256 + 150 + 146) / 2));
  assert.deepEqual(report.plan, { meals: 4, followed: 3, partly: 0 });
  assert.equal(report.water.daysAtGoal, 1);
  assert.equal(report.activity.sessions, 1);
  assert.equal(report.weight.first.kg, 80);
  assert.equal(report.topFoods[0].name, 'Pão');
  assert.equal(report.topFoods[0].times, 2);
});

test('the text version is ready to paste in a chat', () => {
  const report = buildReport(state, reportRange('2026-12-02', 7));
  const text = reportText(report, 'Ana');
  assert.match(text, /^\*Relatório GRAMA\* · Ana/);
  assert.match(text, /3 de 4 refeições registradas seguiram o plano \(75%\)/);
  assert.match(text, /80 kg → 79,4 kg \(-0,6 kg\)/);
  assert.ok(summaryLines(report).some(([label]) => label === 'Água'));
});

test('an empty period still produces a report', () => {
  const report = buildReport({ goal: { kcal: 2000, water: 8 }, days: {} }, reportRange('2026-12-02', 14));
  assert.equal(report.loggedDays, 0);
  assert.equal(report.plan, null);
  assert.match(reportText(report), /0 de 14/);
});
