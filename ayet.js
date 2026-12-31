'use strict';
/* Ezberdeki âyeti okuma ve kendini deneme sayfacığı. kuran.js + ezber.js'ten sonra, app.js'ten ÖNCE yüklenir (yalnızca tanım).
   Dokunulan âyet açık gelir. "Ezberden dene" ile kelimeler kapanır; kişi okur, açıp bakar, "Ezberimde" ya da "Unuttum" der. */
let AY = null;      // { e, x: KURAN kaydı, i, son, dene, acik: açılan kelime, sonuc: { i: 1 | 0 }, sira: [denenecek âyetler] }
const ayMetin = e => (e && typeof KURAN !== 'undefined' && KURAN[e.ad]) || null;
const ayTakil = e => (S.ezber.takil || {})[e.ad] || [];
const ayYer = (x, i) => `${x.yer ? x.yer + ' sûresi, ' : ''}${x.ilk + i}. âyet`;
// Durak işaretleri boşlukla ayrı yazılır; kelime sayılmaz, öncekinin yanında durur
const ayKelime = t => t.split(' ').reduce((l, w) => { if (l.length && !/[\u0621-\u064a\u0671]/.test(w)) l[l.length - 1] += ' ' + w; else l.push(w); return l; }, []);
// Ezberin parçası (cümle/bölüm) ile âyet sayısı aynı olmayabilir: Âyetel Kürsî 10 cümle, 1 âyet
const ayNo = (e, x, n) => Math.min(x.a.length - 1, Math.floor(n * x.a.length / e.toplam));
function ayAc(e, n) {
  const x = ayMetin(e); if (!x) return;
  AY = { e, x, i: ayNo(e, x, n), dene: false, acik: 0, sonuc: {}, sira: [] };
  ayCiz();
}
// Sûrenin tamamı tek sayfada; âyete dokununca o âyet açılır
function ayTam(e) { const x = ayMetin(e); if (!x) return; AY = { e, x, i: 0, dene: false, acik: 0, sonuc: {}, sira: [], tam: true }; ayCiz(); }
const aySureOge = ad => S.ezber.liste.find(e => e.ad === ad) || sureOge(sureBul(ad));
const arRakam = n => String(n).replace(/\d/g, r => '٠١٢٣٤٥٦٧٨٩'[r]);
function ayTamCiz() {
  const { e, x } = AY, plan = DUHA.includes(e.ad);
  sayfacikAc(`<div class="ay-ust"><h3>${kac(e.ad)}</h3><span>${x.yer ? x.yer + ' sûresi' : e.toplam + ' âyet'}${e.tamam ? ' · ezberimde' : ''}</span></div>
    ${x.bes ? `<p class="ay-bes" dir="rtl" lang="ar">${x.bes}</p>` : ''}
    <p class="ay-ar tam" dir="rtl" lang="ar">${x.a.map((t, i) => `<span data-is="ay-git" data-n="${i}">${t}</span> <i>${arRakam(x.ilk + i)}</i>`).join(' ')}</p>
    <div class="butonlar">${plan ? `<button class="btn" data-is="ay-durum">${e.tamam ? 'Unuttum' : 'Ezberimde'}</button>` : ''}<button class="btn ana" data-is="ay-dene">Ezberden dene</button></div>
    <h2>Okunuşu ve meali</h2>${x.a.map((_, i) => `<div class="ay-sat" data-is="ay-git" data-n="${i}"><b>${x.ilk + i}</b><div>${kac(x.o[i])}<small>${kac(x.m[i])}</small></div></div>`).join('')}
    <p class="ay-kaynak">Metin: <a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a> · Meal: Elmalılı</p>
    <button class="ay-kapat" data-is="kapat" aria-label="Kapat">✕</button>`);
}
// Deneme: seçilen âyetten, şimdiye kadar ezberlenen + bugünkü payın sonuna kadar (daha ilerideyse sûre sonuna kadar)
function ayDene(liste) {
  const { e, x, i } = AY, k = anah(bugun());
  let son = x.a.length;
  if (!e.tamam) { const pay = Math.min(e.toplam, e.yapilan + (ezberSirada() === e ? Math.max(0, ezberGunHedef(k) - ezberSay(k)) : 0)), s = pay ? ayNo(e, x, pay - 1) + 1 : 0; if (i < s) son = s; }
  AY.sira = liste || Array.from({ length: son - i }, (_, j) => i + j);
  Object.assign(AY, { tam: false, dene: true, acik: 0, sonuc: {}, i: AY.sira[0] }); ayCiz();
}
function ayCiz() {
  if (AY.tam) return ayTamCiz();
  const { e, x, i, dene, acik, sonuc, sira } = AY;
  const kaynak = `<p class="ay-kaynak">Metin: <a href="https://tanzil.net" target="_blank" rel="noopener">tanzil.net</a> · Meal: Elmalılı</p>`;
  if (dene && i === null) {      // deneme bitti
    const iyi = sira.filter(j => sonuc[j]), kotu = sira.filter(j => !sonuc[j]);
    sayfacikAc(`<div class="ay-ust"><h3>${kac(e.ad)}</h3></div>
      <div class="ay-son"><b>${iyi.length} / ${sira.length}</b><span>${kotu.length ? 'âyeti ezberden okudun' : 'Hepsini ezberden okudun, maşallah'}</span></div>
      ${kotu.length ? `<p class="not">Unuttuğun âyetler, bakmak için dokun:</p><div class="ayetler">${kotu.map(j => `<button class="tk" data-is="ay-git" data-n="${j}">${x.ilk + j}</button>`).join('')}</div>` : ''}
      <div class="butonlar">${kotu.length ? `<button class="btn" data-is="kapat">Kapat</button><button class="btn ana" data-is="ay-tekrar">Unuttuklarımı dene</button>` : `<button class="btn" data-is="ay-bas">Baştan dene</button><button class="btn ana" data-is="kapat">Tamam</button>`}</div>`);
    return;
  }
  const kel = ayKelime(x.a[i]), gizli = dene && acik < kel.length, sn = x.a.length;
  sayfacikAc(`<div class="ay-ust"><h3>${kac(e.ad)}</h3><span>${ayYer(x, i)}${dene ? ` · ${sira.indexOf(i) + 1} / ${sira.length}` : ''}</span></div>
    ${x.bes && i === 0 ? `<p class="ay-bes" dir="rtl" lang="ar">${x.bes}</p>` : ''}
    <p class="ay-ar ${kel.length > 45 ? 'uzun' : ''}" dir="rtl" lang="ar" ${gizli ? 'data-is="ay-kelime"' : ''}>${kel.map((w, j) => `<span class="${gizli && j >= acik ? 'gz' : ''}">${w}</span>`).join(' ')}</p>
    ${gizli ? `<p class="not ay-ipucu">Ezberinden oku. Takılırsan âyete dokun, sıradaki kelime açılsın.</p>`
      : `<p class="ay-ok">${kac(x.o[i])}</p><p class="ay-meal">${kac(x.m[i])}</p>`}
    ${gizli ? `<div class="butonlar"><button class="btn" data-is="ay-kelime">Kelime aç</button><button class="btn ana" data-is="ay-goster">Göster</button></div>`
      : dene ? `<p class="not ay-ipucu">Doğru okuyabildin mi?</p><div class="butonlar"><button class="btn" data-is="ay-sonuc" data-n="0">Unuttum</button><button class="btn ana" data-is="ay-sonuc" data-n="1">Ezberimde</button></div>`
      : `<div class="butonlar"><button class="btn" data-is="ay-git" data-n="${i - 1}" ${i ? '' : 'disabled'}>‹ Önceki</button><button class="btn" data-is="ay-git" data-n="${i + 1}" ${i < sn - 1 ? '' : 'disabled'}>Sonraki ›</button></div>
        <div class="butonlar"><button class="btn" data-is="ay-tam">Tamamını göster</button><button class="btn ana" data-is="ay-dene">Ezberden dene</button></div>${kaynak}`}
    <button class="ay-kapat" data-is="kapat" aria-label="Kapat">✕</button>`);
}
function ayTikla(is, el) {
  const n = Number(el.dataset.n);
  switch (is) {
    case 'ay-ac': ayAc(S.ezber.liste.find(e => e.id === el.dataset.v), n || 0); return false;
    case 'ay-sure': ayTam(aySureOge(el.dataset.v)); return false;
    case 'ay-tam': ayTam(AY.e); return false;
    case 'ay-durum': { const ad = AY.e.ad; sureDurum(ad); ayTam(aySureOge(ad)); return true; }
    case 'ay-git': Object.assign(AY, { tam: false, dene: false, i: n }); ayCiz(); return false;
    case 'ay-dene': ayDene(); return false;
    case 'ay-bas': ayDene([...AY.sira]); return false;
    case 'ay-tekrar': ayDene(AY.sira.filter(j => !AY.sonuc[j])); return false;
    case 'ay-kelime': AY.acik++; titret(); ayCiz(); return false;
    case 'ay-goster': AY.acik = 1e6; ayCiz(); return false;
    case 'ay-sonuc': {
      const { e, i, sira } = AY, t = new Set(ayTakil(e));
      AY.sonuc[i] = n; if (n) t.delete(i); else t.add(i);
      S.ezber.takil = { ...(S.ezber.takil || {}), [e.ad]: [...t].sort((a, b) => a - b) }; if (!t.size) delete S.ezber.takil[e.ad];
      kaydet(); titret();
      const s = sira[sira.indexOf(i) + 1]; AY.i = s === undefined ? null : s; AY.acik = 0; ayCiz();
      return true;      // arkadaki sayfada takılınan âyetin işareti yenilensin
    }
  }
  return undefined;
}
