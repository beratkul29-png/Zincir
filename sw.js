// Gelişim service worker: çevrimdışı çalışma + hatırlatıcı bildirimi
const SURUM = 'zincir-v17';
const DOSYALAR = ['./', 'index.html', 'style.css', 'app.js', 'ibadet.js', 'ezber.js', 'ramazan.js', 'bulut.js', 'zincir.js', 'veri.js', 'yedek.js', 'gunluk.js', 'kutuphane.js', 'manifest.webmanifest',
  'icons/gelisim-512.png', 'icons/gelisim-maske-512.png', 'icons/gelisim-rozet.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(DOSYALAR.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(
    ks.filter(k => k !== SURUM && k !== 'zincir-durum' && k !== 'gelisim-kitap').map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});

// Önce ağ, tarayıcı önbelleğine güvenmeden (yeni sürüm hemen gelsin), ağ yoksa önbellek
self.addEventListener('fetch', e => {
  // Başka sitelere giden istekler (GitHub yedeği) önbelleğe girmez
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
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
  await orucBildir(c, d);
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
  await self.registration.showNotification(yeni.length === 1 ? `${yeni[0].ad} zamanı ⏰` : 'Zinciri kırma! 🌱', {
    body: yeni.length === 1 ? soz : yeni.map(h => h.ad).join(', ') + ' · ' + soz,
    icon: 'icons/gelisim-512.png', badge: 'icons/gelisim-rozet.png', tag: 'gunluk'
  });
  d.bildirilen = { gun: bugun, ids: [...giden, ...yeni.map(h => h.id)] };
  await c.put('durum', new Response(JSON.stringify(d)));
}
// Günde bir kez giden özel bildirim: saati geldiyse ve o gün henüz haber verilmediyse
async function tekBildir(c, d, id, bol) {
  const s = new Date(), p = n => String(n).padStart(2, '0');
  const bugun = `${s.getFullYear()}-${p(s.getMonth() + 1)}-${p(s.getDate())}`, b = bol(bugun);
  const giden = d.bildirilen && d.bildirilen.gun === bugun ? d.bildirilen.ids : [];
  if (!b || `${p(s.getHours())}:${p(s.getMinutes())}` < b.saat || giden.includes(id)) return;
  await self.registration.showNotification(b.baslik, {
    body: b.govde, icon: 'icons/gelisim-512.png', badge: 'icons/gelisim-rozet.png', tag: id, data: { ac: b.ac }
  });
  d.bildirilen = { gun: bugun, ids: [...giden, id] };
  await c.put('durum', new Response(JSON.stringify(d)));
}
// Haftanın videosu
const izleBildir = (c, d) => tekBildir(c, d, 'izle', g => d.izle && d.izle.gunler.includes(g)
  && { saat: d.izle.saat, baslik: '🎬 Bu haftanın videosu', govde: `Bunu izlemen gerekiyor: ${d.izle.ad}`, ac: 'izle' });
// Oruç gününden önceki akşam
const orucBildir = (c, d) => tekBildir(c, d, 'oruc', g => d.oruc && d.oruc.mesaj[g]
  && { saat: d.oruc.saat, baslik: '🌙 Yarın oruç var', govde: d.oruc.mesaj[g], ac: 'ramazan' });
