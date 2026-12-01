import { sendPush } from './webpush.js';

// Only the browsers' own push services are accepted, so the server never posts to arbitrary URLs.
const pushHosts = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
const kinds = new Set(['meal', 'water']);
// The free Workers plan allows 50 outgoing requests per run.
const maxSendsPerRun = 45;

function cors(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGIN || '').split(',').map((item) => item.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return null;
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
}

const json = (body, status, headers) => new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

export function validEndpoint(value) {
  if (typeof value !== 'string' || value.length > 1024) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && pushHosts.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
}

function validTimeZone(value) {
  if (typeof value !== 'string' || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function parseReminders(value) {
  if (!Array.isArray(value) || value.length > 12) return null;
  const result = [];
  for (const item of value) {
    const match = /^([01]\d|2[0-3]):(00|15|30|45)$/.exec(item?.time ?? '');
    if (!match || !kinds.has(item.kind)) return null;
    result.push({ time: item.time, kind: item.kind });
  }
  return result;
}

export async function handleRequest(request, env) {
  const headers = cors(request, env);
  if (!headers) return new Response('Origem não permitida', { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const url = new URL(request.url);
  if (url.pathname !== '/subscription') return json({ error: 'not-found' }, 404, headers);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'invalid-json' }, 400, headers);
  }
  const endpoint = body?.subscription?.endpoint ?? body?.endpoint;
  if (!validEndpoint(endpoint)) return json({ error: 'invalid-endpoint' }, 400, headers);

  if (request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM subscriptions WHERE endpoint = ?').bind(endpoint).run();
    return json({ ok: true }, 200, headers);
  }
  if (request.method !== 'PUT') return json({ error: 'method' }, 405, headers);
  const { p256dh, auth } = body.subscription.keys || {};
  const reminders = parseReminders(body.reminders);
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || p256dh.length > 200 || auth.length > 100 || !reminders || !validTimeZone(body.timeZone)) {
    return json({ error: 'invalid-subscription' }, 400, headers);
  }
  await env.DB.prepare(`INSERT INTO subscriptions (endpoint, p256dh, auth, time_zone, reminders, updated_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, time_zone = excluded.time_zone, reminders = excluded.reminders, updated_at = excluded.updated_at`)
    .bind(endpoint, p256dh, auth, body.timeZone, JSON.stringify(reminders), Date.now()).run();
  return json({ ok: true }, 200, headers);
}

// The local time rounded down to the quarter hour, so a run that starts a little late still matches.
export function localSlot(timeZone, now) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now));
  const hour = parts.find((part) => part.type === 'hour').value;
  const minute = Number(parts.find((part) => part.type === 'minute').value);
  return `${hour}:${String(minute - minute % 15).padStart(2, '0')}`;
}

export function message(kind, time) {
  if (kind === 'water') return { title: 'Hora de um copo de água', body: 'Registre no GRAMA para acompanhar a sua meta do dia.', tag: 'grama-water' };
  const hour = Number(time.slice(0, 2));
  const meal = hour < 11 ? 'o café da manhã' : hour < 15 ? 'o almoço' : hour < 18 ? 'o lanche' : 'o jantar';
  return { title: 'Seu diário te espera', body: `Que tal registrar ${meal}? Leva menos de um minuto.`, tag: 'grama-meal' };
}

export async function runReminders(env, now, send = sendPush) {
  const { results } = await env.DB.prepare('SELECT endpoint, p256dh, auth, time_zone, reminders FROM subscriptions').all();
  const vapid = { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT };
  let sent = 0;
  const expired = [];
  for (const row of results) {
    if (sent >= maxSendsPerRun) break;
    let slot;
    try {
      slot = localSlot(row.time_zone, now);
    } catch {
      continue;
    }
    const due = JSON.parse(row.reminders).find((item) => item.time === slot);
    if (!due) continue;
    sent++;
    try {
      const response = await send({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }, { ...message(due.kind, due.time), url: '/' }, vapid);
      if (response.status === 404 || response.status === 410) expired.push(row.endpoint);
    } catch {}
  }
  for (const endpoint of expired) await env.DB.prepare('DELETE FROM subscriptions WHERE endpoint = ?').bind(endpoint).run();
  return { sent, expired: expired.length };
}

export default {
  fetch: handleRequest,
  scheduled(event, env, context) {
    context.waitUntil(runReminders(env, event.scheduledTime));
  },
};
