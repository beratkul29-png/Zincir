'use strict';
/* Üç Aylar / İbadet sekmesi ve Gelişim özeti. app.js'ten ÖNCE yüklenir: burada yalnızca tanım var,
   app.js'teki S, U, bugun() gibi şeyler fonksiyonlar çağrılınca kullanılır. */

// ---------- Takvim (Diyanet 2027 dini günler listesi; 2028 kısmı yayınlanınca kesinleştirilecek) ----------
const SEZONLAR = [
  { recep: '2026-12-10', saban: '2027-01-09', ramazan: '2027-02-08', bayram: '2027-03-09' },
  { recep: '2027-11-29', saban: '2027-12-29', ramazan: '2028-01-28', bayram: '2028-02-26', yaklasik: true },
];
// tur: k = kandil/gece (akşamı idrak edilir), g = gün, b = bayram
const MUBAREK = [
  ['2026-12-10', 'Üç ayların başlangıcı · Regaib Kandili', 'k'], ['2027-01-04', 'Miraç Kandili', 'k'],
  ['2027-01-09', 'Şaban ayının başlangıcı', 'g'], ['2027-01-22', 'Berat Kandili', 'k'],
  ['2027-02-08', 'Ramazan ayının başlangıcı · ilk oruç', 'g'], ['2027-03-05', 'Kadir Gecesi', 'k'],
  ['2027-03-09', 'Ramazan Bayramı', 'b'], ['2027-03-10', 'Şevval orucu başlayabilir (6 gün)', 'g'],
  ['2027-05-07', 'Zilhicce ayının başlangıcı', 'g'], ['2027-05-15', 'Kurban Bayramı arefesi', 'g'],
  ['2027-05-16', 'Kurban Bayramı', 'b'], ['2027-06-06', 'Hicri yılbaşı (1449)', 'g'],
  ['2027-06-15', 'Aşure Günü', 'g'], ['2027-08-13', 'Mevlid Kandili', 'k'],
  ['2027-11-29', 'Üç ayların başlangıcı', 'g'], ['2027-12-02', 'Regaib Kandili', 'k'], ['2027-12-24', 'Miraç Kandili', 'k'],
];
const ORUCSUZ = ['2027-03-09', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19'];   // bayram günleri
const VAKITLER = [['s', 'Sabah'], ['o', 'Öğle'], ['i', 'İkindi'], ['a', 'Akşam'], ['y', 'Yatsı']];
const KAZA_VAKIT = [...VAKITLER, ['v', 'Vitir']];
const ORUC_TUR = { n: 'Nafile', r: 'Ramazan', k: 'Kaza' };
const HAZIR_ZIKIR = [
  { id: 'istigfar', ad: 'Estağfirullah', hedef: 100 }, { id: 'salavat', ad: 'Salavat-ı şerife', hedef: 100 },
  { id: 'tevhid', ad: 'Lâ ilâhe illallah', hedef: 100 }, { id: 'subhan', ad: 'Sübhânallah', hedef: 33 },
  { id: 'hamd', ad: 'Elhamdülillah', hedef: 33 }, { id: 'tekbir', ad: 'Allahu ekber', hedef: 33 },
];
const MUSHAF = 604;

// gunluk: Ramazan listesi · mazeret: tutulamayan ama zinciri kırmayan günler
const bosIbadet = () => ({ gunluk: {}, mazeret: {}, orucHat: true, orucSaat: '21:00', namaz: {}, oruc: {}, zikir: {}, zikirler: [], kaza: { borc: {}, kilinan: {}, oruc: 0 }, hatim: { bas: null, ilk: 0, biten: [] } });
function ibadetBirlestir(x) {
  const b = bosIbadet();
  x = x || {};
  return { ...b, ...x, kaza: { ...b.kaza, ...(x.kaza || {}) }, hatim: { ...b.hatim, ...(x.hatim || {}) } };
}

// Verilen gün hangi üç aylar döneminde? İçinde değilse bir önceki ve bir sonraki dönem
function sezonBilgi(d) {
  const k = anah(d);
  for (const s of SEZONLAR) {
    if (k < s.recep || k >= s.bayram) continue;
    const ay = k >= s.ramazan ? 'ramazan' : k >= s.saban ? 'saban' : 'recep';
    return { icinde: true, s, ay, ayAd: { recep: 'Recep', saban: 'Şaban', ramazan: 'Ramazan' }[ay],
      ayGun: gunFarki(coz(s[ay]), d) + 1, gun: gunFarki(coz(s.recep), d) + 1, toplam: gunFarki(coz(s.recep), coz(s.bayram)) };
  }
  return { icinde: false, sonraki: SEZONLAR.find(s => s.recep > k) || null, onceki: SEZONLAR.filter(s => s.bayram <= k).pop() || null };
}
const mubarekGun = k => MUBAREK.find(m => m[0] === k);

// Zikir hedefi: Şaban'da biraz, Ramazan'da bir tık daha artar, sonra eski haline döner
const zikirKat = k => { const sb = sezonBilgi(coz(k)); return sb.ay === 'ramazan' ? 2 : sb.ay === 'saban' ? 1.5 : 1; };
const zHedef = (z, k) => { const n = zikirKat(k); return z.hedef === 33 ? 33 * (2 * n - 1) : Math.round(z.hedef * n); };      // 33'lük tesbihler: 33, 66, 99
const zikirNotu = k => { const n = zikirKat(k); return n === 1 ? '' : `<p class="not">${n === 2 ? "Ramazan" : "Şaban"} için hedefler artırıldı. Ramazan'dan sonra kendiliğinden normale döner.</p>`; };

// ---------- Alışkanlık bağları: h.bag = namaz | kuran | zikir | kaza | ezber ----------
const bagli = t => aktifler().find(h => h.bag === t);
const namazSay = k => Object.keys(S.ibadet.namaz[k] || {}).length;
const zikirSay = k => Object.values(S.ibadet.zikir[k] || {}).reduce((a, v) => a + v, 0);
const kazaSay = k => Object.values(S.ibadet.kaza.kilinan[k] || {}).reduce((a, v) => a + v, 0);
const BAG_SAY = { namaz: namazSay, zikir: zikirSay, kaza: kazaSay, ezber: k => ezberSay(k) };
function bagYansit(t, k) {
  const h = bagli(t);
  if (h) degerYaz(h, k, BAG_SAY[t](k)); else kaydet();
}
// Alışkanlık sonradan eklendiyse önceki ibadet kayıtlarını ona da işle
function bagGecmis(h) {
  const kaynak = { namaz: S.ibadet.namaz, zikir: S.ibadet.zikir, kaza: S.ibadet.kaza.kilinan, ezber: S.ezber.kayit }[h.bag];
  for (const k of Object.keys(kaynak || {})) { const v = BAG_SAY[h.bag](k); if (v) (S.kayit[h.id] = S.kayit[h.id] || {})[k] = v; }
}
// Zincir listesindeki + / − ile değişen miktarı ibadet kaydına işle
function bagaIsle(h, k, fark) {
  if (!fark) return;
  if (h.bag === 'kuran') hatimKontrol();
  if (h.bag === 'ezber') ezberIsle(k, fark);
  if (h.bag === 'zikir') {
    const z = S.ibadet.zikir[k] = S.ibadet.zikir[k] || {};
    if (fark > 0) z.diger = (z.diger || 0) + fark;
    else azalt(z, -fark, ['diger', ...Object.keys(z)]);
    if (!Object.keys(z).length) delete S.ibadet.zikir[k];
  }
  if (h.bag === 'kaza') {
    if (fark > 0) for (let i = 0; i < Math.round(fark); i++) kazaYaz(k, enCokBorc(), 1);
    else { const g = S.ibadet.kaza.kilinan[k] || {}; azalt(g, -fark, Object.keys(g)); }
  }
  kaydet();
}
function azalt(o, n, sira) {
  for (const x of sira) { const al = Math.min(o[x] || 0, n); if (!al) continue; o[x] -= al; n -= al; if (!o[x]) delete o[x]; if (!n) break; }
}

// ---------- Namaz ----------
function namazTik(k, v) {
  const g = S.ibadet.namaz[k] = S.ibadet.namaz[k] || {};
  if (g[v]) delete g[v]; else g[v] = 1;
  if (!Object.keys(g).length) delete S.ibadet.namaz[k];
  bagYansit('namaz', k);
}
const vakitDugmeleri = k => `<div class="vakitler">${VAKITLER.map(([v, ad]) =>
  `<button class="vakit ${(S.ibadet.namaz[k] || {})[v] ? 'd' : ''}" data-is="vakit" data-k="${k}" data-v="${v}"><i>✓</i>${ad}</button>`).join('')}</div>`;

// ---------- Hatim ----------
const kuranArasi = (bas, bit) => { const h = bagli('kuran'); return h ? Object.entries(S.kayit[h.id] || {}).reduce((a, [k, v]) => a + (k >= bas && k <= bit ? v : 0), 0) : 0; };
const hatimSayfa = () => S.ibadet.hatim.bas ? Math.max(0, S.ibadet.hatim.ilk + kuranArasi(S.ibadet.hatim.bas, '9999')) : 0;
function hatimKontrol() {
  const t = S.ibadet.hatim, bk = anah(bugun());
  if (!t.bas) return;
  const ham = t.ilk + kuranArasi(t.bas, '9999');
  if (ham >= MUSHAF) {
    t.biten.push(bk); t.oncekiBas = t.bas; t.oncekiIlk = t.ilk;
    t.bas = bk; t.ilk = ham - MUSHAF - kuranArasi(bk, '9999');
    setTimeout(() => tost('📖 Hatim tamamlandı! Allah kabul etsin'), 300);
  } else if (ham < 0 && t.biten[t.biten.length - 1] === bk && t.oncekiBas) {   // yanlış girilen sayfa geri alındı
    t.biten.pop(); t.bas = t.oncekiBas; t.ilk = t.oncekiIlk;
  }
}

// ---------- Kaza ----------
const kazaKilinan = v => Object.values(S.ibadet.kaza.kilinan).reduce((a, g) => a + (g[v] || 0), 0);
const kazaKalan = v => Math.max(0, (S.ibadet.kaza.borc[v] || 0) - kazaKilinan(v));
const kazaToplam = () => KAZA_VAKIT.reduce((a, [v]) => a + kazaKalan(v), 0);
const enCokBorc = () => KAZA_VAKIT.map(([v]) => v).reduce((a, v) => kazaKalan(v) > kazaKalan(a) ? v : a, 's');
function kazaYaz(k, v, n) {
  const g = S.ibadet.kaza.kilinan[k] = S.ibadet.kaza.kilinan[k] || {};
  g[v] = Math.max(0, (g[v] || 0) + n);
  if (!g[v]) delete g[v];
  if (!Object.keys(g).length) delete S.ibadet.kaza.kilinan[k];
}
const orucSay = (bas, bit, tur) => Object.entries(S.ibadet.oruc).filter(([k, t]) => k >= bas && k <= bit && (!tur || t === tur)).length;
const kazaOrucKalan = () => Math.max(0, (S.ibadet.kaza.oruc || 0) - orucSay('0', '9999', 'k'));

// ---------- Sekme ----------
const BOLUMLER = [['ramazan', '🌙', 'İbadetlerim', "namaz, Kur'an, zikir, oruç"], ['izle', '🎬', 'İzle', 'haftanın videosu'],
  ['kaza', '🧎', 'Kaza', 'namaz ve oruç borcu'], ['karne', '📊', 'Karne', 'toplamlar ve harita'], ['takvim', '📅', 'Takvim', 'kandiller, bayramlar']];
// Bölümler tek satırda kapalı durur, okla açılır
function bolumSecici() {
  const [, e, ad] = BOLUMLER.find(b => b[0] === U.iGor) || BOLUMLER[0];
  return `<div class="bolumler ${U.bolumAcik ? 'acik' : ''}"><button class="bolum-bas" data-is="bolum-ac" aria-expanded="${!!U.bolumAcik}"><span>${e} ${ad}</span><small>Bölümler</small><i class="oku"></i></button>
    ${U.bolumAcik ? `<div class="bolum-liste">${BOLUMLER.map(([v, em, a, alt]) => `<button class="${v === U.iGor ? 'aktif' : ''}" data-is="igor" data-v="${v}"><span>${em}</span><div>${a}<small>${alt}</small></div></button>`).join('')}</div>` : ''}</div>`;
}
// Kartlar kapalı gelir, başlığa dokununca açılır; açık bırakılan bu telefonda hatırlanır
let kartHal = (() => { try { return JSON.parse(localStorage.getItem('zincir.kartlar')) || {}; } catch (e) { return {}; } })();
function kartlariKur(kok) {
  kok.querySelectorAll('.ib-kart').forEach(k => {
    const bas = k.querySelector('.ib-bas'); if (!bas) return;
    const ad = (U.sayfa === 'ibadet' ? U.iGor : U.gGor) + ':' + (k.dataset.ad || bas.querySelector('b').textContent), acik = kartHal[ad] ?? ('acik' in k.dataset);
    k.dataset.kart = ad; k.classList.toggle('kapali', !acik);
    bas.dataset.is = 'kart-ac'; bas.setAttribute('role', 'button'); bas.tabIndex = 0; bas.setAttribute('aria-expanded', acik);
    bas.insertAdjacentHTML('beforeend', '<i class="oku"></i>');
  });
}
// Kur'an ve hatim: k günü
function kuranKarti(k) {
  const bg = bugun();
  const kh = bagli('kuran'), t = S.ibadet.hatim;
  let h = `<div class="ib-kart"><div class="ib-bas"><b>📖 Kur'an</b><span>${kh ? `${k === anah(bg) ? 'bugün' : 'o gün'} ${sayi(deger(kh, k))} / ${sayi(hedefGun(kh, k))} sayfa` : ''}</span></div>`;
  if (!kh) h += `<button class="btn ince" data-is="bag-ekle" data-v="kuran">Kur'an okuma takibini başlat</button>`;
  else {
    h += `<div class="hizli">${[-1, 1, 5, 20].map(n => `<button data-is="kuran-ekle" data-v="${n}" aria-label="${n} sayfa">${n > 0 ? '+' + n : '−1'}${n === 20 ? '<small>cüz</small>' : ''}</button>`).join('')}</div>`;
    if (!t.bas) h += `<button class="btn ince" data-is="hatim-ac">Hatime başla</button>`;
    else {
      const p = hatimSayfa(), cuz = p * 30 / MUSHAF;
      h += `<div class="cuzler">${Array.from({ length: 30 }, (_, i) => {
        const o = Math.max(0, Math.min(1, cuz - i));
        return `<i class="${o >= 1 ? 'd' : ''}" style="--o:${Math.round(o * 100)}">${i + 1}</i>`;
      }).join('')}</div>
        <div class="ib-alt"><span>Hatim: sayfa <b>${sayi(p)}</b> / ${MUSHAF}${t.biten.length ? ` · ${t.biten.length} hatim bitti` : ''}</span>
        <button data-is="hatim-ac">Kaldığım yer</button></div>${hatimHiz(p, sezonBilgi(bg))}`;
    }
  }
  return h + `</div>`;
}
function ibadetSayfasi() {
  if (!BOLUMLER.some(b => b[0] === U.iGor)) U.iGor = 'ramazan';
  if (U.iGor !== 'ramazan') U.gun = bugun();      // gün yalnız İbadetlerim'de değişir
  const h = sezonKarti(sezonBilgi(U.gun), U.gun) + bolumSecici();
  return h + (U.iGor === 'izle' ? izleBolumu() : U.iGor === 'kaza' ? kazaBolumu() : U.iGor === 'karne' ? karneBolumu() : U.iGor === 'takvim' ? mubarekBolumu() : ramazanBolumu());
}
function zikirKarti(k) {
  const zg = S.ibadet.zikir[k] || {};
  return `<div class="ib-kart"><div class="ib-bas"><b>📿 Zikir</b><span>${sayi(zikirSay(k))} toplam</span></div><div class="zikirler">${zikirler().map(z => {
    const n = zg[z.id] || 0;
    return `<button class="zikir ${n >= zHedef(z, k) ? 'd' : ''}" data-is="zikir-ac" data-v="${z.id}"><span>${kac(z.ad)}</span><b>${sayi(n)}<small>/${sayi(zHedef(z, k))}</small></b>
      <em style="width:${Math.min(100, n / zHedef(z, k) * 100)}%"></em></button>`;
  }).join('')}<button class="zikir yeni" data-is="zikir-yeni">+ Kendi zikrini ekle</button></div>${zikirNotu(k)}</div>`;
}
// Dönem bitmeden hatim için günde kaç sayfa gerekir
function hatimHiz(p, sb) {
  if (!sb.icinde || hpVar(sb.s)) return '';
  const gun = gunFarki(bugun(), coz(sb.s.bayram)), kalan = MUSHAF - p;
  return `<p class="not" style="margin:6px 0 0">Bayrama kadar bitirmek için günde yaklaşık ${Math.ceil(kalan / Math.max(1, gun))} sayfa.</p>`;
}

function sezonKarti(sb, d) {
  if (sb.icinde) {
    const s = sb.s, hedefler = [['saban', "Şaban'a"], ['ramazan', "Ramazan'a"], ['bayram', 'Bayrama']];
    const [ad, yazi] = hedefler.find(([x]) => anah(d) < s[x]);
    const parca = [['recep', 'saban', 'Recep'], ['saban', 'ramazan', 'Şaban'], ['ramazan', 'bayram', 'Ramazan']].map(([a, b, isim]) => {
      const uz = gunFarki(coz(s[a]), coz(s[b])), gec = Math.max(0, Math.min(uz, gunFarki(coz(s[a]), d) + 1));
      return `<div style="flex:${uz}"><i><em style="width:${gec / uz * 100}%"></em></i><small class="${isim === sb.ayAd ? 'simdi' : ''}">${isim}</small></div>`;
    }).join('');
    return `<div class="sezon"><div class="hilal" aria-hidden="true"></div><div class="sz-ust">Üç ayların ${sb.gun}. günü</div>
      <div class="sz-ad">${sb.ayGun} ${sb.ayAd}</div>
      <div class="sz-alt">${yazi} <b>${gunFarki(d, coz(s[ad]))}</b> gün${s.yaklasik ? ' (yaklaşık)' : ''}</div><div class="sz-yol">${parca}</div></div>`;
  }
  const s = sb.sonraki;
  return `<div class="sezon"><div class="hilal" aria-hidden="true"></div><div class="sz-ust">Üç aylardan sonra da devam</div>
    <div class="sz-ad">İbadet takibi</div><div class="sz-alt">${s ? `Üç aylara <b>${gunFarki(d, coz(s.recep))}</b> gün` : 'Yeni takvim güncellemeyle eklenecek'}</div></div>`;
}

function kazaBolumu() {
  const kalan = kazaToplam(), bk = anah(bugun()), g = S.ibadet.kaza.kilinan[bk] || {}, var_ = KAZA_VAKIT.some(([v]) => S.ibadet.kaza.borc[v]);
  let h = `<div class="ib-kart" data-acik><div class="ib-bas"><b>Kaza namazı</b><span>${var_ ? `${sayi(kalan)} vakit kaldı` : ''}</span></div>`;
  if (!var_) return h + `<p class="not" style="margin:0 0 12px">Kaç vakit kaza borcun olduğunu gir. Kıldıkça buradan düşersin, kalanı ve ne zaman biteceğini görürsün.</p>
    <button class="btn ana" style="width:100%" data-is="kaza-ac">Kaza borcunu gir</button></div>`;
  h += KAZA_VAKIT.map(([v, ad]) => `<div class="kaza-sat"><span>${ad}</span><b>${sayi(kazaKalan(v))}</b>
      <button data-is="kaza-n" data-v="${v}" data-n="-1" ${g[v] ? '' : 'disabled'} aria-label="${ad} geri al">−</button>
      <button class="ar" data-is="kaza-n" data-v="${v}" data-n="1" ${kazaKalan(v) ? '' : 'disabled'}>Kıldım${g[v] ? ` · ${g[v]}` : ''}</button></div>`).join('');
  // Son 30 günün hızına göre bitiş
  const b30 = anah(gunEkle(bugun(), -29));
  const son30 = Object.entries(S.ibadet.kaza.kilinan).filter(([k]) => k >= b30 && k <= bk).reduce((a, [, x]) => a + Object.values(x).reduce((p, q) => p + q, 0), 0);
  const ilk = Object.keys(S.ibadet.kaza.kilinan).sort()[0], gunS = ilk ? Math.min(30, gunFarki(coz(ilk), bugun()) + 1) : 0;
  const bit = son30 && kalan ? gunEkle(bugun(), Math.ceil(kalan / (son30 / gunS))) : null;
  h += `<p class="not">Bugün ${sayi(kazaSay(bk))} vakit.${bit ? ` Bu hızla ${AYLAR[bit.getMonth()]} ${bit.getFullYear()}'de biter.` : ''}</p>
    <button class="btn ince" data-is="kaza-ac">Borcu düzelt</button></div>`;
  h += `<div class="ib-kart"><div class="ib-bas"><b>Kaza orucu</b><span>${sayi(kazaOrucKalan())} gün kaldı</span></div>
    <p class="not" style="margin:0">İbadetlerim bölümünde orucu "kaza orucu olarak" işaretleyince buradan düşer.</p></div>`;
  return h;
}

// Bir günün ibadet yoğunluğu (0-100): karne haritasının rengi
function gunYogunluk(k) {
  const kh = bagli('kuran');
  return namazSay(k) * 10 + (kh && deger(kh, k) ? 20 : 0) + (zikirSay(k) ? 15 : 0) + (S.ibadet.oruc[k] ? 15 : 0);
}
function karneBolumu() {
  const bg = bugun(), bk = anah(bg), sb = sezonBilgi(bg), s = sb.icinde ? sb.s : sb.onceki;
  if (!s) return `<p class="not">Karne üç aylar başlayınca oluşur.</p>`;
  const son = bk < s.bayram ? bk : anah(gunEkle(coz(s.bayram), -1));
  const top = o => Object.entries(o).filter(([k]) => k >= s.recep && k <= son).reduce((a, [, x]) => a + Object.values(x).reduce((p, q) => p + q, 0), 0);
  const kutu = (e, v, b) => `<div class="kutu"><div class="e">${e}</div><div class="s">${sayi(v)}<small>${b}</small></div></div>`;
  let h = `<h2>${sb.icinde ? 'Şimdiye kadar' : 'Üç ay karnen'}</h2><div class="ozet" style="margin-top:0">
    ${kutu('Namaz', top(S.ibadet.namaz), 'vakit')}${kutu("Kur'an", kuranArasi(s.recep, son), 'sayfa')}
    ${kutu('Oruç', orucSay(s.recep, son), 'gün')}${kutu('Zikir', top(S.ibadet.zikir), '')}
    ${kutu('Kaza', top(S.ibadet.kaza.kilinan), 'vakit')}${kutu('Hatim', S.ibadet.hatim.biten.filter(k => k >= s.recep && k <= son).length, '')}
    ${kutu('Ezber', Object.entries(S.ezber.kayit).reduce((a, [k, v]) => a + (k >= s.recep && k <= son ? v : 0), 0), 'âyet')}${kutu('Video', S.izle.liste.filter(v => v.izlendi && v.izlendi >= s.recep && v.izlendi <= son).length, 'izlendi')}</div>`;
  h += `<h2>Üç ay haritası</h2>`;
  for (const [a, b, ad] of [['recep', 'saban', 'Recep'], ['saban', 'ramazan', 'Şaban'], ['ramazan', 'bayram', 'Ramazan']]) {
    const n = gunFarki(coz(s[a]), coz(s[b]));
    h += `<div class="harita"><b>${ad}</b><div>${Array.from({ length: n }, (_, i) => {
      const k = anah(gunEkle(coz(s[a]), i));
      if (k > bk) return `<i class="gel">${i + 1}</i>`;
      const o = gunYogunluk(k);
      return `<i class="${k === bk ? 'bg' : ''} ${S.ibadet.oruc[k] ? 'or' : ''} ${o >= 60 ? 'koy' : ''}" style="--o:${o}" data-is="ib-gun" data-k="${k}">${i + 1}</i>`;
    }).join('')}</div></div>`;
  }
  h += `<p class="not">Renk koyulaştıkça o gün daha dolu geçmiş. Köşesi noktalı günler oruçlu. Güne dokununca o günü doldurabilirsin.</p>`;
  if (!sb.icinde) h += `<div class="program-cagri"><b>Sonrası için</b><p>Alışkanlıkların zinciri burada bitmesin. Hedefleri biraz hafiflet, her gün az da olsa sürdür.</p>
    <button class="btn ana" data-is="prog-ac">Programı güncelle</button></div>`;
  return h;
}

function mubarekBolumu() {
  const bk = anah(bugun()), l = MUBAREK.filter(m => m[0] >= bk);
  return `<div class="grup" style="margin-top:12px">${l.map(([k, ad, t]) => {
    const n = gunFarki(bugun(), coz(k));
    return `<div class="oge"><div class="m">${t === 'b' ? '🎉' : t === 'k' ? '🕯️' : '🌙'} ${ad}<small>${uzunTarih(coz(k))} ${coz(k).getFullYear()}${t === 'k' ? ' · akşamı' : ''}</small></div>
      <span class="gun-kaldi">${n === 0 ? 'Bugün' : n === 1 ? 'Yarın' : n + ' gün'}</span></div>`;
  }).join('')}</div>
  <button class="btn ince" style="margin-top:12px" data-is="mubarek-ics">📅 Telefon takvimime ekle</button>
  <p class="not">Tarihler Diyanet'in 2027 dini günler listesindendir.</p>`;
}
function mubarekTakvim() {
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', bk = anah(bugun());
  const sat = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gelisim//TR', 'CALSCALE:GREGORIAN'];
  for (const [k, ad] of MUBAREK.filter(m => m[0] >= bk)) sat.push('BEGIN:VEVENT', `UID:mubarek-${k}@gelisim`, `DTSTAMP:${now}`,
    `DTSTART;VALUE=DATE:${k.replace(/-/g, '')}`, `SUMMARY:🌙 ${ad}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${ad}`, 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT');
  sat.push('END:VCALENDAR');
  indir(new File([sat.join('\r\n')], 'mubarek-gunler.ics', { type: 'text/calendar' }));
  tost('Dosyayı aç, takvime ekle');
}

// ---------- Zikirmatik ----------
const zikirler = () => [...HAZIR_ZIKIR, ...S.ibadet.zikirler];
let zikirAcik = null;
function zikirAc(id) {
  const z = zikirler().find(x => x.id === id), k = anah(U.gun);
  zikirAcik = { z, k };
  sayfacikAc(`<h3>${kac(z.ad)}</h3>
    <div class="zikirmatik" id="zHalka" role="slider" tabindex="0" aria-label="${kac(z.ad)} sayısı" aria-valuemin="0"><i class="topuz"></i>
      <button data-is="zikir-say" aria-label="Bir say"><b id="zSay"></b><small id="zHedef"></small></button></div>
    <p class="not zk-not">Ortaya dokun: +1. Halkayı çevir: sayıyı ayarla.</p>
    <div class="butonlar"><button class="btn" data-is="zikir-geri">−1</button><button class="btn" data-is="zikir-sifir">Sıfırla</button>
      ${S.ibadet.zikirler.includes(z) ? `<button class="btn sil" data-is="zikir-sil">Sil</button>` : ''}<button class="btn ana" data-is="tamam-kapat">Bitti</button></div>`);
  halkaKur($('#zHalka'));
  zikirGoster();
}
const zikirSayisi = () => (S.ibadet.zikir[zikirAcik.k] || {})[zikirAcik.z.id] || 0;
const halkaTur = () => Math.min(100, zikirAcik.z.hedef);        // halkanın bir turu kaç zikir
function zikirGoster(n = zikirSayisi()) {
  const { z, k } = zikirAcik, tur = halkaTur(), h = $('#zHalka'), kalan = n % tur;
  $('#zSay').textContent = sayi(n);
  $('#zHedef').textContent = n >= zHedef(z, k) ? '✓ hedef tamam' : `hedef ${sayi(zHedef(z, k))}`;
  h.style.setProperty('--p', n && !kalan ? 100 : kalan / tur * 100);
  h.style.setProperty('--a', kalan / tur * 360 + 'deg');
  h.setAttribute('aria-valuenow', n);
}
function zikirYaz(n) {
  const { z, k } = zikirAcik, g = S.ibadet.zikir[k] = S.ibadet.zikir[k] || {};
  if (n > 0) g[z.id] = n; else delete g[z.id];
  if (!Object.keys(g).length) delete S.ibadet.zikir[k];
  bagYansit('zikir', k);
  zikirGoster();
}
function zikirDegis(fark) {
  const n = fark === null ? 0 : Math.max(0, zikirSayisi() + fark);
  zikirYaz(n);
  if (navigator.vibrate) navigator.vibrate(fark > 0 && n % zHedef(zikirAcik.z, zikirAcik.k) === 0 ? [80, 60, 160] : 12);
}
// Halkayı parmakla çevirme: sağa artar, sola azalır; bırakınca kaydedilir
function halkaKur(h) {
  let son = null, ham = 0;
  const aci = e => { const r = h.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI; };
  h.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;                       // orta: dokunarak sayma
    e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('cevir');
    const tur = halkaTur(), n = zikirSayisi();
    son = aci(e);
    // Topuzdan tutulduysa kaldığı yerden, halkanın başka yerine basıldıysa oraya en yakın sayıdan sürer
    let f = ((son + 360) % 360) - n % tur / tur * 360; if (f > 180) f -= 360; if (f < -180) f += 360;
    ham = Math.abs(f) < 25 ? n : Math.max(0, n + f / 360 * tur);
    zikirGoster(Math.round(ham));
  });
  h.addEventListener('pointermove', e => {
    if (son === null) return;
    const a = aci(e); let f = a - son; if (f > 180) f -= 360; if (f < -180) f += 360;
    son = a;
    const once = Math.round(ham); ham = Math.max(0, ham + f / 360 * halkaTur());
    const n = Math.round(ham);
    if (n !== once) { zikirGoster(n); if (navigator.vibrate) navigator.vibrate(n % halkaTur() ? 4 : 40); }
  });
  const birak = () => {
    if (son === null) return;
    son = null; h.classList.remove('cevir'); zikirYaz(Math.round(ham));
    // Parmak pencerenin dışında kalkarsa doğan tıklama pencereyi kapatmasın
    const yut = e => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', yut, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', yut, true), 60);
  };
  h.addEventListener('pointerup', birak); h.addEventListener('pointercancel', birak);
  h.addEventListener('keydown', e => {
    const f = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (f && e.target === h) { e.preventDefault(); zikirDegis(f); }
  });
}

// ---------- Program ----------
const PROGRAM = [
  { t: 'namaz', ad: '5 vakit namaz', emoji: '🕌', renk: '#36cfc9', birim: 'vakit', h: [5, 5, 5], adim: 1 },
  { t: 'kuran', ad: "Kur'an okumak", emoji: '📖', renk: '#73d13d', birim: 'sayfa', h: [2, 5, 20], adim: 1 },
  { t: 'zikir', ad: 'Zikir', emoji: '📿', renk: '#9254de', birim: 'zikir', h: [100, 300, 500], adim: 33 },
  { t: 'ezber', ad: 'Ezber', emoji: '🧠', renk: '#f759ab', birim: 'âyet', h: [1, 2, 3], ram: [2, 4, 6], adim: 1 },
  { t: 'kaza', ad: 'Kaza namazı', emoji: '🧎', renk: '#4096ff', birim: 'vakit', h: [1, 2, 5], adim: 1 },
  { t: 'gece', ad: 'Gece namazı', emoji: '🌙', renk: '#2f54eb', haftada: [1, 2, 4] },
  { t: 'iyilik', ad: 'Sadaka / bir iyilik', emoji: '🤲', renk: '#ffc53d', haftada: [1, 2, 4] },
];
const progYazi = (p, d) => p.t === 'ezber' ? `günde ${HIZLAR[d][1]}, Ramazan'da ${HIZLAR[d + 1][1]}` : p.haftada ? `haftada ${p.haftada[d]} gün` : `günde ${sayi(p.h[d])} ${p.birim}${p.ram ? `, Ramazan'da ${p.ram[d]}` : p.t === 'zikir' ? `, Şaban'da ${sayi(p.h[d] * 1.5)}, Ramazan'da ${sayi(p.h[d] * 2)}` : ''}`;
let prog = null;
function progAc() {
  const v = PROGRAM.filter(p => bagli(p.t)).map(p => p.t);
  prog = { d: S.ayar.progSeviye ?? 1, sec: new Set(v.length ? v : ['namaz', 'kuran', 'zikir']) };
  progCiz();
}
function progCiz() {
  sayfacikAc(`<h3>Programını kur</h3>${segment('prog-d', [['0', 'Hafif'], ['1', 'Orta'], ['2', 'Yoğun']], String(prog.d))}
    <div class="grup" style="margin:12px 0">${PROGRAM.map(p => `<button class="oge" style="background:var(--kart2)" data-is="prog-t" data-v="${p.t}">
      <div class="m">${p.emoji} ${p.ad}<small>${progYazi(p, prog.d)}${bagli(p.t) ? ' · takipte' : ''}</small></div><span class="anahtar ${prog.sec.has(p.t) ? 'acik' : ''}"></span></button>`).join('')}</div>
    <p class="not" style="margin-bottom:12px">Kapattığın alışkanlık silinmez, arşive gider. Hedefi sonra istediğin gibi düzenleyebilirsin.</p>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="prog-kaydet">Uygula</button></div>`);
}
function progUygula() {
  if (prog.sec.has('ezber') && (S.ayar.progSeviye !== prog.d || !bagli('ezber'))) { S.ezber.hiz = prog.d; S.ezber.hizRam = prog.d + 1; S.ezber.hafta = null; }
  S.ayar.progSeviye = prog.d;
  for (const p of PROGRAM) bagKur(p, prog.sec.has(p.t), prog.d);
  kaydet();
}
function bagKur(p, istenen, d) {
  let h = bagli(p.t);
  if (!istenen) { if (h) h.arsiv = true; return; }
  if (!h) {
    h = S.aliskanliklar.find(x => x.bag === p.t);      // arşivdeyse geçmişiyle geri gelsin
    if (h) h.arsiv = false;
    else {
      h = { id: yeniId('h'), ad: p.ad, emoji: p.emoji, renk: p.renk, bag: p.t, olusturma: anah(bugun()),
        ...(p.haftada ? { tur: 'evet' } : { tur: 'miktar', birim: p.birim, hedef: p.h[d], adim: p.adim, ...(p.ram ? { ramazan: p.ram[d] } : {}) }) };
      S.aliskanliklar.push(h);
    }
    bagGecmis(h);
  }
  if (p.haftada) h.haftada = p.haftada[d]; else hedefDegis(h, p.h[d], p.ram ? p.ram[d] : h.ramazan);
}
// Hedef değişince geçmiş günler eski hedefiyle değerlendirilsin (zincir geriye dönük kırılmasın)
function hedefDegis(h, yeni, ramazan = h.ramazan) {
  if (Number(h.hedef) === yeni && h.ramazan === ramazan) return;
  const dun = anah(gunEkle(bugun(), -1));
  // Aynı gün ikinci kez değiştiyse dünün kaydı zaten doğru, üstüne yazma
  if (!(h.eskiHedef || []).some(x => x.bit === dun)) h.eskiHedef = [...(h.eskiHedef || []), { bit: dun, hedef: Number(h.hedef) || 1, ...(h.ramazan ? { ramazan: h.ramazan } : {}) }];
  h.hedef = yeni; if (ramazan) h.ramazan = ramazan;
}

// ---------- Sayfacıklar: hatim, kaza, zikir ekleme ----------
function hatimAc() {
  const t = S.ibadet.hatim, p = hatimSayfa();
  sayfacikAc(`<h3>📖 ${t.bas ? 'Hatimde neredesin?' : 'Hatime başla'}</h3>
    <div class="alan"><label>Kaldığın sayfa (0 – ${MUSHAF})</label><input type="number" id="hSayfa" class="buyuk-sayi" value="${p}" min="0" max="${MUSHAF}" inputmode="numeric"></div>
    ${t.bas ? `<div class="butonlar"><button class="btn" data-is="hatim-kaydet" data-v="konum">Sadece yeri düzelt</button>
      <button class="btn ana" data-is="hatim-kaydet" data-v="oku">Bugün okudum</button></div>
      <p class="not">"Bugün okudum" aradaki sayfaları bugünün okumasına ekler.</p>`
    : `<div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="hatim-kaydet" data-v="konum">Başla</button></div>`}`);
}
function hatimKaydet(tur) {
  const t = S.ibadet.hatim, v = Math.max(0, Math.min(MUSHAF, Math.round(Number($('#hSayfa').value) || 0))), bk = anah(bugun());
  if (!t.bas) { t.bas = bk; t.ilk = v - kuranArasi(bk, '9999'); }
  else {
    const fark = v - hatimSayfa(), kh = bagli('kuran');
    if (tur === 'oku' && fark > 0 && kh) degerYaz(kh, bk, deger(kh, bk) + fark); else t.ilk += fark;
  }
  hatimKontrol(); kaydet();
}
function kazaAc() {
  sayfacikAc(`<h3>Kaza borcun</h3>
    <div class="alan"><label>Yıl olarak biliyorsan yaz, vakitlere dağıtayım</label><div class="yan" style="grid-template-columns:1fr auto">
      <input type="number" id="kzYil" min="0" step="0.5" placeholder="Örn. 2" inputmode="decimal"><button class="btn" data-is="kaza-yil">Hesapla</button></div></div>
    <div class="kaza-form">${KAZA_VAKIT.map(([v, ad]) => `<div class="alan"><label>${ad}</label><input type="number" data-kz="${v}" value="${kazaKalan(v) || ''}" placeholder="0" min="0" inputmode="numeric"></div>`).join('')}</div>
    <div class="alan"><label>Kaza orucu (gün)</label><input type="number" id="kzOruc" value="${kazaOrucKalan() || ''}" placeholder="0" min="0" inputmode="numeric"></div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="kaza-kaydet">Kaydet</button></div>`);
}
function kazaKaydet() {
  const say = e => Math.max(0, Math.round(Number(e.value) || 0));
  document.querySelectorAll('[data-kz]').forEach(e => { S.ibadet.kaza.borc[e.dataset.kz] = say(e) + kazaKilinan(e.dataset.kz); });
  S.ibadet.kaza.oruc = say($('#kzOruc')) + orucSay('0', '9999', 'k');
  kaydet();
}

// ---------- Gelişim ----------
function gelisimSayfasi() {
  const s = segment('ggor', [['ozet', 'Özet'], ['hedef', 'Görevler'], ['ezber', 'Ezber'], ['istatistik', 'İstatistik']], U.gGor);
  return s + (U.gGor === 'istatistik' ? `<div style="height:14px"></div>` + istatistikSayfasi() : U.gGor === 'hedef' ? gorevBolumu() : U.gGor === 'ezber' ? ezberBolumu() : gelisimOzet());
}
const ilkGunu = h => [h.olusturma, ilkKayit(h)].filter(Boolean).sort()[0] || anah(bugun());
const oranGun = (h, k) => Math.min(1, deger(h, k) / hedefGun(h, k));
// Bir alışkanlığın bir haftadaki başarısı 0..1; sayılacak gün yoksa null. Bugün bitmediyse sayılmaz.
function haftaOran(h, bas) {
  const bk = anah(bugun()), ilk = ilkGunu(h);
  let n = 0, t = 0;
  for (let i = 0; i < 7; i++) {
    const k = anah(gunEkle(bas, i));
    if (k > bk || k < ilk || (molaMi(k) && !tamam(h, k)) || (k === bk && !tamam(h, k))) continue;
    n++; t += haftalik(h) ? (tamam(h, k) ? 1 : 0) : oranGun(h, k);
  }
  if (!n) return null;
  return haftalik(h) ? Math.min(1, t / Math.max(1, Math.floor(Number(h.haftada) * n / 7))) : t / n;
}
function haftaPuan(bas) {
  const l = aktifler().map(h => haftaOran(h, bas)).filter(x => x !== null);
  return l.length ? Math.round(l.reduce((a, x) => a + x, 0) / l.length * 100) : null;
}
function gelisimOzet() {
  if (!aktifler().length) return oneriVideosu() + `<div class="bos"><div class="buyuk">📈</div>Gelişimini görmek için önce bir alışkanlık ekle.</div>`;
  const hb = haftaBasi(bugun()), haftalar = Array.from({ length: 8 }, (_, i) => gunEkle(hb, -7 * (7 - i)));
  const puan = haftalar.map(haftaPuan), bu = puan[7], gecen = puan[6], fark = bu !== null && gecen !== null ? bu - gecen : null;
  const yorum = bu === null ? 'İlk işaretlemenle birlikte puanın oluşur.'
    : fark === null ? 'Gelecek hafta bu puanla karşılaştıracağız.'
    : fark > 0 ? `Geçen haftadan ${fark} puan iyisin.` : fark < 0 ? `Geçen haftadan ${-fark} puan geridesin, hafta bitmedi.` : 'Geçen haftayla aynı çizgidesin.';
  let h = `<div class="puan-kart"><div class="puan" style="--p:${bu || 0}"><b>${bu ?? '–'}</b></div>
    <div><div class="e">Bu haftanın puanı</div><p>${yorum}</p></div></div>` + oneriVideosu();
  h += `<div class="ib-kart"><div class="ib-bas"><b>Son 8 hafta</b>${grafikDugme()}</div>${cizgiMi() ? cizgiGrafik(puan.map((p, i) => ({ ad: `${haftalar[i].getDate()}/${haftalar[i].getMonth() + 1}`, t: p })), 'var(--vurgu)') : `<div class="sutunlar">${puan.map((p, i) =>
    `<div><small>${p ?? ''}</small><i class="${i === 7 ? 'bu' : ''}" style="height:${Math.max(2, (p || 0) * .7)}px"></i><span>${haftalar[i].getDate()}/${haftalar[i].getMonth() + 1}</span></div>`).join('')}</div>`}</div>`;
  // Alışkanlık bazında değişim
  h += `<div class="ib-kart"><div class="ib-bas"><b>Neyde ilerliyorsun?</b><span>geçen haftaya göre</span></div>${aktifler().map(x => {
    const a = haftaOran(x, hb), b = haftaOran(x, haftalar[6]), f = a !== null && b !== null ? Math.round((a - b) * 100) : null;
    return `<div class="ilerle"><span>${kac(x.emoji)} ${kac(x.ad)}</span><div class="cubuk"><em style="width:${Math.round((a || 0) * 100)}%;background:${x.renk}"></em></div>
      <b class="${f > 0 ? 'art' : f < 0 ? 'eks' : ''}">${a === null ? '–' : '%' + Math.round(a * 100)}${f ? (f > 0 ? ' ▲' : ' ▼') : ''}</b></div>`;
  }).join('')}</div>`;
  // Haftanın günleri (son 8 hafta, yalnız her günlük alışkanlıklar)
  const gl = aktifler().filter(x => !haftalik(x)), gunO = GUNLER.map((_, g) => {
    let n = 0, t = 0;
    for (const w of haftalar) { const k = anah(gunEkle(w, g)); if (k >= anah(bugun()) || molaMi(k)) continue; for (const x of gl) if (k >= ilkGunu(x)) { n++; t += oranGun(x, k); } }
    return n ? t / n : null;
  });
  const dolu = gunO.map((o, i) => [o, i]).filter(([o]) => o !== null).sort((a, b) => b[0] - a[0]);
  if (dolu.length === 7) {
    const gAd = i => GUN_UZUN[(i + 1) % 7], enF = dolu[0][0] - dolu[6][0];
    h += `<div class="ib-kart"><div class="ib-bas"><b>Haftanın günleri</b></div><div class="sutunlar">${gunO.map((o, i) =>
      `<div><small>%${Math.round(o * 100)}</small><i class="${i === dolu[0][1] ? 'bu' : ''}" style="height:${Math.max(2, o * 60)}px"></i><span>${GUNLER[i]}</span></div>`).join('')}</div>
      ${enF >= .1 ? `<p class="not">En güçlü günün ${gAd(dolu[0][1])}, en çok zorlandığın gün ${gAd(dolu[6][1])}.</p>` : ''}</div>`;
  }
  // Haftalık muhasebe
  const wk = anah(hb), m = S.muhasebe[wk], eski = Object.entries(S.muhasebe).filter(([k]) => k !== wk).sort((a, b) => b[0].localeCompare(a[0]));
  h += `<div class="ib-kart"><div class="ib-bas"><b>✍️ Haftanın muhasebesi</b></div>${m ? muhasebeYazi(m) : `<p class="not" style="margin:0 0 12px">Üç kısa soruyla haftana dönüp bak. Pazar akşamı iyi bir zaman.</p>`}
    <button class="btn ince" data-is="muh-ac" data-k="${wk}">${m ? 'Düzenle' : 'Bu haftayı yaz'}</button></div>`;
  if (eski.length) h += `<h2>Önceki haftalar</h2><div class="grup">${eski.slice(0, 12).map(([k, x]) =>
    `<button class="oge" data-is="muh-ac" data-k="${k}"><div class="m"><b>${kisaTarih(coz(k))} – ${kisaTarih(gunEkle(coz(k), 6))}</b>${muhasebeYazi(x)}</div></button>`).join('')}</div>`;
  return h;
}
const MUH = [['iyi', 'Bu hafta ne iyi gitti?', 'İyi giden'], ['zor', 'Nerede zorlandım?', 'Zorlandığım'], ['hedef', 'Gelecek hafta neyi farklı yapacağım?', 'Gelecek hafta']];
const muhasebeYazi = m => MUH.filter(([a]) => m[a]).map(([a, , e]) => `<p class="muh"><small>${e}</small>${kac(m[a])}</p>`).join('');
function muhasebeAc(k) {
  const m = S.muhasebe[k] || {};
  sayfacikAc(`<h3>✍️ ${kisaTarih(coz(k))} – ${kisaTarih(gunEkle(coz(k), 6))}</h3>
    ${MUH.map(([a, soru]) => `<div class="alan"><label>${soru}</label><textarea class="metin" data-muh="${a}" rows="2" maxlength="400">${kac(m[a] || '')}</textarea></div>`).join('')}
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="muh-kaydet" data-k="${k}">Kaydet</button></div>`);
}
function hedefAc(id) {
  const x = S.hedefler.find(y => y.id === id), t = (x && x.tekrar) || null, tur = t ? t.t : 'bir', gunler = t && t.t === 'hafta' ? t.g : [], bitti = x && x.tamam;
  sayfacikAc(`<h3>📝 ${x ? 'Görevi düzenle' : 'Yeni görev'}</h3>
    <div class="alan"><label>Görevin</label><input type="text" id="hdMetin" maxlength="100" value="${kac(x ? x.metin : '')}" placeholder="Örn. Kehf sûresini oku"></div>
    ${bitti ? '' : `<div class="alan" id="hdTur" data-v="${tur}"><label>Ne sıklıkla?</label>${segment('hedef-tur', [['bir', 'Bir kez'], ['hafta', 'Her hafta'], ['ay', 'Her ay']], tur)}</div>
    <div class="alan" data-hd="bir" ${tur === 'bir' ? '' : 'hidden'}><label>Ne zamana kadar? (isteğe bağlı)</label><input type="date" class="tarih-gir" id="hdBitis" value="${x ? x.bitis || '' : ''}"></div>
    <div class="alan" data-hd="hafta" ${tur === 'hafta' ? '' : 'hidden'}><label>Hangi günler? (birden çok seçebilirsin)</label><div class="gunler" id="hdGunler">${GUNLER.map((g, i) => `<button class="${gunler.includes(i) ? 'aktif' : ''}" data-is="hedef-gun" data-v="${i}">${g}</button>`).join('')}</div></div>
    <div class="alan" data-hd="ay" ${tur === 'ay' ? '' : 'hidden'}><label>Ayın kaçında? (1–31)</label><input type="number" id="hdAy" min="1" max="31" inputmode="numeric" value="${tur === 'ay' ? t.g : bugun().getDate()}"></div>
    <p class="not" data-hd="tekrar" ${t ? '' : 'hidden'}>Günü gelince listene kendiliğinden düşer. Yapana kadar bekler, işaretleyince sıradaki güne geçer.</p>`}
    <div class="butonlar">${x ? `<button class="btn sil" data-is="hedef-sil" data-v="${x.id}">Sil</button>` : ''}<button class="btn" data-is="kapat">Vazgeç</button>
      <button class="btn ana" data-is="hedef-kaydet" data-v="${x ? x.id : ''}">Kaydet</button></div>`);
}

// ---------- Tıklamalar: true = sayfayı yeniden çiz, false = çizme, undefined = burada değil ----------
function ibadetTikla(is, el) {
  const v = el.dataset.v, k = anah(U.gun), bk = anah(bugun());
  switch (is) {
    case 'igor': U.iGor = v; U.bolumAcik = false; return true;
    case 'bolum-ac': U.bolumAcik = !U.bolumAcik; return true;
    case 'kart-ac': {
      const kart = el.closest('.ib-kart'), acik = !kart.classList.toggle('kapali');
      el.setAttribute('aria-expanded', acik); kartHal[kart.dataset.kart] = acik; localStorage.setItem('zincir.kartlar', JSON.stringify(kartHal)); return false;
    }
    case 'ggor': U.gGor = v; return true;
    case 'git-ayarlar': U.sayfa = 'ayarlar'; window.scrollTo(0, 0); return true;
    case 'vakit': {
      namazTik(el.dataset.k, v); titret();
      if (namazSay(el.dataset.k) === 5) tost('🕌 Beş vakit tamam, Allah kabul etsin');
      if (el.closest('#sayfacik')) { el.classList.toggle('d'); ciz(); return false; }
      return true;
    }
    case 'bag-ekle': bagKur(PROGRAM.find(p => p.t === v), true, S.ayar.progSeviye ?? 1); kaydet(); return true;
    case 'kuran-ekle': { const h = bagli('kuran'); miktarYaz(h, k, deger(h, k) + Number(v)); titret(); return true; }
    case 'hatim-ac': hatimAc(); return false;
    case 'hatim-kaydet': hatimKaydet(v); sayfacikKapat(); return true;
    case 'zikir-ac': zikirAc(v); return false;
    case 'zikir-say': zikirDegis(1); return false;
    case 'zikir-geri': zikirDegis(-1); return false;
    case 'zikir-sifir': zikirDegis(null); return false;
    case 'zikir-sil':
      if (!confirm('Bu zikir listeden silinsin mi? Çektiklerin toplamda kalır.')) return false;
      S.ibadet.zikirler = S.ibadet.zikirler.filter(z => z !== zikirAcik.z); kaydet(); sayfacikKapat(); return true;
    case 'zikir-yeni':
      sayfacikAc(`<h3>📿 Zikir ekle</h3><div class="alan"><label>Adı</label><input type="text" id="zAd" maxlength="60"></div>
        <div class="alan"><label>Günlük hedef</label><input type="number" id="zHedef" value="100" min="1" inputmode="numeric"></div>
        <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="zikir-kaydet">Kaydet</button></div>`);
      return false;
    case 'zikir-kaydet': {
      const ad = $('#zAd').value.trim();
      if (!ad) { tost('Zikrin adını yaz'); return false; }
      S.ibadet.zikirler.push({ id: yeniId('z'), ad, hedef: Math.max(1, Math.round(Number($('#zHedef').value) || 100)) });
      kaydet(); sayfacikKapat(); return true;
    }
    case 'tamam-kapat': sayfacikKapat(); return true;
    case 'kaza-ac': kazaAc(); return false;
    case 'kaza-yil': {
      const g = Math.round((Number($('#kzYil').value) || 0) * 365);
      if (g > 0) document.querySelectorAll('[data-kz]').forEach(e => { e.value = g; });
      return false;
    }
    case 'kaza-kaydet': kazaKaydet(); sayfacikKapat(); return true;
    case 'kaza-n': kazaYaz(bk, v, Number(el.dataset.n)); bagYansit('kaza', bk); titret(); return true;
    case 'ib-gun': U.gun = coz(el.dataset.k); U.iGor = 'ramazan'; window.scrollTo(0, 0); return true;
    case 'mubarek-ics': mubarekTakvim(); return false;
    case 'prog-ac': progAc(); return false;
    case 'prog-d': prog.d = Number(v); progCiz(); return false;
    case 'prog-t': if (!prog.sec.delete(v)) prog.sec.add(v); progCiz(); return false;
    case 'prog-kaydet': progUygula(); sayfacikKapat(); tost('Programın hazır, Zincir sayfanda'); return true;
    case 'muh-ac': muhasebeAc(el.dataset.k); return false;
    case 'muh-kaydet': {
      const m = {};
      document.querySelectorAll('[data-muh]').forEach(e => { const t = e.value.trim(); if (t) m[e.dataset.muh] = t; });
      if (Object.keys(m).length) S.muhasebe[el.dataset.k] = m; else delete S.muhasebe[el.dataset.k];
      kaydet(); sayfacikKapat(); return true;
    }
    case 'hedef-ac': hedefAc(v); return false;
    case 'hedef-kaydet': {
      const metin = $('#hdMetin').value.trim();
      if (!metin) { tost('Görevini yaz'); return false; }
      let x = S.hedefler.find(y => y.id === v), tekrar = null;
      const tur = x && x.tamam ? '' : $('#hdTur').dataset.v;
      if (tur === 'hafta') {
        const g = [...document.querySelectorAll('#hdGunler .aktif')].map(e => Number(e.dataset.v));
        if (!g.length) { tost('En az bir gün seç'); return false; }
        tekrar = { t: tur, g };
      } else if (tur === 'ay') {
        const g = Number($('#hdAy').value);
        if (!(Number.isInteger(g) && g >= 1 && g <= 31)) { tost('1 ile 31 arasında bir gün yaz'); return false; }
        tekrar = { t: tur, g };
      }
      if (!x) S.hedefler.push(x = { id: yeniId('d') });
      x.metin = metin;
      if (tekrar) {
        if (JSON.stringify(x.tekrar) !== JSON.stringify(tekrar)) { x.tekrar = tekrar; x.sonraki = sonrakiTekrar(tekrar, bugun()); }
        x.bitis = '';
        if (tekrarBekler(x)) tost(`🔁 ${tekrarYaz(tekrar)} · ilki ${kisaTarih(coz(x.sonraki))}`);
      } else if (tur) { delete x.tekrar; delete x.sonraki; x.bitis = $('#hdBitis').value || ''; }
      kaydet(); sayfacikKapat(); return true;
    }
    case 'hedef-tur':      // yazılan metin silinmesin diye form yeniden çizilmez
      $('#hdTur').dataset.v = v; el.parentNode.querySelectorAll('button').forEach(e => e.classList.toggle('aktif', e === el));
      document.querySelectorAll('[data-hd]').forEach(e => { e.hidden = e.dataset.hd === 'tekrar' ? v === 'bir' : e.dataset.hd !== v; }); return false;
    case 'hedef-gun': el.classList.toggle('aktif'); return false;
    case 'hedef-tik': gorevTik(S.hedefler.find(y => y.id === v)); kaydet(); titret(); return true;
    case 'hedef-sil':
      if (!confirm((S.hedefler.find(y => y.id === v) || {}).tekrar ? 'Bu görev bir daha gelmesin mi? Yaptıkların kayıtlı kalır.' : 'Bu görev silinsin mi?')) return false;
      S.hedefler = S.hedefler.filter(y => y.id !== v); kaydet(); sayfacikKapat(); return true;
  }
  return undefined;
}
