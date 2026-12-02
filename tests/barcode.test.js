import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchProduct, lookupCode, productToFood, validBarcode } from '../src/barcode.js';

test('barcodes are accepted only with a correct check digit', () => {
  assert.equal(validBarcode('7891000100103'), '7891000100103');
  assert.equal(validBarcode('7891000100104'), null);
  assert.equal(validBarcode('96385074'), '96385074');
  assert.equal(validBarcode('036000291452'), '036000291452');
  assert.equal(validBarcode('12345'), null);
  assert.equal(lookupCode('036000291452'), '0036000291452');
});

test('label data becomes a diary food per 100 g', () => {
  const food = productToFood({
    product_name_pt: 'Iogurte natural integral', brands: 'Nestlé,Outra', serving_size: '1 pote (170 g)', serving_quantity: 170,
    nutriments: { 'energy-kcal_100g': 63.4, proteins_100g: 3.8, carbohydrates_100g: 4.9, fat_100g: 3.1, fiber_100g: 0, sodium_100g: 0.052 },
  }, '7891000100103');
  assert.equal(food.name, 'Iogurte natural integral, Nestlé');
  assert.deepEqual([food.kcal, food.protein, food.carbs, food.fat], [63, 3.8, 4.9, 3.1]);
  assert.equal(food.sodium, 52);
  assert.equal(food.source, 'OFF');
  assert.deepEqual(food.measures, [{ label: 'Porção do rótulo (1 pote (170 g))', grams: 170 }]);
});

test('missing values stay blank and kilojoules are converted', () => {
  const food = productToFood({ product_name: 'Barra de cereal', nutriments: { energy_100g: 1674, salt_100g: 0.5 } }, '96385074');
  assert.equal(food.kcal, 400);
  assert.equal(food.protein, '');
  assert.equal(food.sodium, 200);
  assert.deepEqual(food.measures, []);
});

test('lookup tells an unknown product from a failed connection', async () => {
  const reply = (status, body) => async () => ({ status, ok: status < 400, json: async () => body });
  assert.equal(await fetchProduct('7891000100103', reply(404, { status: 0 })), null);
  assert.equal(await fetchProduct('7891000100103', reply(200, { status: 0 })), null);
  await assert.rejects(fetchProduct('7891000100103', reply(503, {})));
  const food = await fetchProduct('7891000100103', reply(200, { status: 1, product: { product_name: 'Leite', nutriments: { 'energy-kcal_100g': 61 } } }));
  assert.equal(food.name, 'Leite');
});
