'use strict';
/* Günün ayeti ve hadisi, öneri videosu, onaylı görevler, sekmeler arası kaydırma, hatırlatma kurulumu.
   app.js'ten ÖNCE yüklenir (yalnızca tanım). Veriler veri.js'te. */

const SURE_ADLARI = ['Fâtiha', 'Bakara', 'Âl-i İmrân', 'Nisâ', 'Mâide', "En'âm", "A'râf", 'Enfâl', 'Tevbe', 'Yûnus', 'Hûd', 'Yûsuf', "Ra'd", 'İbrâhîm', 'Hicr', 'Nahl', 'İsrâ', 'Kehf', 'Meryem', 'Tâhâ',
  'Enbiyâ', 'Hac', "Mü'minûn", 'Nûr', 'Furkân', 'Şuarâ', 'Neml', 'Kasas', 'Ankebût', 'Rûm', 'Lokmân', 'Secde', 'Ahzâb', "Sebe'", 'Fâtır', 'Yâsîn', 'Sâffât', 'Sâd', 'Zümer', "Mü'min",
  'Fussilet', 'Şûrâ', 'Zuhruf', 'Duhân', 'Câsiye', 'Ahkâf', 'Muhammed', 'Fetih', 'Hucurât', 'Kâf', 'Zâriyât', 'Tûr', 'Necm', 'Kamer', 'Rahmân', 'Vâkıa', 'Hadîd', 'Mücâdele', 'Haşr', 'Mümtehine',
  'Saf', 'Cuma', 'Münâfikûn', 'Tegābün', 'Talâk', 'Tahrîm', 'Mülk', 'Kalem', 'Hâkka', 'Meâric', 'Nûh', 'Cin', 'Müzzemmil', 'Müddessir', 'Kıyâme', 'İnsân', 'Mürselât', "Nebe'", 'Nâziât', 'Abese',
  'Tekvîr', 'İnfitâr', 'Mutaffifîn', 'İnşikāk', 'Bürûc', 'Târık', "A'lâ", 'Gāşiye', 'Fecr', 'Beled', 'Şems', 'Leyl', 'Duhâ', 'İnşirâh', 'Tîn', 'Alak', 'Kadir', 'Beyyine', 'Zilzâl', 'Âdiyât',
  'Kāria', 'Tekâsür', 'Asr', 'Hümeze', 'Fîl', 'Kureyş', 'Mâûn', 'Kevser', 'Kâfirûn', 'Nasr', 'Tebbet', 'İhlâs', 'Felak', 'Nâs'];

const gunSira = (d, n, adim) => (Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) * adim) % n;
// ---------- Ayet ve hadis: uygulamaya her girişte sıradaki gelir, liste bitmeden tekrar etmez ----------
let girisNo = Number(localStorage.getItem('zincir.giris')) || gunSira(new Date(), 9973, 1);
function girisYenile() { girisNo++; localStorage.setItem('zincir.giris', girisNo); }
girisYenile();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  girisYenile(); if (U.sayfa === 'bugun' && $('#perde').hidden && $('#okuyucu').hidden) ciz();
});
const siraAyet = () => AYETLER[girisNo * 73 % AYETLER.length], siraHadis = () => HADISLER[girisNo * 29 % HADISLER.length];
function gununIcerigi() {
  const [ref, ayet] = siraAyet(), [s, a] = ref.split(':'), [, hadis, kaynak] = siraHadis();
  return `<div class="gun-ic"><div class="gi"><small>Bir ayet</small><p>${kac(ayet)}</p><em>${SURE_ADLARI[s - 1]} sûresi, ${a}. âyet · Elmalılı meali</em></div>
    <div class="gi"><small>Bir hadis</small><p>${kac(hadis)}</p><em>${kac(kaynak)} · HadeethEnc.com</em></div></div>`;
}

// ---------- Öneri videosu (Gelişim sekmesi) ----------
function oneriVideosu() {
  const kalan = izleKalan(), v = kalan[0], hb = haftaBasi(bugun()), pay = izleGunleri(hb).length, yap = haftaIzlenen(hb);
  if (!v) return `<div class="ib-kart oneri"><div class="ib-bas"><b>🎬 Haftanın öneri videosu</b></div><p class="not" style="margin:0 0 12px">${S.izle.liste.length ? 'Listedeki bütün videoları izledin.' : 'Listende henüz video yok. Bağlantı ekle, her hafta sıradaki burada çıksın.'}</p>
    <button class="btn ince" style="margin:0" data-is="iz-yeni">+ Video bağlantısı ekle</button></div>`;
  return `<div class="ib-kart oneri"><div class="ib-bas"><b>🎬 ${yap >= pay ? 'Bu hafta tamam, sıradaki' : 'Haftanın öneri videosu'}</b><span>${yap} / ${pay} izlendi</span></div>
    <div class="izle-ad">${kac(v.ad)}</div><div class="butonlar"><button class="btn" data-is="iz-tik" data-v="${v.id}">İzledim</button>${izleBag(v, '▶ İzle')}</div></div>`;
}

// ---------- Görevler: uygulama önerir, yalnız onaylananlar yapılacaklara girer ----------
// [id, görev, kaç gün, dönem]
const GOREVLER = [
  ['kehf', "Cuma günü Kehf sûresini oku", 7], ['anne', 'Anneni, babanı ya da bir büyüğünü ara', 2], ['sadaka', 'Küçük de olsa bir sadaka ver', 3], ['yasin', 'Yâsîn sûresini oku', 3],
  ['teheccud', 'Bir gece teheccüde kalk', 7], ['kaza1', 'Bir günlük kaza namazı kıl', 3], ['cemaat', 'Bir vakti camide cemaatle kıl', 3], ['tefsir', 'Ezberindeki bir sûrenin mealini oku', 3],
  ['riyaz', "Riyâzü's-Sâlihîn'den bir bölüm oku", 3], ['dargin', 'Arası açık olduğun birine ilk selamı sen ver', 7], ['ziyaret', 'Bir akrabanı ya da hastayı ziyaret et', 7], ['istigfar', 'Bir günde 1000 istiğfar çek', 3],
  ['salavat', 'Bir günde 500 salavat getir', 3], ['ekran', 'Bir akşamı telefonsuz geçir', 3], ['kitap', 'Tek oturuşta 20 sayfa kitap oku', 3], ['yuruyus', '30 dakika yürü', 2], ['mulk', 'Bir hafta her gece Mülk sûresini oku', 7],
  ['duha', 'Üç gün kuşluk namazı kıl', 7], ['tesbih', 'Her namazdan sonra tesbihatı bir gün eksiksiz yap', 2], ['yetim', 'Bir çocuğu ya da yetimi sevindir', 7], ['erken', 'Üç gün sabah namazından sonra uyuma', 7], ['duzen', 'Odanı ve masanı topla', 2],
  ['berat', 'Kaza orucu borcun varsa birini tut', 7, 'recep'], ['tevbe', 'Bir gece iki rekât tevbe namazı kıl', 3, 'recep'], ['cuz-s', 'Üç günde bir cüz oku', 3, 'saban'], ['saban-o', 'Şaban ayında fazladan bir oruç tut', 7, 'saban'],
  ['ram-plan', "Ramazan için günlük Kur'an planını yaz", 7, 'saban'], ['iftar', 'Birine iftar ettir', 7, 'ramazan'], ['mukabele', 'Bir mukabeleye katıl', 3, 'ramazan'], ['fitre', 'Fitreni ver', 10, 'ramazan'], ['sevval', 'Şevval orucundan birini tut', 14, 'sonra'],
];
function gorevOnerileri() {
  const bg = bugun(), sb = sezonBilgi(bg), donem = sb.icinde ? sb.ay : 'sonra', b30 = anah(gunEkle(bg, -30));
  const acik = new Set(S.hedefler.filter(x => x.oneri && !x.tamam).map(x => x.oneri));
  const uygun = GOREVLER.filter(([id, , , d]) => (!d || d === donem) && !acik.has(id) && !(S.gorevGec[id] > b30));
  // Sıra her gün değişir, döneme özel görevler öne gelir
  const n = uygun.length, bas = n ? gunSira(bg, n, 5) : 0;
  const sira = [...uygun.slice(bas), ...uygun.slice(0, bas)];
  return [...sira.filter(g => g[3]).slice(0, 1), ...sira.filter(g => !g[3])].slice(0, 3);
}
// Tekrarlayan görev: gününde listeye düşer, yapılana kadar bir kere bekler, yapılınca sıradaki güne geçer
function sonrakiTekrar(t, d) {
  for (let i = 0; i < 63; i++, d = gunEkle(d, 1)) {
    if (t.t === 'hafta' ? t.g.includes(haftaGunu(d)) : d.getDate() === Math.min(t.g, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())) return anah(d);
  }
  return null;
}
const tekrarYaz = t => t.t === 'ay' ? `Her ayın ${t.g}. günü` : t.g.length === 7 ? 'Her gün' : 'Her ' + t.g.map(i => GUN_UZUN[(i + 1) % 7].toLocaleLowerCase('tr')).join(', ').replace(/, ([^,]+)$/, ' ve $1');
function gorevTik(x) {
  const bk = anah(bugun());
  if (x.tamam && x.kaynak) {      // yapılmış bir tekrar geri alınıyor
    const k = S.hedefler.find(y => y.id === x.kaynak);
    if (k && k.tekrar) { S.hedefler = S.hedefler.filter(y => y !== x); if (x.vade < k.sonraki) k.sonraki = x.vade; return; }
    delete x.kaynak; delete x.vade; x.tamam = null; return;
  }
  if (x.tekrar) {
    S.hedefler.push({ id: yeniId('d'), metin: x.metin, bitis: '', tamam: bk, kaynak: x.id, vade: x.sonraki });
    x.sonraki = sonrakiTekrar(x.tekrar, gunEkle(bugun(), 1));
    tost(`✅ Allah kabul etsin · sıradaki ${kisaTarih(coz(x.sonraki))}`); return;
  }
  x.tamam = x.tamam ? null : bk;
  if (x.tamam) tost('✅ Görev tamam, Allah kabul etsin');
}
const gorevAlt = x => {
  if (x.tamam) return kisaTarih(coz(x.tamam)) + ' tarihinde yapıldı';
  if (x.tekrar) { const n = gunFarki(coz(x.sonraki), bugun()); return `🔁 ${tekrarYaz(x.tekrar)}${n > 0 ? ` · ${n} gündür bekliyor` : n === 0 ? ' · bugün' : ` · sıradaki ${kisaTarih(coz(x.sonraki))}`}`; }
  if (!x.bitis) return 'Süresiz';
  const n = gunFarki(bugun(), coz(x.bitis));
  return `${kisaTarih(coz(x.bitis))} · ${n > 0 ? n + ' gün kaldı' : n === 0 ? 'bugün son gün' : 'süresi geçti'}`;
};
const gorevSat = x => `<div class="oge ${x.tamam ? 'bitti' : ''}"><button class="tik kucuk ${x.tamam ? 'd' : ''}" style="--c:var(--iyi)" data-is="hedef-tik" data-v="${x.id}" aria-label="Tamamlandı">✓</button>
    <div class="m" data-is="hedef-ac" data-v="${x.id}">${kac(x.metin)}<small>${gorevAlt(x)}</small></div></div>`;
const tekrarBekler = x => x.tekrar && x.sonraki > anah(bugun());      // günü henüz gelmemiş
const acikGorev = () => S.hedefler.filter(x => !x.tamam && !tekrarBekler(x)).sort((a, b) => (a.bitis || a.sonraki || '9').localeCompare(b.bitis || b.sonraki || '9'));
const gelecekGorev = () => S.hedefler.filter(tekrarBekler).sort((a, b) => a.sonraki.localeCompare(b.sonraki));
function gorevBolumu() {
  const acik = acikGorev(), gelecek = gelecekGorev();
  const biten = S.hedefler.filter(x => x.tamam).sort((a, b) => b.tamam.localeCompare(a.tamam)), oneri = gorevOnerileri();
  let h = `<h2>Görevlerim${acik.length ? ' · ' + acik.length : ''}</h2>`;
  h += acik.length ? `<div class="grup">${acik.map(gorevSat).join('')}</div>` : `<div class="bos kucuk">Bekleyen görevin yok. Aşağıdan birini onayla ya da kendin yaz.</div>`;
  h += `<button class="btn ince" data-is="hedef-ac">+ Kendi görevimi yaz</button>`;
  if (gelecek.length) h += `<h2>Günü gelince listene düşecekler</h2><div class="grup">${gelecek.map(x => `<button class="oge" data-is="hedef-ac" data-v="${x.id}"><div class="m">${kac(x.metin)}<small>${gorevAlt(x)}</small></div><span class="ok">›</span></button>`).join('')}</div>`;
  h += `<h2>Yaptığım görevler${biten.length ? ' · ' + biten.length : ''}</h2>` + (biten.length ? `<div class="grup">${biten.slice(0, 3).map(gorevSat).join('')}</div>${biten.length > 3 ? `<button class="btn ince" data-is="gorev-gecmis">Hepsini gör · ${biten.length} görev</button>` : ''}`
    : `<div class="bos kucuk">Tamamladığın her görev, tarihiyle burada birikir.</div>`);
  if (oneri.length) h += `<h2>Senin için öneriler</h2><div class="grup">${oneri.map(([id, ad, gun]) => `<div class="oge gorev-on"><div class="m">${kac(ad)}<small>${gun} gün içinde</small></div>
    <button class="kucuk-btn" data-is="gorev-gec" data-v="${id}">Geç</button><button class="kucuk-btn onay" data-is="gorev-onay" data-v="${id}">Onayla</button></div>`).join('')}</div><p class="not">Onaylamadığın hiçbir görev listene girmez.</p>`;
  return h;
}
// Bugüne kadar yapılan bütün görevler, ay ay
function gorevGecmisi() {
  const l = S.hedefler.filter(x => x.tamam).sort((a, b) => b.tamam.localeCompare(a.tamam)), ay = {};
  for (const x of l) (ay[x.tamam.slice(0, 7)] = ay[x.tamam.slice(0, 7)] || []).push(x);
  sayfacikAc(`<h3>Yaptığım görevler</h3><p class="not" style="margin:-8px 0 4px">Bugüne kadar ${l.length} görev tamamladın.</p>
    ${Object.entries(ay).map(([a, g]) => `<h2>${AYLAR[Number(a.slice(5)) - 1]} ${a.slice(0, 4)} · ${g.length}</h2>${g.map(x => `<div class="gec-sat"><i>✓</i><div>${kac(x.metin)}</div><span>${kisaTarih(coz(x.tamam))}</span></div>`).join('')}`).join('')}
    <div class="butonlar" style="margin-top:18px"><button class="btn" data-is="kapat">Kapat</button></div>`);
}
// Bugün'deki görevler: en yakın beşi, yerinde işaretlenir
function gorevOzeti() {
  const l = acikGorev(), [s] = gelecekGorev(), hg = hatimGorev(), n = l.length + (hg ? 1 : 0);
  return `<div class="baslik-sat"><h2>Görevlerim${n ? ' · ' + n : ''}</h2><button class="tumu" data-is="git-gorev">${l.length > 5 ? 'Hepsini gör' : 'Öneriler ve yapılanlar'} ›</button></div>
    ${n ? `<div class="grup">${hg}${l.slice(0, 5).map(gorevSat).join('')}</div>` : `<p class="not">Bekleyen görevin yok.${s ? ` Sıradaki ${kisaTarih(coz(s.sonraki))}: ${kac(s.metin)}` : ''}</p>`}<button class="btn ince" data-is="hedef-ac">+ Kendi görevimi yaz</button>`;
}

// ---------- Çizgi / sütun grafiği geçişi ----------
const cizgiMi = () => S.ayar.grafik === 'cizgi';
const grafikDugme = () => `<button class="graf-gec" data-is="graf-gec" aria-label="${cizgiMi() ? 'Sütun grafiğine geç' : 'Çizgi grafiğine geç'}">${cizgiMi() ? '▥ Sütun' : '📈 Çizgi'}</button>`;
// l: [{ ad, t, renkli etiket }] · boş değerler (null) çizgiyi böler
function cizgiGrafik(l, renk, bicim = sayi) {
  const G = 340, Y = 150, ust = 20, alt = 20, en = Math.max(1, ...l.map(x => x.t || 0)), w = G / l.length;
  const x = i => i * w + w / 2, y = v => ust + (1 - v / en) * (Y - ust - alt), nk = l.map((p, i) => ({ ...p, i })).filter(p => p.t !== null);
  let yol = '', once = -2;
  for (const p of nk) { yol += `${p.i === once + 1 ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.t).toFixed(1)}`; once = p.i; }
  const tepe = nk.reduce((a, p) => !a || p.t > a.t ? p : a, null), son = nk[nk.length - 1];
  return `<svg viewBox="0 0 ${G} ${Y}" role="img" aria-label="Çizgi grafiği">${[0, .5, 1].map(o => `<line x1="0" x2="${G}" y1="${y(en * o)}" y2="${y(en * o)}" stroke="var(--cizgi)" stroke-dasharray="${o ? '3 4' : ''}"/>`).join('')}
    <path d="${yol}" fill="none" stroke="${renk}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${nk.map(p => `<circle cx="${x(p.i)}" cy="${y(p.t)}" r="3.2" fill="${renk}"/>${p.t && (l.length <= 8 || p === tepe || p === son) ? `<text class="deger" x="${x(p.i)}" y="${y(p.t) - 8}" text-anchor="${p.i === 0 && l.length > 8 ? 'start' : p.i === l.length - 1 && l.length > 8 ? 'end' : 'middle'}">${bicim(Math.round(p.t))}</text>` : ''}`).join('')}
    ${l.map((p, i) => `<text x="${x(i)}" y="${Y - 4}" text-anchor="middle">${p.ad}</text>`).join('')}</svg>`;
}

// ---------- Sekmeler arasında parmakla geçiş ----------
const SEKMELER = ['bugun', 'ibadet', 'zincir', 'gelisim', 'kitap'];
// Yatay kaydırmayı yakalar. Yatay kayan bir şerit o yöne hâlâ kayabiliyorsa ona karışmaz.
// Parmak kalkmadan, eşik aşılınca geçer; böylece tarayıcı dokunuşu iptal etse de kaybolmaz.
function kaydirKur(alan, is, uygun = () => true) {
  let b = null;
  alan.addEventListener('touchstart', e => {
    b = null; if (e.touches.length !== 1 || !uygun(e.target)) return;
    let sol = false, sag = false;
    for (let x = e.target; x && x !== alan && x.tagName; x = x.parentElement) {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(x.tagName)) return;
      if (x.scrollWidth > x.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(x).overflowX)) {
        if (x.scrollLeft > 2) sol = true;
        if (x.scrollLeft + x.clientWidth < x.scrollWidth - 2) sag = true;
      }
    }
    b = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, sol, sag };
  }, { passive: true });
  const bak = e => {
    if (!b) return;
    if (e.touches.length > 1 || e.timeStamp - b.t > 900) { b = null; return; }
    const p = e.changedTouches[0], dx = p.clientX - b.x, dy = p.clientY - b.y;
    if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) { b = null; return; }      // aşağı yukarı kaydırıyor
    if (Math.abs(dx) < 55 || Math.abs(dx) < 1.7 * Math.abs(dy)) return;
    const engel = dx > 0 ? b.sol : b.sag; b = null;
    if (!engel) is(dx < 0 ? 1 : -1);
  };
  alan.addEventListener('touchmove', bak, { passive: true });
  alan.addEventListener('touchend', e => { bak(e); b = null; }, { passive: true });
  alan.addEventListener('touchcancel', () => { b = null; });
}
function sekmeKaydir(yon) {
  if (U.sayfa === 'zincir' && U.zDetay && yon < 0) return history.back();      // ayrıntıdan listeye
  const i = SEKMELER.indexOf(U.sayfa), yeni = i < 0 ? 'bugun' : SEKMELER[i + yon];
  if (!yeni) return;
  U.sayfa = yeni; U.zDetay = false; window.scrollTo(0, 0); ciz();
  const m = $('#sayfa'); m.classList.remove('gir-sag', 'gir-sol'); void m.offsetWidth; m.classList.add(yon > 0 ? 'gir-sag' : 'gir-sol');
}

// Telefonun geri tuşu: diğer sekmelerden Bugün'e döner, Bugün'den çıkar
let gecHazir = false, gecBekle = false;
function gecmisKur() {
  if (!gecHazir || gecBekle) return;
  const s = history.state;
  if (U.sayfa !== 'bugun' && !s) history.pushState({ s: 1 }, '');
  else if (U.sayfa === 'bugun' && s && s.s) { gecBekle = true; history.back(); }
}
function gecmisDon(e) {
  if (gecBekle) { gecBekle = false; gecmisKur(); return; }
  if (e.state) { if (U.sayfa === 'bugun') gecmisKur(); return; }
  if (U.sayfa === 'bugun') return;
  sayfacikKapat(); U.sayfa = 'bugun'; U.gun = bugun(); window.scrollTo(0, 0); ciz();
}

// ---------- Hatırlatma kurulumu ----------
const bildirimAcik = () => S.ayar.bildirim && 'Notification' in window && Notification.permission === 'granted';
const hatSaatleri = () => [...new Set([...aktifler().map(hSaat), ...(aktifler().length ? [] : [S.ayar.saat]), ...(S.ibadet.orucHat === false ? [] : [S.ibadet.orucSaat])])].sort();
const takvimde = s => (S.ayar.takvimSaat || []).includes(s);
function hatUyari() {
  // İlk kurulum daveti Bugün'de çıkmaz (kullanıcı isteği), Ayarlar'da durur; burada yalnız çalışırken bozulan bildirim yazılır
  if (!aktifler().length) return '';
  if (['degisti', 'sustu'].includes(pshDurum())) return `<div class="uyari">🔔 <span><b>Kapalıyken bildirim durdu.</b> ${PSH_YAZI[pshDurum()]}</span><button data-is="psh-ac">Düzelt</button></div>`;
  return '';
}
const hatKurulu = () => bildirimAcik() && (window.APK || pshDurum() === 'acik' || (pshDurum() === 'yok' && hatSaatleri().every(takvimde)));
// Adres çubuğuna alışkanlık adı yazılmaz, yalnız saat gider
function takvimBagi(saat) {
  let d = bugun(); if (saat <= simdiSaat()) d = gunEkle(d, 1);
  const [s, dk] = saat.split(':').map(Number), g = anah(d).replace(/-/g, ''), t = s * 60 + dk + 10, son = t < 1440 ? g : anah(gunEkle(d, 1)).replace(/-/g, '');
  const p = new URLSearchParams({ action: 'TEMPLATE', text: 'Gelişim: bugünü işaretle', dates: `${g}T${saat.replace(':', '')}00/${son}T${iki(Math.floor(t / 60) % 24)}${iki(t % 60)}00`, recur: 'RRULE:FREQ=DAILY' });
  return 'https://calendar.google.com/calendar/render?' + p;
}
function hatKur() {
  const izin = 'Notification' in window ? Notification.permission : 'yok', ok = bildirimAcik();
  sayfacikAc(`<h3>⏰ Hatırlatmaları kur</h3><ol class="adimlar">
    <li><b>${ok ? '✓ ' : ''}Uygulama bildirimi</b><span>${izin === 'denied' ? 'İzin engellenmiş. Telefonda Ayarlar › Uygulamalar › Gelişim (ya da Chrome) › Bildirimler bölümünden aç.' : izin === 'yok' ? 'Bu tarayıcı bildirim desteklemiyor.' : 'Uygulama açıkken ya da arka planda dururken haber verir.'}</span>
      ${izin === 'denied' || izin === 'yok' ? '' : `<button class="btn" data-is="${ok ? 'hat-dene' : 'hat-izin'}">${ok ? 'Deneme bildirimi gönder' : 'Bildirimleri aç'}</button>`}</li>
    ${pshVar() && izin !== 'denied' ? `<li><b>${pshDurum() === 'acik' ? '✓ ' : ''}Kapalıyken bildirim</b><span>${pshDurum() === 'acik' ? 'Çalışıyor. Son sinyal ' + ydkSaat(pshSon) + '.' : PSH_YAZI[pshDurum()]}</span>
      <button class="btn ${pshDurum() === 'acik' ? '' : 'ana'}" data-is="psh-ac">${pshDurum() === 'yok' ? 'Kur' : pshDurum() === 'acik' ? 'Kodu yenile' : 'Adımları aç'}</button></li>` : ''}
    <li><b>Telefon takvimi (yedek yol)</b><span>Üstteki çalışıyorsa gerekmez, ikisi birden iki kez çalar. Açılan ekranda bildirimi <b>etkinlik saatinde</b> yap ve <b>Kaydet</b> de.</span>
      ${hatSaatleri().map(s => `<a class="btn" href="${kac(takvimBagi(s))}" target="_blank" rel="noopener" data-is="hat-takvim" data-v="${s}">${takvimde(s) ? '✓ ' : ''}Her gün ${s} · Google Takvim'e ekle</a>`).join('')}
      <button class="btn" data-is="takvim">Başka takvim kullanıyorum (dosya)</button></li></ol>
    <div class="butonlar" style="margin-top:12px"><button class="btn" data-is="tamam-kapat">Tamam</button></div>`);
}

function gunlukTikla(is, el) {
  const v = el.dataset.v;
  switch (is) {
    case 'gorev-onay': {
      const [id, ad, gun] = GOREVLER.find(g => g[0] === v);
      S.hedefler.push({ id: yeniId('d'), metin: ad, bitis: anah(gunEkle(bugun(), gun)), oneri: id }); S.gorevGec[id] = anah(bugun());
      kaydet(); titret(); tost('📝 Görevlerine eklendi'); return true;
    }
    case 'gorev-gecmis': gorevGecmisi(); return false;
    case 'gorev-gec': S.gorevGec[v] = anah(bugun()); kaydet(); return true;
    case 'git-gorev': U.sayfa = 'gelisim'; U.gGor = 'hedef'; window.scrollTo(0, 0); return true;
    case 'graf-gec': S.ayar.grafik = cizgiMi() ? 'sutun' : 'cizgi'; kaydet(); return true;
    case 'hat-kur': hatKur(); return false;
    case 'hat-izin': bildirimDegistir().then(hatKur); return false;
    case 'hat-dene': bildirimGoster('Gelişim 🌱', 'Deneme bildirimi: hatırlatmaların böyle gelecek.', 'deneme').then(ok => tost(ok ? 'Gönderildi, bildirim çubuğuna bak' : 'Bildirim gösterilemedi, telefon ayarlarından izni kontrol et')); return false;
    case 'hat-takvim': S.ayar.takvimSaat = [...new Set([...(S.ayar.takvimSaat || []), v])]; kaydet(); setTimeout(hatKur, 400); return false;
  }
  return undefined;
}
function gunlukBaslat() {
  // Bütün ekranı dinle: kısa sayfalarda alttaki boşluktan da kaydırılabilsin
  kaydirKur(document, sekmeKaydir, h => $('#perde').hidden && $('#okuyucu').hidden && !(h.closest && h.closest('.zikirmatik')));
  if (history.state) history.replaceState(null, '');
  gecHazir = true; window.addEventListener('popstate', gecmisDon);
}
