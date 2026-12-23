/* Keddy bildirimleri: Workbox service worker'ına importScripts ile eklenir.
 * Bildirime dokununca uygulamayı ilgili ekranda açar; ana ekrana eklenmiş Chrome'da
 * arka planda (periodic background sync) seri hatırlatmasını kontrol eder.
 * Karar mantığı src/lib/notify.ts içindeki reminderDue ile aynıdır. */
const CS_STATE_KEY = 'catstanbul.notify.reminder';
const CS_TAG = 'catstanbul-reminder';

function csDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('keyval-store');
    req.onupgradeneeded = () => req.result.createObjectStore('keyval');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function csGet(key) {
  const db = await csDb();
  return new Promise((resolve, reject) => {
    const r = db.transaction('keyval', 'readonly').objectStore('keyval').get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function csSet(key, value) {
  const db = await csDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('keyval', 'readwrite');
    tx.objectStore('keyval').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
function csDayKey(d) {
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

async function csCheckReminder() {
  const s = await csGet(CS_STATE_KEY);
  if (!s || !s.enabled) return;
  const now = new Date();
  const today = csDayKey(now);
  const h = now.getHours();
  if (s.lastSentDay === today) return;
  if (s.day === today && s.allDone) return;
  if (h < s.hour) return;
  if (s.quiet && (h >= 22 || h < 8)) return;
  // Uygulama açıksa hatırlatmayı sayfa kendisi gösterir.
  const open = await self.clients.matchAll({ type: 'window' });
  if (open.some((c) => c.visibilityState === 'visible')) return;
  const text = s.day === today ? s.today : s.next;
  await self.registration.showNotification(text.title, {
    body: text.body,
    icon: 'icon-192.png',
    badge: 'badge-96.png',
    tag: 'streak',
    data: { url: '#/tasks' },
  });
  await csSet(CS_STATE_KEY, { ...s, lastSentDay: today });
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === CS_TAG) event.waitUntil(csCheckReminder());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const hash = (event.notification.data && event.notification.data.url) || '#/map';
  const url = new URL(self.registration.scope).href.replace(/#.*$/, '') + hash.replace(/^[^#]*/, '');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope)) {
          return c.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : w)).catch(() => self.clients.openWindow(url));
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
