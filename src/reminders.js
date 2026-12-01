import { timeToMinute } from './hydration.js';

export const pushServer = import.meta.env?.VITE_PUSH_URL || '';
const publicKey = import.meta.env?.VITE_VAPID_PUBLIC_KEY || '';

export const reminderDefaults = { meal: { on: true, times: ['08:00', '12:30', '19:30'] }, water: { on: true } };

export function remindersAvailable() {
  return Boolean(pushServer && publicKey && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
}

export function needsInstall() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return ios && !(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
}

const pad = (value) => String(value).padStart(2, '0');
const toTime = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;

// Water reminders every two hours inside the hydration window, rounded to the quarter hour the server uses.
export function waterTimes(start = '08:00', end = '22:00') {
  const first = timeToMinute(start);
  const last = timeToMinute(end);
  if (first === null || last === null) return [];
  const times = [];
  for (let minute = Math.ceil((first + 120) / 15) * 15; minute <= last && times.length < 7; minute += 120) times.push(toTime(minute));
  return times;
}

export function reminderList(settings, goal) {
  const list = [];
  if (settings.meal.on) for (const time of settings.meal.times) list.push({ time, kind: 'meal' });
  if (settings.water.on) for (const time of waterTimes(goal.hydrationStart, goal.hydrationEnd)) list.push({ time, kind: 'water' });
  const seen = new Set();
  return list.filter((item) => !seen.has(item.time) && seen.add(item.time)).slice(0, 12);
}

function applicationServerKey() {
  const base64 = publicKey.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function call(method, body) {
  const response = await fetch(new URL('/subscription', pushServer), { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error('server');
}

export async function enableReminders(reminders) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('permission');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey() });
  await call('PUT', { subscription: subscription.toJSON(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, reminders });
}

export async function disableReminders() {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  await call('DELETE', { endpoint: subscription.endpoint }).catch(() => {});
  await subscription.unsubscribe();
}
