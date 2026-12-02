import test from 'node:test';
import assert from 'node:assert/strict';
import { energyAverage, movingAverage, parseKg, trendReading, weeklySeries, weeklyTrend, weightPoints } from '../src/body.js';
import { advance, fromKey, toKey } from '../src/data.js';

const key = (offset) => toKey(advance(fromKey('2026-12-02'), offset));

test('weights are read with comma or point', () => {
  assert.equal(parseKg('68,4'), 68.4);
  assert.equal(parseKg('102.25'), 102.25);
  assert.equal(parseKg('6,8'), null);
  assert.equal(parseKg('abc'), null);
});

test('a steady loss of half a kilo a week is found through daily noise', () => {
  const days = {};
  for (let offset = -27; offset <= 0; offset += 1) {
    const noise = [0.4, -0.3, 0.1, -0.2, 0.3, -0.4, 0][(offset + 28) % 7];
    days[key(offset)] = { entries: [{ kcal: 900, grams: 200 }], water: 0, bodyWeight: 80 - (offset + 27) * (0.5 / 7) + noise };
  }
  const points = weightPoints(days);
  const trend = weeklyTrend(points, '2026-12-02');
  assert.ok(Math.abs(trend - -0.5) < 0.08, String(trend));
  const smooth = movingAverage(points);
  assert.ok(Math.abs(smooth.at(-1).kg - (80 - 24 * 0.5 / 7)) < 0.15);
  assert.equal(Math.round(energyAverage(days, '2026-12-02').kcal), 1800);
  assert.equal(trendReading(trend, 'lose').tone, 'good');
  const weeks = weeklySeries(days, '2026-12-02', 5);
  assert.equal(weeks.length, 5);
  assert.equal(weeks[0].kg, null);
  assert.ok(weeks[4].kg < weeks[1].kg);
});

test('no trend without enough points', () => {
  const points = [{ key: key(-2), kg: 70 }, { key: key(0), kg: 69.5 }];
  assert.equal(weeklyTrend(points, '2026-12-02'), null);
  assert.equal(trendReading(-1.4, 'lose').tone, 'warn');
});
