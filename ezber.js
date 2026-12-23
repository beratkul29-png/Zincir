'use strict';
/* Ezber ve İzle bölümleri. ibadet.js'ten sonra, app.js'ten ÖNCE yüklenir (yalnızca tanım). */

// Hazır video listesi: { id: 'değişmeyen kimlik', ad: 'başlık', url: 'https://…' }. Açılışta kullanıcının listesine eklenir.
const HAZIR_LISTE = [];

// [ad, parça sayısı, yaklaşık kelime, parça adı (yoksa âyet)]: kelime sayısı yalnızca günlere bölmek için
const SURELER = [['Fâtiha', 7, 29], ['Fîl', 5, 23], ['Kureyş', 4, 17], ['Mâûn', 7, 25], ['Kevser', 3, 10], ['Kâfirûn', 6, 26], ['Nasr', 3, 19], ['Tebbet', 5, 23],
  ['İhlâs', 4, 15], ['Felak', 5, 23], ['Nâs', 6, 20], ['Âyetel Kürsî', 10, 50, 'cümle'], ['Âmenerrasûlü', 10, 80, 'bölüm'], ['Haşr sûresi son 3 âyet', 6, 45, 'bölüm'], ['Asr', 3, 14], ['Hümeze', 9, 33],
  ['Tekâsür', 8, 28], ['Kâria', 11, 36], ['Âdiyât', 11, 40], ['Zilzâl', 8, 35], ['Beyyine', 8, 94], ['Kadr', 5, 30], ['Alak', 19, 72], ['Tîn', 8, 34],
  ['İnşirâh', 8, 27], ['Duhâ', 11, 40], ['Leyl', 21, 71], ['Şems', 15, 54], ['Beled', 20, 82], ['Fecr', 30, 137], ['Gâşiye', 26, 92], ["A'lâ", 19, 72],
  ['Târık', 17, 61], ['Burûc', 22, 109], ['İnşikâk', 25, 107], ['Mutaffifîn', 36, 169], ['İnfitâr', 19, 80], ['Tekvîr', 29, 104], ['Abese', 42, 133], ['Nâziât', 46, 179],
  ['Nebe', 40, 173], ['Mülk', 30, 333], ['Yâsîn', 83, 729]];
const NAMAZ_SURE = 11;                          // listenin başındaki namaz sûreleri önce, kalanlar kısadan uzuna
const SURE_SIRA = [...SURELER.slice(0, NAMAZ_SURE), ...SURELER.slice(NAMAZ_SURE).sort((a, b) => a[2] - b[2])];
const sureBul = ad => SURELER.find(s => s[0] === ad);
const sureOge = s => ({ id: yeniId('e'), ad: s[0], toplam: s[1], ...(s[3] ? { birim: s[3] } : {}), yapilan: 0, tamam: null });
// Hız: [günlük kelime, yazı]; mushafta bir satır yaklaşık 9 kelime
const HIZLAR = [[4.5, 'yarım satır'], [9, '1 satır'], [18, '2 satır'], [27, '3 satır']];
const TEKRAR_ARA = [1, 3, 7, 16, 30, 60];      // biten ezber kaç gün sonra yeniden sorulur

const bosEzber = () => ({ liste: [], kayit: {}, gunHedef: {}, cikar: [], hiz: 1, hizRam: 2 });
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
// O günün hedefi: ilk işaretlemede sabitlenir, öncesinde sıradaki sûreye göre hesaplanır
function ezberGunHedef(k) {
  if (S.ezber.gunHedef[k]) return S.ezber.gunHedef[k];
  const e = k === anah(bugun()) && ezberSirada();
  return e ? ezberSay(k) + gunlukPay(e, e.yapilan, k) : 0;
}
// Bugünden itibaren bütün listeyi günlere böl: gunler [{k, e, bas, bit}], sure Map(id → {bas, bit, gun, pay})
function ezberPlan() {
  const gunler = [], sure = new Map(), bk = anah(bugun());
  let i = 0, ilk = Math.max(0, ezberGunHedef(bk) - ezberSay(bk));
  for (const e of S.ezber.liste.filter(x => !x.tamam)) {
    let y = e.yapilan;
    while (y < e.toplam && i < 4000) {
      const k = anah(gunEkle(bugun(), i)), n = i ? gunlukPay(e, y, k) : Math.min(ilk, e.toplam - y);
      i++;
      if (!n) continue;
      gunler.push({ k, e, bas: y + 1, bit: y + n }); y += n;
      const s = sure.get(e.id) || { bas: k, gun: 0, pay: n };
      s.bit = k; s.gun++; sure.set(e.id, s);
    }
  }
  return { gunler, sure };
}
const ezberBiten = () => S.ezber.liste.filter(e => e.tamam);
const tekrarlar = () => { const bk = anah(bugun()); return ezberBiten().filter(e => e.sonraki && e.sonraki <= bk); };
// k gününe n ayet işle; sıradaki ezber ilerler, bitince tekrar takvimine girer
function ezberIsle(k, n) {
  n = Math.round(n);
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
const sureYaz = g => g <= 10 ? `${g} gün` : `${Math.round(g / 7)} hafta`;
function ezberBolumu() {
  const k = anah(bugun()), h = bagli('ezber'), e = ezberSirada(), tk = tekrarlar(), kalan = S.ezber.liste.filter(x => !x.tamam), biten = ezberBiten();
  if (!h || !S.ezber.liste.length) return `<div class="program-cagri"><b>Ezber planını çıkarayım</b>
    <p>Önce ezberinde olan sûreleri işaretle. Kalanları kısadan uzuna sıralar, uzunluğuna göre günlere bölerim. Her gün sana neyi ezberleyeceğini söylerim.</p>
    <button class="btn ana" data-is="ez-bilinen">Bildiklerimi işaretle</button></div>`;
  const p = ezberPlan(), hd = ezberGunHedef(k), n = ezberSay(k), kaldi = Math.max(0, hd - n), yarin = p.gunler.find(g => g.k > k);
  let s = '';
  // Bugün
  s += `<div class="ib-kart" data-ad="bugun" data-acik><div class="ib-bas"><b>🧠 Bugünkü ezberin</b><span>${e || n ? `${n} / ${hd || n}` : ''}</span></div>`;
  if (!e) s += `<p class="not" style="margin:0">Listendeki her şeyi ezberledin, maşallah. Yeni bir sûre ya da dua ekleyebilirsin.</p>`;
  else {
    const bit = Math.min(e.toplam, e.yapilan + kaldi);
    s += kaldi ? `<div class="ez-bugun">${kac(e.ad)}<small>${aralikYaz(e, e.yapilan + 1, bit)}</small></div>`
      : `<div class="ez-bugun">✓ Bugünlük tamam<small>${yarin ? `Yarın: ${kac(yarin.e.ad)} ${aralikYaz(yarin.e, yarin.bas, yarin.bit)}` : ''}</small></div>`;
    s += e.toplam <= 50 ? `<div class="ayetler">${Array.from({ length: e.toplam }, (_, i) => `<i class="${i < e.yapilan ? 'd' : i < bit && kaldi ? 'pay' : ''}">${i + 1}</i>`).join('')}</div>`
      : `<div class="ayetler"><div class="cubuk"><em style="width:${e.yapilan / e.toplam * 100}%"></em></div></div><div class="ib-alt"><span><b>${e.yapilan}</b> / ${e.toplam} ${parcaAdi(e)}</span></div>`;
  }
  if (e || n) s += `<div class="butonlar" style="margin-top:14px"><button class="btn sil" data-is="ez-ekle" data-n="-1" ${n ? '' : 'disabled'} aria-label="Geri al">−1</button>
    ${e ? `<button class="btn" data-is="ez-ekle" data-n="1">+1</button>${kaldi > 1 ? `<button class="btn ana" data-is="ez-ekle" data-n="${Math.min(kaldi, e.toplam - e.yapilan)}">Hepsi tamam</button>` : ''}` : ''}</div>`;
  s += `</div>`;
  if (tk.length) s += `<div class="ib-kart" data-ad="tekrar" data-acik><div class="ib-bas"><b>🔁 Bugün tekrar et</b><span>${tk.length} ezber</span></div>${tk.map(x =>
    `<div class="tekrar-sat"><span>${kac(x.ad)}</span><button data-is="ez-tekrar" data-v="${x.id}" data-n="0">Unuttum</button><button class="ar" data-is="ez-tekrar" data-v="${x.id}" data-n="1">Okudum</button></div>`).join('')}</div>`;
  // Bu hafta
  const pazar = anah(gunEkle(haftaBasi(bugun()), 6)), hafta = p.gunler.filter(g => g.k <= pazar);
  if (hafta.length) s += `<div class="ib-kart"><div class="ib-bas"><b>📆 Bu hafta</b><span>${[...new Set(hafta.map(g => kac(g.e.ad)))].slice(0, 2).join(', ')}</span></div>${hafta.map(g =>
    `<div class="ez-gun ${g.k === k ? 'bg' : ''}"><span>${g.k === k ? 'Bugün' : GUN_UZUN[coz(g.k).getDay()]}</span><b>${kac(g.e.ad)}</b><small>${aralikYaz(g.e, g.bas, g.bit)}</small></div>`).join('')}</div>`;
  // Plan
  const son = p.gunler[p.gunler.length - 1];
  if (kalan.length) s += `<div class="ib-kart"><div class="ib-bas"><b>🗓 Ezber planım</b><span>${kalan.length} sırada</span></div>
    <p class="not" style="margin:0 0 8px">Bu hızla hepsi ${AYLAR[coz(son.k).getMonth()]} ${coz(son.k).getFullYear()} gibi biter.</p>
    ${kalan.map((x, i) => { const q = p.sure.get(x.id); return `<div class="ez-plan"><div class="m">${kac(x.ad)}<small>${q ? `${kisaTarih(coz(q.bas))}${q.gun > 1 ? ' – ' + kisaTarih(coz(q.bit)) : ''} · ${sureYaz(q.gun)}` : ''} · ${x.yapilan ? x.yapilan + '/' : ''}${x.toplam} ${parcaAdi(x)}</small></div>
      ${i ? `<button class="sira" data-is="ez-one" data-v="${x.id}" aria-label="Öne al">↑</button>` : ''}<button class="sira" data-is="ez-sil" data-v="${x.id}" aria-label="Çıkar">✕</button></div>`; }).join('')}
    <button class="btn ince" data-is="ez-yeni">+ Dua, hadis ya da sûre ekle</button></div>`;
  else s += `<button class="btn ince" data-is="ez-yeni">+ Ezber ekle</button>`;
  // Bildiklerim
  s += `<div class="ib-kart"><div class="ib-bas"><b>✓ Ezberimde olanlar</b><span>${biten.length}</span></div>${biten.map(x => `<div class="ez-plan"><div class="m">${kac(x.ad)}<small>${x.sonraki ? 'tekrar ' + kisaTarih(coz(x.sonraki)) : 'yerleşti'}</small></div></div>`).join('')}
    <button class="btn ince" data-is="ez-bilinen">Bildiklerimi düzenle</button></div>`;
  // Hız
  s += `<div class="ib-kart"><div class="ib-bas"><b>⚡ Hızım</b><span>günde ${HIZLAR[ramazanMi(k) ? S.ezber.hizRam : S.ezber.hiz][1]}</span></div>
    <label class="ez-hiz">Normal günlerde</label>${segment('ez-hiz', HIZLAR.slice(0, 3).map((x, i) => [String(i), x[1]]), String(S.ezber.hiz))}
    <label class="ez-hiz">Ramazan'da</label>${segment('ez-hizram', HIZLAR.slice(1).map((x, i) => [String(i + 1), x[1]]), String(S.ezber.hizRam))}
    <p class="not">Satır, mushaftaki satır uzunluğudur. Günde en az bir âyet verilir. Hızı değiştirince plan yeniden bölünür.</p></div>`;
  return s;
}
// Ezberde olanları işaretleme: kalan sûreler plana kendiliğinden girer
function ezberBilinenAc() {
  ezSec = new Set(SURELER.map((s, i) => S.ezber.liste.some(e => e.ad === s[0] && e.tamam) ? String(i) : null).filter(Boolean));
  const cip = (s, i) => `<button class="cip ${ezSec.has(String(i)) ? 'aktif' : ''}" data-is="ez-sec" data-v="${i}">${kac(s[0])}</button>`;
  sayfacikAc(`<h3>Ezberinde hangileri var?</h3>
    <div class="alan"><label>Namaz sûreleri <button class="hepsi" data-is="ez-hepsi">Hepsini seç</button></label><div class="sureler">${SURELER.slice(0, NAMAZ_SURE).map(cip).join('')}</div></div>
    <div class="alan"><label>Diğer sûre ve âyetler</label><div class="sureler">${SURELER.slice(NAMAZ_SURE).map((s, i) => cip(s, i + NAMAZ_SURE)).join('')}</div></div>
    <div class="butonlar yapis"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="ez-bilinen-kaydet">Planımı çıkar</button></div>`);
}
function ezberBilinenKaydet() {
  const l = S.ezber.liste, bk = anah(bugun());
  let sira = l.filter(e => e.bilinen).length;
  SURELER.forEach((s, i) => {
    let e = l.find(x => x.ad === s[0]);
    if (ezSec.has(String(i))) {
      if (e && e.tamam) return;
      if (!e) l.push(e = sureOge(s));
      // Bildikleri de unutulmasın: tekrarları günlere yayılır
      Object.assign(e, { yapilan: e.toplam, tamam: bk, bilinen: true, asama: 3, sonraki: anah(gunEkle(bugun(), 2 + sira++)) });
    } else if (e && e.tamam) Object.assign(e, { yapilan: 0, tamam: null, bilinen: false, sonraki: null });
  });
  for (const s of SURE_SIRA) if (!l.some(e => e.ad === s[0]) && !S.ezber.cikar.includes(s[0])) l.push(sureOge(s));
  bagKur(PROGRAM.find(p => p.t === 'ezber'), true, S.ayar.progSeviye ?? 1);
  kaydet();
}
// Parça sayısı sonradan değişen, henüz başlanmamış sûreleri güncelle
function ezberGuncelle() {
  let d = false;
  for (const e of S.ezber.liste) { const s = sureBul(e.ad); if (s && s[1] !== e.toplam && !e.yapilan && !e.tamam) { e.toplam = s[1]; if (s[3]) e.birim = s[3]; d = true; } }
  if (d) kaydet();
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
// Günü gelmiş ve bu hafta hâlâ izlenmemiş video
function izleSimdi() {
  const bk = anah(bugun()), v = izleKalan()[0];
  return v && izleBekleyen()[0] <= bk ? v : null;
}
const izleOzet = () => { const v = izleKalan()[0]; return v ? { ad: v.ad, gunler: izleBekleyen(), saat: S.izle.saat } : null; };
function izleHatirlat(b) {
  const o = izleOzet();
  if (!o || !o.gunler.includes(anah(bugun())) || simdiSaat() < o.saat || b.ids.includes('izle')) return;
  b.ids.push('izle'); kaydet();
  bildirimGoster('🎬 Bu haftanın videosu', `Bunu izlemen gerekiyor: ${o.ad}`, 'izle', 'izle');
}
function hazirListeyiEkle() {
  const z = S.izle, var_ = new Set([...z.liste.map(v => v.id), ...z.silinen]), yeni = HAZIR_LISTE.filter(v => !var_.has(v.id));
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
  s += `<div class="ib-kart"><div class="ib-bas"><b>Ne zaman hatırlatayım?</b></div>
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
function ezberIzleUyarisi() {
  const v = izleSimdi(), t = tekrarlar().length;
  return (v ? `<div class="uyari">🎬 <span><b>Bu haftanın videosu:</b> ${kac(v.ad)}</span><button data-is="git-ib" data-v="izle">İzle</button></div>` : '')
    + (t ? `<div class="uyari">🔁 <span>${t} ezberini tekrar etme zamanı.</span><button data-is="git-ib" data-v="ezber">Aç</button></div>` : '');
}

// ---------- Tıklamalar (ibadetTikla ile aynı sözleşme) ----------
function ezberTikla(is, el) {
  const v = el.dataset.v, n = Number(el.dataset.n), bk = anah(bugun());
  const bulE = () => S.ezber.liste.find(e => e.id === v), bulV = () => S.izle.liste.find(x => x.id === v);
  switch (is) {
    case 'git-ib': U.sayfa = 'ibadet'; U.iGor = v; window.scrollTo(0, 0); return true;
    case 'ez-ekle': ezberIsle(bk, n); bagYansit('ezber', bk); titret(); return true;
    case 'ez-hiz': S.ezber.hiz = Number(v); kaydet(); return true;
    case 'ez-hizram': S.ezber.hizRam = Number(v); kaydet(); return true;
    case 'ez-bilinen': ezberBilinenAc(); return false;
    case 'ez-hepsi': for (let i = 0; i < NAMAZ_SURE; i++) { ezSec.add(String(i)); document.querySelector(`#sayfacik [data-is=ez-sec][data-v="${i}"]`).classList.add('aktif'); } return false;
    case 'ez-bilinen-kaydet': ezberBilinenKaydet(); sayfacikKapat(); window.scrollTo(0, 0); tost('Ezber planın hazır'); return true;
    case 'ez-tekrar': {
      const e = bulE();
      e.asama = n ? e.asama + 1 : 0;
      e.sonraki = e.asama < TEKRAR_ARA.length ? anah(gunEkle(bugun(), TEKRAR_ARA[e.asama])) : null;
      tost(e.sonraki ? `Sıradaki tekrar ${kisaTarih(coz(e.sonraki))}` : `${e.ad} iyice yerleşti`); kaydet(); titret(); return true;
    }
    case 'ez-one': { const e = bulE(); S.ezber.liste = [e, ...S.ezber.liste.filter(x => x !== e)]; kaydet(); return true; }
    case 'ez-sil': {
      const e = bulE();
      if (!confirm(`${e.ad} planından çıkarılsın mı?`)) return false;
      if (sureBul(e.ad)) S.ezber.cikar.push(e.ad);
      S.ezber.liste = S.ezber.liste.filter(x => x !== e); kaydet(); return true;
    }
    case 'ez-yeni': ezberEkleAc(); return false;
    case 'ez-sec': if (!ezSec.delete(v)) ezSec.add(v); el.classList.toggle('aktif'); return false;
    case 'ez-kaydet': {
      const ad = $('#ezAd').value.trim(), l = [...ezSec].map(i => sureOge(SURELER[i]));
      S.ezber.cikar = S.ezber.cikar.filter(a => !l.some(x => x.ad === a));
      if (ad) l.push({ ad, toplam: Math.max(1, Math.round(Number($('#ezN').value) || 1)), birim: 'parça' });
      if (!l.length) { tost('Bir sûre seç ya da adını yaz'); return false; }
      S.ezber.liste.push(...l.map(x => ({ id: yeniId('e'), yapilan: 0, tamam: null, ...x })));
      kaydet(); sayfacikKapat(); return true;
    }
    case 'iz-tik': { const x = bulV(); x.izlendi = x.izlendi ? null : bk; kaydet(); titret(); return true; }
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
