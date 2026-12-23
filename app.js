'use strict';
/* Gelişim — alışkanlık takibi. Veriler telefonda (localStorage) durur, yedek JSON dosyasıdır. */

// ---------- Veri ----------
const ANAHTAR = 'zincir.v1';
const RENKLER = ['#ff7a45', '#ffc53d', '#fadb14', '#a0d911', '#73d13d', '#13c2c2', '#36cfc9', '#4096ff',
  '#2f54eb', '#9254de', '#c41d7f', '#f759ab', '#ff4d4f', '#d4b106', '#8c8c8c', '#e6e6e6'];
const EMOJILER = ['📖', '📚', '✍️', '🧠', '🇬🇧', '🎓', '🏃', '🚶', '🚴', '🏊', '💪', '🧘', '⚽', '🏀',
  '💧', '🥗', '🍎', '🥦', '☕', '🚭', '🍺', '🍬', '📵', '😴', '🛏️', '☀️', '🌙', '🕌', '🤲', '❤️',
  '💊', '🦷', '🧴', '🧹', '🧺', '🪴', '🐶', '💰', '💻', '🎸', '🎹', '🎨', '📷', '🎬', '🎧', '👨‍👩‍👧', '📞', '⭐'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const GUN_UZUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function bosDurum() {
  return {
    surum: 3, aliskanliklar: [], kayit: {},
    mola: {},                 // { 'YYYY-MM-DD': true } — zincirlerin donduğu günler
    kitaplar: [],             // { id, ad, yazar, sayfa, ilkSayfa, durum: okuyor|sirada|bitti, eklendi, basladi, bitti }
    kitapKayit: {},           // { kitapId: { 'YYYY-MM-DD': sayfa } }
    notlar: {},               // { alışkanlıkId: { 'YYYY-MM-DD': 'not' } }
    rozetler: {},             // { rozetId: 'kazanıldığı gün' }
    ibadet: bosIbadet(),     // namaz, oruç, zikir, kaza, hatim (ibadet.js)
    ezber: bosEzber(), izle: bosIzle(),   // ezber.js
    muhasebe: {},             // { haftaBaşı: { iyi, zor, hedef } }
    hedefler: [],             // { id, metin, bitis, tamam }
    ayar: { saat: '21:00', bildirim: false, sonYedek: null, sonKitap: null },
  };
}
function yukle() {
  try {
    const s = JSON.parse(localStorage.getItem(ANAHTAR));
    if (s && Array.isArray(s.aliskanliklar)) return birlestir(s);
  } catch (e) { /* bozuk veri: boş başla */ }
  return bosDurum();
}
// Eski sürüm / yedek verisini eksik alanları tamamlayarak al
function birlestir(s) {
  const b = bosDurum();
  // Eski "belirli günler" kaydını "haftada X gün"e çevir
  for (const h of s.aliskanliklar || []) {
    if (Array.isArray(h.gunler)) { if (h.gunler.length && h.gunler.length < 7) h.haftada = Math.min(6, h.gunler.length); delete h.gunler; }
  }
  return {
    ...b, ...s, ayar: { ...b.ayar, ...(s.ayar || {}) }, kayit: s.kayit || {}, mola: s.mola || {},
    kitaplar: Array.isArray(s.kitaplar) ? s.kitaplar : [], kitapKayit: s.kitapKayit || {},
    notlar: s.notlar || {}, rozetler: s.rozetler || {},
    ibadet: ibadetBirlestir(s.ibadet), ezber: { ...b.ezber, ...(s.ezber || {}) }, izle: { ...b.izle, ...(s.izle || {}) }, muhasebe: s.muhasebe || {}, hedefler: Array.isArray(s.hedefler) ? s.hedefler : [], surum: b.surum,
  };
}
let S = yukle();
function kaydet() {
  localStorage.setItem(ANAHTAR, JSON.stringify(S));
  durumuSwyeYaz();
}

// ---------- Tarih ----------
const iki = n => String(n).padStart(2, '0');
const anah = d => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
const coz = k => { const [y, m, g] = k.split('-').map(Number); return new Date(y, m - 1, g); };
const gunEkle = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const bugun = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const haftaBasi = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const ayBasi = d => new Date(d.getFullYear(), d.getMonth(), 1);
const ayBitis = d => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const kisaTarih = d => `${d.getDate()} ${AYLAR[d.getMonth()].slice(0, 3)}`;
const uzunTarih = d => `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUN_UZUN[d.getDay()]}`;
const haftaGunu = d => (d.getDay() + 6) % 7;      // 0 = Pazartesi
const gunFarki = (a, b) => Math.round((b - a) / 864e5);

// ---------- Alışkanlık mantığı ----------
const deger = (h, k) => (S.kayit[h.id] || {})[k] || 0;
// Hedef sonradan değiştiyse eski günler eski hedefle ölçülür
// h.ramazan varsa Ramazan günlerinde o hedef geçerlidir.
const hedefGun = (h, k) => {
  if (h.tur === 'evet') return 1;
  if (h.bag === 'ezber') { const g = ezberGunHedef(k); if (g) return g; }     // sûre uzunluğuna göre değişir
  const e = (h.eskiHedef || []).find(x => k <= x.bit) || h;
  return Math.max(1, Number(e.ramazan && ramazanMi(k) ? e.ramazan : e.hedef) || 1);
};
const hedef = h => hedefGun(h, anah(bugun()));
const tamam = (h, k) => deger(h, k) >= hedefGun(h, k);
const birim = h => h.tur === 'evet' ? 'gün' : (h.birim || '');
const sayi = n => Number.isInteger(n) ? n.toLocaleString('tr-TR') : n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });
const molaMi = k => !!S.mola[k];
const haftalik = h => Number(h.haftada) >= 1 && Number(h.haftada) <= 6;   // "haftada X gün" alışkanlığı
const siklikYazi = h => haftalik(h) ? `Haftada ${h.haftada} gün` : 'Her gün';
const zincirBirim = h => haftalik(h) ? 'hafta' : 'gün';

// Bir haftanın sonucu: yapılan gün, gereken gün (mola günleri gerekeni azaltır) ve durum
//   ok = hedef tuttu, kirik = tutmadı, notr = tamamı mola, suruyor = içinde bulunulan hafta
function haftaSonucu(h, bas) {
  const bg = bugun();
  let yapilan = 0, mola = 0;
  for (let i = 0; i < 7; i++) {
    const k = anah(gunEkle(bas, i));
    if (tamam(h, k)) yapilan++; else if (molaMi(k)) mola++;
  }
  const gereken = Math.min(Number(h.haftada), 7 - mola);
  let d;
  if (gereken <= 0) d = 'notr';
  else if (yapilan >= gereken) d = 'ok';
  else d = gunEkle(bas, 6) >= bg ? 'suruyor' : 'kirik';
  return { yapilan, gereken: Math.max(0, gereken), durum: d };
}
// O gün bu alışkanlık "beklenen" mi? Haftalıkta: o günü saymadan haftanın hedefi henüz tutmadıysa
function gerekli(h, d) {
  if (!haftalik(h)) return true;
  const r = haftaSonucu(h, haftaBasi(d));
  return r.yapilan - (tamam(h, anah(d)) ? 1 : 0) < r.gereken;
}

// Günün durumu: d = yapıldı, m = mola, p = serbest gün (haftalık), b = bugün bekliyor, g = gelecek, x = kaçtı
function durum(h, d) {
  const k = anah(d), bk = anah(bugun());
  if (tamam(h, k)) return 'd';
  if (k > bk) return 'g';
  if (molaMi(k)) return 'm';
  if (haftalik(h)) return k === bk ? 'b' : 'p';
  return k === bk ? 'b' : 'x';
}

function degerYaz(h, k, v) {
  v = Math.max(0, Math.round(v * 10) / 10);
  S.kayit[h.id] = S.kayit[h.id] || {};
  if (v > 0) S.kayit[h.id][k] = v; else delete S.kayit[h.id][k];
  kaydet();
}
// Miktar yazar; kitap alışkanlığıysa farkı okunan kitaba işler
function miktarYaz(h, k, v, kitapId) {
  const once = deger(h, k);
  degerYaz(h, k, v);
  if (h.kitap) kitabaIsle(k, deger(h, k) - once, kitapId);
  if (h.bag) bagaIsle(h, k, deger(h, k) - once);
}

const ilkKayit = h => Object.keys(S.kayit[h.id] || {}).sort()[0];

// Zincir: plan dışı ve mola günleri kırmaz ama saymaz. Bugün henüz yapılmadıysa dünden sayılır.
function zincir(h) {
  const ilk = ilkKayit(h);
  if (!ilk) return 0;
  const sinir = coz(ilk);
  if (haftalik(h)) {   // hafta hafta: içinde bulunulan hafta tutmadıysa henüz kırılmış sayılmaz
    let n = 0;
    for (let w = haftaBasi(bugun()); w >= haftaBasi(sinir); w = gunEkle(w, -7)) {
      const r = haftaSonucu(h, w).durum;
      if (r === 'ok') n++; else if (r === 'kirik') break;
    }
    return n;
  }
  let d = bugun(), n = 0;
  if (!tamam(h, anah(d))) d = gunEkle(d, -1);
  while (d >= sinir) {
    const s = durum(h, d);
    if (s === 'd') n++;
    else if (s === 'x') break;
    d = gunEkle(d, -1);
  }
  return n;
}
function enUzun(h) {
  const ilk = ilkKayit(h);
  if (!ilk) return 0;
  let en = 0, su = 0;
  if (haftalik(h)) {
    for (let w = haftaBasi(coz(ilk)); w <= bugun(); w = gunEkle(w, 7)) {
      const r = haftaSonucu(h, w).durum;
      if (r === 'ok') en = Math.max(en, ++su); else if (r === 'kirik') su = 0;
    }
    return en;
  }
  for (let d = coz(ilk), son = bugun(); d <= son; d = gunEkle(d, 1)) {
    const s = durum(h, d);
    if (s === 'd') en = Math.max(en, ++su);
    else if (s === 'x') su = 0;
  }
  return en;
}
// Aralıktaki hangi günler bir zincirin parçası (bağlantı çizgileri için)
function zincirdekiler(h, bas, bit) {
  const set = new Set();
  let canli = false;
  if (haftalik(h)) {   // hedefi tutan haftaların bütün günleri zincirde
    const bk = anah(bugun());
    for (let w = haftaBasi(gunEkle(bas, -21)); w <= bit; w = gunEkle(w, 7)) {
      const r = haftaSonucu(h, w).durum;
      if (r === 'kirik') { canli = false; continue; }
      if (r === 'ok') canli = true;
      if (!canli) continue;
      for (let i = 0; i < 7; i++) { const k = anah(gunEkle(w, i)); if (k <= bk) set.add(k); }
    }
    return set;
  }
  for (let d = gunEkle(bas, -21); d <= bit; d = gunEkle(d, 1)) {
    const s = durum(h, d);
    if (s === 'd') { canli = true; set.add(anah(d)); }
    else if ((s === 'm' || s === 'p') && canli) set.add(anah(d));
    else if (s !== 'b') canli = false;
  }
  return set;
}
// [bas, bit] dahil aralık toplamı: miktar ve tamamlanan gün sayısı
function toplam(h, bas, bit) {
  const a = anah(bas), b = anah(bit);
  let t = 0, g = 0;
  for (const [k, v] of Object.entries(S.kayit[h.id] || {})) {
    if (k >= a && k <= b) { t += v; if (v >= hedefGun(h, k)) g++; }
  }
  return { t: h.tur === 'evet' ? g : t, g };
}
// Aralıkta planlı (mola olmayan) gün sayısı ve bunların kaçının yapıldığı
function basari(h, bas, bit) {
  let p = 0, y = 0;
  if (haftalik(h)) {   // haftalıkta: aralıktaki biten haftaların yüzde kaçı hedefi tuttu (+ süren hafta tuttuysa)
    for (let w = haftaBasi(bas); w <= bit; w = gunEkle(w, 7)) {
      const r = haftaSonucu(h, w).durum;
      if (r === 'ok') { p++; y++; } else if (r === 'kirik') p++;
    }
    return p ? Math.round(y / p * 100) : 100;
  }
  for (let d = new Date(bas); d <= bit; d = gunEkle(d, 1)) {
    if (molaMi(anah(d))) continue;
    p++; if (tamam(h, anah(d))) y++;
  }
  return p ? Math.round(y / p * 100) : 100;
}
const aktifler = () => S.aliskanliklar.filter(h => !h.arsiv);
const arsivdekiler = () => S.aliskanliklar.filter(h => h.arsiv);
const hSaat = h => h.saat || S.ayar.saat;            // alışkanlığın hatırlatma saati
const simdiSaat = () => { const d = new Date(); return `${iki(d.getHours())}:${iki(d.getMinutes())}`; };
// Bugün saati gelmiş, planlı ama yapılmamış alışkanlıklar
const saatiGelenler = () => {
  const bg = bugun(), bk = anah(bg), su = simdiSaat();
  if (molaMi(bk)) return [];
  return aktifler().filter(h => gerekli(h, bg) && !tamam(h, bk) && hSaat(h) <= su);
};

// ---------- Kitap mantığı ----------
const kitapBul = id => S.kitaplar.find(b => b.id === id);
const okunanlar = () => S.kitaplar.filter(b => b.durum === 'okuyor');
const kitapAliskanligi = () => aktifler().find(h => h.kitap) || S.aliskanliklar.find(h => h.kitap);
const kitapOkunan = b => Object.values(S.kitapKayit[b.id] || {}).reduce((a, v) => a + v, 0);
const kitapSayfa = b => (Number(b.ilkSayfa) || 0) + kitapOkunan(b);       // kaldığı sayfa
const kitapYuzde = b => b.sayfa ? Math.min(100, Math.round(kitapSayfa(b) / b.sayfa * 100)) : 0;
function seciliKitap() {
  const l = okunanlar();
  return l.find(b => b.id === S.ayar.sonKitap) || l[0] || null;
}
function kitapGunYaz(b, k, v) {
  S.kitapKayit[b.id] = S.kitapKayit[b.id] || {};
  if (v > 0) S.kitapKayit[b.id][k] = v; else delete S.kitapKayit[b.id][k];
}
// Kitap bitti mi / bitmişken sayfa geri alındı mı
function bitisKontrol(b, k) {
  if (!b.sayfa) return;
  if (b.durum === 'okuyor' && kitapSayfa(b) >= b.sayfa) {
    b.durum = 'bitti'; b.bitti = k;
    setTimeout(() => tost(`📚 "${b.ad}" bitti! Tebrikler`), 300);
  } else if (b.durum === 'bitti' && b.bitti === k && kitapSayfa(b) < b.sayfa) {
    b.durum = 'okuyor'; b.bitti = null;
  }
}
// Alışkanlığa eklenen/çıkarılan sayfaları kitaplara dağıt
function kitabaIsle(k, fark, kitapId) {
  if (!fark) return;
  if (fark > 0) {
    const b = kitapBul(kitapId) || seciliKitap();
    if (!b) return;
    kitapGunYaz(b, k, ((S.kitapKayit[b.id] || {})[k] || 0) + fark);
    S.ayar.sonKitap = b.id;
    bitisKontrol(b, k);
  } else {
    let kalan = -fark;
    const once = kitapBul(kitapId) || seciliKitap();
    for (const b of [once, ...S.kitaplar.filter(x => x !== once)].filter(Boolean)) {
      const v = (S.kitapKayit[b.id] || {})[k] || 0;
      if (!v) continue;
      const al = Math.min(v, kalan);
      kitapGunYaz(b, k, v - al); kalan -= al;
      bitisKontrol(b, k);
      if (!kalan) break;
    }
  }
  kaydet();
}
// "Kaldığım sayfa" girildiğinde: fark bugüne yazılır (kitaba ve kitap alışkanlığına)
function kaldigimSayfa(b, yeni) {
  const k = anah(bugun()), h = kitapAliskanligi();
  let fark = Math.round(yeni) - kitapSayfa(b);
  if (!fark) return;
  if (fark > 0) {
    kitapGunYaz(b, k, ((S.kitapKayit[b.id] || {})[k] || 0) + fark);
    if (h) degerYaz(h, k, deger(h, k) + fark);
  } else {
    const bugunku = (S.kitapKayit[b.id] || {})[k] || 0;
    const al = Math.min(bugunku, -fark);
    kitapGunYaz(b, k, bugunku - al);
    if (h && al) degerYaz(h, k, deger(h, k) - al);
    if (-fark > al) b.ilkSayfa = Math.max(0, (Number(b.ilkSayfa) || 0) - (-fark - al));  // geçmiş düzeltmesi
  }
  S.ayar.sonKitap = b.id;
  bitisKontrol(b, k);
  kaydet();
}
// Son 14 günlük okuma hızına göre tahmini bitiş
function tahminiBitis(b) {
  if (!b.sayfa) return null;
  const bas = anah(gunEkle(bugun(), -13));
  const son14 = Object.entries(S.kitapKayit[b.id] || {}).filter(([k]) => k >= bas).reduce((a, [, v]) => a + v, 0);
  const kalan = b.sayfa - kitapSayfa(b);
  if (son14 <= 0 || kalan <= 0) return null;
  return gunEkle(bugun(), Math.ceil(kalan / (son14 / 14)));
}

// ---------- Notlar ----------
const notu = (h, k) => (S.notlar[h.id] || {})[k] || '';
function notYaz(h, k, metin) {
  S.notlar[h.id] = S.notlar[h.id] || {};
  if (metin) S.notlar[h.id][k] = metin.slice(0, 500); else delete S.notlar[h.id][k];
  kaydet();
}

// ---------- Rozetler ----------
const ESIK_GUN = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 250, 300, 365, 500, 730, 1000];
// Büyük kilometre taşları: özel kutlama + telefon bildirimi + motive edici söz
const BUYUK_GUN = {
  7: { baslik: 'İlk hafta tamam!', ikon: '🎉', soz: 'Başlamak işin yarısıdır. Yedi gündür sözünü tutuyorsun.' },
  30: { baslik: '1 ay oldu!', ikon: '🌙', soz: 'Otuz gün: artık bu bir deneme değil, bir alışkanlık.' },
  100: { baslik: '100 gün!', ikon: '💯', soz: 'Üç haneli zincir. Çok az insan buraya kadar gelir.' },
  200: { baslik: '200 gün!', ikon: '🚀', soz: 'İki yüz gün önceki sen bunu hayal bile edemezdi.' },
  300: { baslik: '300 gün!', ikon: '⭐', soz: 'Bir yıla sadece 65 gün kaldı. Bırakmak için çok geç!' },
  365: { baslik: '1 YIL!', ikon: '👑', soz: 'Bir yıl boyunca vazgeçmedin. Sen artık bu işin kendisisin.' },
};
const BUYUK_HAFTA = {
  4: { baslik: '1 ay oldu!', ikon: '🌙', soz: 'Dört haftadır hedefini tutturuyorsun. Ritmini buldun.' },
  26: { baslik: '6 ay!', ikon: '🚀', soz: 'Yarım yıl boyunca hiç hafta kaçırmadın.' },
  52: { baslik: '1 YIL!', ikon: '👑', soz: 'Elli iki hafta, tek bir kırık yok. Efsane.' },
};
// Her gün değişen motive edici sözler (atasözleri ve kısa sözler)
const SOZLER = [
  'Damlaya damlaya göl olur.',
  'Bugün attığın küçük adım, yarınki büyük farktır.',
  'Zinciri kırma. Sadece bugünü kazan.',
  'Sabreden derviş muradına ermiş.',
  'Motivasyon başlatır, alışkanlık devam ettirir.',
  'Mükemmel olmak zorunda değilsin, sadece bugün de yap.',
  'Ağaç yaşken eğilir; alışkanlık da yeniyken korunur.',
  'Her gün biraz, hiç durmadan.',
  'Bin kilometrelik yol bile tek adımla başlar.',
  'İstediğin hayat, her gün yaptığın şeylerin toplamı.',
  'Yorulduğunda dinlen, vazgeçme.',
  'Bugün canın istemese de yap; yarınki sen teşekkür edecek.',
  'Az olsun, her gün olsun.',
  'Disiplin, kendine verdiğin sözü tutmaktır.',
  'İşleyen demir ışıldar.',
  'Zor günde yapılan tik, kolay günde yapılan on tikten değerlidir.',
  'Kendinle yarış, başkasıyla değil.',
  'Bir gün değil, birinci gün.',
  'Küçük kazançlar birikince büyük zafer olur.',
  'Sen her gün geldikçe zincir uzar.',
  'Bahane değil, bir adım daha.',
  'Bugün bitmeden zinciri tamamla.',
];
const gununSozu = (d = bugun()) => SOZLER[Math.floor(d.getTime() / 864e5 + 0.5) % SOZLER.length];
const buyukTas = (h, e) => (haftalik(h) ? BUYUK_HAFTA : BUYUK_GUN)[e] || null;
const ESIK_HAFTA = [2, 4, 8, 12, 16, 26, 39, 52, 78, 104];
const ESIK_KITAP = [1, 5, 10, 25, 50, 100];
const ESIK_SAYFA = [1000, 2500, 5000, 10000, 25000, 50000];
const esikler = h => haftalik(h) ? ESIK_HAFTA : ESIK_GUN;
function toplamSayfa() {
  // Kitaplara işlenen sayfalar ile kitap alışkanlıklarının kaydından büyük olanı
  let kitaptan = 0, aliskanliktan = 0;
  for (const kk of Object.values(S.kitapKayit)) for (const v of Object.values(kk)) kitaptan += v;
  for (const h of S.aliskanliklar.filter(x => x.kitap)) for (const v of Object.values(S.kayit[h.id] || {})) aliskanliktan += v;
  return Math.max(kitaptan, aliskanliktan);
}
// Kazanılabilecek tüm rozetler ve durumu
function rozetListesi() {
  const l = [];
  for (const h of aktifler()) {
    const en = Math.max(enUzun(h), zincir(h)), b = zincirBirim(h);
    for (const e of esikler(h)) l.push({ id: `${h.id}:z:${e}`, grup: `${h.emoji} ${h.ad}`, ikon: h.emoji, renk: h.renk, esik: e,
      ad: `${e} ${b} zincir`, alt: h.ad, ok: en >= e, buyuk: buyukTas(h, e) });
  }
  const biten = S.kitaplar.filter(b => b.durum === 'bitti').length, sayfa = toplamSayfa();
  if (S.kitaplar.length || kitapAliskanligi()) {
    for (const e of ESIK_KITAP) l.push({ id: `k:b:${e}`, grup: '📚 Kitaplar', ikon: '📚', renk: '#ffc53d', esik: e,
      ad: e === 1 ? 'İlk kitap' : `${e} kitap`, alt: 'bitirildi', ok: biten >= e });
    for (const e of ESIK_SAYFA) l.push({ id: `k:s:${e}`, grup: '📚 Kitaplar', ikon: '📖', renk: '#ff7a45', esik: e,
      ad: `${sayi(e)} sayfa`, alt: 'okundu', ok: sayfa >= e });
  }
  return l;
}
// Yeni kazanılan rozetleri kaydet; sessiz değilse en büyüğünü kutla
function rozetKontrol(sessiz) {
  const yeni = rozetListesi().filter(r => r.ok && !S.rozetler[r.id]);
  if (!yeni.length) return;
  const bk = anah(bugun());
  for (const r of yeni) S.rozetler[r.id] = bk;
  kaydet();
  if (sessiz) return;
  // Büyük kilometre taşı varsa o kutlanır ve telefona bildirim de gider
  const buyukler = yeni.filter(r => r.buyuk);
  for (const r of buyukler) {
    if (S.ayar.bildirim && 'Notification' in window && Notification.permission === 'granted')
      bildirimGoster(`${r.buyuk.ikon} ${r.alt}: ${r.buyuk.baslik}`, `${r.esik} ${r.ad.split(' ')[1]} zincir! ${r.buyuk.soz}`, 'tas-' + r.id);
  }
  const havuz = buyukler.length ? buyukler : yeni;
  const enBuyuk = havuz.reduce((a, r) => (r.esik / (r.id.startsWith('k:s') ? 500 : 1)) > (a.esik / (a.id.startsWith('k:s') ? 500 : 1)) ? r : a);
  kutla(enBuyuk, yeni.length - 1);
}
function kutla(r, digerleri) {
  if (navigator.vibrate) navigator.vibrate(r.buyuk ? [60, 50, 60, 50, 60, 50, 200] : [40, 60, 40, 60, 80]);
  if (r.buyuk) return tasKutla(r, digerleri);
  const renkler = ['#ff7a45', '#ffc53d', '#73d13d', '#4096ff', '#f759ab', '#9254de'];
  let konfeti = '';
  for (let i = 0; i < 36; i++) {
    konfeti += `<i style="left:${Math.random() * 100}%;background:${renkler[i % renkler.length]};animation-delay:${(Math.random() * .5).toFixed(2)}s;animation-duration:${(1.4 + Math.random()).toFixed(2)}s;transform:rotate(${Math.round(Math.random() * 360)}deg)"></i>`;
  }
  sayfacikAc(`<div class="kutlama"><div class="konfeti">${konfeti}</div>
    <div class="rozet-buyuk" style="--c:${r.renk}">${kac(r.ikon)}</div>
    <h3>🏆 ${kac(r.ad)}!</h3><p>${kac(r.alt)}${digerleri > 0 ? ` · +${digerleri} rozet daha` : ''}</p>
    <div class="butonlar"><button class="btn" data-is="rozetler">Rozetlerim</button><button class="btn ana" data-is="kapat">Harika!</button></div></div>`);
}
// Büyük kilometre taşı: daha gösterişli kutlama, bol konfeti, söz kartı
function tasKutla(r, digerleri) {
  const renkler = [r.renk, '#ffc53d', '#ff7a45', '#73d13d', '#4096ff', '#f759ab', '#ffffff'];
  let konfeti = '';
  for (let i = 0; i < 70; i++) {
    konfeti += `<i style="left:${Math.random() * 100}%;background:${renkler[i % renkler.length]};animation-delay:${(Math.random() * .9).toFixed(2)}s;animation-duration:${(1.6 + Math.random() * 1.4).toFixed(2)}s;transform:rotate(${Math.round(Math.random() * 360)}deg)"></i>`;
  }
  const birim = r.ad.split(' ')[1];
  sayfacikAc(`<div class="kutlama tas"><div class="konfeti">${konfeti}</div>
    <div class="tas-ust">${r.buyuk.ikon}</div>
    <div class="tas-sayi" style="--c:${r.renk}">${r.esik}<small>${kac(birim)}</small></div>
    <h3>${kac(r.buyuk.baslik)}</h3>
    <p>${kac(r.ikon)} ${kac(r.alt)} zincirin ${r.esik} ${kac(birim)} oldu${digerleri > 0 ? ` · +${digerleri} rozet daha` : ''}</p>
    <blockquote class="soz" style="--c:${r.renk}">“${kac(r.buyuk.soz)}”</blockquote>
    <div class="butonlar"><button class="btn" data-is="rozetler">Rozetlerim</button><button class="btn ana" data-is="kapat">Devam! 🔥</button></div></div>`);
}
function rozetlerAc() {
  const l = rozetListesi(), kaz = l.filter(r => r.ok).length;
  const gruplar = {};
  for (const r of l) (gruplar[r.grup] = gruplar[r.grup] || []).push(r);
  let s = `<h3>🏆 Rozetlerim · ${kaz}/${l.length}</h3>`;
  if (!l.length) s += `<p class="not">Alışkanlık ekleyince rozetler burada görünür.</p>`;
  for (const [g, rl] of Object.entries(gruplar)) {
    s += `<h2>${kac(g)}</h2><div class="rozetler">` + rl.map(r => `<div class="rozet ${r.ok ? 'ok' : ''}" style="--c:${r.renk}">
      <div class="r-ikon">${r.ok ? kac(r.ikon) : '🔒'}</div><div class="r-ad">${kac(r.ad.replace(' zincir', ''))}</div>
      <div class="r-tarih">${r.ok && S.rozetler[r.id] ? kisaTarih(coz(S.rozetler[r.id])) : ''}</div></div>`).join('') + `</div>`;
  }
  sayfacikAc(s + `<div class="butonlar" style="margin-top:16px"><button class="btn ana" data-is="kapat">Kapat</button></div>`);
}

// ---------- Yardımcılar ----------
const $ = s => document.querySelector(s);
const kac = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tostZaman;
function tost(m) {
  const t = $('#tost'); t.textContent = m; t.classList.add('goster');
  clearTimeout(tostZaman); tostZaman = setTimeout(() => t.classList.remove('goster'), 2400);
}
function titret() { if (navigator.vibrate) navigator.vibrate(12); }
const yeniId = on => on + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// ---------- Arayüz durumu ----------
const U = {
  sayfa: 'bugun',
  gun: bugun(),
  secili: null,          // zincir/istatistik sayfasında seçili alışkanlık
  zGorunum: 'ay',        // ay | yil | hepsi
  zAy: ayBasi(bugun()),
  zYil: bugun().getFullYear(),
  iGor: 'ramazan',       // üç aylar: ramazan | gun | ezber | izle | kaza | karne | takvim
  gGor: 'ozet',          // gelişim: ozet | hedef | istatistik
  iDonem: 'gun',         // gun | hafta | ay | yil
};
function seciliAliskanlik() {
  const l = aktifler();
  if (!l.length) return null;
  return l.find(h => h.id === U.secili) || l[0];
}

function ciz() {
  document.querySelectorAll('.alt-menu button').forEach(b => b.classList.toggle('aktif', b.dataset.sayfa === U.sayfa));
  $('#fab').style.display = (U.sayfa === 'bugun' || U.sayfa === 'kitap') ? '' : 'none';
  $('#fab').setAttribute('aria-label', U.sayfa === 'kitap' ? 'Kitap ekle' : 'Alışkanlık ekle');
  $('#ustTarih').textContent = uzunTarih(bugun());
  const bg = bugun(), k = anah(bg), l = aktifler().filter(h => gerekli(h, bg) || tamam(h, k));
  $('#ustZincir').textContent = molaMi(k) ? '❄ Mola' : l.length ? `⛓ ${l.filter(h => tamam(h, k)).length}/${l.length}` : '⛓';
  $('#ibadetAd').textContent = sezonBilgi(bugun()).icinde ? 'Üç Aylar' : 'İbadet';
  const m = $('#sayfa');
  m.innerHTML = ({ bugun: bugunSayfasi, zincir: zincirSayfasi, kitap: kitapSayfasi, ibadet: ibadetSayfasi, gelisim: gelisimSayfasi, ayarlar: ayarlarSayfasi })[U.sayfa]();
  // Yatay tablolar bugünü göstersin
  m.querySelectorAll('.tablo-kap').forEach(e => { e.scrollLeft = e.scrollWidth; });
  if (U.zYil === bugun().getFullYear()) m.querySelectorAll('.yil-kap').forEach(e => { e.scrollLeft = e.scrollWidth; });
  if (U.sayfa === 'ibadet') kartlariKur(m);
}

// ---------- Bugün ----------
function bugunSayfasi() {
  const l = aktifler();
  const k = anah(U.gun);
  const bugunMu = k === anah(bugun());
  const fark = gunFarki(U.gun, bugun());
  const etiket = bugunMu ? 'Bugün' : fark === 1 ? 'Dün' : uzunTarih(U.gun).split(' ').slice(0, 2).join(' ');
  let h = `<div class="gun-sec">
    <button data-is="gun-geri" aria-label="Önceki gün">‹</button>
    <div class="orta">${etiket}<small>${uzunTarih(U.gun)}</small></div>
    <button data-is="gun-ileri" ${bugunMu ? 'disabled' : ''} aria-label="Sonraki gün">›</button></div>`;

  if (!l.length) {
    return h + (bugunMu ? orucUyarisi() + (bltAcik() ? bltUyari() : '') : '') + `<div class="bos"><div class="buyuk">⛓</div><b>Henüz alışkanlık yok</b><br>Sağ alttaki <b>+</b> ile ilkini ekle: kitap okuma, spor, su…<br><button class="btn ana" style="margin-top:16px;padding:12px 20px" data-is="prog-ac">🌙 İbadet programı kur</button>${bltAcik() ? '' : '<br><button class="kucuk-btn" style="margin-top:12px" data-is="blt-ac">☁️ Buluttaki yedeğimi geri getir</button>'}</div>`;
  }
  // Haftalık hedefi zaten tutmuş alışkanlıklar ayrı ve soluk gösterilir
  const plan = l.filter(x => gerekli(x, U.gun) || tamam(x, k)), disi = l.filter(x => !plan.includes(x));
  const mola = molaMi(k);
  if (mola) {
    h += `<div class="uyari mola">❄ <span><b>Mola günü.</b> Zincirler dondu, bugün yapmasan da kırılmaz.</span><button data-is="mola">Kaldır</button></div>`;
  } else if (plan.length) {
    const yapilan = plan.filter(x => tamam(x, k)).length;
    const yuzde = Math.round(yapilan / plan.length * 100);
    h += `<div class="ilerleme"><div class="cubuk"><div class="dolu" style="width:${yuzde}%"></div></div>
      <div class="yazi"><span>${yapilan} / ${plan.length} tamamlandı</span><span>%${yuzde}</span></div></div>`;
  }
  if (bugunMu) h += `<div class="gun-sozu">💬 <span>${kac(gununSozu())}</span></div>`;
  if (bugunMu) h += mubarekUyarisi() + orucUyarisi() + ezberIzleUyarisi();
  h += yedekUyarisi() + hatirlatmaUyarisi();
  const gor = anaGorunum(), kartCiz = gor === 'yil' ? panoKart : gor === 'ay' ? ayKart : kart;
  const sar = icerik => gor === 'ay' ? `<div class="ay-pano">${icerik}</div>` : icerik;
  h += `<div class="baslik-sat"><h2>Alışkanlıklar</h2><div class="mini-seg">${[['liste', '☰ Liste'], ['ay', '▦ Ay'], ['yil', '⣿ Yıl']].map(([v, e]) =>
    `<button class="${gor === v ? 'aktif' : ''}" data-is="gorunum" data-v="${v}">${e}</button>`).join('')}</div></div>`;
  h += plan.length ? sar(plan.map(x => kartCiz(x, k)).join('')) : `<p class="not">Bu gün için bekleyen alışkanlık yok.</p>`;
  if (disi.length) h += `<h2>Bu haftanın hedefi tamam ✓</h2>` + sar(disi.map(x => kartCiz(x, k, true)).join(''));
  if (gor !== 'liste') h += `<p class="not">Simgeye dokun: işaretle${l.some(x => x.tur === 'miktar') ? ' / artır' : ''}. Ada dokun: not, düzenle, paylaş.</p>`;
  if (!mola && l.length) h += `<button class="mola-btn" data-is="mola">❄ ${bugunMu ? 'Bugünü' : 'Bu günü'} mola yap <small>hasta, yolda… zincir kırılmaz</small></button>`;
  return h;
}

function miniZincir(h) {
  const bas = gunEkle(U.gun, -6), z = zincirdekiler(h, bas, U.gun);
  let s = '';
  for (let i = 6; i >= 0; i--) {
    const d = gunEkle(U.gun, -i), k = anah(d), st = durum(h, d);
    s += `<i class="${st === 'd' ? 'd' : st === 'm' ? 'm' : st === 'p' ? 'p' : ''} ${i === 0 ? 'bugun' : ''}" data-is="gun-git" data-id="${h.id}" data-k="${k}"></i>`;
    if (i > 0) s += `<b class="${z.has(k) && z.has(anah(gunEkle(d, 1))) ? 'd' : ''}"></b>`;
  }
  return s;
}

function kart(h, k, plansiz) {
  const v = deger(h, k), d = tamam(h, k), z = zincir(h);
  let altYazi = `🔥 <b>${z}</b> ${zincirBirim(h)}`;
  if (haftalik(h)) { const r = haftaSonucu(h, haftaBasi(U.gun)); altYazi += ` · bu hafta <b>${r.yapilan}/${r.gereken}</b>`; }
  if (h.tur === 'miktar') altYazi += ` · hedef ${sayi(hedef(h))} ${kac(h.birim || '')}`;
  if (h.saat) altYazi += ` · ⏰ ${h.saat}`;
  let kitapSatir = '';
  if (h.kitap) {
    const b = seciliKitap();
    kitapSatir = b ? `<div class="kitap-satir" data-is="kitap-sec-ac" data-id="${h.id}">📕 ${kac(b.ad)} · s.${sayi(kitapSayfa(b))}${b.sayfa ? '/' + sayi(b.sayfa) : ''}${okunanlar().length > 1 ? ' ▾' : ''}</div>`
      : `<div class="kitap-satir" data-is="git-kitap">📕 Okuduğun kitabı ekle ›</div>`;
  }
  const eylem = h.tur === 'evet'
    ? `<button class="tik ${d ? 'd' : ''}" data-is="tik" data-id="${h.id}" aria-label="İşaretle">✓</button>`
    : `<div class="miktar">
        <button class="k" data-is="eksi" data-id="${h.id}" aria-label="Azalt">−</button>
        <button class="deger ${d ? 'd' : ''}" data-is="miktar" data-id="${h.id}">
          <strong>${sayi(v)}</strong><small>${kac(h.birim || '')}</small>
          <div class="halka" style="--p:${Math.min(100, v / hedef(h) * 100)}"></div></button>
        <button class="k" data-is="arti" data-id="${h.id}" aria-label="Artır">+</button></div>`;
  return `<div class="kart ${d ? 'tamam' : ''} ${plansiz ? 'plansiz' : ''}" style="--c:${h.renk}">
    <button class="ikon" data-is="duzenle" data-id="${h.id}" aria-label="Düzenle">${kac(h.emoji)}</button>
    <div class="bilgi" data-is="gun-ac" data-id="${h.id}"><div class="ad">${kac(h.ad)}${notu(h, k) ? ' <span class="not-isaret">📝</span>' : ''}</div>
      <div class="alt">${altYazi}</div>${kitapSatir}<div class="mini">${miniZincir(h)}</div></div>
    ${eylem}</div>`;
}

// ---------- Pano görünümleri (Yıl: 52 haftalık nokta ızgarası, Ay: yan yana ay takvimi) ----------
const anaGorunum = () => S.ayar.anaGorunum === 'pano' ? 'yil' : (S.ayar.anaGorunum || 'liste');
// Tek bir günün karesi/noktası
function kare(h, d, secK) {
  const k = anah(d), bk = anah(bugun());
  if (k > bk) return `<i class="gel"></i>`;
  const v = deger(h, k), sin = (k === secK ? ' sec' : '') + (notu(h, k) ? ' nt' : ''), git = `data-is="gun-git" data-id="${h.id}" data-k="${k}"`;
  if (tamam(h, k)) return `<i class="d${sin}" ${git}></i>`;
  if (v > 0) return `<i class="v${sin}" style="--o:${Math.round(25 + 45 * v / hedef(h))}" ${git}></i>`;
  return `<i class="${molaMi(k) ? 'm' : ''}${sin}" ${git}></i>`;
}
// Simge + bugünün ilerleme halkası; dokununca işaretler (miktarda bir adım artırır)
function halkaIkon(h, k) {
  const p = Math.min(100, Math.round(deger(h, k) / hedef(h) * 100));
  return `<button class="halka-ikon ${p >= 100 ? 'tam' : ''}" style="--p:${p}" data-is="${h.tur === 'evet' ? 'tik' : 'arti'}" data-id="${h.id}"
    aria-label="${h.tur === 'evet' ? 'İşaretle' : 'Artır'}"><span>${kac(h.emoji)}</span></button>`;
}
const seriRozet = h => `<span class="seri" title="Zincir">🔥 ${zincir(h)}${haftalik(h) ? '<small>hf</small>' : ''}</span>`;
function kartAlt(h, k) {
  if (h.aciklama) return kac(h.aciklama);
  if (haftalik(h)) { const r = haftaSonucu(h, haftaBasi(U.gun)); return `Bu hafta ${r.yapilan}/${r.gereken}`; }
  if (h.tur === 'miktar') return `${sayi(deger(h, k))} / ${sayi(hedef(h))} ${kac(h.birim || '')}`;
  return siklikYazi(h);
}
function baslangic(h) {
  const a = [h.olusturma, ilkKayit(h)].filter(Boolean).sort()[0];
  if (!a) return '';
  const d = coz(a);
  return `${AYLAR[d.getMonth()].slice(0, 3)} ${d.getFullYear()}'den beri`;
}
function panoKart(h, k, soluk) {
  const bas = gunEkle(haftaBasi(U.gun), -7 * 51);
  let iz = '';
  for (let i = 0; i < 52 * 7; i++) iz += kare(h, gunEkle(bas, i), k);
  return `<div class="pano-kart ${tamam(h, k) ? 'tamam' : ''} ${soluk ? 'plansiz' : ''}" style="--c:${h.renk}">
    <div class="pk-ust">${halkaIkon(h, k)}
      <div class="m" data-is="gun-ac" data-id="${h.id}"><div class="ad">${kac(h.ad)}${notu(h, k) ? ' <span class="not-isaret">📝</span>' : ''}</div>
        <div class="alt">${kartAlt(h, k)}</div></div>
      ${seriRozet(h)}</div>
    <div class="izgara yil52">${iz}</div></div>`;
}
function ayKart(h, k, soluk) {
  const ab = ayBasi(U.gun), ab2 = ayBitis(ab);
  let iz = '';
  for (let i = 0; i < haftaGunu(ab); i++) iz += `<i class="yer"></i>`;
  for (let d = new Date(ab); d <= ab2; d = gunEkle(d, 1)) iz += kare(h, d, k);
  return `<div class="pano-kart ay-kart ${tamam(h, k) ? 'tamam' : ''} ${soluk ? 'plansiz' : ''}" style="--c:${h.renk}">
    <div class="pk-ust">${halkaIkon(h, k)}${seriRozet(h)}</div>
    <div class="m" data-is="gun-ac" data-id="${h.id}"><div class="ad">${kac(h.ad)}${notu(h, k) ? ' <span class="not-isaret">📝</span>' : ''}</div>
      <div class="alt">${kartAlt(h, k)}</div><div class="alt soluk">${baslangic(h)}</div></div>
    <div class="ay-izgara">${iz}</div></div>`;
}

function yedekUyarisi() {
  if (bltAcik()) return bltUyari();
  if (!S.aliskanliklar.length || !Object.keys(S.kayit).length) return '';
  const son = S.ayar.sonYedek ? new Date(S.ayar.sonYedek) : null;
  if (son && (Date.now() - son) < 7 * 864e5) return '';
  return `<div class="uyari">💾 <span>${son ? 'Son yedek 7 günden eski.' : 'Henüz yedek almadın.'}</span><button data-is="yedekle">Yedekle</button></div>`;
}
function hatirlatmaUyarisi() {
  if (anah(U.gun) !== anah(bugun())) return '';
  const kalan = saatiGelenler();
  if (!kalan.length) return '';
  const ne = kalan.length === 1 ? `${kac(kalan[0].emoji)} ${kac(kalan[0].ad)} zamanı geldi` : `${kalan.length} alışkanlığın zamanı geldi`;
  return `<div class="uyari">⏰ <span>${ne}. Zinciri kırma!</span></div>`;
}

// ---------- Zincir ----------
function cipler() {
  const s = seciliAliskanlik();
  return `<div class="cipler">${aktifler().map(h =>
    `<button class="cip ${s && h.id === s.id ? 'aktif' : ''}" style="--c:${h.renk}" data-is="sec" data-id="${h.id}">${kac(h.emoji)} ${kac(h.ad)}</button>`).join('')}</div>`;
}
function segment(ad, secenekler, aktif) {
  return `<div class="seg">${secenekler.map(([v, e]) =>
    `<button class="${v === aktif ? 'aktif' : ''}" data-is="${ad}" data-v="${v}">${e}</button>`).join('')}</div>`;
}

function zincirSayfasi() {
  const oz = orucIlk() ? `<button class="oruc-serit" data-is="git-ib" data-v="ramazan">🌙 Oruç zinciri<b>${orucZincir()}</b><small>en uzun ${orucEnUzun()}</small></button>` : '';
  return oz + aliskanlikZinciri();
}
function aliskanlikZinciri() {
  const h = seciliAliskanlik();
  if (!h) return `<div class="bos"><div class="buyuk">⛓</div>Zincir görmek için önce bir alışkanlık ekle.</div>`;
  let s = segment('zgor', [['ay', 'Ay'], ['yil', 'Yıl'], ['hepsi', 'Hepsi']], U.zGorunum);
  if (U.zGorunum === 'hepsi') return s + hepsiTablosu();
  s = cipler() + s;
  s += `<div class="ozet dort">
    <div class="kutu"><div class="e">Zincir</div><div class="s">${zincir(h)}<small>${zincirBirim(h)}</small></div></div>
    <div class="kutu"><div class="e">En uzun</div><div class="s">${enUzun(h)}<small>${zincirBirim(h)}</small></div></div>
    <div class="kutu"><div class="e">Toplam</div><div class="s">${Object.keys(S.kayit[h.id] || {}).filter(k => tamam(h, k)).length}</div></div>
    <div class="kutu"><div class="e">Bu ay</div><div class="s">%${basari(h, ayBasi(bugun()), bugun())}</div></div></div>`;
  // Sonraki rozete ilerleme
  const z = zincir(h), sonraki = esikler(h).find(e => e > z), onceki = [0, ...esikler(h)].filter(e => e <= z).pop();
  const tum = rozetListesi(), kaz = tum.filter(r => r.ok).length;
  s += `<div class="hedef-kutu" style="--c:${h.renk}">
    <div class="hk-ust"><span>🏆 ${sonraki ? `Sonraki rozet: <b>${sonraki} ${zincirBirim(h)}</b>` : 'Bütün zincir rozetleri senin!'}</span>
      <span>${sonraki ? `${sonraki - z} ${zincirBirim(h)} kaldı` : ''}</span></div>
    ${sonraki ? `<div class="cubuk"><div class="dolu" style="width:${Math.round((z - onceki) / (sonraki - onceki) * 100)}%"></div></div>` : ''}
    <button data-is="rozetler">Rozetlerim · ${kaz}/${tum.length} ›</button></div>`;
  // Büyük kilometre taşları yolu: 7 · 30 · 100 · 200 · 300 · 1 yıl
  const taslar = Object.entries(haftalik(h) ? BUYUK_HAFTA : BUYUK_GUN).map(([e, t]) => [Number(e), t]);
  const en = Math.max(z, enUzun(h));
  s += `<div class="tas-yolu" style="--c:${h.renk}">${taslar.map(([e, t]) => {
    const ok = en >= e, aktif = !ok && taslar.find(([x]) => x > en)?.[0] === e;
    return `<div class="tas ${ok ? 'ok' : ''} ${aktif ? 'siradaki' : ''}"><div class="t-ikon">${ok ? t.ikon : aktif ? '🎯' : '🔒'}</div>
      <div class="t-ad">${e === 365 || (haftalik(h) && e === 52) ? '1 yıl' : e + (haftalik(h) ? ' hf' : '')}</div></div>`;
  }).join('<i class="t-cizgi"></i>')}</div>`;
  return s + (U.zGorunum === 'ay' ? ayTakvimi(h) : yilHaritasi(h));
}

function ayTakvimi(h) {
  const bas = U.zAy, bit = ayBitis(bas), bg = anah(bugun());
  const ileriYok = ayBasi(bugun()) <= bas;
  const z = zincirdekiler(h, bas, bit);
  let s = `<div class="ay-bas"><button data-is="ay-geri">‹</button>
    <div class="ad">${AYLAR[bas.getMonth()]} ${bas.getFullYear()}</div>
    <button data-is="ay-ileri" ${ileriYok ? 'disabled' : ''}>›</button></div>`;
  s += `<div class="takvim" style="--c:${h.renk}">` + GUNLER.map(g => `<div class="gb">${g}</div>`).join('');
  const bosluk = haftaGunu(bas);
  for (let i = 0; i < bosluk; i++) s += `<div></div>`;
  for (let d = new Date(bas); d <= bit; d = gunEkle(d, 1)) {
    const k = anah(d), st = durum(h, d), v = deger(h, k);
    const yarin = gunEkle(d, 1);
    // Aynı satırda yarın da zincirdeyse iki daireyi bağla
    const bag = z.has(k) && haftaGunu(d) !== 6 && yarin <= bit && z.has(anah(yarin));
    const sin = [st === 'd' ? 'd' : st === 'm' ? 'm' : st === 'p' ? 'p' : (v > 0 ? 'kismi' : ''), z.has(k) ? 'z' : '',
      bag ? 'bag' : '', k === bg ? 'bugun' : '', k > bg ? 'gelecek' : '', notu(h, k) ? 'n' : ''].join(' ');
    s += `<button class="g ${sin}" data-is="takvim-gun" data-k="${k}" ${k > bg ? 'disabled' : ''}><span>${st === 'm' ? '❄' : d.getDate()}</span></button>`;
  }
  s += `</div><div class="lejant sol"><i class="ld"></i> yapıldı ${haftalik(h) ? '<i class="lp"></i> boş gün (hafta tuttu)' : ''} <i class="lm">❄</i> mola</div>
    <p class="not">Bir güne dokunarak işaretleyebilir, düzeltebilir veya not yazabilirsin.</p>`;
  // Ayın notları (günlük gibi)
  const a = anah(bas), b = anah(bit);
  const notlar = Object.entries(S.notlar[h.id] || {}).filter(([k]) => k >= a && k <= b).sort((x, y) => y[0].localeCompare(x[0]));
  if (notlar.length) {
    s += `<h2>📝 ${AYLAR[bas.getMonth()]} notları</h2><div class="grup">` + notlar.map(([k, m]) =>
      `<button class="oge not-oge" data-is="takvim-gun" data-k="${k}"><div class="m"><small>${uzunTarih(coz(k))}${tamam(h, k) ? ' · ✓' : ''}${h.tur === 'miktar' && deger(h, k) ? ` · ${sayi(deger(h, k))} ${kac(h.birim || '')}` : ''}</small>${kac(m)}</div></button>`).join('') + `</div>`;
  }
  return s;
}

function yilHaritasi(h) {
  const y = U.zYil;
  const bas = haftaBasi(new Date(y, 0, 1)), bit = new Date(y, 11, 31), bg = anah(bugun());
  let s = `<div class="ay-bas"><button data-is="yil-geri">‹</button><div class="ad">${y}</div>
    <button data-is="yil-ileri" ${y >= bugun().getFullYear() ? 'disabled' : ''}>›</button></div>`;
  s += `<div class="yil-kap"><div class="yil" style="--c:${h.renk}">`;
  let sonAy = -1;
  for (let w = new Date(bas); w <= bit; w = gunEkle(w, 7)) {
    // Ay etiketi: haftanın içinde ayın ilk günleri varsa
    let etiket = '';
    for (let i = 0; i < 7; i++) {
      const d = gunEkle(w, i);
      if (d.getFullYear() === y && d.getMonth() !== sonAy && d.getDate() <= 7) { etiket = AYLAR[d.getMonth()].slice(0, 3); sonAy = d.getMonth(); break; }
    }
    s += `<span class="ayy">${etiket}</span>`;
    for (let i = 0; i < 7; i++) {
      const d = gunEkle(w, i), k = anah(d);
      if (d.getFullYear() !== y || k > bg) { s += `<i class="yok"></i>`; continue; }
      const v = deger(h, k);
      const o = v ? Math.round(25 + 75 * Math.min(1, v / hedef(h))) : 0;
      const git = `data-is="gun-git" data-id="${h.id}" data-k="${k}"`;
      s += v ? `<i class="v" style="--o:${o}" title="${k}: ${sayi(v)} ${kac(birim(h))}" ${git}></i>`
        : `<i class="${molaMi(k) ? 'm' : ''}" title="${k}" ${git}></i>`;
    }
  }
  const yt = toplam(h, new Date(y, 0, 1), bit);
  s += `</div><div class="lejant">az <i style="background:var(--kart2)"></i>
    <i style="background:color-mix(in srgb, ${h.renk} 40%, var(--kart2))"></i>
    <i style="background:color-mix(in srgb, ${h.renk} 70%, var(--kart2))"></i>
    <i style="background:${h.renk}"></i> çok</div></div>
    <p class="not">${y} toplamı: <b>${sayi(yt.t)} ${kac(birim(h))}</b> · ${yt.g} gün tamamlandı</p>`;
  return s;
}

function hepsiTablosu() {
  const l = aktifler(), n = 21, bg = bugun(), bas = gunEkle(bg, -(n - 1));
  let s = `<h2>Son ${n} gün · tüm alışkanlıklar</h2><div class="tablo-kap"><table class="zt"><tr><th></th>`;
  for (let i = n - 1; i >= 0; i--) {
    const d = gunEkle(bg, -i);
    s += `<th class="${i === 0 ? 'bg' : ''} ${molaMi(anah(d)) ? 'mola' : ''}">${d.getDate()}<br>${molaMi(anah(d)) ? '❄' : GUNLER[haftaGunu(d)].slice(0, 2)}</th>`;
  }
  s += `<th>🔥</th></tr>`;
  for (const h of l) {
    const z = zincirdekiler(h, bas, bg);
    s += `<tr style="--c:${h.renk}"><td class="isim">${kac(h.emoji)} ${kac(h.ad)}</td>`;
    for (let i = n - 1; i >= 0; i--) {
      const d = gunEkle(bg, -i), k = anah(d), st = durum(h, d);
      const bag = i > 0 && z.has(k) && z.has(anah(gunEkle(d, 1)));
      s += `<td class="h ${st === 'd' ? 'd' : st === 'm' ? 'm' : st === 'p' ? 'p' : ''} ${bag ? 'bag' : ''}" data-is="gun-git" data-id="${h.id}" data-k="${k}"><i></i></td>`;
    }
    s += `<td class="sn">${zincir(h)}${haftalik(h) ? '<small> hf</small>' : ''}</td></tr>`;
  }
  return s + `</table></div><p class="not">Sağa kaydırarak bugüne gelirsin. Dolu ve bağlı daireler zincirin; halka, haftalık alışkanlıkta boş geçilen gün.</p>`;
}

// ---------- Kitaplar ----------
function kitapSayfasi() {
  const bg = bugun(), y = bg.getFullYear(), yb = anah(new Date(y, 0, 1));
  const okuyor = okunanlar(), sirada = S.kitaplar.filter(b => b.durum === 'sirada');
  const biten = S.kitaplar.filter(b => b.durum === 'bitti').sort((a, b) => (b.bitti || '').localeCompare(a.bitti || ''));
  const buYilBiten = biten.filter(b => (b.bitti || '') >= yb).length;
  let yilSayfa = 0, son30 = 0;
  const s30 = anah(gunEkle(bg, -29));
  for (const kk of Object.values(S.kitapKayit)) for (const [k, v] of Object.entries(kk)) {
    if (k >= yb) yilSayfa += v;
    if (k >= s30) son30 += v;
  }
  let s = '';
  if (!kitapAliskanligi()) {
    s += `<div class="uyari">📖 <span>Okuduğun sayfalar zincire de işlensin mi? Bir kitap okuma alışkanlığı oluştur.</span><button data-is="kitap-aliskanlik">Oluştur</button></div>`;
  }
  s += `<div class="ozet">
    <div class="kutu"><div class="e">${y}'de biten</div><div class="s">${buYilBiten}<small>kitap</small></div></div>
    <div class="kutu"><div class="e">${y}'de okunan</div><div class="s">${sayi(yilSayfa)}<small>sayfa</small></div></div>
    <div class="kutu"><div class="e">Son 30 gün</div><div class="s">${sayi(Math.round(son30 / 30 * 10) / 10)}<small>sayfa/gün</small></div></div>
    <div class="kutu"><div class="e">Toplam biten</div><div class="s">${biten.length}<small>kitap</small></div></div></div>`;

  s += `<h2>Okuyorum</h2>`;
  s += okuyor.length ? okuyor.map(kitapKarti).join('')
    : `<div class="bos kucuk">Şu an okuduğun kitap yok.<br>Sağ alttaki <b>+</b> ile ekle${sirada.length ? ' ya da sıradakilerden birine başla' : ''}.</div>`;
  if (sirada.length) {
    s += `<h2>Sırada</h2><div class="grup">` + sirada.map(b => `<div class="oge">
      <div class="m" data-is="kitap-duzenle" data-id="${b.id}">📗 ${kac(b.ad)}<small>${kac(b.yazar || '')}${b.sayfa ? ' · ' + sayi(b.sayfa) + ' sayfa' : ''}</small></div>
      <button class="kucuk-btn" data-is="kitap-basla" data-id="${b.id}">Başla</button></div>`).join('') + `</div>`;
  }
  if (biten.length) {
    s += `<h2>Bitenler</h2><div class="grup">` + biten.map(b => {
      const sure = b.basladi && b.bitti ? gunFarki(coz(b.basladi), coz(b.bitti)) + 1 : null;
      return `<div class="oge" data-is="kitap-duzenle" data-id="${b.id}"><div class="m">📘 ${kac(b.ad)}
        <small>${kac(b.yazar || '')}${b.yazar ? ' · ' : ''}${b.bitti ? kisaTarih(coz(b.bitti)) + ' ' + coz(b.bitti).getFullYear() : ''}${sure ? ` · ${sure} günde` : ''}</small></div>
        <span class="ok">${b.sayfa ? sayi(b.sayfa) + ' s.' : ''}</span></div>`;
    }).join('') + `</div>`;
  }
  return s;
}
function kitapKarti(b) {
  const sf = kitapSayfa(b), yz = kitapYuzde(b), tb = tahminiBitis(b);
  const bugunku = (S.kitapKayit[b.id] || {})[anah(bugun())] || 0;
  return `<div class="kitap-kart">
    <div class="kitap-ust" data-is="kitap-duzenle" data-id="${b.id}">
      <div class="kapak">📕</div>
      <div class="m"><div class="ad">${kac(b.ad)}</div><div class="alt">${kac(b.yazar || 'Yazar yok')}</div></div>
      <div class="yuzde">%${yz}</div></div>
    <div class="cubuk"><div class="dolu" style="width:${yz}%"></div></div>
    <div class="kitap-alt"><span>Sayfa <b>${sayi(sf)}</b>${b.sayfa ? ' / ' + sayi(b.sayfa) : ''}${bugunku ? ` · bugün +${sayi(bugunku)}` : ''}</span>
      <span>${tb ? 'Tahmini bitiş ' + kisaTarih(tb) : ''}</span></div>
    <div class="butonlar">
      <button class="btn" data-is="kitap-bitir" data-id="${b.id}">Bitirdim</button>
      <button class="btn ana" data-is="kitap-sayfa" data-id="${b.id}">Kaldığım sayfa</button></div></div>`;
}

let kitapTaslak = null;
function kitapFormAc(b) {
  kitapTaslak = b ? { ...b } : { id: null, ad: '', yazar: '', sayfa: '', ilkSayfa: 0, durum: okunanlar().length ? 'sirada' : 'okuyor' };
  kitapFormCiz();
}
function kitapFormCiz() {
  const t = kitapTaslak, yeni = !t.id;
  sayfacikAc(`<h3>${yeni ? 'Yeni kitap' : 'Kitabı düzenle'}</h3>
    <div class="alan"><label>Kitabın adı</label><input type="text" id="kAd" value="${kac(t.ad)}" placeholder="Örn. Kürk Mantolu Madonna" maxlength="80"></div>
    <div class="alan yan">
      <div><label>Yazar</label><input type="text" id="kYazar" value="${kac(t.yazar)}" placeholder="Sabahattin Ali" maxlength="60"></div>
      <div><label>Toplam sayfa</label><input type="number" id="kSayfa" value="${t.sayfa || ''}" min="1" inputmode="numeric" placeholder="160"></div></div>
    <div class="alan"><label>Durum</label>${segment('k-durum', [['okuyor', 'Okuyorum'], ['sirada', 'Sırada'], ['bitti', 'Bitti']], t.durum)}</div>
    ${t.durum === 'okuyor' && yeni ? `<div class="alan"><label>Şu an kaçıncı sayfadasın? (yeni başladıysan 0)</label>
      <input type="number" id="kIlk" value="${t.ilkSayfa || 0}" min="0" inputmode="numeric"></div>` : ''}
    <div class="butonlar">
      ${yeni ? '' : `<button class="btn sil" data-is="k-sil">Sil</button>`}
      <button class="btn" data-is="kapat">Vazgeç</button>
      <button class="btn ana" data-is="k-kaydet">Kaydet</button></div>`);
  if (yeni) setTimeout(() => $('#kAd') && $('#kAd').focus(), 50);
}
function kitapFormOku() {
  const t = kitapTaslak;
  t.ad = $('#kAd').value.trim(); t.yazar = $('#kYazar').value.trim();
  t.sayfa = Math.max(0, Math.round(Number($('#kSayfa').value) || 0));
  if ($('#kIlk')) t.ilkSayfa = Math.max(0, Math.round(Number($('#kIlk').value) || 0));
}
function kitapSayfaAc(b) {
  sayfacikAc(`<h3>📕 ${kac(b.ad)}</h3>
    <p class="not" style="margin:-8px 0 14px">Şu an sayfa ${sayi(kitapSayfa(b))}${b.sayfa ? ' / ' + sayi(b.sayfa) : ''}. Fark bugünün okumasına eklenir.</p>
    <div class="alan"><label>Kaldığın sayfa</label>
      <input type="number" id="ksDeger" class="buyuk-sayi" value="${kitapSayfa(b)}" min="0" inputmode="numeric"></div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button>
      <button class="btn ana" data-is="ks-kaydet" data-id="${b.id}">Kaydet</button></div>`);
  setTimeout(() => { const i = $('#ksDeger'); i.focus(); i.select(); }, 50);
}
function kitapSecAc() {
  sayfacikAc(`<h3>Hangi kitabı okuyorsun?</h3><div class="grup">` + okunanlar().map(b =>
    `<button class="oge" data-is="kitap-sec" data-id="${b.id}"><div class="m">📕 ${kac(b.ad)}<small>s.${sayi(kitapSayfa(b))}${b.sayfa ? ' / ' + sayi(b.sayfa) : ''}</small></div>
      <span class="ok">${seciliKitap() === b ? '✓' : ''}</span></button>`).join('') +
    `</div><div class="butonlar" style="margin-top:14px"><button class="btn" data-is="kapat">Kapat</button></div>`);
}

// ---------- İstatistik ----------
function istatistikSayfasi() {
  const h = seciliAliskanlik();
  if (!h) return `<div class="bos"><div class="buyuk">▥</div>İstatistik için önce bir alışkanlık ekle.</div>`;
  const bg = bugun(), b = kac(birim(h));
  const kutu = (e, r, genis) => `<div class="kutu ${genis ? 'genis' : ''}"><div class="e">${e}</div>
    <div class="s">${sayi(r.t)}<small>${b}</small></div>${h.tur === 'evet' ? '' : `<div class="a">${r.g} gün hedef tuttu</div>`}</div>`;
  const ilk = ilkKayit(h);
  let s = cipler() + oranBolumu(h) + `<h2>Dönem toplamları</h2>`;
  s += `<div class="ozet">
    ${kutu('Bugün', toplam(h, bg, bg))}
    ${kutu('Bu hafta', toplam(h, haftaBasi(bg), bg))}
    ${kutu('Bu ay', toplam(h, ayBasi(bg), bg))}
    ${kutu('Bu yıl', toplam(h, new Date(bg.getFullYear(), 0, 1), bg))}
    ${kutu('Tüm zamanlar' + (ilk ? ` · ${kisaTarih(coz(ilk))} ${coz(ilk).getFullYear()} itibarıyla` : ''), toplam(h, ilk ? coz(ilk) : bg, bg), true)}
  </div>`;
  s += segment('idon', [['gun', 'Günlük'], ['hafta', 'Haftalık'], ['ay', 'Aylık'], ['yil', 'Yıllık']], U.iDonem);
  const d = donemler(h);
  s += grafik(d, h) + `<div class="liste"><div class="sat"><span>Dönem</span><span>Toplam</span><span>Ort./gün</span></div>` +
    d.slice().reverse().map(x => `<div class="sat"><span>${x.uzun}</span><span>${sayi(x.t)} ${b}</span><span>${sayi(Math.round(x.t / x.gunSay * 10) / 10)}</span></div>`).join('') + `</div>`;
  return s;
}

// Tamamlama oranı: son 12 ayın başarı yüzdesi (çizgi) + özet sayılar
function oranBolumu(h) {
  const bg = bugun(), ilk = ilkKayit(h), yil = U.iYil || bg.getFullYear();
  const ilkGun = ilk ? coz(ilk) : bg;
  // Bugün henüz yapılmadıysa gün bitmedi: orana katma
  const sonGun = tamam(h, anah(bg)) ? bg : gunEkle(bg, -1);
  const noktalar = [];
  for (let m = 0; m < 12; m++) {
    const bas = new Date(yil, m, 1), son = ayBitis(bas);
    const a = bas < ilkGun ? ilkGun : bas, b = son > sonGun ? sonGun : son;
    if (b < a) continue;                              // alışkanlıktan önceki ya da henüz başlamamış ay
    noktalar.push({ m, e: AYLAR[m].slice(0, 3), y: basari(h, a, b) });
  }
  const genel = ilk && sonGun >= ilkGun ? basari(h, ilkGun, sonGun) : 0;
  const toplamGun = Object.keys(S.kayit[h.id] || {}).filter(k => tamam(h, k)).length;
  // Yılın nokta ızgarası (sütun = hafta)
  const yb = new Date(yil, 0, 1), ys = new Date(yil, 11, 31), wb = haftaBasi(yb);
  const haftaSay = Math.ceil((gunFarki(wb, ys) + 1) / 7);
  let iz = '';
  for (let i = 0; i < haftaSay * 7; i++) { const d = gunEkle(wb, i); iz += d < yb || d > ys ? '<i class="yer"></i>' : kare(h, d, ''); }
  const yt = toplam(h, yb, ys);
  let s = `<div class="yil-kutu" style="--c:${h.renk}"><div class="ay-bas" style="margin:0 0 10px">
      <button data-is="iyil-geri" aria-label="Önceki yıl">‹</button><div class="ad">${yil}</div>
      <button data-is="iyil-ileri" ${yil >= bg.getFullYear() ? 'disabled' : ''} aria-label="Sonraki yıl">›</button></div>
    <div class="izgara yil52" style="grid-template-columns:repeat(${haftaSay},1fr)">${iz}</div>
    <div class="not" style="margin:8px 0 0">${yil}: <b>${yt.g}</b> gün yapıldı${h.tur === 'miktar' ? ` · ${sayi(yt.t)} ${kac(h.birim || '')}` : ''}</div></div>`;
  s += `<h2>Tamamlama oranı</h2><div class="ozet dort">
    <div class="kutu"><div class="e">Genel</div><div class="s">%${genel}</div></div>
    <div class="kutu"><div class="e">Zincir</div><div class="s">${zincir(h)}<small>${zincirBirim(h)}</small></div></div>
    <div class="kutu"><div class="e">En uzun</div><div class="s">${enUzun(h)}<small>${zincirBirim(h)}</small></div></div>
    <div class="kutu"><div class="e">Yapılan</div><div class="s">${toplamGun}<small>gün</small></div></div></div>`;
  if (noktalar.length < 2) return s + `<p class="not">${yil} için aylık oran grafiği en az iki ay veri ister.</p>`;
  // 12 ay sabit eksen; noktalar yumuşak eğriyle (Catmull-Rom → Bezier) birleştirilir
  const G = 340, Y = 140, sol = 28, alt = 18, ust = 14, n = noktalar.length;
  const x = m => sol + (G - sol - 8) * m / 11, y = v => ust + (Y - alt - ust) * (1 - v / 100);
  const P2 = noktalar.map(p => [x(p.m), y(p.y)]);
  let yol = `M${P2[0][0].toFixed(1)},${P2[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P2[i - 1] || P2[i], p1 = P2[i], p2 = P2[i + 1], p3 = P2[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(y(0), Math.max(y(100), p1[1] + (p2[1] - p0[1]) / 6))];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(y(0), Math.max(y(100), p2[1] - (p3[1] - p1[1]) / 6))];
    yol += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  const gid = 'gr' + h.id;
  let g = `<div class="grafik"><div class="g-baslik">Aylık tamamlama · ${yil}</div><svg viewBox="0 0 ${G} ${Y}" role="img" aria-label="${yil} aylık tamamlama oranı">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${h.renk}" stop-opacity=".45"/><stop offset="1" stop-color="${h.renk}" stop-opacity="0"/></linearGradient></defs>`;
  for (const v of [0, 50, 100]) g += `<line x1="${sol}" x2="${G - 8}" y1="${y(v)}" y2="${y(v)}" stroke="var(--cizgi)" stroke-dasharray="${v ? '3 4' : ''}"/><text x="${sol - 4}" y="${y(v) + 3}" text-anchor="end">%${v}</text>`;
  for (let m = 0; m < 12; m++) g += `<text x="${x(m)}" y="${Y - 4}" text-anchor="middle">${AYLAR[m].slice(0, 1)}</text>`;
  g += `<path d="${yol} L${P2[n - 1][0]},${y(0)} L${P2[0][0]},${y(0)} Z" fill="url(#${gid})"/>`;
  g += `<path d="${yol}" fill="none" stroke="${h.renk}" stroke-width="2.5" stroke-linecap="round"/>`;
  const sonP = noktalar[n - 1];
  g += `<circle cx="${x(sonP.m)}" cy="${y(sonP.y)}" r="4" fill="${h.renk}"/><text x="${x(sonP.m)}" y="${y(sonP.y) - 8}" text-anchor="${sonP.m >= 10 ? 'end' : sonP.m <= 1 ? 'start' : 'middle'}" class="deger">%${sonP.y}</text>`;
  return s + g + `</svg></div>`;
}

function donemler(h) {
  const bg = bugun(), l = [];
  if (U.iDonem === 'gun') {
    for (let i = 13; i >= 0; i--) {
      const d = gunEkle(bg, -i);
      l.push({ kisa: String(d.getDate()), uzun: `${kisaTarih(d)} ${GUN_UZUN[d.getDay()]}`, ...toplam(h, d, d), gunSay: 1 });
    }
  } else if (U.iDonem === 'hafta') {
    for (let i = 11; i >= 0; i--) {
      const bas = gunEkle(haftaBasi(bg), -7 * i), son = gunEkle(bas, 6), bit = son > bg ? bg : son;
      l.push({ kisa: `${bas.getDate()}/${bas.getMonth() + 1}`, uzun: `${kisaTarih(bas)} – ${kisaTarih(son)}`, ...toplam(h, bas, bit), gunSay: gunFarki(bas, bit) + 1 });
    }
  } else if (U.iDonem === 'ay') {
    for (let i = 11; i >= 0; i--) {
      const bas = new Date(bg.getFullYear(), bg.getMonth() - i, 1), son = ayBitis(bas), bit = son > bg ? bg : son;
      l.push({ kisa: AYLAR[bas.getMonth()].slice(0, 3), uzun: `${AYLAR[bas.getMonth()]} ${bas.getFullYear()}`, ...toplam(h, bas, bit), gunSay: bit.getDate() });
    }
  } else {
    const ilk = ilkKayit(h);
    const ilkYil = Math.min(ilk ? coz(ilk).getFullYear() : bg.getFullYear(), bg.getFullYear() - 1);
    for (let y = ilkYil; y <= bg.getFullYear(); y++) {
      const bas = new Date(y, 0, 1), son = new Date(y, 11, 31), bit = son > bg ? bg : son;
      l.push({ kisa: String(y), uzun: String(y), ...toplam(h, bas, bit), gunSay: gunFarki(bas, bit) + 1 });
    }
  }
  return l;
}

function grafik(d, h) {
  const G = 340, Y = 150, alt = 18, ust = 14;
  const en = Math.max(1, ...d.map(x => x.t));
  const w = G / d.length, cw = Math.max(4, w * 0.62);
  let s = `<div class="grafik"><svg viewBox="0 0 ${G} ${Y}" role="img" aria-label="Dönem toplamları">`;
  d.forEach((x, i) => {
    const yuk = (Y - alt - ust) * x.t / en;
    const xx = i * w + (w - cw) / 2, yy = Y - alt - yuk;
    s += `<rect x="${xx}" y="${Y - alt - 1}" width="${cw}" height="1" fill="var(--cizgi)"/>`;
    if (x.t > 0) {
      s += `<rect x="${xx}" y="${yy}" width="${cw}" height="${yuk}" rx="3" fill="${h.renk}"/>`;
      if (d.length <= 12 || i === d.length - 1) s += `<text x="${xx + cw / 2}" y="${yy - 3}" text-anchor="middle">${sayi(Math.round(x.t))}</text>`;
    }
    s += `<text x="${xx + cw / 2}" y="${Y - 4}" text-anchor="middle">${x.kisa}</text>`;
  });
  return s + `</svg></div>`;
}

// ---------- Ayarlar ----------
function ayarlarSayfasi() {
  const izin = ('Notification' in window) ? Notification.permission : 'yok';
  const sonY = S.ayar.sonYedek ? new Date(S.ayar.sonYedek).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : 'hiç alınmadı';
  const l = aktifler(), ar = arsivdekiler();
  return `
  ${l.length ? `<h2>Alışkanlıklar</h2>
  <div class="grup">${l.map((h, i) => `<div class="oge">
      <div class="m" data-is="duzenle" data-id="${h.id}">${kac(h.emoji)} ${kac(h.ad)}<small>${siklikYazi(h)} · ⏰ ${hSaat(h)}${h.saat ? '' : ' (genel)'}</small></div>
      <button class="sira" data-is="yukari" data-id="${h.id}" ${i === 0 ? 'disabled' : ''} aria-label="Yukarı taşı">↑</button>
      <button class="sira" data-is="asagi" data-id="${h.id}" ${i === l.length - 1 ? 'disabled' : ''} aria-label="Aşağı taşı">↓</button></div>`).join('')}
  </div><p class="not">Ada dokunarak sıklığını, saatini düzenle; oklarla sırasını değiştir.</p>` : ''}
  ${ar.length ? `<h2>Arşiv</h2><div class="grup">${ar.map(h => `<div class="oge">
      <div class="m">${kac(h.emoji)} ${kac(h.ad)}<small>Geçmişi saklanıyor · 🔥 en uzun ${enUzun(h)} gün</small></div>
      <button class="kucuk-btn" data-is="arsivden" data-id="${h.id}">Geri al</button></div>`).join('')}</div>` : ''}

  <h2>Hatırlatıcı</h2>
  <div class="grup">
    <label class="oge"><div class="m">Genel hatırlatma saati<small>Kendi saati olmayan alışkanlıklar için</small></div>
      <input type="time" id="saat" value="${S.ayar.saat}"></label>
    <button class="oge" data-is="bildirim"><div class="m">Bildirim gönder<small>${izin === 'denied' ? 'Bildirim izni engellenmiş: telefon ayarlarından aç' : izin === 'yok' ? 'Bu tarayıcı bildirim desteklemiyor' : 'Uygulama açıkken / arka planda (telefon izin verirse)'}</small></div>
      <span class="anahtar ${S.ayar.bildirim && izin === 'granted' ? 'acik' : ''}"></span></button>
    <button class="oge" data-is="takvim"><div class="m">📅 Telefon takvimine hatırlatıcı ekle<small>En garantili yol: takvim uygulaması her saatinde çalar</small></div><span class="ok">›</span></button>
  </div>
  <p class="not">Web uygulamaları telefon kapalıyken kendi kendine bildirim atamaz; takvim hatırlatıcısı bunu garanti eder. Saat veya gün değiştirirsen takvim dosyasını yeniden ekle.</p>

  <h2>Yedekleme</h2>
  <div class="grup">
    ${bltSatir()}
    <button class="oge" data-is="yedekle"><div class="m">💾 Yedeği indir<small>Son yedek: ${sonY}</small></div><span class="ok">›</span></button>
    <button class="oge" data-is="paylas"><div class="m">📤 Drive'a / WhatsApp'a gönder<small>Yedek dosyasını paylaşım menüsüyle istediğin yere kaydet</small></div><span class="ok">›</span></button>
    <label class="oge"><div class="m">📂 Yedekten geri yükle<small>Daha önce aldığın .json dosyasını seç</small></div><span class="ok">›</span>
      <input type="file" id="iceAl" accept=".json,application/json" hidden></label>
  </div>

  <h2>Görünüm</h2>
  ${segment('tema', [['koyu', '🌙 Koyu'], ['acik', '☀️ Açık'], ['sistem', '📱 Telefona göre']], S.ayar.tema || 'koyu')}
  <div class="tema-sec">${Object.entries(RENK_TEMALARI).map(([k, t]) =>
    `<button class="${(S.ayar.renkTema || 'ates') === k ? 'aktif' : ''}" data-is="renkTema" data-v="${k}" style="--a:${t.v};--b:${t.v2};--z:${t.z[1]}">
      <span class="tt"></span>${t.ad}</button>`).join('')}</div>

  <h2>Uygulama</h2>
  <div class="grup">
    <button class="oge" data-is="yukle"><div class="m">📲 Ana ekrana ekle<small>${kuruluMu() ? 'Uygulama olarak açık' : 'Telefonda uygulama gibi açılır, çevrimdışı çalışır'}</small></div><span class="ok">›</span></button>
    <button class="oge kirmizi" data-is="sifirla"><div class="m">Tüm verileri sil</div></button>
  </div>
  <p class="not">Gelişim v3 · ${S.aliskanliklar.length} alışkanlık · ${S.kitaplar.length} kitap · ${Object.values(S.kayit).reduce((a, x) => a + Object.keys(x).length, 0)} kayıt · veriler ${bltAcik() ? 'bu cihazda ve kendi GitHub deponda' : 'yalnızca bu cihazda'}</p>`;
}

// ---------- Alt sayfalar (modal) ----------
function sayfacikAc(html) {
  $('#sayfacik').innerHTML = html;
  $('#perde').hidden = false;
}
function sayfacikKapat() { $('#perde').hidden = true; $('#sayfacik').innerHTML = ''; }

let taslak = null;
function formAc(h) {
  taslak = h ? { ...h }
    : { id: null, ad: '', emoji: '📖', renk: RENKLER[S.aliskanliklar.length % RENKLER.length], tur: 'evet', birim: 'sayfa', hedef: 20, adim: 5, haftada: null };
  formCiz();
}
function formCiz() {
  const t = taslak;
  sayfacikAc(`<h3>${t.id ? 'Alışkanlığı düzenle' : 'Yeni alışkanlık'}</h3>
    <div class="alan"><label>Ad</label><div class="yan3">
      <input type="text" id="fEmoji" value="${kac(t.emoji)}" maxlength="8" style="text-align:center;font-size:22px">
      <input type="text" id="fAd" value="${kac(t.ad)}" placeholder="Örn. Kitap okumak" maxlength="40"></div>
      <div class="emojiler">${EMOJILER.map(e => `<button data-is="f-emoji" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="alan"><label>Açıklama <span class="soluk">(isteğe bağlı)</span></label>
      <input type="text" id="fAcik" value="${kac(t.aciklama || '')}" placeholder="Örn. Yatmadan önce en az 20 sayfa" maxlength="80"></div>
    <div class="alan"><label>Renk</label><div class="renkler">${RENKLER.map(r =>
      `<button style="background:${r}" class="${r === t.renk ? 'aktif' : ''}" data-is="f-renk" data-v="${r}"></button>`).join('')}</div></div>
    <div class="alan"><label>Haftada kaç gün?</label>
      <div class="sayac"><button data-is="f-hafta" data-v="-1" ${haftalik(t) && t.haftada <= 1 ? 'disabled' : ''}>−</button>
        <div><b>${haftalik(t) ? `Haftada ${t.haftada} gün` : 'Her gün (7/7)'}</b><small>${haftalik(t)
          ? 'Hangi gün olduğu fark etmez; hafta hedefi tutarsa zincir 1 hafta uzar'
          : 'Bir gün bile atlarsan zincir kırılır (mola günü hariç)'}</small></div>
        <button data-is="f-hafta" data-v="1" ${!haftalik(t) ? 'disabled' : ''}>+</button></div></div>
    <div class="alan"><label>Nasıl takip edilsin?</label>
      ${segment('f-tur', [['evet', 'Yaptım / yapmadım'], ['miktar', 'Miktar (sayfa, dk…)']], t.tur)}</div>
    ${t.tur === 'miktar' ? `<div class="alan yan">
      <div><label>Birim</label><input type="text" id="fBirim" value="${kac(t.birim)}" placeholder="sayfa, dk, km"></div>
      <div><label>Günlük hedef</label><input type="number" id="fHedef" value="${t.hedef}" min="1" inputmode="decimal"></div></div>
      <div class="alan"><label>+ / − düğmesi kaç artırsın?</label><input type="number" id="fAdim" value="${t.adim}" min="0.1" step="any" inputmode="decimal"></div>
      <button class="oge kutu-oge" data-is="f-kitap"><div class="m">📚 Kitap takibi<small>Okunan sayfalar Kitaplar'daki kitaba işlenir</small></div>
        <span class="anahtar ${t.kitap ? 'acik' : ''}"></span></button>` : ''}
    <div class="alan"><label>⏰ Hatırlatma saati</label>
      <div class="saat-sat"><input type="time" id="fSaat" value="${t.saat || ''}">
        ${t.saat ? `<button class="btn" data-is="f-saat-sil">Genel saate dön</button>` : `<span class="not" style="margin:0">Boş: genel saat (${S.ayar.saat})</span>`}</div></div>
    <div class="butonlar">
      ${t.id ? `<button class="btn sil" data-is="f-sil">Sil</button><button class="btn" data-is="f-arsiv">Arşivle</button>` : `<button class="btn" data-is="kapat">Vazgeç</button>`}
      <button class="btn ana" data-is="f-kaydet">Kaydet</button></div>`);
  if (!t.id) setTimeout(() => $('#fAd') && $('#fAd').focus(), 50);
}
function formOku() {
  const t = taslak;
  t.ad = $('#fAd').value.trim(); t.emoji = $('#fEmoji').value.trim() || '⭐';
  t.aciklama = $('#fAcik').value.trim();
  t.saat = $('#fSaat').value || '';
  if ($('#fBirim')) { t.birim = $('#fBirim').value.trim(); t.hedef = Number($('#fHedef').value) || 1; t.adim = Number($('#fAdim').value) || 1; }
}

// Gün penceresi: o günün işareti / miktarı ve notu bir arada
let miktarHedef = null;
function gunAc(h, k, odakNot) {
  miktarHedef = { h, k, v: deger(h, k), kitap: h.kitap && seciliKitap() ? seciliKitap().id : null };
  const v = deger(h, k), kl = h.kitap ? okunanlar() : [];
  const ust = h.tur === 'evet' ? `${uzunTarih(coz(k))}` : `${uzunTarih(coz(k))} · hedef ${sayi(hedef(h))} ${kac(h.birim || '')}`;
  const isaret = h.bag === 'namaz' ? vakitDugmeleri(k) : h.tur === 'evet'
    ? `<button class="btn genis-tik ${v ? 'd' : ''}" style="--c:${h.renk}" data-is="g-tik">${v ? '✓ Yapıldı' : 'Yapmadım · işaretle'}</button>`
    : `${kl.length > 1 ? `<div class="alan"><label>Hangi kitap?</label><div class="cipler">${kl.map(b =>
        `<button class="cip ${b.id === miktarHedef.kitap ? 'aktif' : ''}" data-is="m-kitap" data-id="${b.id}">📕 ${kac(b.ad)}</button>`).join('')}</div></div>` : ''}
      <input type="number" id="mDeger" class="buyuk-sayi" value="${v || ''}" placeholder="0" min="0" step="any" inputmode="decimal">
      <div class="hizli">${[h.adim, h.adim * 2, h.adim * 5].map(x => `<button data-is="m-ekle" data-v="${x}">+${sayi(x)}</button>`).join('')}
      <button data-is="m-ekle" data-v="hedef">Hedef</button></div>`;
  sayfacikAc(`<h3>${kac(h.emoji)} ${kac(h.ad)}</h3>
    <p class="not" style="margin:-8px 0 14px">${ust}</p>
    <div class="alan">${isaret}</div>
    <div class="alan"><label>📝 Gün notu</label>
      <textarea id="gNot" maxlength="500" rows="3" placeholder="${k === anah(bugun()) ? 'Bugün' : 'O gün'} nasıl geçti? (isteğe bağlı)">${kac(notu(h, k))}</textarea></div>
    <div class="gun-araclar"><button data-is="duzenle" data-id="${h.id}">✎ Alışkanlığı düzenle</button><button data-is="paylas-ac" data-id="${h.id}">↗ Görsel paylaş</button></div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="m-kaydet">Kaydet</button></div>`);
  if (h.tur === 'miktar' && h.bag !== 'namaz' && !odakNot) setTimeout(() => { const i = $('#mDeger'); i.focus(); i.select(); }, 50);
}

// ---------- Görsel paylaşım: alışkanlığın ızgarasını resim yapıp paylaş ----------
let P = null;
function paylasAc(h) {
  P = { h, renk: h.renk, mod: 'ay' };
  paylasCizSayfa();
}
function paylasCizSayfa() {
  sayfacikAc(`<h3>↗ Görsel paylaş</h3>
    <canvas id="pTuval" class="p-tuval"></canvas>
    <div class="alan" style="margin-top:12px"><label>Arka plan</label><div class="renkler">${RENKLER.map(r =>
      `<button style="background:${r}" class="${r === P.renk ? 'aktif' : ''}" data-is="p-renk" data-v="${r}"></button>`).join('')}</div></div>
    ${segment('p-mod', [['ay', 'Bu ay'], ['yil', 'Son 1 yıl']], P.mod)}
    <div class="butonlar" style="margin-top:14px"><button class="btn" data-is="kapat">Vazgeç</button>
      <button class="btn ana" data-is="p-gonder">Paylaş</button></div>`);
  paylasCiz();
}
// İki hex rengi karıştır (t = ikinci rengin payı)
function karis(a, b, t) {
  const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}
function yuvarlak(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); }
function paylasCiz() {
  const t = $('#pTuval'); if (!t) return;
  const { h, renk, mod } = P, c = t.getContext('2d'), W = 1080;
  // Izgara ölçüleri
  const ay = mod === 'ay', kolon = ay ? 7 : 52, satir = 7;
  const kart = ay ? 640 : 960, ic = kart - 80, hucre = ic / kolon, ara = ay ? 14 : 3;
  const ab = ayBasi(bugun()), bosluk = haftaGunu(ab), gunSay = ayBitis(ab).getDate();
  const satirAy = Math.ceil((bosluk + gunSay) / 7);
  const izY = 220, izH = ay ? satirAy * hucre : satir * hucre;
  const kartH = izY + izH + 50, H = kartH + 330;
  t.width = W; t.height = H;
  // Arka plan
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, karis(renk, '#ffffff', .12)); g.addColorStop(1, karis(renk, '#000000', .45));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Kart
  const kx = (W - kart) / 2, ky = 110;
  c.fillStyle = 'rgba(0,0,0,.25)'; yuvarlak(c, kx + 6, ky + 10, kart, kartH, 48);
  c.fillStyle = '#16181f'; yuvarlak(c, kx, ky, kart, kartH, 48);
  // Başlık
  c.fillStyle = karis(h.renk, '#16181f', .75); c.beginPath(); c.arc(kx + 90, ky + 100, 50, 0, Math.PI * 2); c.fill();
  c.strokeStyle = h.renk; c.lineWidth = 6; c.stroke();
  c.font = '52px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(h.emoji, kx + 90, ky + 104);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const metinX = kx + 165, metinW = kart - 165 - 40;
  const kis = (s, px) => { let x = s; while (c.measureText(x).width > metinW && x.length > 1) x = x.slice(0, -1); return x === s ? s : x.slice(0, -1) + '…'; };
  c.fillStyle = '#f2f3f7'; c.font = '700 44px system-ui, sans-serif'; c.fillText(kis(h.ad), metinX, ky + 88);
  c.fillStyle = '#9097a8'; c.font = '28px system-ui, sans-serif';
  c.fillText(kis(`🔥 ${zincir(h)} ${zincirBirim(h)} zincir · ${baslangic(h) || 'yeni'}`), metinX, ky + 132);
  if (h.aciklama) { c.font = '26px system-ui, sans-serif'; c.fillText(kis(h.aciklama), metinX, ky + 170); }
  // Izgara
  const bk = anah(bugun());
  const ciz1 = (d, x, y) => {
    const k = anah(d), v = deger(h, k);
    c.fillStyle = k > bk ? '#1d2029' : tamam(h, k) ? h.renk : v > 0 ? karis(h.renk, '#262a35', .55) : molaMi(k) ? '#3a5578' : '#262a35';
    const s = hucre - ara;
    if (ay) yuvarlak(c, x, y, s, s, 14); else { c.beginPath(); c.arc(x + s / 2, y + s / 2, s / 2, 0, Math.PI * 2); c.fill(); }
  };
  const ix = kx + 40 + ara / 2, iy = ky + izY;
  if (ay) {
    for (let i = 0; i < gunSay; i++) { const p = bosluk + i; ciz1(gunEkle(ab, i), ix + (p % 7) * hucre, iy + Math.floor(p / 7) * hucre); }
  } else {
    const bas = gunEkle(haftaBasi(bugun()), -7 * 51);
    for (let i = 0; i < 52 * 7; i++) ciz1(gunEkle(bas, i), ix + Math.floor(i / 7) * hucre, iy + (i % 7) * hucre);
  }
  // Alt yazı
  c.fillStyle = 'rgba(255,255,255,.92)'; c.font = '600 34px system-ui, sans-serif'; c.textAlign = 'center';
  c.fillText(ay ? `${AYLAR[ab.getMonth()]} ${ab.getFullYear()}` : 'Son 1 yıl', W / 2, ky + kartH + 70);
  c.font = '700 30px system-ui, sans-serif'; c.fillText('⛓ Gelişim', W / 2, H - 50);
}
async function paylasGonder() {
  const t = $('#pTuval');
  const blob = await new Promise(r => t.toBlob(r, 'image/png'));
  const f = new File([blob], `gelisim-${P.h.ad.toLocaleLowerCase('tr').replace(/[^a-z0-9ğüşıöç]+/g, '-')}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: P.h.ad }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  indir(f); tost('Görsel indirildi');
}

// ---------- Olaylar ----------
const bul = id => S.aliskanliklar.find(h => h.id === id);
function tasi(id, yon) {
  const l = aktifler(), i = l.findIndex(h => h.id === id), j = i + yon;
  if (i < 0 || j < 0 || j >= l.length) return;
  const a = S.aliskanliklar.indexOf(l[i]), b = S.aliskanliklar.indexOf(l[j]);
  [S.aliskanliklar[a], S.aliskanliklar[b]] = [S.aliskanliklar[b], S.aliskanliklar[a]];
  kaydet();
}

document.addEventListener('click', e => {
  if (e.target.id === 'perde') { sayfacikKapat(); return ciz(); }
  const el = e.target.closest('[data-is]');
  if (!el || el.disabled) return;
  const is = el.dataset.is, h = el.dataset.id ? bul(el.dataset.id) : null;
  const k = anah(U.gun);
  if (h && h.bag === 'namaz' && (is === 'arti' || is === 'eksi')) return gunAc(h, k);   // vakit seçtir
  const ib = ibadetTikla(is, el) ?? ezberTikla(is, el) ?? ramazanTikla(is, el) ?? bltTikla(is, el);
  if (ib === false) return;
  if (ib === undefined) switch (is) {
    case 'gun-geri': U.gun = gunEkle(U.gun, -1); break;
    case 'gun-ileri': if (U.gun < bugun()) U.gun = gunEkle(U.gun, 1); break;
    case 'mola':
      if (molaMi(k)) { delete S.mola[k]; tost('Mola kaldırıldı'); }
      else { S.mola[k] = true; tost('❄ Mola günü: zincirler dondu'); }
      kaydet(); break;
    case 'tik': {
      const once = zincir(h);
      degerYaz(h, k, tamam(h, k) ? 0 : 1); titret();
      if (tamam(h, k) && haftalik(h)) {
        const r = haftaSonucu(h, haftaBasi(U.gun));
        if (r.yapilan === r.gereken) tost(`✅ Bu haftanın hedefi tamam! 🔥 ${zincir(h)} hafta`);
      } else if (tamam(h, k) && zincir(h) > once && zincir(h) > 1) tost(`🔥 ${zincir(h)} günlük zincir!`);
      break;
    }
    case 'arti': {
      const adim = Number(h.adim) || 1, once = tamam(h, k);
      miktarYaz(h, k, deger(h, k) + adim); titret();
      if (!once && tamam(h, k)) tost(`✅ Hedef tamam! 🔥 ${zincir(h)} gün`);
      break;
    }
    case 'eksi': miktarYaz(h, k, deger(h, k) - (Number(h.adim) || 1)); break;
    case 'miktar': return gunAc(h, k);
    case 'gorunum': S.ayar.anaGorunum = el.dataset.v; kaydet(); break;
    case 'paylas-ac': return paylasAc(h);
    case 'p-renk':
      P.renk = el.dataset.v;
      document.querySelectorAll('[data-is="p-renk"]').forEach(b => b.classList.toggle('aktif', b === el));
      return paylasCiz();
    case 'p-mod':
      P.mod = el.dataset.v;
      document.querySelectorAll('[data-is="p-mod"]').forEach(b => b.classList.toggle('aktif', b === el));
      return paylasCiz();
    case 'p-gonder': return paylasGonder();
    case 'tema': S.ayar.tema = el.dataset.v; kaydet(); temaUygula(); break;
    case 'renkTema': S.ayar.renkTema = el.dataset.v; kaydet(); temaUygula(); titret(); break;
    case 'iyil-geri': U.iYil = (U.iYil || bugun().getFullYear()) - 1; break;
    case 'iyil-ileri': U.iYil = Math.min(bugun().getFullYear(), (U.iYil || bugun().getFullYear()) + 1); break;
    case 'gun-ac': return gunAc(h, k, true);
    case 'rozetler': return rozetlerAc();
    case 'g-tik':
      miktarHedef.v = miktarHedef.v ? 0 : 1;
      el.classList.toggle('d', !!miktarHedef.v);
      el.textContent = miktarHedef.v ? '✓ Yapıldı' : 'Yapmadım · işaretle';
      titret(); return;
    case 'duzenle': return formAc(h);
    case 'sec': U.secili = el.dataset.id; break;
    case 'zgor': U.zGorunum = el.dataset.v; break;
    case 'idon': U.iDonem = el.dataset.v; break;
    case 'ay-geri': U.zAy = new Date(U.zAy.getFullYear(), U.zAy.getMonth() - 1, 1); break;
    case 'ay-ileri': U.zAy = new Date(U.zAy.getFullYear(), U.zAy.getMonth() + 1, 1); break;
    case 'yil-geri': U.zYil--; break;
    case 'yil-ileri': U.zYil++; break;
    case 'gun-git': return gunAc(bul(el.dataset.id), el.dataset.k);
    case 'takvim-gun': {
      return gunAc(seciliAliskanlik(), el.dataset.k, seciliAliskanlik().tur === 'evet');
    }
    case 'yukari': tasi(el.dataset.id, -1); break;
    case 'asagi': tasi(el.dataset.id, 1); break;
    case 'arsivden': h.arsiv = false; kaydet(); tost(`${h.ad} geri alındı`); break;
    // alışkanlık formu
    case 'f-emoji': formOku(); taslak.emoji = el.dataset.v; return formCiz();
    case 'f-renk': formOku(); taslak.renk = el.dataset.v; return formCiz();
    case 'f-tur': formOku(); taslak.tur = el.dataset.v; return formCiz();
    case 'f-kitap': formOku(); taslak.kitap = !taslak.kitap; return formCiz();
    case 'f-saat-sil': formOku(); taslak.saat = ''; return formCiz();
    case 'f-hafta': {   // 1–6: haftalık hedef, 7: her gün (günlük zincir)
      formOku();
      const n = Math.min(7, Math.max(1, (haftalik(taslak) ? Number(taslak.haftada) : 7) + Number(el.dataset.v)));
      taslak.haftada = n === 7 ? null : n;
      return formCiz();
    }
    case 'f-kaydet': {
      formOku();
      if (!taslak.ad) { tost('Bir ad yaz'); return; }
      if (taslak.tur !== 'miktar') taslak.kitap = false;
      if (!haftalik(taslak)) delete taslak.haftada;
      delete taslak.gunler;
      if (taslak.id) { const x = bul(taslak.id), yh = taslak.hedef; taslak.hedef = x.hedef; if (x.tur === 'miktar' && taslak.tur === 'miktar') hedefDegis(taslak, yh); else taslak.hedef = yh; Object.keys(x).forEach(a => delete x[a]); Object.assign(x, taslak); }
      else { taslak.id = yeniId('h'); taslak.olusturma = anah(bugun()); S.aliskanliklar.push(taslak); U.secili = taslak.id; }
      kaydet(); sayfacikKapat(); tost('Kaydedildi'); break;
    }
    case 'f-arsiv': {
      const x = bul(taslak.id); x.arsiv = true; kaydet(); sayfacikKapat();
      tost(`${x.ad} arşivlendi · Ayarlar'dan geri alabilirsin`); break;
    }
    case 'f-sil':
      if (!confirm(`"${taslak.ad}" ve tüm geçmişi silinsin mi? Geri alınamaz. (Silmek yerine Arşivle geçmişi saklar.)`)) return;
      S.aliskanliklar = S.aliskanliklar.filter(x => x.id !== taslak.id); delete S.kayit[taslak.id]; delete S.notlar[taslak.id];
      kaydet(); sayfacikKapat(); tost('Silindi'); break;
    case 'kapat': sayfacikKapat(); return;
    // miktar sayfacığı
    case 'm-kitap':
      miktarHedef.kitap = el.dataset.id;
      document.querySelectorAll('[data-is="m-kitap"]').forEach(b => b.classList.toggle('aktif', b === el));
      return;
    case 'm-ekle': {
      const i = $('#mDeger'), mh = miktarHedef.h;
      i.value = el.dataset.v === 'hedef' ? hedef(mh) : (Number(i.value) || 0) + Number(el.dataset.v);
      return;
    }
    case 'm-kaydet': {
      const { h: mh, k: mk, kitap } = miktarHedef, once = tamam(mh, mk);
      if (mh.tur === 'evet') degerYaz(mh, mk, miktarHedef.v ? 1 : 0);
      else if (mh.bag !== 'namaz') miktarYaz(mh, mk, Number($('#mDeger').value) || 0, kitap);
      notYaz(mh, mk, $('#gNot').value.trim());
      sayfacikKapat();
      if (!once && tamam(mh, mk)) tost(mh.tur === 'evet' ? `✓ İşaretlendi · 🔥 ${zincir(mh)} ${zincirBirim(mh)}` : `✅ Hedef tamam! 🔥 ${zincir(mh)} ${zincirBirim(mh)}`);
      break;
    }
    // kitaplar
    case 'git-kitap': U.sayfa = 'kitap'; window.scrollTo(0, 0); break;
    case 'kitap-sec-ac': if (okunanlar().length > 1) return kitapSecAc(); U.sayfa = 'kitap'; window.scrollTo(0, 0); break;
    case 'kitap-sec': S.ayar.sonKitap = el.dataset.id; kaydet(); sayfacikKapat(); break;
    case 'kitap-aliskanlik': {
      const yeni = { id: yeniId('h'), ad: 'Kitap okumak', emoji: '📖', renk: RENKLER[0], tur: 'miktar', birim: 'sayfa', hedef: 20, adim: 5, kitap: true, olusturma: anah(bugun()) };
      S.aliskanliklar.push(yeni); kaydet(); tost('📖 Kitap okuma alışkanlığı eklendi'); break;
    }
    case 'kitap-duzenle': return kitapFormAc(kitapBul(el.dataset.id));
    case 'kitap-sayfa': return kitapSayfaAc(kitapBul(el.dataset.id));
    case 'kitap-basla': {
      const b = kitapBul(el.dataset.id); b.durum = 'okuyor'; b.basladi = anah(bugun()); S.ayar.sonKitap = b.id;
      kaydet(); tost(`📕 ${b.ad} başladı`); break;
    }
    case 'kitap-bitir': {
      const b = kitapBul(el.dataset.id);
      if (!confirm(`"${b.ad}" bitti olarak işaretlensin mi?`)) return;
      b.durum = 'bitti'; b.bitti = anah(bugun()); kaydet(); tost(`📚 "${b.ad}" bitti! Tebrikler`); break;
    }
    case 'k-durum': kitapFormOku(); kitapTaslak.durum = el.dataset.v; return kitapFormCiz();
    case 'k-kaydet': {
      kitapFormOku();
      const t = kitapTaslak;
      if (!t.ad) { tost('Kitabın adını yaz'); return; }
      const bk = anah(bugun());
      if (t.durum === 'okuyor' && !t.basladi) t.basladi = bk;
      if (t.durum === 'bitti' && !t.bitti) t.bitti = bk;
      if (t.durum !== 'bitti') t.bitti = null;
      if (t.id) Object.assign(kitapBul(t.id), t);
      else { t.id = yeniId('k'); t.eklendi = bk; S.kitaplar.push(t); }
      if (t.durum === 'okuyor') S.ayar.sonKitap = t.id;
      kaydet(); sayfacikKapat(); tost('Kitap kaydedildi'); break;
    }
    case 'k-sil': {
      const t = kitapTaslak;
      if (!confirm(`"${t.ad}" silinsin mi? Alışkanlıktaki okuma geçmişin durur, yalnızca kitap silinir.`)) return;
      S.kitaplar = S.kitaplar.filter(b => b.id !== t.id); delete S.kitapKayit[t.id];
      kaydet(); sayfacikKapat(); tost('Kitap silindi'); break;
    }
    case 'ks-kaydet': {
      const b = kitapBul(el.dataset.id);
      kaldigimSayfa(b, Number($('#ksDeger').value) || 0);
      sayfacikKapat(); break;
    }
    // ayarlar
    case 'bildirim': return bildirimDegistir();
    case 'takvim': return takvimDosyasi();
    case 'yedekle': return yedekIndir();
    case 'paylas': return yedekPaylas();
    case 'yukle': return yuklemeIste();
    case 'sifirla':
      if (!confirm('Tüm alışkanlıklar, ibadet kayıtları, kitaplar ve geçmiş silinsin mi? Önce yedek almanı öneririm. Geri alınamaz.')) return;
      S = bosDurum(); kaydet(); tost('Tüm veriler silindi'); break;
    default: return;
  }
  rozetKontrol();
  ciz();
});

document.querySelectorAll('.alt-menu button').forEach(b => b.addEventListener('click', () => {
  U.sayfa = b.dataset.sayfa; window.scrollTo(0, 0); ciz();
}));
$('#fab').addEventListener('click', () => U.sayfa === 'kitap' ? kitapFormAc(null) : formAc(null));

document.addEventListener('change', e => {
  if (e.target.id === 'orSaat') { S.ibadet.orucSaat = e.target.value || '21:00'; kaydet(); }
  if (e.target.id === 'izSaat') { S.izle.saat = e.target.value || '20:00'; kaydet(); }
  if (e.target.id === 'saat') { S.ayar.saat = e.target.value || '21:00'; kaydet(); tost(`Hatırlatma ${S.ayar.saat}`); }
  if (e.target.id === 'iceAl' && e.target.files[0]) yedekYukle(e.target.files[0]);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#perde').hidden) sayfacikKapat();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.is === 'kart-ac') { e.preventDefault(); e.target.click(); }
  if (e.key === 'Enter' && !$('#perde').hidden && e.target.tagName !== 'TEXTAREA') {
    const b = document.querySelector('[data-is="m-kaydet"], [data-is="zikir-kaydet"], [data-is="hedef-kaydet"], [data-is="iz-kaydet"], [data-is="ez-kaydet"], [data-is="blt-bagla"], [data-is="f-kaydet"], [data-is="k-kaydet"], [data-is="ks-kaydet"]');
    if (b) { e.preventDefault(); b.click(); }
  }
});

// ---------- Yedekleme ----------
function yedekDosyasi() {
  const json = JSON.stringify({ uygulama: 'zincir', tarih: new Date().toISOString(), ...S }, null, 1);
  return new File([json], `gelisim-yedek-${anah(bugun())}.json`, { type: 'application/json' });
}
function indir(dosya) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(dosya); a.download = dosya.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function yedekAlindi() { S.ayar.sonYedek = new Date().toISOString(); kaydet(); ciz(); }
function yedekIndir() { indir(yedekDosyasi()); yedekAlindi(); tost('Yedek indirildi'); }
async function yedekPaylas() {
  const f = yedekDosyasi();
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: 'Gelişim yedeği' }); yedekAlindi(); tost('Yedek gönderildi'); }
    catch (e) { if (e.name !== 'AbortError') tost('Paylaşılamadı, indiriliyor'); else return; indir(f); yedekAlindi(); }
  } else { indir(f); yedekAlindi(); tost('Paylaşım yok, dosya indirildi'); }
}
// Yedekteki veriyi telefondakinin yerine koy (bildirim izni bu cihaza aittir, korunur)
function veriYerlestir(v) {
  const bildirim = S.ayar.bildirim;
  v = { ...v }; delete v.uygulama; delete v.tarih; delete v.cihaz;
  S = birlestir(v); S.ayar.bildirim = bildirim;
  kaydet(); temaUygula(); rozetKontrol(true); U.secili = null;
}
async function yedekYukle(dosya) {
  try {
    const v = JSON.parse(await dosya.text());
    if (!v || !Array.isArray(v.aliskanliklar) || typeof v.kayit !== 'object') throw new Error('biçim');
    const gun = Object.values(v.kayit).reduce((a, x) => a + Object.keys(x).length, 0);
    const kit = Array.isArray(v.kitaplar) ? v.kitaplar.length : 0;
    if (!confirm(`${v.aliskanliklar.length} alışkanlık, ${kit} kitap ve ${gun} kayıt yüklenecek. Şu anki veriler bunlarla değişsin mi?`)) return;
    veriYerlestir(v); tost('Yedek yüklendi'); ciz();
  } catch (e) { tost('Bu dosya Gelişim yedeği değil'); }
}

// ---------- Hatırlatıcı ----------
async function bildirimDegistir() {
  if (!('Notification' in window)) return tost('Bu tarayıcı bildirim desteklemiyor');
  if (S.ayar.bildirim && Notification.permission === 'granted') { S.ayar.bildirim = false; kaydet(); ciz(); return; }
  const izin = await Notification.requestPermission();
  if (izin !== 'granted') { tost('Bildirim izni verilmedi'); ciz(); return; }
  S.ayar.bildirim = true; kaydet(); ciz();
  arkaPlanKaydi();
  bildirimGoster('Hatırlatıcı açık ⛓', 'Her alışkanlığın saati geldiğinde yapılmamışsa haber vereceğim.');
}
async function bildirimGoster(baslik, govde, etiket = 'gunluk', ac = '') {
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    const sec = { body: govde, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: etiket, data: { ac } };
    if (r) await r.showNotification(baslik, sec); else new Notification(baslik, sec);
  } catch (e) { /* bildirim gösterilemedi */ }
}
// Bugün hangi alışkanlıklar için bildirim gitti (her biri günde bir kez)
function bildirilenler() {
  const bk = anah(bugun());
  if (!S.ayar.bildirilen || S.ayar.bildirilen.gun !== bk) S.ayar.bildirilen = { gun: bk, ids: [] };
  return S.ayar.bildirilen;
}
async function hatirlatKontrol() {
  if (!S.ayar.bildirim || !('Notification' in window) || Notification.permission !== 'granted') return;
  // Arka planda (SW) bildirim gittiyse tekrar etme
  try {
    const r = await (await caches.open('zincir-durum')).match('durum');
    const d = r && await r.json();
    if (d && d.bildirilen && d.bildirilen.gun === anah(bugun())) {
      const b = bildirilenler(); for (const id of d.bildirilen.ids) if (!b.ids.includes(id)) b.ids.push(id);
    }
  } catch (e) { /* önbellek yok */ }
  const b = bildirilenler();
  izleHatirlat(b); orucHatirlat(b);
  const yeni = saatiGelenler().filter(h => !b.ids.includes(h.id));
  if (!yeni.length) return;
  b.ids.push(...yeni.map(h => h.id)); kaydet();
  // Bugün yapınca büyük kilometre taşına ulaşacak olan varsa onu öne çıkar
  const yaklasan = yeni.map(h => ({ h, t: haftalik(h) ? null : buyukTas(h, zincir(h) + 1) })).find(x => x.t);
  if (yaklasan) bildirimGoster(`${yaklasan.h.emoji} Bugün ${zincir(yaklasan.h) + 1}. gün! ${yaklasan.t.ikon}`,
    `${yaklasan.h.ad}: bugün yaparsan "${yaklasan.t.baslik}" rozetini alıyorsun. Kaçırma!`);
  else if (yeni.length === 1) bildirimGoster(`${yeni[0].emoji} ${yeni[0].ad} zamanı ⏰`, `🔥 ${zincir(yeni[0])} ${zincirBirim(yeni[0])} zincir · ${gununSozu()}`);
  else bildirimGoster('Zinciri kırma! ⛓', `${yeni.map(h => h.emoji + ' ' + h.ad).join(', ')} · ${gununSozu()}`);
}
// SW arka planda localStorage okuyamaz; ihtiyacı olan özeti önbelleğe yazıyoruz
function durumuSwyeYaz() {
  if (!('caches' in window)) return;
  const bk = anah(bugun());
  const d = {
    bildirim: S.ayar.bildirim, gun: bk, bildirilen: bildirilenler(),
    // Ertesi gün uygulama açılmasa da SW kendisi hesaplayabilsin: tüm liste, günleri, molalar, bugün yapılanlar
    // Haftalıkta: bu hafta kaç kez yapıldı (SW yeni haftada sıfır sayar)
    hafta: anah(haftaBasi(bugun())),
    hepsi: aktifler().map(h => ({
      id: h.id, ad: `${h.emoji} ${h.ad}`, saat: hSaat(h),
      haftada: haftalik(h) ? Number(h.haftada) : null, buHafta: haftalik(h) ? haftaSonucu(h, haftaBasi(bugun())).yapilan : 0,
    })),
    yapilan: aktifler().filter(h => tamam(h, bk)).map(h => h.id),
    mola: Object.keys(S.mola).filter(k => k >= bk),
    sozler: SOZLER,
    izle: izleOzet(), oruc: orucOzet(),
  };
  caches.open('zincir-durum').then(c => c.put('durum', new Response(JSON.stringify(d)))).catch(() => {});
}
async function arkaPlanKaydi() {
  try {
    const r = await navigator.serviceWorker.ready;
    if ('periodicSync' in r) await r.periodicSync.register('gunluk-hatirlatma', { minInterval: 60 * 60 * 1000 });
  } catch (e) { /* desteklenmiyor: takvim yolu var */ }
}
// Aynı saat ve günlere sahip alışkanlıklar için tek, tekrarlayan takvim etkinliği
function takvimDosyasi() {
  const bg = bugun();
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  // Haftalık alışkanlıklar da her gün hatırlatılır (takvim, hedefin tutup tutmadığını bilemez)
  const gruplar = {};
  for (const h of aktifler()) (gruplar[hSaat(h)] = gruplar[hSaat(h)] || []).push(h);
  if (!Object.keys(gruplar).length) gruplar[S.ayar.saat] = [];
  const satir = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gelisim//TR', 'CALSCALE:GREGORIAN'];
  let n = 0;
  for (const [saat, l] of Object.entries(gruplar).sort()) {
    const [ss, dd] = saat.split(':'), bas = bg, kural = 'RRULE:FREQ=DAILY';
    const ad = l.length === 1 ? `${l[0].emoji} ${l[0].ad}` : l.length ? l.map(h => h.emoji).join('') + ' alışkanlıkların' : 'alışkanlıkların';
    satir.push('BEGIN:VEVENT', `UID:zincir-${++n}-${Date.now()}@zincir`, `DTSTAMP:${now}`,
      `DTSTART:${anah(bas).replace(/-/g, '')}T${ss}${dd}00`, 'DURATION:PT10M', kural,
      `SUMMARY:⛓ Gelişim: ${ad}`, `DESCRIPTION:${l.map(h => h.ad).join(', ') || 'Bugünü işaretle'}. Zinciri kırma!`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Zinciri kırma!', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  satir.push('END:VCALENDAR');
  indir(new File([satir.join('\r\n')], 'gelisim-hatirlatici.ics', { type: 'text/calendar' }));
  tost(`${n} hatırlatıcı · dosyayı aç, takvime ekle`);
}

// ---------- Kurulum (PWA) ----------
let kurulumOlayi = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); kurulumOlayi = e; });
const kuruluMu = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function yuklemeIste() {
  if (kuruluMu()) return tost('Zaten uygulama olarak açık');
  if (kurulumOlayi) { kurulumOlayi.prompt(); await kurulumOlayi.userChoice; kurulumOlayi = null; return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  sayfacikAc(`<h3>📲 Ana ekrana ekle</h3>
    <p>${ios ? 'Safari\'de alttaki <b>Paylaş</b> düğmesine dokun → <b>Ana Ekrana Ekle</b>.'
      : 'Chrome\'da sağ üstteki <b>⋮</b> menüsüne dokun → <b>Ana ekrana ekle</b> / <b>Uygulamayı yükle</b>.'}</p>
    <p class="not">Kurulduktan sonra simgesiyle açılır, internet olmadan da çalışır.</p>
    <div class="butonlar"><button class="btn ana" data-is="kapat">Tamam</button></div>`);
}

// ---------- Başlat ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => { if (S.ayar.bildirim) arkaPlanKaydi(); }).catch(() => {});
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// Uygulama gece yarısı açık kalırsa "Bugün" dünde takılı kalmasın
let sonBugun = anah(bugun());
function gunDegistiMi() {
  const yeni = anah(bugun());
  if (yeni === sonBugun) return false;
  if (anah(U.gun) === sonBugun) U.gun = bugun();
  if (anah(U.zAy) === anah(ayBasi(coz(sonBugun)))) U.zAy = ayBasi(bugun());
  sonBugun = yeni;
  return true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { gunDegistiMi(); if ($('#perde').hidden) ciz(); hatirlatKontrol(); }
});
setInterval(() => { if (gunDegistiMi() && $('#perde').hidden) ciz(); hatirlatKontrol(); }, 60 * 1000);
// Tema: koyu / açık / telefonun ayarına göre
// Renk temaları: vurgu rengi + koyu modda zeminin tonu (açık modda zemin beyaz kalır, vurgu koyulaşır)
const RENK_TEMALARI = {
  ates: { ad: '🔥 Ateş', v: '#ff7a45', v2: '#ffc53d', av: '#e8590c', z: ['#14161c', '#1d2029', '#252935', '#2f3442'] },
  okyanus: { ad: '🌊 Okyanus', v: '#36cfc9', v2: '#4096ff', av: '#0e8f8a', z: ['#0e151d', '#152130', '#1b2a3c', '#24364b'] },
  orman: { ad: '🌲 Orman', v: '#73d13d', v2: '#d3f261', av: '#389e0d', z: ['#10160f', '#182217', '#1f2c1e', '#2a3a28'] },
  gul: { ad: '🌸 Gül', v: '#f759ab', v2: '#ffadd2', av: '#c41d7f', z: ['#1a1218', '#251a23', '#30212d', '#3d2a3a'] },
  gece: { ad: '🔮 Gece', v: '#b37feb', v2: '#85a5ff', av: '#722ed1', z: ['#13111c', '#1c1929', '#252136', '#302b45'] },
  altin: { ad: '👑 Altın', v: '#ffc53d', v2: '#fff1b8', av: '#ad6800', z: ['#16140e', '#211e15', '#2b271b', '#383224'] },
};
function temaUygula() {
  const t = S.ayar.tema || 'koyu', rt = RENK_TEMALARI[S.ayar.renkTema] || RENK_TEMALARI.ates;
  const kok = document.documentElement;
  kok.dataset.tema = t;
  const acik = t === 'acik' || (t === 'sistem' && matchMedia('(prefers-color-scheme: light)').matches);
  kok.style.setProperty('--vurgu', acik ? rt.av : rt.v);
  kok.style.setProperty('--vurgu2', acik ? rt.v : rt.v2);
  for (const [i, ad] of ['--zemin', '--kart', '--kart2', '--cizgi'].entries()) {
    if (acik) kok.style.removeProperty(ad); else kok.style.setProperty(ad, rt.z[i]);
  }
  document.querySelector('meta[name="theme-color"]').setAttribute('content', acik ? '#f6f4fb' : rt.z[0]);
}
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', temaUygula);
temaUygula();
// Bildirimden açılınca ilgili bölüme git
function bolumAc(ac) { if (!ac) return; sayfacikKapat(); U.sayfa = 'ibadet'; U.iGor = ac; ciz(); }
navigator.serviceWorker?.addEventListener('message', e => bolumAc(e.data && e.data.ac));
hazirListeyiEkle(); ezberGuncelle();
rozetKontrol(true);   // geçmişte zaten kazanılmış rozetleri sessizce işle
ciz();
hatirlatKontrol();
durumuSwyeYaz();
if (new URLSearchParams(location.search).get('ac')) { const ac = new URLSearchParams(location.search).get('ac'); history.replaceState(null, '', './'); if (['izle', 'ramazan'].includes(ac)) bolumAc(ac); }
bltBaslat();
