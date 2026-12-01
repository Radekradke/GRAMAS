import assert from 'node:assert/strict';
import test from 'node:test';
import { parseGrams, parseScaleReading } from '../src/weight.js';

test('accepts comma and point decimals and rejects missing or invalid portions', () => {
  for (const input of ['125,5', '125.5']) assert.equal(parseGrams(input), 125.5);
  assert.equal(parseGrams(',5'), 0.5);
  for (const input of ['', '0', '-50', '1e3', '1,200.50', '100001']) assert.equal(parseGrams(input), null);
});

test('accepts only one credible reading from a scale set to grams', () => {
  assert.equal(parseScaleReading('125,5 g\n', 90), 125.5);
  assert.equal(parseScaleReading('120', 90), 120);
  for (const input of ['125 kg', '125 lb', '120 25', '100\n200 g', '-125 g', '125 g?']) {
    assert.equal(parseScaleReading(input, 90), null);
  }
  assert.equal(parseScaleReading('125 g', 30), null);
});
