'use strict';
/* Kendiliğinden yedek: her değişiklikten sonra en geç bir dakika içinde ve uygulamadan çıkarken telefonun ayrı bir
   deposuna (IndexedDB) kopya alınır, her günün son hali 30 gün saklanır. app.js'ten ÖNCE yüklenir (yalnızca tanım). */

const YDK_SAKLA = 30, YDK_SORMA = 'zincir.yedekSorma';
let ydkSon = null, ydkParmak = null, ydkKurtar = null;      // son yedek { k, tarih, dolu }

function ydkIslem(kip, is) {
  return new Promise((tamam2, hata) => {
    const ac = indexedDB.open('gelisim-yedek', 1);
    ac.onupgradeneeded = () => ac.result.createObjectStore('gunler', { keyPath: 'k' });
    ac.onerror = () => hata(ac.error);
    ac.onsuccess = () => {
      const db = ac.result, t = db.transaction('gunler', kip), r = is(t.objectStore('gunler'));
      t.oncomplete = () => { db.close(); tamam2(r && r.result); };
      t.onerror = t.onabort = () => { db.close(); hata(t.error); };
    };
  });
}
const ydkHepsi = async () => (await ydkIslem('readonly', d => d.getAll())).sort((a, b) => b.tarih - a.tarih);

// once: geri yükleme / silme öncesi ayrı bir kopya
async function ydkAl(once) {
  const dolu = bltDolu(S), parmak = bltParmak();
  if (!dolu || (!once && parmak === ydkParmak)) return true;
  const gun = anah(bugun()), kayit = { k: once ? `${gun} ${simdiSaat()}` : gun, tarih: Date.now(), dolu, veri: JSON.stringify(S) };
  try {
    if (!once) {
      const eski = await ydkIslem('readonly', d => d.get(gun));
      if (eski && eski.dolu >= 10 && dolu < eski.dolu / 2) kayit.k = gun + ' az';     // kayıtlar aniden azaldıysa dolu yedek ezilmesin
    }
    await ydkIslem('readwrite', d => d.put(kayit));
    if (!once) { ydkParmak = parmak; ydkKurtar = null; localStorage.removeItem(YDK_SORMA); }
    ydkSon = { k: kayit.k, tarih: kayit.tarih, dolu };
    const l = await ydkIslem('readonly', d => d.getAllKeys()), fazla = l.sort().slice(0, -YDK_SAKLA);
    if (fazla.length) await ydkIslem('readwrite', d => { fazla.forEach(k => d.delete(k)); });
    return true;
  } catch (e) { return false; }
}
const ydkSaat = t => new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
const ydkSatir = () => `<button class="oge" data-is="ydk-ac"><div class="m">🛡️ Otomatik yedek<small>${ydkSon ? `Açık · son yedek ${ydkSaat(ydkSon.tarih)}` : 'Açık · ilk kaydınla birlikte başlar'}</small></div><span class="ok">›</span></button>`;
function ydkUyari() {
  if (!ydkKurtar) return '';
  return `<div class="uyari">🛡️ <span><b>Kayıtların boş görünüyor.</b> ${ydkSaat(ydkKurtar.tarih)} tarihli yedeğin duruyor.</span><button data-is="ydk-yukle" data-k="${ydkKurtar.k}">Geri yükle</button></div>`;
}
async function ydkAc() {
  let l = []; try { l = await ydkHepsi(); } catch (e) { return tost('Yedekler okunamadı'); }
  sayfacikAc(`<h3>🛡️ Otomatik yedek</h3><p class="not" style="margin:0 0 12px">Her değişiklikten sonra bir dakika içinde ve uygulamadan çıkarken kendiliğinden alınır. Son ${YDK_SAKLA} günün yedeği durur.</p>
    ${l.length ? `<div class="grup">${l.map(x => `<button class="oge" style="background:var(--kart2)" data-is="ydk-yukle" data-k="${x.k}"><div class="m">${ydkSaat(x.tarih)}<small>${sayi(x.dolu)} kayıt</small></div><span class="ok">Yükle ›</span></button>`).join('')}</div>` : '<div class="bos kucuk">Henüz yedek yok, ilk kaydınla birlikte alınır.</div>'}
    <p class="not">Bu yedekler telefonun içinde durur. Telefon kaybolursa diye aşağıdan bulut yedeğini de açabilirsin.</p>
    <div class="butonlar" style="margin-top:12px"><button class="btn" data-is="kapat">Kapat</button><button class="btn" data-is="blt-ac">☁️ Bulut yedeği</button></div>`);
}
async function ydkYukle(k) {
  try {
    const x = await ydkIslem('readonly', d => d.get(k)), v = JSON.parse(x.veri);
    if (!confirm(`${ydkSaat(x.tarih)} tarihli yedek (${x.dolu} kayıt) yüklensin mi? Şu anki halin de ayrıca saklanır.`)) return;
    if (!await ydkAl(true)) return tost('Şu anki halin saklanamadı, yükleme yapılmadı');
    veriYerlestir(v); await ydkAl(); ydkKurtar = null; sayfacikKapat(); ciz(); tost('🛡️ Yedek yüklendi');
  } catch (e) { tost('Bu yedek okunamadı'); }
}
function ydkTikla(is, el) {
  if (is === 'ydk-ac') { ydkAc(); return false; }
  if (is === 'ydk-yukle') { ydkYukle(el.dataset.k); return false; }
  return undefined;
}
async function ydkBaslat() {
  try {
    const l = await ydkHepsi(); ydkSon = l[0] || null;
    // Veri kaybolmuşsa (kullanıcı kendisi silmediyse) yedeği öner
    if (!bltDolu(S) && l.length && !localStorage.getItem(YDK_SORMA)) { ydkKurtar = l.find(x => !x.k.endsWith(' az')) || l[0]; if (U.sayfa === 'bugun') ciz(); }
  } catch (e) { /* depo kapalı */ }
  ydkAl(); setInterval(ydkAl, 60 * 1000, false);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ydkAl(); });
}
