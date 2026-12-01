import assert from 'node:assert/strict';
import test from 'node:test';
import { dietFileName, dietFileType, parseDietLink } from '../src/diet.js';

test('stores complete HTTPS links without credentials or other schemes', () => {
  assert.equal(parseDietLink(' https://wediet.app/plano?id=1 '), 'https://wediet.app/plano?id=1');
  for (const value of ['https:plan', 'http://wediet.app', 'https://a:b@wediet.app', 'javascript:alert(1)', 'https://wediet.app/ plano']) {
    assert.equal(parseDietLink(value), null);
  }
});

test('identifies supported attachments from the content and gives a safe file extension', async () => {
  assert.equal(await dietFileType(new Blob(['%PDF-1.7'])), 'application/pdf');
  assert.equal(await dietFileType(new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])])), 'image/png');
  assert.equal(await dietFileType(new Blob([new Uint8Array([255, 216, 255])])), 'image/jpeg');
  assert.equal(await dietFileType(new Blob(['RIFF1234WEBP'])), 'image/webp');
  assert.equal(await dietFileType(new Blob(['<html>'], { type: 'application/pdf' })), null);
  assert.equal(dietFileName('p/l\\ano.html', 'application/pdf'), 'plano.pdf');
});
