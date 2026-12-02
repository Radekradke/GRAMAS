import test from 'node:test';
import assert from 'node:assert/strict';
import { commonFoods, entryFields, findFood, foodByName, foods, searchCatalog } from '../src/catalog.js';

test('the catalog joins TACO and IBGE with valid, unique rows', () => {
  assert.ok(foods.length > 2000);
  assert.equal(new Set(foods.map((food) => food.id)).size, foods.length);
  for (const food of foods) {
    assert.ok(food.name && ['TACO', 'IBGE'].includes(food.source), food.id);
    for (const key of ['kcal', 'protein', 'carbs', 'fat']) assert.ok(Number.isFinite(food[key]) && food[key] >= 0, `${food.id} ${key}`);
    for (const measure of food.measures) assert.ok(measure.label && measure.grams > 0, food.id);
  }
});

test('search ranks everyday foods first and understands regional names', () => {
  assert.equal(searchCatalog('arroz')[0].name, 'Arroz, tipo 1, cozido');
  assert.ok(searchCatalog('feijao').slice(0, 2).some((food) => food.name === 'Feijão, carioca, cozido'));
  assert.match(searchCatalog('leite')[0].name, /^Leite de vaca integral/);
  assert.ok(searchCatalog('aipim').some((food) => /Mandioca/.test(food.name)));
  assert.ok(searchCatalog('cacetinho').some((food) => food.name === 'Pão, trigo, francês'));
  assert.deepEqual(searchCatalog('   '), []);
  assert.deepEqual(searchCatalog('xyzw'), []);
});

test('household measures come from the IBGE survey', () => {
  const rice = findFood(foodByName('Arroz, tipo 1, cozido').id);
  assert.ok(rice.measures.some((measure) => /Colher/.test(measure.label)));
  assert.ok(commonFoods.length >= 20);
  assert.ok(commonFoods.every((food) => food.measures.length));
});

test('diary entries keep nutrition but not catalog metadata', () => {
  const fields = entryFields(foodByName('Banana, prata, crua'));
  assert.equal(fields.plant, true);
  assert.equal(fields.measures, undefined);
  assert.equal(fields.rank, undefined);
});

test('diary lists show the food first and its details after', async () => {
  const { displayName } = await import('../src/data.js');
  assert.deepEqual(displayName('Frango, peito, sem pele, grelhado'), { title: 'Frango', detail: 'peito · sem pele · grelhado' });
  assert.deepEqual(displayName('Ovo, de galinha, inteiro, cozido/10minutos'), { title: 'Ovo', detail: 'de galinha · inteiro · cozido por 10 min' });
  assert.deepEqual(displayName('Cuscuz'), { title: 'Cuscuz', detail: '' });
});
