import assert from 'node:assert/strict';
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import test from 'node:test';
import ece from 'http_ece';
import { encryptPayload, toBase64Url, vapidAuthorization } from '../push/src/webpush.js';
import { handleRequest, localSlot, parseReminders, runReminders, validEndpoint } from '../push/src/worker.js';

function browserSubscription() {
  const browser = createECDH('prime256v1');
  browser.generateKeys();
  const auth = randomBytes(16);
  return { browser, auth, subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: toBase64Url(browser.getPublicKey()), auth: toBase64Url(auth) } } };
}

test('encrypts a payload that a browser-side aes128gcm decoder can read', async () => {
  const { browser, auth, subscription } = browserSubscription();
  const body = await encryptPayload('{"title":"Hora de um copo de água"}', subscription);
  const plain = ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: browser, authSecret: auth });
  assert.equal(plain.toString('utf8'), '{"title":"Hora de um copo de água"}');
});

test('signs a VAPID token for the push service origin with ES256', async () => {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  const publicKey = toBase64Url(await crypto.subtle.exportKey('raw', keys.publicKey));
  const { d } = await crypto.subtle.exportKey('jwk', keys.privateKey);
  const header = await vapidAuthorization('https://web.push.apple.com/abc', { publicKey, privateKey: d, subject: 'mailto:a@b.c' }, 0);
  const [, token, key] = /^vapid t=([^,]+), k=(.+)$/.exec(header);
  assert.equal(key, publicKey);
  const [head, claims, signature] = token.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(claims, 'base64url')), { aud: 'https://web.push.apple.com', exp: 43200, sub: 'mailto:a@b.c' });
  const jwk = await crypto.subtle.exportKey('jwk', keys.publicKey);
  assert.ok(verify('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
});

test('accepts only push service endpoints and quarter-hour reminders', () => {
  assert.ok(validEndpoint('https://web.push.apple.com/QK'));
  assert.ok(validEndpoint('https://wns2-par02p.notify.windows.com/w/?token=1'));
  for (const value of ['http://fcm.googleapis.com/x', 'https://evil.example.com/x', 'https://fcm.googleapis.com.evil.com/x', 42]) assert.equal(validEndpoint(value), false);
  assert.deepEqual(parseReminders([{ time: '08:00', kind: 'meal' }]), [{ time: '08:00', kind: 'meal' }]);
  for (const value of [[{ time: '08:10', kind: 'meal' }], [{ time: '24:00', kind: 'water' }], [{ time: '08:00', kind: 'spam' }], 'x']) assert.equal(parseReminders(value), null);
  assert.equal(localSlot('America/Sao_Paulo', Date.UTC(2026, 11, 1, 11, 7)), '08:00');
});

function fakeDatabase(rows = []) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return { bind: (...args) => ({ run: async () => { calls.push({ sql, args }); } }), all: async () => ({ results: rows }) };
    },
  };
}

test('stores subscriptions only from the app origin', async () => {
  const { subscription } = browserSubscription();
  const DB = fakeDatabase();
  const env = { ALLOWED_ORIGIN: 'https://gramas.pages.dev', DB };
  const request = (origin, body) => new Request('https://push.example/subscription', { method: 'PUT', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const good = { subscription, timeZone: 'America/Sao_Paulo', reminders: [{ time: '12:30', kind: 'meal' }] };
  assert.equal((await handleRequest(request('https://outro.site', good), env)).status, 403);
  assert.equal((await handleRequest(request('https://gramas.pages.dev', { ...good, timeZone: 'Marte/Base' }), env)).status, 400);
  const ok = await handleRequest(request('https://gramas.pages.dev', good), env);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://gramas.pages.dev');
  assert.equal(DB.calls[0].args[0], subscription.endpoint);
});

test('sends due reminders in each time zone and forgets expired subscriptions', async () => {
  const row = (endpoint, timeZone, time) => ({ endpoint, p256dh: 'p', auth: 'a', time_zone: timeZone, reminders: JSON.stringify([{ time, kind: 'meal' }]) });
  const DB = fakeDatabase([row('https://a', 'America/Sao_Paulo', '12:30'), row('https://b', 'Europe/Lisbon', '12:30'), row('https://c', 'America/Sao_Paulo', '12:30')]);
  const sent = [];
  const result = await runReminders({ DB }, Date.UTC(2026, 11, 1, 15, 31), async (subscription, payload) => {
    sent.push([subscription.endpoint, payload.body]);
    return { status: subscription.endpoint === 'https://c' ? 410 : 201 };
  });
  assert.deepEqual(sent.map(([endpoint]) => endpoint), ['https://a', 'https://c']);
  assert.match(sent[0][1], /almoço/);
  assert.deepEqual(result, { sent: 2, expired: 1 });
  assert.deepEqual(DB.calls.at(-1).args, ['https://c']);
});
