import assert from 'node:assert/strict';
import test from 'node:test';
import { extractDietOptions, knownPlannedFood, menuItems, parsePlannedFood } from '../src/diet-menu.js';

test('extracts labeled meal choices and preserves their weekdays across formats', () => {
  const plan = `Segunda-feira
  07:30 Café da manhã
  1 banana
  Almoço — Opção 1
  Arroz branco cozido: 100 g + Feijão carioca cozido: 80 g
  Opção 2: 150 g de batata inglesa cozida
  Terça-feira: Jantar
  Peito de frango grelhado
  125,5 g
  Orientações:
  Beba água.`;
  const result = extractDietOptions(plan);
  assert.deepEqual(result.map(({ name, day }) => [name, day]), [
    ['Café da manhã', 1], ['Almoço · Opção 1', 1], ['Almoço · Opção 2', 1], ['Jantar', 2],
  ]);
  assert.deepEqual(result.map(({ items }) => items.map(({ grams }) => grams)), [[null], [100, 80], [150], [125.5]]);
});

test('does not infer mass from household measures or combine alternatives', () => {
  assert.deepEqual(parsePlannedFood('1 xícara de arroz'), { name: '1 xícara de arroz', grams: null });
  assert.equal(parsePlannedFood('Frango ou peixe (120 g)').alternative, true);
  assert.deepEqual(menuItems('Arroz (120 g); Feijão — 75,5 g').map(({ grams }) => grams), [120, 75.5]);
  assert.equal(knownPlannedFood(' FEIJAO CARIOCA COZIDO ')?.name, 'Feijão, carioca, cozido');
  assert.equal(knownPlannedFood('Feijão'), null);
});
