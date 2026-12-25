// Trinity Mark 360 service worker: the app opens instantly and works without a connection.
// Pages: network first, falling back to the saved copy of that page, then to the office system. Built files (hashed names) and icons: saved copy first.
// Database calls (Supabase) always go to the network.
const CACHE = 'tm360-v1';
const SHELL = ['/', '/office', '/manifest.webmanifest', '/trinity-mark-logo.svg', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // Digital business cards (/card/...): the latest from the network, the saved copy when offline.
  if (url.pathname.startsWith('/card/')) {
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }))); // the NFC link adds ?save
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname, copy)); }
      return res;
    }).catch(() => caches.match(url.pathname).then(hit => hit || caches.match('/office'))));
    return;
  }

  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/face-models/') || SHELL.includes(url.pathname) || url.hostname.endsWith('gstatic.com')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});

// Phone pop-ups (Web Push): the push-send function sends {title, body, url}.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Trinity Mark 360', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', data: { url: d.url || '/office' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/office', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(w => w.url.startsWith(self.location.origin));
    if (c) return c.focus().then(() => ('navigate' in c ? c.navigate(url) : null));
    return self.clients.openWindow(url);
  }));
});
