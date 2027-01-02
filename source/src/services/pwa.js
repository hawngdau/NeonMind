/* pwa.js — service worker registration, install prompt and update notice.
   Does nothing in the single-file build or when opened from a local file. */

let deferred = null, waiting = null;
const listeners = [];
const changed = () => listeners.forEach(f => f());
export const PWA = {
  onChange: f => listeners.push(f),
  canInstall: () => !!deferred,
  updateReady: () => !!waiting,
  async install() {
    if (!deferred) return false;
    const event = deferred; deferred = null;
    event.prompt();
    const choice = await event.userChoice; changed();
    return choice.outcome === 'accepted';
  },
  applyUpdate() {
    if (!waiting) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    waiting.postMessage('skip-waiting');
  },
  start() {
    if (!document.querySelector('link[rel="manifest"]') || !('serviceWorker' in navigator) || !/^https?:$/.test(window.location.protocol)) return;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; changed(); });
    window.addEventListener('appinstalled', () => { deferred = null; changed(); });
    navigator.serviceWorker.register('sw.js').then(reg => {
      const ready = w => { waiting = w; changed(); };
      if (reg.waiting && navigator.serviceWorker.controller) ready(reg.waiting);
      /* a long-open game still hears about new versions */
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(w); });
      });
    }).catch(() => { /* the game works without it */ });
  }
};
