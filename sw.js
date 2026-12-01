// Zincir service worker: çevrimdışı çalışma + hatırlatıcı bildirimi
const SURUM = 'zincir-v1';
const DOSYALAR = ['./', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== SURUM && k !== 'zincir-durum').map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

// Önce ağ (güncel sürüm gelsin), ağ yoksa önbellek
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(r => {
      const kopya = r.clone();
      caches.open(SURUM).then(c => c.put(e.request, kopya)).catch(() => {});
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});

// Kurulu uygulamada tarayıcı izin verirse arka planda ara sıra çalışır (garantisi yok)
self.addEventListener('periodicsync', e => {
  if (e.tag === 'gunluk-hatirlatma') e.waitUntil(arkaPlanHatirlat());
});

async function arkaPlanHatirlat() {
  const c = await caches.open('zincir-durum');
  const r = await c.match('durum');
  if (!r) return;
  const d = await r.json();
  if (!d.bildirim) return;
  const simdi = new Date();
  const p = n => String(n).padStart(2, '0');
  const bugun = `${simdi.getFullYear()}-${p(simdi.getMonth() + 1)}-${p(simdi.getDate())}`;
  const saat = `${p(simdi.getHours())}:${p(simdi.getMinutes())}`;
  if (saat < d.saat || d.sonBildirim === bugun || d.tamamGun === bugun) return;
  await self.registration.showNotification('Zinciri kırma! ⛓', {
    body: 'Bugünkü alışkanlıklarını henüz işaretlemedin.',
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'gunluk'
  });
  d.sonBildirim = bugun;
  await c.put('durum', new Response(JSON.stringify(d)));
}
