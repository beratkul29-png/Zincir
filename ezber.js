'use strict';
/* Ezber ve İzle bölümleri. ibadet.js'ten sonra, app.js'ten ÖNCE yüklenir (yalnızca tanım). */

// Hazır video listesi: { id: 'değişmeyen kimlik', ad: 'başlık', url: 'https://…' }. Açılışta kullanıcının listesine eklenir.
const HAZIR_LISTE = [   // "Neden Mücadele Ediyoruz?" oynatma listesi (PLYAoDaYZH5bU); yeni bölüm çıkınca sona ekle
  ['JibqddNgptc', '1. Bölüm: Adaletin Tesisi'],
  ['x7gkLb8dY84', '2. Bölüm: Hakikati Korumak'],
  ['rWc5bbimjEk', '3. Bölüm: Kula Kulluğu Bitirmek'],
  ['PGFNw0RIhn0', '4. Bölüm: Ümmetin Uyanışı'],
  ['1RXcJMj4Y3c', '5. Bölüm: İslam Medeniyeti'],
  ['yNYeCxVGEPQ', '6. Bölüm: İdeolojiler ve Cahiliye'],
].map(([y, ad]) => ({ id: 'yt-' + y, ad: 'Neden Mücadele Ediyoruz? · ' + ad, url: 'https://www.youtube.com/watch?v=' + y }));

// [ad, parça sayısı, yaklaşık kelime, parça adı (yoksa âyet)]: kelime sayısı yalnızca günlere bölmek için
const SURELER = [['Fâtiha', 7, 29], ['Fîl', 5, 23], ['Kureyş', 4, 17], ['Mâûn', 7, 25], ['Kevser', 3, 10], ['Kâfirûn', 6, 26], ['Nasr', 3, 19], ['Tebbet', 5, 23],
  ['İhlâs', 4, 15], ['Felak', 5, 23], ['Nâs', 6, 20], ['Âyetel Kürsî', 10, 50, 'cümle'], ['Âmenerrasûlü', 10, 80, 'bölüm'], ['Haşr sûresi son 3 âyet', 6, 45, 'bölüm'], ['Asr', 3, 14], ['Hümeze', 9, 33],
  ['Tekâsür', 8, 28], ['Kâria', 11, 36], ['Âdiyât', 11, 40], ['Zilzâl', 8, 35], ['Beyyine', 8, 94], ['Kadr', 5, 30], ['Alak', 19, 72], ['Tîn', 8, 34],
  ['İnşirâh', 8, 27], ['Duhâ', 11, 40], ['Leyl', 21, 71], ['Şems', 15, 54], ['Beled', 20, 82], ['Fecr', 30, 137], ['Gâşiye', 26, 92], ["A'lâ", 19, 72],
  ['Târık', 17, 61], ['Burûc', 22, 109], ['İnşikâk', 25, 107], ['Mutaffifîn', 36, 169], ['İnfitâr', 19, 80], ['Tekvîr', 29, 104], ['Abese', 42, 133], ['Nâziât', 46, 179],
  ['Nebe', 40, 173], ['Mülk', 30, 333], ['Yâsîn', 83, 729]];
// Ezber planı: Duhâ'dan Nâs'a 22 sûre (mushaf sırasıyla sorulur, kısadan uzuna ezberlenir)
const DUHA = ['Duhâ', 'İnşirâh', 'Tîn', 'Alak', 'Kadr', 'Beyyine', 'Zilzâl', 'Âdiyât', 'Kâria', 'Tekâsür', 'Asr', 'Hümeze', 'Fîl', 'Kureyş', 'Mâûn', 'Kevser', 'Kâfirûn', 'Nasr', 'Tebbet', 'İhlâs', 'Felak', 'Nâs'];
const sureBul = ad => SURELER.find(s => s[0] === ad);
const sureOge = s => ({ id: yeniId('e'), ad: s[0], toplam: s[1], ...(s[3] ? { birim: s[3] } : {}), yapilan: 0, tamam: null });
// Hız: [günlük kelime, yazı]; mushafta bir satır yaklaşık 9 kelime
const HIZLAR = [[4.5, 'yarım satır'], [9, '1 satır'], [18, '2 satır'], [27, '3 satır']];
const TEKRAR_ARA = [1, 3, 7, 16, 30, 60];      // biten ezber kaç gün sonra yeniden sorulur

const bosEzber = () => ({ liste: [], kayit: {}, gunHedef: {}, cikar: [], hiz: 1, hizRam: 2, duha: false, hafta: null });      // duha: bildikleri soruldu mu · hafta: { bas, parca: [{ id, a, b }] }
const bosIzle = () => ({ liste: [], silinen: [], gun: 4, saat: '20:00', normal: 1, ramazan: 1 });   // gun: 0 = Pazartesi
const ramazanMi = k => SEZONLAR.some(s => k >= s.ramazan && k < s.bayram);

// ---------- Ezber ----------
const ezberSay = k => S.ezber.kayit[k] || 0;
const ezberSirada = () => S.ezber.liste.find(e => !e.tamam);
// Kelime yükü ve o günün hızına göre bir günde kaç parça
const parcaYuk = e => { const s = sureBul(e.ad); return s && s[1] === e.toplam ? s[2] / s[1] : 10; };
function gunlukPay(e, yapilan, k) {
  const kalan = e.toplam - yapilan, n = Math.max(1, Math.round(HIZLAR[ramazanMi(k) ? S.ezber.hizRam : S.ezber.hiz][0] / parcaYuk(e)));
  return kalan <= n * 1.34 ? kalan : n;         // sona tek parça bırakma
}
// n gün için kelime payı (Ramazan günleri kendi hızıyla)
const haftaKap = (d, n) => Array.from({ length: n }, (_, i) => HIZLAR[ramazanMi(anah(gunEkle(d, i))) ? S.ezber.hizRam : S.ezber.hiz][0]).reduce((a, x) => a + x, 0);
// Sıradan bir haftalık pay al. Sûre bir haftaya sığıyorsa bölünmez, uzunsa âyetlere bölünür. q: [{ e, y: ezberlenen }]
function haftaDoldur(q, kap, tam) {
  const l = []; let bos = kap;
  while (q.length && bos > 0) {
    const s = q[0], yuk = parcaYuk(s.e), kalan = s.e.toplam - s.y;
    let n = kalan;
    if (kalan * yuk > bos * 1.15) {
      if (l.length && (kalan * yuk <= tam * 1.15 || bos < tam * .35)) break;
      n = Math.min(kalan, Math.max(1, Math.round(bos / yuk)));
    }
    l.push({ e: s.e, a: s.y, b: s.y + n }); s.y += n; bos -= n * yuk;
    if (n < kalan) break;
    q.shift();
  }
  return l;
}
const haftaKalanGun = () => 7 - (bugun().getDay() + 6) % 7;
// Bu haftanın payı hafta başında bir kez belirlenir, ilerledikçe değişmez
function ezberHafta() {
  const hb = haftaBasi(bugun()), bas = anah(hb), z = S.ezber;
  if (!z.hafta || z.hafta.bas !== bas) {
    const l = haftaDoldur(z.liste.filter(e => !e.tamam).map(e => ({ e, y: e.yapilan })), haftaKap(bugun(), haftaKalanGun()), haftaKap(hb, 7));
    z.hafta = { bas, parca: l.map(p => ({ id: p.e.id, a: p.a, b: p.b })) };
  }
  return z.hafta.parca.map(p => ({ ...p, e: z.liste.find(e => e.id === p.id) })).filter(p => p.e);
}
// Gelecek haftalar: [{ bas: Date, parca }]
function ezberPlan() {
  const bu = ezberHafta(), l = [];
  const q = S.ezber.liste.filter(e => !e.tamam).map(e => ({ e, y: Math.max(e.yapilan, ...bu.filter(p => p.e === e).map(p => p.b)) })).filter(s => s.y < s.e.toplam);
  for (let w = gunEkle(haftaBasi(bugun()), 7); q.length && l.length < 400; w = gunEkle(w, 7)) { const kap = haftaKap(w, 7); l.push({ bas: w, parca: haftaDoldur(q, kap, kap) }); }
  return l;
}
// O günün hedefi: haftadan kalan, kalan günlere eşit bölünür; ilk işaretlemede sabitlenir
function ezberGunHedef(k) {
  if (S.ezber.gunHedef[k]) return S.ezber.gunHedef[k];
  if (k !== anah(bugun()) || !ezberSirada()) return 0;
  const l = ezberHafta().filter(p => p.e.yapilan < p.b);
  if (!l.length) { const e = ezberSirada(); return ezberSay(k) + gunlukPay(e, e.yapilan, k); }      // hafta erken bitti, sıradakinden devam
  let t = l.reduce((a, p) => a + (p.b - p.e.yapilan) * parcaYuk(p.e), 0) / haftaKalanGun(), n = 0;
  for (const p of l) {
    const m = p.b - p.e.yapilan, x = Math.round(t / parcaYuk(p.e));
    if (x < m) { n += x; break; }
    n += m; t -= m * parcaYuk(p.e);
  }
  return ezberSay(k) + Math.max(1, n);
}
// Sıradaki n parça hangi sûrelere düşüyor
function ezberAralik(n) {
  const l = [];
  for (const e of S.ezber.liste.filter(x => !x.tamam)) { if (n <= 0) break; const m = Math.min(n, e.toplam - e.yapilan); l.push({ e, a: e.yapilan, b: e.yapilan + m }); n -= m; }
  return l;
}
const ezberBiten = () => S.ezber.liste.filter(e => e.tamam);
const tekrarlar = () => { const bk = anah(bugun()); return ezberBiten().filter(e => e.sonraki && e.sonraki <= bk); };
// k gününe n ayet işle; sıradaki ezber ilerler, bitince tekrar takvimine girer
function ezberIsle(k, n) {
  n = Math.round(n);
  if (n > 0) ezberHafta();
  if (n > 0 && k === anah(bugun()) && !S.ezber.gunHedef[k]) { const g = ezberGunHedef(k); if (g) S.ezber.gunHedef[k] = g; }
  for (; n > 0; n--) {
    S.ezber.kayit[k] = ezberSay(k) + 1;
    const e = ezberSirada();
    if (!e) continue;
    if (++e.yapilan >= e.toplam) {
      e.tamam = k; e.asama = 0; e.sonraki = anah(gunEkle(bugun(), TEKRAR_ARA[0]));
      setTimeout(() => tost(`🎉 ${e.ad} ezberi tamam! Yarın tekrar edelim`), 300);
    }
  }
  for (; n < 0 && ezberSay(k); n++) {
    if (!--S.ezber.kayit[k]) { delete S.ezber.kayit[k]; delete S.ezber.gunHedef[k]; }
    const s = ezberSirada(), e = s && s.yapilan ? s : ezberBiten().filter(x => !x.bilinen).sort((a, b) => a.tamam.localeCompare(b.tamam)).pop();
    if (!e || !e.yapilan) continue;
    e.yapilan--; e.tamam = null; e.sonraki = null;
  }
}
const parcaAdi = e => kac(e.birim || 'âyet');
const aralikYaz = (e, a, b) => a === 1 && b === e.toplam ? 'tamamı' : `${a === b ? a : a + '–' + b}. ${parcaAdi(e)}`;
const parcaYaz = p => p.a === 0 && p.b === p.e.toplam ? `${p.b} ${parcaAdi(p.e)}` : aralikYaz(p.e, p.a + 1, p.b);
const haftaYaz = w => `${kisaTarih(w)} – ${kisaTarih(gunEkle(w, 6))}`;
const bilinenSec = () => new Set(DUHA.filter(ad => S.ezber.liste.some(e => e.ad === ad && e.tamam)));
const bilinenListe = () => `<div class="bil-ust"><small>Bildiklerine dokun</small><button class="hepsi" data-is="ez-hepsi">Hepsini seç</button></div>
  <div class="biller">${DUHA.map(ad => `<button class="bil ${ezSec.has(ad) ? 'aktif' : ''}" data-is="ez-sec" data-v="${kac(ad)}"><i>✓</i><span>${kac(ad)}<small>${sureBul(ad)[1]} âyet</small></span></button>`).join('')}</div>`;
// Metni olan ezberin adına dokununca âyetleri açılır
const ezAdi = (e, alt, n) => ayMetin(e) ? `<button class="m" data-is="ay-ac" data-v="${e.id}" data-n="${n}">${kac(e.ad)}<small>${alt}</small></button>` : `<div class="m">${kac(e.ad)}<small>${alt}</small></div>`;
function ezberBolumu() {
  const k = anah(bugun());
  if (!bagli('ezber') || !S.ezber.duha) {
    if (!ezSec) ezSec = bilinenSec();
    return `<div class="program-cagri"><b>Duhâ'dan sonrasında hangilerini biliyorsun?</b><p>Bildiklerini işaretle. İşaretlemediklerini uzunluğuna göre haftalara böleceğim.</p></div>
      ${bilinenListe()}<div class="butonlar yapis"><button class="btn ana" data-is="ez-bilinen-kaydet">Kalanları haftalara böl</button></div>`;
  }
  const e = ezberSirada(), tk = tekrarlar(), biten = ezberBiten(), hafta = ezberHafta(), plan = ezberPlan();
  const hd = ezberGunHedef(k), n = ezberSay(k), kaldi = Math.max(0, hd - n);
  let s = '';
  // Bugün
  s += `<div class="ib-kart" data-ad="bugun" data-acik><div class="ib-bas"><b>🧠 Bugünkü ezberin</b><span>${e || n ? `${n} / ${hd || n}` : ''}</span></div>`;
  if (!e) s += `<p class="not" style="margin:0">Listendeki her şeyi ezberledin, maşallah. Yeni bir sûre ya da dua ekleyebilirsin.</p>`;
  else {
    s += kaldi ? ezberAralik(kaldi).map(p => `<div class="ez-bugun">${kac(p.e.ad)}<small>${parcaYaz(p)}</small></div>`).join('') : `<div class="ez-bugun">✓ Bugünlük tamam<small>Sıradaki: ${kac(e.ad)}</small></div>`;
    s += e.toplam <= 50 ? `<div class="ayetler">${Array.from({ length: e.toplam }, (_, i) => { const c = i < e.yapilan ? 'd' : i < e.yapilan + kaldi ? 'pay' : '', x = ayMetin(e); return x ? `<button class="${c} ${ayTakil(e).includes(ayNo(e, x, i)) ? 'tk' : ''}" data-is="ay-ac" data-v="${e.id}" data-n="${i}" aria-label="${i + 1}. ${parcaAdi(e)}: oku">${i + 1}</button>` : `<i class="${c}">${i + 1}</i>`; }).join('')}</div>`
      : `<div class="ayetler"><div class="cubuk"><em style="width:${e.yapilan / e.toplam * 100}%"></em></div></div><div class="ib-alt"><span><b>${e.yapilan}</b> / ${e.toplam} ${parcaAdi(e)}</span></div>`;
  }
  if (e && ayMetin(e)) s += `<p class="not ay-not">${e.toplam <= 50 ? 'Âyete dokun, oku ve kendini dene.' : ''}</p>${e.toplam > 50 ? `<button class="btn ince" data-is="ay-ac" data-v="${e.id}" data-n="${e.yapilan}">Âyeti oku ve kendini dene</button>` : ''}`;
  if (e || n) s += `<div class="butonlar" style="margin-top:14px"><button class="btn sil" data-is="ez-ekle" data-n="-1" ${n ? '' : 'disabled'} aria-label="Geri al">−1</button>
    ${e ? `<button class="btn" data-is="ez-ekle" data-n="1">+1</button>${kaldi > 1 ? `<button class="btn ana" data-is="ez-ekle" data-n="${kaldi}">Hepsi tamam</button>` : ''}` : ''}</div>`;
  s += `</div>`;
  // Bu hafta
  if (hafta.length) s += `<div class="ib-kart" data-ad="hafta" data-acik><div class="ib-bas"><b>📆 Bu haftanın ezberi</b><span>${hafta.filter(p => p.e.yapilan >= p.b).length} / ${hafta.length}</span></div>${hafta.map(p => {
    const t = p.e.yapilan >= p.b, y = Math.max(0, p.e.yapilan - p.a);
    return `<div class="ez-plan ez-hf ${t ? 'd' : ''}"><i>✓</i>${ezAdi(p.e, parcaYaz(p), p.a)}<span>${t ? 'tamam' : y ? `${y} / ${p.b - p.a}` : ''}</span></div>`;
  }).join('')}</div>`;
  if (tk.length) s += `<div class="ib-kart" data-ad="tekrar" data-acik><div class="ib-bas"><b>🔁 Bugün tekrar et</b><span>${tk.length} ezber</span></div>${tk.map(x =>
    `<div class="tekrar-sat">${ayMetin(x) ? `<button class="tk-ad" data-is="ay-ac" data-v="${x.id}" data-n="0">${kac(x.ad)} ›</button>` : `<span>${kac(x.ad)}</span>`}<button data-is="ez-tekrar" data-v="${x.id}" data-n="0">Unuttum</button><button class="ar" data-is="ez-tekrar" data-v="${x.id}" data-n="1">Ezberimde</button></div>`).join('')}</div>`;
  // Duhâ'dan Nâs'a bütün sûreler: ada dokununca tamamı açılır
  const bil = bilinenSec();
  s += `<div class="ib-kart" data-ad="duha" data-acik><div class="ib-bas"><b>📖 Duhâ'dan Nâs'a</b><span>${bil.size} / ${DUHA.length} ezberimde</span></div>${DUHA.map(ad => {
    const x = S.ezber.liste.find(y => y.ad === ad), t = bil.has(ad);
    return `<div class="ez-plan ez-hf ${t ? 'd' : ''}"><i>✓</i><button class="m" data-is="ay-sure" data-v="${kac(ad)}">${kac(ad)}<small>${sureBul(ad)[1]} âyet${t ? ' · ezberimde' : x && x.yapilan ? ` · ${x.yapilan} âyeti tamam` : ''}</small></button>
      <button class="ez-dur ${t ? '' : 'ar'}" data-is="ez-durum" data-v="${kac(ad)}">${t ? 'Unuttum' : 'Ezberimde'}</button></div>`;
  }).join('')}</div>`;
  // Sonraki haftalar
  const son = plan[plan.length - 1];
  if (son) s += `<div class="ib-kart" data-ad="plan" data-acik><div class="ib-bas"><b>🗓 Sonraki haftalar</b><span>${plan.length} hafta</span></div>
    <p class="not" style="margin:0 0 4px">Bu hızla hepsi ${AYLAR[son.bas.getMonth()]} ${son.bas.getFullYear()} gibi biter.</p>
    ${plan.map(w => `<div class="ez-hafta">${haftaYaz(w.bas)}${ramazanMi(anah(gunEkle(w.bas, 3))) ? ' · 🌙 Ramazan' : ''}</div>${w.parca.map(p => `<div class="ez-plan">${ezAdi(p.e, parcaYaz(p), p.a)}
      ${p.a === p.e.yapilan ? `<button class="sira" data-is="ez-one" data-v="${p.e.id}" aria-label="${kac(p.e.ad)}: bu haftaya al">↑</button><button class="sira" data-is="ez-sil" data-v="${p.e.id}" aria-label="${kac(p.e.ad)}: çıkar">✕</button>` : ''}</div>`).join('')}`).join('')}</div>`;
  s += `<button class="btn ince" data-is="ez-yeni">+ Başka sûre, dua ya da hadis ekle</button>`;
  // Bildiklerim
  s += `<div class="ib-kart"><div class="ib-bas"><b>✓ Ezberimde olanlar</b><span>${biten.length}</span></div>${biten.map(x => `<div class="ez-plan">${ezAdi(x, x.sonraki ? 'tekrar ' + kisaTarih(coz(x.sonraki)) : 'yerleşti', 0)}</div>`).join('')}
    <button class="btn ince" data-is="ez-bilinen">Bildiklerimi düzenle</button></div>`;
  // Hız
  s += `<div class="ib-kart"><div class="ib-bas"><b>⚡ Hızım</b><span>günde ${HIZLAR[ramazanMi(k) ? S.ezber.hizRam : S.ezber.hiz][1]}</span></div>
    <label class="ez-hiz">Normal günlerde</label>${segment('ez-hiz', HIZLAR.slice(0, 3).map((x, i) => [String(i), x[1]]), String(S.ezber.hiz))}
    <label class="ez-hiz">Ramazan'da</label>${segment('ez-hizram', HIZLAR.slice(1).map((x, i) => [String(i + 1), x[1]]), String(S.ezber.hizRam))}
    <p class="not">Satır, mushaftaki satır uzunluğudur. Hızı değiştirince haftalar yeniden bölünür.</p></div>`;
  return s;
}
// Tek bir sûreyi ezberimde / unuttum yap; unutulan yeniden plana girer
function sureDurum(ad) {
  ezSec = bilinenSec(); const oldu = !ezSec.delete(ad); if (oldu) ezSec.add(ad);
  S.ezber.cikar = S.ezber.cikar.filter(a => a !== ad);
  ezberBilinenKaydet(); titret(); tost(oldu ? `✓ ${ad} ezberimde` : `${ad} yeniden ezber planına girdi`);
}
function ezberBilinenAc() {
  ezSec = bilinenSec();
  sayfacikAc(`<h3>Ezberinde hangileri var?</h3>${bilinenListe()}
    <div class="butonlar yapis"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="ez-bilinen-kaydet">Haftalara böl</button></div>`);
}
function ezberBilinenKaydet() {
  const z = S.ezber, bk = anah(bugun());
  if (!z.duha) {      // ilk kurulum: eski plandan yalnız başlananlar, ezberlenenler ve elle yazılanlar kalır
    z.cikar = []; z.liste = z.liste.filter(e => e.tamam || e.yapilan || !sureBul(e.ad) || DUHA.includes(e.ad));
  }
  let sira = z.liste.filter(e => e.bilinen).length;
  for (const ad of DUHA) {
    let e = z.liste.find(x => x.ad === ad);
    if (ezSec.has(ad)) {
      if (e && e.tamam) continue;
      if (!e) z.liste.push(e = sureOge(sureBul(ad)));
      // Bildikleri de unutulmasın: tekrarları günlere yayılır
      Object.assign(e, { yapilan: e.toplam, tamam: bk, bilinen: true, asama: 3, sonraki: anah(gunEkle(bugun(), 2 + sira++)) });
    } else if (e && e.tamam) Object.assign(e, { yapilan: 0, tamam: null, bilinen: false, sonraki: null });
    else if (!e && !z.cikar.includes(ad)) z.liste.push(sureOge(sureBul(ad)));
  }
  if (!z.duha) {      // başlanmış olan önce, sonra kısadan uzuna, en sonda elle yazılanlar
    const no = e => e.tamam ? 0 : e.yapilan ? 1 : sureBul(e.ad) ? 2 + sureBul(e.ad)[2] : 9999;
    z.liste.sort((a, b) => no(a) - no(b)); z.duha = true;
  }
  z.hafta = null; delete z.gunHedef[bk]; ezSec = null;
  bagKur(PROGRAM.find(p => p.t === 'ezber'), true, S.ayar.progSeviye ?? 1);
  kaydet();
}
// Parça sayısı sonradan değişen, henüz başlanmamış sûreleri güncelle
function ezberGuncelle() {
  let d = false;
  for (const e of S.ezber.liste) { const s = sureBul(e.ad); if (s && s[1] !== e.toplam && !e.yapilan && !e.tamam) { e.toplam = s[1]; if (s[3]) e.birim = s[3]; d = true; } }
  if (d) { S.ezber.hafta = null; kaydet(); }
}
const ayarSat = (ad, v, is, alan, alt) => `<div class="ayar-sat"><span>${ad}<small>${alt}</small></span>
  <button data-is="${is}" data-v="${alan}" data-n="-1" ${v <= 1 ? 'disabled' : ''} aria-label="${ad} azalt">−</button><b>${v}</b><button data-is="${is}" data-v="${alan}" data-n="1" aria-label="${ad} artır">+</button></div>`;
let ezSec = null;
function ezberEkleAc() {
  ezSec = new Set();
  const var_ = new Set(S.ezber.liste.map(e => e.ad));
  sayfacikAc(`<h3>🧠 Ezber ekle</h3><div class="alan"><label>Sûre ve âyetler (birden çok seçebilirsin)</label>
    <div class="sureler">${SURELER.map(([ad, n], i) => `<button class="cip" data-is="ez-sec" data-v="${i}" ${var_.has(ad) ? 'disabled' : ''}>${kac(ad)} <small>${n}</small></button>`).join('')}</div></div>
    <div class="alan"><label>Ya da kendin yaz (hadis, dua, şiir…)</label><div class="yan" style="grid-template-columns:2fr 1fr">
      <input type="text" id="ezAd" maxlength="60" placeholder="Örn. Kunut duası"><input type="number" id="ezN" min="1" placeholder="Kaç parça" inputmode="numeric"></div></div>
    <div class="butonlar yapis"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="ez-kaydet">Ekle</button></div>`);
}

// ---------- İzle ----------
const izleKalan = () => S.izle.liste.filter(v => !v.izlendi);
const haftaIzlenen = bas => { const a = anah(bas), b = anah(gunEkle(bas, 6)); return S.izle.liste.filter(v => v.izlendi && v.izlendi >= a && v.izlendi <= b).length; };
// Haftanın video günleri: seçilen gün; haftada birden çoksa haftaya yayılır
function izleGunleri(bas) {
  const z = S.izle, t = ramazanMi(anah(gunEkle(bas, z.gun))) ? z.ramazan : z.normal;
  return [...new Set(Array.from({ length: t }, (_, i) => (z.gun + Math.floor(i * 7 / t)) % 7))].sort((a, b) => a - b).map(g => anah(gunEkle(bas, g)));
}
// Bu haftanın izlenmemiş payına düşen günler + gelecek hafta (arka plan bildirimi için)
function izleBekleyen() {
  const hb = haftaBasi(bugun());
  return [...izleGunleri(hb).slice(haftaIzlenen(hb)), ...izleGunleri(gunEkle(hb, 7))];
}
// Telefona video bildirimi kullanıcı isteğiyle kapalı gelir, İzle bölümünden açılır
const izleOzet = () => { const v = izleKalan()[0]; return v && S.izle.hat ? { ad: v.ad, gunler: izleBekleyen(), saat: S.izle.saat } : null; };
function izleHatirlat(b) {
  const o = izleOzet();
  if (!o || !o.gunler.includes(anah(bugun())) || simdiSaat() < o.saat || b.ids.includes('izle')) return;
  b.ids.push('izle'); kaydet();
  bildirimGoster('🎬 Bu haftanın videosu', `Bunu izlemen gerekiyor: ${o.ad}`, 'izle', 'izle');
}
function hazirListeyiEkle() {
  const z = S.izle, var_ = new Set([...z.liste.map(v => v.id), ...z.silinen]), yeni = HAZIR_LISTE.filter(v => !var_.has(v.id) && !z.liste.some(x => x.url.includes(v.id.slice(3))));
  if (yeni.length) { z.liste.push(...yeni.map(v => ({ ...v, izlendi: null }))); kaydet(); }
}
const izleBag = (v, ic) => `<a class="btn ana" href="${kac(v.url)}" target="_blank" rel="noopener">${ic}</a>`;
function izleBolumu() {
  const z = S.izle, kalan = izleKalan(), biten = z.liste.filter(v => v.izlendi).sort((a, b) => b.izlendi.localeCompare(a.izlendi)), hb = haftaBasi(bugun());
  const v = kalan[0], pay = izleGunleri(hb).length, yap = haftaIzlenen(hb);
  let s = '';
  if (v) s += `<div class="ib-kart izle-kart" data-ad="video" data-acik><div class="ib-bas"><b>${yap >= pay ? '✓ Bu hafta tamam' : '🎬 Bu haftanın videosu'}</b><span>${yap} / ${pay} izlendi</span></div>
    ${yap >= pay ? '<p class="not" style="margin:0 0 4px">Sıradaki:</p>' : ''}<div class="izle-ad">${kac(v.ad)}</div>
    <div class="butonlar"><button class="btn" data-is="iz-tik" data-v="${v.id}">İzledim</button>${izleBag(v, '▶ Aç')}</div></div>`;
  else s += `<div class="bos kucuk" style="margin-top:12px">${biten.length ? 'Listedeki bütün videoları izledin.' : 'Listende henüz video yok. Bağlantı ekle, her hafta sıradakini hatırlatayım.'}</div>`;
  s += `<button class="btn ince" data-is="iz-yeni">+ Video bağlantısı ekle</button>`;
  s += `<div class="ib-kart"><div class="ib-bas"><b>Haftanın video günü</b></div>
    <button class="oge" style="padding-left:0;padding-right:0" data-is="iz-hat"><div class="m">Telefona bildirim gönder<small>Kapalıyken video için hiç bildirim gelmez</small></div><span class="anahtar ${z.hat ? 'acik' : ''}"></span></button>
    <div class="gunler">${GUNLER.map((g, i) => `<button class="${z.gun === i ? 'aktif' : ''}" data-is="iz-gun" data-v="${i}">${g}</button>`).join('')}</div>
    <label class="ayar-sat"><span>Saat</span><input type="time" id="izSaat" value="${z.saat}"></label>
    ${ayarSat('Haftada kaç video', z.normal, 'iz-sayi', 'normal', 'normal haftalarda')}${ayarSat("Ramazan'da kaç video", z.ramazan, 'iz-sayi', 'ramazan', 'haftada')}
    ${kalan.length ? `<button class="btn ince" data-is="iz-ics">📅 Videoları telefon takvimime ekle</button><p class="not">Uygulama kapalıyken bile haber verir: her haftanın videosu, adı ve bağlantısıyla takvimine yazılır. Listeyi değiştirirsen yeniden ekle.</p>` : ''}</div>`;
  if (kalan.length > 1) s += `<h2>Sırada · ${kalan.length - 1}</h2><div class="grup">${kalan.slice(1).map(x => izleSat(x)).join('')}</div>`;
  if (biten.length) s += `<h2>İzlediklerim · ${biten.length}</h2><div class="grup">${biten.map(x => izleSat(x)).join('')}</div>`;
  return s;
}
const izleSat = v => `<div class="oge"><button class="tik kucuk ${v.izlendi ? 'd' : ''}" style="--c:var(--iyi)" data-is="iz-tik" data-v="${v.id}" aria-label="İzledim">✓</button>
  <a class="m" href="${kac(v.url)}" target="_blank" rel="noopener">${kac(v.ad)}${v.izlendi ? `<small>${kisaTarih(coz(v.izlendi))}</small>` : ''}</a>
  <button class="sira" data-is="iz-sil" data-v="${v.id}" aria-label="Sil">✕</button></div>`;
const temizBag = t => { try { const u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch (e) { return null; } };
function izleTakvim() {
  const kac2 = t => t.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\r?\n/g, ' ');
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', bk = anah(bugun()), l = izleKalan();
  const sat = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gelisim//TR', 'CALSCALE:GREGORIAN'];
  let gunler = [...izleGunleri(haftaBasi(bugun())).slice(haftaIzlenen(haftaBasi(bugun())))].filter(k => k >= bk);
  for (let w = gunEkle(haftaBasi(bugun()), 7); gunler.length < l.length; w = gunEkle(w, 7)) gunler.push(...izleGunleri(w));
  l.forEach((v, i) => sat.push('BEGIN:VEVENT', `UID:izle-${v.id}@gelisim`, `DTSTAMP:${now}`, `DTSTART:${gunler[i].replace(/-/g, '')}T${S.izle.saat.replace(':', '')}00`, 'DURATION:PT30M',
    `SUMMARY:🎬 İzle: ${kac2(v.ad)}`, `DESCRIPTION:Bu haftanın videosu. ${kac2(v.url)}`, `URL:${v.url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Bu haftanın videosu', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'));
  sat.push('END:VCALENDAR');
  indir(new File([sat.join('\r\n')], 'videolar.ics', { type: 'text/calendar' }));
  tost(`${l.length} video · dosyayı aç, takvime ekle`);
}
// Bugün sayfasındaki hatırlatmalar

// Liste ya da hız değişti: haftayı ve bugünün başlanmamış payını yeniden hesapla
function ezberYeni() { S.ezber.hafta = null; if (!ezberSay(anah(bugun()))) delete S.ezber.gunHedef[anah(bugun())]; }

// ---------- Tıklamalar (ibadetTikla ile aynı sözleşme) ----------
function ezberTikla(is, el) {
  const v = el.dataset.v, n = Number(el.dataset.n), bk = anah(bugun());
  const bulE = () => S.ezber.liste.find(e => e.id === v), bulV = () => S.izle.liste.find(x => x.id === v);
  switch (is) {
    case 'git-ib': if (v === 'ezber') { U.sayfa = 'gelisim'; U.gGor = v; } else { U.sayfa = 'ibadet'; U.iGor = v; } window.scrollTo(0, 0); return true;
    case 'ez-ekle': ezberIsle(bk, n); bagYansit('ezber', bk); titret(); return true;
    case 'ez-hiz': S.ezber.hiz = Number(v); ezberYeni(); kaydet(); return true;
    case 'ez-hizram': S.ezber.hizRam = Number(v); ezberYeni(); kaydet(); return true;
    case 'ez-bilinen': ezberBilinenAc(); return false;
    case 'ez-durum': sureDurum(v); return true;
    case 'ez-hepsi': DUHA.forEach(ad => ezSec.add(ad)); document.querySelectorAll('.bil').forEach(x => x.classList.add('aktif')); return false;
    case 'ez-bilinen-kaydet': ezberBilinenKaydet(); sayfacikKapat(); window.scrollTo(0, 0); tost('Haftalık ezber planın hazır'); return true;
    case 'ez-tekrar': {
      const e = bulE();
      e.asama = n ? e.asama + 1 : 0;
      e.sonraki = e.asama < TEKRAR_ARA.length ? anah(gunEkle(bugun(), TEKRAR_ARA[e.asama])) : null;
      tost(e.sonraki ? `Sıradaki tekrar ${kisaTarih(coz(e.sonraki))}` : `${e.ad} iyice yerleşti`); kaydet(); titret(); return true;
    }
    case 'ez-one': { const e = bulE(); S.ezber.liste = [e, ...S.ezber.liste.filter(x => x !== e)]; ezberYeni(); kaydet(); return true; }
    case 'ez-sil': {
      const e = bulE();
      if (!confirm(`${e.ad} planından çıkarılsın mı?`)) return false;
      if (sureBul(e.ad)) S.ezber.cikar.push(e.ad);
      S.ezber.liste = S.ezber.liste.filter(x => x !== e); ezberYeni(); kaydet(); return true;
    }
    case 'ez-yeni': ezberEkleAc(); return false;
    case 'ez-sec': if (!ezSec.delete(v)) ezSec.add(v); el.classList.toggle('aktif'); return false;
    case 'ez-kaydet': {
      const ad = $('#ezAd').value.trim(), l = [...ezSec].map(i => sureOge(SURELER[i]));
      S.ezber.cikar = S.ezber.cikar.filter(a => !l.some(x => x.ad === a));
      if (ad) l.push({ ad, toplam: Math.max(1, Math.round(Number($('#ezN').value) || 1)), birim: 'parça' });
      if (!l.length) { tost('Bir sûre seç ya da adını yaz'); return false; }
      S.ezber.liste.push(...l.map(x => ({ id: yeniId('e'), yapilan: 0, tamam: null, ...x })));
      ezberYeni(); kaydet(); sayfacikKapat(); return true;
    }
    case 'iz-tik': { const x = bulV(); x.izlendi = x.izlendi ? null : bk; kaydet(); titret(); return true; }
    case 'iz-hat': S.izle.hat = !S.izle.hat; kaydet(); return true;
    case 'iz-gun': S.izle.gun = Number(v); kaydet(); return true;
    case 'iz-sayi': S.izle[v] = Math.max(1, Math.min(7, S.izle[v] + n)); kaydet(); return true;
    case 'iz-sil': if (!confirm('Bu video listeden silinsin mi?')) return false; S.izle.liste = S.izle.liste.filter(x => x.id !== v); S.izle.silinen.push(v); kaydet(); return true;
    case 'iz-ics': izleTakvim(); return false;
    case 'iz-yeni':
      sayfacikAc(`<h3>🎬 Video ekle</h3><div class="alan"><label>Bağlantı</label><input type="text" id="izUrl" inputmode="url" autocapitalize="off" placeholder="https://youtu.be/…"></div>
        <div class="alan"><label>Adı</label><input type="text" id="izAd" maxlength="120" placeholder="Örn. Ramazan'a hazırlık"></div>
        <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="iz-kaydet">Ekle</button></div>`);
      return false;
    case 'iz-kaydet': {
      const url = temizBag($('#izUrl').value.trim());
      if (!url) { tost('Geçerli bir bağlantı yapıştır'); return false; }
      S.izle.liste.push({ id: yeniId('v'), ad: $('#izAd').value.trim() || new URL(url).hostname.replace(/^www\./, '') + ' videosu', url, izlendi: null });
      kaydet(); sayfacikKapat(); return true;
    }
  }
  return undefined;
}
