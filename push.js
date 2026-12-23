'use strict';
/* Uygulama kapalıyken gelen bildirim: GitHub'daki zamanlı görev (araclar/bildirim.mjs) saatinde telefona "uyan" sinyali
   yollar, mesajı sw.js yazar. Anahtar bu telefonda üretilir; yalnız kullanıcının GitHub'a girdiği kodda bulunur, yedeğe girmez.
   app.js'ten ÖNCE yüklenir (yalnızca tanım). */

const PSH = 'zincir.push', PSH_DEPO = 'https://github.com/beratkul29-png/Zincir';
let psh = null, pshSon = 0, pshUc = null;       // { jwk, uc, t, tarih } · son sinyal · şu anki bildirim adresi
const pshB64 = d => btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pshYaz = () => localStorage.setItem(PSH, JSON.stringify(psh));
const pshVar = () => 'PushManager' in window && 'serviceWorker' in navigator;
// yok: kurulmadı · bekliyor: kod kopyalandı, sinyal gelmedi · acik · degisti: saat ya da adres değişti · sustu: günlerdir sinyal yok
function pshDurum() {
  if (!psh || !psh.kopya) return 'yok';
  if ((pshUc && pshUc !== psh.uc) || String(hatSaatleri()) !== String(psh.t)) return 'degisti';
  if (pshSon < psh.kopya) return Date.now() - psh.kopya > 2 * 864e5 ? 'sustu' : 'bekliyor';
  return Date.now() - pshSon > 2 * 864e5 ? 'sustu' : 'acik';
}
const PSH_YAZI = {
  yok: 'GitHub hesabın saatinde telefona sinyal yollar, uygulama tamamen kapalıyken de bildirim gelir. Bir kez kurulur.',
  bekliyor: 'Kod kopyalandı. GitHub\'a kaydettiysen ilk sinyal gelince burası ✓ olur.',
  degisti: 'Hatırlatma saatin ya da telefonun kaydı değişti. Yeni kodu GitHub\'daki eskisinin yerine yapıştır.',
  sustu: 'Birkaç gündür sinyal gelmiyor. GitHub\'da "Bildirim" görevinin açık olduğuna bak ya da kodu yenile.',
};
async function pshHazirla() {
  try {
    if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') return tost('Bildirim izni verilmedi');
    S.ayar.bildirim = true; kaydet();
    if (!psh) {
      const c = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const { x, y, d } = await crypto.subtle.exportKey('jwk', c.privateKey);
      psh = { jwk: { x, y, d }, acik: pshB64(await crypto.subtle.exportKey('raw', c.publicKey)) };
    }
    const r = await navigator.serviceWorker.ready; let a = await r.pushManager.getSubscription();
    if (a && pshB64(a.options.applicationServerKey) !== psh.acik) { await a.unsubscribe(); a = null; }
    if (!a) a = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: psh.acik });
    pshUc = a.endpoint; psh.hazir = { uc: a.endpoint, t: hatSaatleri() }; pshYaz(); pshAc();
  } catch (e) { tost('Bu telefonda kurulamadı, internetini kontrol edip yeniden dene'); }
}
const pshKod = () => pshB64(new TextEncoder().encode(JSON.stringify({ e: psh.hazir.uc, ...psh.jwk, t: psh.hazir.t })));
function pshAc() {
  if (!psh || !psh.hazir) return pshHazirla();
  const eski = !!psh.kopya, bag = PSH_DEPO + '/settings/secrets/actions/' + (eski ? 'BILDIRIM' : 'new');
  sayfacikAc(`<h3>🔔 Kapalıyken bildirim</h3><ol class="adimlar">
    <li><b>Kodu kopyala</b><span>Bu kod şifre gibidir, kimseye gönderme. Yalnızca GitHub'daki kutuya yapıştır.</span><button class="btn ana" data-is="psh-kopya">Kodu kopyala</button></li>
    <li><b>GitHub'a yapıştır</b><span>${eski ? '<b>Value</b> kutusuna yapıştırıp <b>Update secret</b> de. Sayfa açılmazsa kod daha önce kaydedilmemiştir, <b>New repository secret</b> ile <b>BILDIRIM</b> adıyla ekle.' : '<b>Name</b> kutusuna <b>BILDIRIM</b> yaz, <b>Secret</b> kutusuna kodu yapıştır, <b>Add secret</b> de. Giriş isterse GitHub hesabınla gir.'}</span>
      <a class="btn" href="${bag}" target="_blank" rel="noopener">GitHub'ı aç</a></li>
    <li><b>Dene</b><span>Açılan sayfada <b>Run workflow</b> düğmesine iki kez bas, sonra uygulamayı kapat. Bir dakika içinde bildirim gelir.</span>
      <a class="btn" href="${PSH_DEPO}/actions/workflows/bildirim.yml" target="_blank" rel="noopener">Deneme sayfasını aç</a></li></ol>
    <div class="butonlar" style="margin-top:12px"><button class="btn" data-is="hat-kur">Geri</button><button class="btn" data-is="tamam-kapat">Tamam</button></div>`);
}
function pushTikla(is) {
  if (is === 'psh-ac') { pshHazirla(); return false; }
  if (is === 'psh-kopya') {
    navigator.clipboard.writeText(pshKod()).then(() => {
      Object.assign(psh, psh.hazir, { kopya: Date.now() }); pshYaz(); tost('Kod kopyalandı, şimdi GitHub\'a yapıştır');
    }, () => tost('Kopyalanamadı, yeniden dokun'));
    return false;
  }
  return undefined;
}
async function pshTara() {
  if (!pshVar()) return;
  try {
    const r = await navigator.serviceWorker.getRegistration(), a = r && await r.pushManager.getSubscription();
    pshUc = a ? a.endpoint : psh && psh.kopya ? 'yok' : null;
    const s = await (await caches.open('zincir-durum')).match('sinyal'); pshSon = s ? Number(await s.text()) : 0;
  } catch (e) { return; }
  if (U.sayfa === 'bugun' && $('#perde').hidden) ciz();
}
function pushBaslat() {
  try { psh = JSON.parse(localStorage.getItem(PSH)); } catch (e) { psh = null; }
  pshTara();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pshTara(); });
}
