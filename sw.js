// Gelişim service worker: çevrimdışı çalışma + hatırlatıcı bildirimi
const SURUM = 'zincir-v12';
const DOSYALAR = ['./', 'index.html', 'style.css', 'app.js', 'ibadet.js', 'ezber.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== SURUM && k !== 'zincir-durum').map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

// Önce ağ, tarayıcı önbelleğine güvenmeden (yeni sürüm hemen gelsin), ağ yoksa önbellek
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(r => {
      const kopya = r.clone();
      caches.open(SURUM).then(c => c.put(e.request, kopya)).catch(() => {});
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./')))
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const ac = (e.notification.data || {}).ac;
    for (const c of cs) if ('focus' in c) { if (ac) c.postMessage({ ac }); return c.focus(); }
    return self.clients.openWindow(ac ? './?ac=' + ac : './');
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
  if (!d.bildirim || !Array.isArray(d.hepsi)) return;
  await izleBildir(c, d);
  const simdi = new Date();
  const p = n => String(n).padStart(2, '0');
  const bugun = `${simdi.getFullYear()}-${p(simdi.getMonth() + 1)}-${p(simdi.getDate())}`;
  const saat = `${p(simdi.getHours())}:${p(simdi.getMinutes())}`;
  if ((d.mola || []).includes(bugun)) return;               // mola günü: hatırlatma yok
  const pzt = new Date(simdi); pzt.setDate(pzt.getDate() - (pzt.getDay() + 6) % 7);
  const hafta = `${pzt.getFullYear()}-${p(pzt.getMonth() + 1)}-${p(pzt.getDate())}`;
  const yapilan = d.gun === bugun ? d.yapilan : [];
  const giden = d.bildirilen && d.bildirilen.gun === bugun ? d.bildirilen.ids : [];
  // Haftalık alışkanlık, bu haftanın hedefi tuttuysa hatırlatılmaz
  const haftaTamam = h => h.haftada && (d.hafta === hafta ? h.buHafta : 0) >= h.haftada;
  const yeni = d.hepsi.filter(h => h.saat <= saat && !haftaTamam(h)
    && !yapilan.includes(h.id) && !giden.includes(h.id));
  if (!yeni.length) return;
  const sozler = Array.isArray(d.sozler) && d.sozler.length ? d.sozler : ['Zinciri kırma!'];
  const soz = sozler[Math.floor(new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate()).getTime() / 864e5 + 0.5) % sozler.length];
  await self.registration.showNotification(yeni.length === 1 ? `${yeni[0].ad} zamanı ⏰` : 'Zinciri kırma! ⛓', {
    body: yeni.length === 1 ? soz : yeni.map(h => h.ad).join(', ') + ' · ' + soz,
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'gunluk'
  });
  d.bildirilen = { gun: bugun, ids: [...giden, ...yeni.map(h => h.id)] };
  await c.put('durum', new Response(JSON.stringify(d)));
}
// Haftanın videosu: günü ve saati geldiyse, o gün henüz haber verilmediyse
async function izleBildir(c, d) {
  const z = d.izle, s = new Date(), p = n => String(n).padStart(2, '0');
  const bugun = `${s.getFullYear()}-${p(s.getMonth() + 1)}-${p(s.getDate())}`;
  const giden = d.bildirilen && d.bildirilen.gun === bugun ? d.bildirilen.ids : [];
  if (!z || !z.gunler.includes(bugun) || `${p(s.getHours())}:${p(s.getMinutes())}` < z.saat || giden.includes('izle')) return;
  await self.registration.showNotification('🎬 Bu haftanın videosu', {
    body: `Bunu izlemen gerekiyor: ${z.ad}`, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'izle', data: { ac: 'izle' }
  });
  d.bildirilen = { gun: bugun, ids: [...giden, 'izle'] };
  await c.put('durum', new Response(JSON.stringify(d)));
}
