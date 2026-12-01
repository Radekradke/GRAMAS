import assert from 'node:assert/strict';
import test from 'node:test';
import { backupFileName, backupSummary, createBackup, decodeBytes, encodeBytes, parseBackup } from '../src/backup.js';

const state = {
  days: { '2026-12-01': { water: 3, entries: [{ id: 'a', name: 'Arroz', grams: 100, kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }] }, '2026-12-02': { water: 0, entries: [] } },
  recipes: [{ id: 'r', name: 'Salada' }],
  goal: { kcal: 2000, water: 8 },
};

test('round-trips the diary, theme and binary diet attachments', () => {
  const bytes = new Uint8Array(70000).map((_, index) => index % 256);
  const diet = { title: 'Plano', text: '', link: null, menu: [{ id: 'm' }], files: [{ id: 'f', name: 'plano.pdf', type: 'application/pdf', bytes: bytes.buffer }] };
  const restored = parseBackup(createBackup({ state, diet, theme: 'dark' }, new Date('2026-12-01T10:00:00Z')));
  assert.deepEqual(restored.state, state);
  assert.equal(restored.theme, 'dark');
  assert.equal(restored.exportedAt.toISOString(), '2026-12-01T10:00:00.000Z');
  assert.deepEqual(new Uint8Array(restored.diet.files[0].bytes), bytes);
  assert.deepEqual(restored.diet.menu, [{ id: 'm' }]);
  assert.equal(parseBackup(createBackup({ state, diet: null, theme: 'light' })).diet, null);
});

test('rejects files that are not GRAMA backups and backups from newer versions', () => {
  for (const text of ['', 'nope', '{}', JSON.stringify({ format: 'grama-backup', version: 1, state: { days: [] } })]) {
    assert.throws(() => parseBackup(text), /backup-invalid/);
  }
  const badFile = JSON.stringify({ format: 'grama-backup', version: 1, state, diet: { files: [{ name: 'x.html', type: 'text/html', bytes: '' }] } });
  assert.throws(() => parseBackup(badFile), /backup-invalid/);
  assert.throws(() => parseBackup(JSON.stringify({ format: 'grama-backup', version: 99, state })), /backup-newer/);
});

test('names the file by date and summarises its contents', () => {
  assert.equal(backupFileName(new Date(2026, 0, 5)), 'grama-backup-2026-01-05.json');
  assert.deepEqual(backupSummary(state), { days: 1, recipes: 1 });
  assert.deepEqual(new Uint8Array(decodeBytes(encodeBytes(new Uint8Array([0, 255, 7]).buffer))), new Uint8Array([0, 255, 7]));
});
