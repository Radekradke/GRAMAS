const listeners = new Set();
let waiting = null;

function announce(worker) {
  waiting = worker;
  for (const listener of listeners) listener(true);
}

export function onUpdateReady(listener) {
  listeners.add(listener);
  if (waiting) listener(true);
  return () => listeners.delete(listener);
}

// Activates the downloaded version; the page reloads once the new worker takes control.
export function applyUpdate() {
  if (!waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  waiting.postMessage('skip-waiting');
}

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      if (registration.waiting && navigator.serviceWorker.controller) announce(registration.waiting);
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) announce(installing);
        });
      });
      // Installed PWAs on iOS can stay open for days, so look for a new version whenever the app comes back.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    } catch (error) {
      console.warn(error);
    }
  }, { once: true });
}
