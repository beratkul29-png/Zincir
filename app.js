'use strict';
/* Zincir — alışkanlık takibi. Veriler telefonda (localStorage) durur, yedek JSON dosyasıdır. */

// ---------- Veri ----------
const ANAHTAR = 'zincir.v1';
const RENKLER = ['#ff7a45', '#ffc53d', '#73d13d', '#36cfc9', '#4096ff', '#9254de', '#f759ab', '#ff4d4f'];
const EMOJILER = ['📖', '🏃', '💧', '🧘', '💪', '🕌', '✍️', '🎸', '🥗', '😴', '🚭', '🧠', '🎬', '🇬🇧', '🚶', '☀️'];
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const GUNLER = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const GUN_UZUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function bosDurum() {
  return { surum: 1, aliskanliklar: [], kayit: {}, ayar: { saat: '21:00', bildirim: false, sonYedek: null, sonBildirim: null } };
}
function yukle() {
  try {
    const s = JSON.parse(localStorage.getItem(ANAHTAR));
    if (s && Array.isArray(s.aliskanliklar)) {
      const b = bosDurum();
      return { ...b, ...s, ayar: { ...b.ayar, ...(s.ayar || {}) }, kayit: s.kayit || {} };
    }
  } catch (e) { /* bozuk veri: boş başla */ }
  return bosDurum();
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

// ---------- Alışkanlık mantığı ----------
const deger = (h, k) => (S.kayit[h.id] || {})[k] || 0;
const hedef = h => h.tur === 'evet' ? 1 : Math.max(1, Number(h.hedef) || 1);
const tamam = (h, k) => deger(h, k) >= hedef(h);
const birim = h => h.tur === 'evet' ? 'gün' : (h.birim || '');
const sayi = n => Number.isInteger(n) ? n.toLocaleString('tr-TR') : n.toLocaleString('tr-TR', { maximumFractionDigits: 1 });

function degerYaz(h, k, v) {
  v = Math.max(0, Math.round(v * 10) / 10);
  S.kayit[h.id] = S.kayit[h.id] || {};
  if (v > 0) S.kayit[h.id][k] = v; else delete S.kayit[h.id][k];
  kaydet();
}

// Bugün henüz yapılmadıysa zincir dünden itibaren sayılır (gün bitmeden kırılmış sayılmaz)
function zincir(h) {
  let d = bugun();
  if (!tamam(h, anah(d))) d = gunEkle(d, -1);
  let n = 0;
  while (tamam(h, anah(d))) { n++; d = gunEkle(d, -1); }
  return n;
}
function enUzun(h) {
  const ks = Object.keys(S.kayit[h.id] || {}).filter(k => tamam(h, k)).sort();
  let en = 0, su = 0, onceki = null;
  for (const k of ks) {
    su = (onceki && anah(gunEkle(coz(onceki), 1)) === k) ? su + 1 : 1;
    en = Math.max(en, su); onceki = k;
  }
  return en;
}
// [bas, bit] dahil aralık toplamı: miktar ve tamamlanan gün sayısı
function toplam(h, bas, bit) {
  const a = anah(bas), b = anah(bit);
  let t = 0, g = 0;
  for (const [k, v] of Object.entries(S.kayit[h.id] || {})) {
    if (k >= a && k <= b) { t += v; if (v >= hedef(h)) g++; }
  }
  return { t: h.tur === 'evet' ? g : t, g };
}
const aktifler = () => S.aliskanliklar.filter(h => !h.arsiv);
const hSaat = h => h.saat || S.ayar.saat;            // alışkanlığın hatırlatma saati
const simdiSaat = () => { const d = new Date(); return `${iki(d.getHours())}:${iki(d.getMinutes())}`; };
// Bugün saati gelmiş ama yapılmamış alışkanlıklar
const saatiGelenler = () => { const bk = anah(bugun()), su = simdiSaat(); return aktifler().filter(h => !tamam(h, bk) && hSaat(h) <= su); };

// ---------- Yardımcılar ----------
const $ = s => document.querySelector(s);
const kac = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tostZaman;
function tost(m) {
  const t = $('#tost'); t.textContent = m; t.classList.add('goster');
  clearTimeout(tostZaman); tostZaman = setTimeout(() => t.classList.remove('goster'), 2200);
}
function titret() { if (navigator.vibrate) navigator.vibrate(12); }

// ---------- Arayüz durumu ----------
const U = {
  sayfa: 'bugun',
  gun: bugun(),
  secili: null,          // zincir/istatistik sayfasında seçili alışkanlık
  zGorunum: 'ay',        // ay | yil | hepsi
  zAy: ayBasi(bugun()),
  zYil: bugun().getFullYear(),
  iDonem: 'gun',         // gun | hafta | ay | yil
};
function seciliAliskanlik() {
  const l = aktifler();
  if (!l.length) return null;
  return l.find(h => h.id === U.secili) || l[0];
}

function ciz() {
  document.querySelectorAll('.alt-menu button').forEach(b => b.classList.toggle('aktif', b.dataset.sayfa === U.sayfa));
  $('#fab').style.display = U.sayfa === 'bugun' ? '' : 'none';
  $('#ustTarih').textContent = uzunTarih(bugun());
  const l = aktifler(), k = anah(bugun());
  $('#ustZincir').textContent = l.length ? `⛓ ${l.filter(h => tamam(h, k)).length}/${l.length}` : '⛓';
  const m = $('#sayfa');
  m.innerHTML = ({ bugun: bugunSayfasi, zincir: zincirSayfasi, istatistik: istatistikSayfasi, ayarlar: ayarlarSayfasi })[U.sayfa]();
  // Yatay tablolar bugünü göstersin
  m.querySelectorAll('.tablo-kap').forEach(e => { e.scrollLeft = e.scrollWidth; });
  if (U.zYil === bugun().getFullYear()) m.querySelectorAll('.yil-kap').forEach(e => { e.scrollLeft = e.scrollWidth; });
}

// ---------- Bugün ----------
function bugunSayfasi() {
  const l = aktifler();
  const k = anah(U.gun);
  const bugunMu = k === anah(bugun());
  const fark = Math.round((bugun() - U.gun) / 864e5);
  const etiket = bugunMu ? 'Bugün' : fark === 1 ? 'Dün' : uzunTarih(U.gun).split(' ').slice(0, 2).join(' ');
  let h = `<div class="gun-sec">
    <button data-is="gun-geri" aria-label="Önceki gün">‹</button>
    <div class="orta">${etiket}<small>${uzunTarih(U.gun)}</small></div>
    <button data-is="gun-ileri" ${bugunMu ? 'disabled' : ''} aria-label="Sonraki gün">›</button></div>`;

  if (!l.length) {
    return h + `<div class="bos"><div class="buyuk">⛓</div><b>Henüz alışkanlık yok</b><br>Sağ alttaki <b>+</b> ile ilkini ekle: kitap okuma, spor, su…</div>`;
  }
  const yapilan = l.filter(x => tamam(x, k)).length;
  const yuzde = Math.round(yapilan / l.length * 100);
  h += `<div class="ilerleme"><div class="cubuk"><div class="dolu" style="width:${yuzde}%"></div></div>
    <div class="yazi"><span>${yapilan} / ${l.length} tamamlandı</span><span>%${yuzde}</span></div></div>`;
  h += yedekUyarisi() + hatirlatmaUyarisi();
  h += `<h2>Alışkanlıklar</h2>` + l.map(x => kart(x, k)).join('');
  return h;
}

function kart(h, k) {
  const v = deger(h, k), d = tamam(h, k), z = zincir(h);
  // Son 7 gün mini zincir (seçili güne kadar)
  let mini = '';
  for (let i = 6; i >= 0; i--) {
    const g = anah(gunEkle(U.gun, -i));
    const dd = tamam(h, g);
    mini += `<i class="${dd ? 'd' : ''} ${i === 0 ? 'bugun' : ''}"></i>`;
    if (i > 0) mini += `<b class="${dd && tamam(h, anah(gunEkle(U.gun, -i + 1))) ? 'd' : ''}"></b>`;
  }
  const altYazi = h.tur === 'evet'
    ? `🔥 <b>${z}</b> gün zincir`
    : `🔥 <b>${z}</b> gün · hedef ${sayi(hedef(h))} ${kac(h.birim || '')}`;
  const saatYazi = h.saat ? ` · ⏰ ${h.saat}` : '';
  const eylem = h.tur === 'evet'
    ? `<button class="tik ${d ? 'd' : ''}" data-is="tik" data-id="${h.id}" aria-label="İşaretle">✓</button>`
    : `<div class="miktar">
        <button class="k" data-is="eksi" data-id="${h.id}" aria-label="Azalt">−</button>
        <button class="deger ${d ? 'd' : ''}" data-is="miktar" data-id="${h.id}">
          <strong>${sayi(v)}</strong><small>${kac(h.birim || '')}</small>
          <div class="halka" style="--p:${Math.min(100, v / hedef(h) * 100)}"></div></button>
        <button class="k" data-is="arti" data-id="${h.id}" aria-label="Artır">+</button></div>`;
  return `<div class="kart ${d ? 'tamam' : ''}" style="--c:${h.renk}">
    <button class="ikon" data-is="duzenle" data-id="${h.id}" aria-label="Düzenle">${kac(h.emoji)}</button>
    <div class="bilgi" data-is="duzenle" data-id="${h.id}"><div class="ad">${kac(h.ad)}</div>
      <div class="alt">${altYazi}${saatYazi}</div><div class="mini">${mini}</div></div>
    ${eylem}</div>`;
}

function yedekUyarisi() {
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
  const h = seciliAliskanlik();
  if (!h) return `<div class="bos"><div class="buyuk">⛓</div>Zincir görmek için önce bir alışkanlık ekle.</div>`;
  let s = segment('zgor', [['ay', 'Ay'], ['yil', 'Yıl'], ['hepsi', 'Hepsi']], U.zGorunum);
  if (U.zGorunum === 'hepsi') return s + hepsiTablosu();
  s = cipler() + s;
  const ab = ayBasi(bugun());
  const buAy = toplam(h, ab, bugun());
  const ayGun = bugun().getDate();
  s += `<div class="ozet dort">
    <div class="kutu"><div class="e">Zincir</div><div class="s">${zincir(h)}</div></div>
    <div class="kutu"><div class="e">En uzun</div><div class="s">${enUzun(h)}</div></div>
    <div class="kutu"><div class="e">Toplam</div><div class="s">${Object.keys(S.kayit[h.id] || {}).filter(k => tamam(h, k)).length}</div></div>
    <div class="kutu"><div class="e">Bu ay</div><div class="s">%${Math.round(buAy.g / ayGun * 100)}</div></div></div>`;
  return s + (U.zGorunum === 'ay' ? ayTakvimi(h) : yilHaritasi(h));
}

function ayTakvimi(h) {
  const bas = U.zAy, bit = ayBitis(bas), bg = anah(bugun());
  const ileriYok = ayBasi(bugun()) <= bas;
  let s = `<div class="ay-bas"><button data-is="ay-geri">‹</button>
    <div class="ad">${AYLAR[bas.getMonth()]} ${bas.getFullYear()}</div>
    <button data-is="ay-ileri" ${ileriYok ? 'disabled' : ''}>›</button></div>`;
  s += `<div class="takvim" style="--c:${h.renk}">` + GUNLER.map(g => `<div class="gb">${g}</div>`).join('');
  const bosluk = (bas.getDay() + 6) % 7;
  for (let i = 0; i < bosluk; i++) s += `<div></div>`;
  for (let d = new Date(bas); d <= bit; d = gunEkle(d, 1)) {
    const k = anah(d), dd = tamam(h, k), v = deger(h, k);
    const yarin = gunEkle(d, 1);
    // Aynı satırda yarın da tamamsa iki daireyi zincirle bağla
    const bag = dd && d.getDay() !== 0 && yarin <= bit && tamam(h, anah(yarin));
    const sin = [dd ? 'd' : (v > 0 ? 'kismi' : ''), bag ? 'bag' : '', k === bg ? 'bugun' : '', k > bg ? 'gelecek' : ''].join(' ');
    s += `<button class="g ${sin}" data-is="takvim-gun" data-k="${k}" ${k > bg ? 'disabled' : ''}><span>${d.getDate()}</span></button>`;
  }
  s += `</div><p class="not">Bir güne dokunarak geçmişi işaretleyebilir veya düzeltebilirsin.</p>`;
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
    // Ay etiketi: haftanın içinde ayın 1'i varsa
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
      s += v ? `<i class="v" style="--o:${o}" title="${k}: ${sayi(v)} ${kac(birim(h))}"></i>` : `<i title="${k}"></i>`;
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
  const l = aktifler(), n = 21, bg = bugun();
  let s = `<h2>Son ${n} gün · tüm alışkanlıklar</h2><div class="tablo-kap"><table class="zt"><tr><th></th>`;
  for (let i = n - 1; i >= 0; i--) {
    const d = gunEkle(bg, -i);
    s += `<th class="${i === 0 ? 'bg' : ''}">${d.getDate()}<br>${GUNLER[(d.getDay() + 6) % 7].slice(0, 2)}</th>`;
  }
  s += `<th>🔥</th></tr>`;
  for (const h of l) {
    s += `<tr style="--c:${h.renk}"><td class="isim">${kac(h.emoji)} ${kac(h.ad)}</td>`;
    for (let i = n - 1; i >= 0; i--) {
      const k = anah(gunEkle(bg, -i)), dd = tamam(h, k);
      const bag = dd && i > 0 && tamam(h, anah(gunEkle(bg, -i + 1)));
      s += `<td class="h ${dd ? 'd' : ''} ${bag ? 'bag' : ''}"><i></i></td>`;
    }
    s += `<td class="sn">${zincir(h)}</td></tr>`;
  }
  return s + `</table></div><p class="not">Sağa kaydırarak bugüne gelirsin. Dolu ve bağlı daireler zincirin.</p>`;
}

// ---------- İstatistik ----------
function istatistikSayfasi() {
  const h = seciliAliskanlik();
  if (!h) return `<div class="bos"><div class="buyuk">▥</div>İstatistik için önce bir alışkanlık ekle.</div>`;
  const bg = bugun(), b = kac(birim(h));
  const kutu = (e, r, genis) => `<div class="kutu ${genis ? 'genis' : ''}"><div class="e">${e}</div>
    <div class="s">${sayi(r.t)}<small>${b}</small></div>${h.tur === 'evet' ? '' : `<div class="a">${r.g} gün hedef tuttu</div>`}</div>`;
  const ilk = Object.keys(S.kayit[h.id] || {}).sort()[0];
  let s = cipler();
  s += `<div class="ozet">
    ${kutu('Bugün', toplam(h, bg, bg))}
    ${kutu('Bu hafta', toplam(h, haftaBasi(bg), bg))}
    ${kutu('Bu ay', toplam(h, ayBasi(bg), bg))}
    ${kutu('Bu yıl', toplam(h, new Date(bg.getFullYear(), 0, 1), bg))}
    ${kutu('Tüm zamanlar' + (ilk ? ` · ${kisaTarih(coz(ilk))}'den beri` : ''), toplam(h, ilk ? coz(ilk) : bg, bg), true)}
  </div>`;
  s += segment('idon', [['gun', 'Günlük'], ['hafta', 'Haftalık'], ['ay', 'Aylık'], ['yil', 'Yıllık']], U.iDonem);
  const d = donemler(h);
  s += grafik(d, h) + `<div class="liste"><div class="sat"><span>Dönem</span><span>Toplam</span><span>Ort./gün</span></div>` +
    d.slice().reverse().map(x => `<div class="sat"><span>${x.uzun}</span><span>${sayi(x.t)} ${b}</span><span>${sayi(Math.round(x.t / x.gunSay * 10) / 10)}</span></div>`).join('') + `</div>`;
  return s;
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
      l.push({ kisa: `${bas.getDate()}/${bas.getMonth() + 1}`, uzun: `${kisaTarih(bas)} – ${kisaTarih(son)}`, ...toplam(h, bas, bit), gunSay: Math.round((bit - bas) / 864e5) + 1 });
    }
  } else if (U.iDonem === 'ay') {
    for (let i = 11; i >= 0; i--) {
      const bas = new Date(bg.getFullYear(), bg.getMonth() - i, 1), son = ayBitis(bas), bit = son > bg ? bg : son;
      l.push({ kisa: AYLAR[bas.getMonth()].slice(0, 3), uzun: `${AYLAR[bas.getMonth()]} ${bas.getFullYear()}`, ...toplam(h, bas, bit), gunSay: bit.getDate() });
    }
  } else {
    const ilk = Object.keys(S.kayit[h.id] || {}).sort()[0];
    const ilkYil = Math.min(ilk ? coz(ilk).getFullYear() : bg.getFullYear(), bg.getFullYear() - 1);
    for (let y = ilkYil; y <= bg.getFullYear(); y++) {
      const bas = new Date(y, 0, 1), son = new Date(y, 11, 31), bit = son > bg ? bg : son;
      l.push({ kisa: String(y), uzun: String(y), ...toplam(h, bas, bit), gunSay: Math.round((bit - bas) / 864e5) + 1 });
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
  return `
  <h2>Hatırlatıcı</h2>
  <div class="grup">
    <label class="oge"><div class="m">Genel hatırlatma saati<small>Kendi saati olmayan alışkanlıklar için</small></div>
      <input type="time" id="saat" value="${S.ayar.saat}"></label>
    ${aktifler().map(h => `<button class="oge" data-is="duzenle" data-id="${h.id}"><div class="m">${kac(h.emoji)} ${kac(h.ad)}
      <small>${h.saat ? 'Özel saat' : 'Genel saat'} · değiştirmek için dokun</small></div><span class="ok">⏰ ${hSaat(h)} ›</span></button>`).join('')}
    <button class="oge" data-is="bildirim"><div class="m">Bildirim gönder<small>${izin === 'denied' ? 'Bildirim izni engellenmiş: telefon ayarlarından aç' : izin === 'yok' ? 'Bu tarayıcı bildirim desteklemiyor' : 'Uygulama açıkken / arka planda (telefon izin verirse)'}</small></div>
      <span class="anahtar ${S.ayar.bildirim && izin === 'granted' ? 'acik' : ''}"></span></button>
    <button class="oge" data-is="takvim"><div class="m">📅 Telefon takvimine her gün hatırlatıcı ekle<small>En garantili yol: takvim uygulaması her gün bu saatte çalar</small></div><span class="ok">›</span></button>
  </div>
  <p class="not">Web uygulamaları telefon kapalıyken kendi kendine bildirim atamaz; takvim hatırlatıcısı bunu her gün garanti eder. Saatleri değiştirirsen takvim dosyasını yeniden ekle.</p>

  <h2>Yedekleme</h2>
  <div class="grup">
    <button class="oge" data-is="yedekle"><div class="m">💾 Yedeği indir<small>Son yedek: ${sonY}</small></div><span class="ok">›</span></button>
    <button class="oge" data-is="paylas"><div class="m">☁️ Drive'a / WhatsApp'a gönder<small>Yedek dosyasını paylaşım menüsüyle istediğin yere kaydet</small></div><span class="ok">›</span></button>
    <label class="oge"><div class="m">📂 Yedekten geri yükle<small>Daha önce aldığın .json dosyasını seç</small></div><span class="ok">›</span>
      <input type="file" id="iceAl" accept=".json,application/json" hidden></label>
  </div>

  <h2>Uygulama</h2>
  <div class="grup">
    <button class="oge" data-is="yukle"><div class="m">📲 Ana ekrana ekle<small>${kuruluMu() ? 'Uygulama olarak açık' : 'Telefonda uygulama gibi açılır, çevrimdışı çalışır'}</small></div><span class="ok">›</span></button>
    <button class="oge kirmizi" data-is="sifirla"><div class="m">Tüm verileri sil</div></button>
  </div>
  <p class="not">Zincir v1 · ${S.aliskanliklar.length} alışkanlık · ${Object.values(S.kayit).reduce((a, x) => a + Object.keys(x).length, 0)} kayıt · veriler yalnızca bu cihazda</p>`;
}

// ---------- Alt sayfalar (modal) ----------
function sayfacikAc(html) {
  $('#sayfacik').innerHTML = html;
  $('#perde').hidden = false;
}
function sayfacikKapat() { $('#perde').hidden = true; $('#sayfacik').innerHTML = ''; }

let taslak = null;
function formAc(h) {
  taslak = h ? { ...h } : { id: null, ad: '', emoji: '📖', renk: RENKLER[S.aliskanliklar.length % RENKLER.length], tur: 'evet', birim: 'sayfa', hedef: 20, adim: 5 };
  formCiz();
}
function formCiz() {
  const t = taslak;
  sayfacikAc(`<h3>${t.id ? 'Alışkanlığı düzenle' : 'Yeni alışkanlık'}</h3>
    <div class="alan"><label>Ad</label><div class="yan3">
      <input type="text" id="fEmoji" value="${kac(t.emoji)}" maxlength="4" style="text-align:center;font-size:22px">
      <input type="text" id="fAd" value="${kac(t.ad)}" placeholder="Örn. Kitap okumak" maxlength="40"></div>
      <div class="emojiler">${EMOJILER.map(e => `<button data-is="f-emoji" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="alan"><label>Renk</label><div class="renkler">${RENKLER.map(r =>
      `<button style="background:${r}" class="${r === t.renk ? 'aktif' : ''}" data-is="f-renk" data-v="${r}"></button>`).join('')}</div></div>
    <div class="alan"><label>Nasıl takip edilsin?</label>
      ${segment('f-tur', [['evet', 'Yaptım / yapmadım'], ['miktar', 'Miktar (sayfa, dk…)']], t.tur)}</div>
    ${t.tur === 'miktar' ? `<div class="alan yan">
      <div><label>Birim</label><input type="text" id="fBirim" value="${kac(t.birim)}" placeholder="sayfa, dk, km"></div>
      <div><label>Günlük hedef</label><input type="number" id="fHedef" value="${t.hedef}" min="1" inputmode="decimal"></div></div>
      <div class="alan"><label>+ / − düğmesi kaç artırsın?</label><input type="number" id="fAdim" value="${t.adim}" min="0.1" step="any" inputmode="decimal"></div>` : ''}
    <div class="alan"><label>⏰ Hatırlatma saati</label>
      <div class="saat-sat"><input type="time" id="fSaat" value="${t.saat || ''}">
        ${t.saat ? `<button class="btn" data-is="f-saat-sil">Genel saate dön</button>` : `<span class="not" style="margin:0">Boş: genel saat (${S.ayar.saat})</span>`}</div></div>
    <div class="butonlar">
      ${t.id ? `<button class="btn sil" data-is="f-sil">Sil</button>` : ''}
      <button class="btn" data-is="kapat">Vazgeç</button>
      <button class="btn ana" data-is="f-kaydet">Kaydet</button></div>`);
  if (!t.id) setTimeout(() => $('#fAd') && $('#fAd').focus(), 50);
}
function formOku() {
  const t = taslak;
  t.ad = $('#fAd').value.trim(); t.emoji = $('#fEmoji').value.trim() || '⭐';
  t.saat = $('#fSaat').value || '';
  if ($('#fBirim')) { t.birim = $('#fBirim').value.trim(); t.hedef = Number($('#fHedef').value) || 1; t.adim = Number($('#fAdim').value) || 1; }
}

let miktarHedef = null;
function miktarAc(h, k) {
  miktarHedef = { h, k };
  const v = deger(h, k);
  sayfacikAc(`<h3>${kac(h.emoji)} ${kac(h.ad)}</h3>
    <p class="not" style="margin:-8px 0 14px">${uzunTarih(coz(k))} · hedef ${sayi(hedef(h))} ${kac(h.birim || '')}</p>
    <div class="alan"><input type="number" id="mDeger" class="buyuk-sayi" value="${v || ''}" placeholder="0" min="0" step="any" inputmode="decimal">
      <div class="hizli">${[h.adim, h.adim * 2, h.adim * 5].map(x => `<button data-is="m-ekle" data-v="${x}">+${sayi(x)}</button>`).join('')}
      <button data-is="m-ekle" data-v="hedef">Hedef</button></div></div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="m-kaydet">Kaydet</button></div>`);
  setTimeout(() => { const i = $('#mDeger'); i.focus(); i.select(); }, 50);
}

// ---------- Olaylar ----------
const bul = id => S.aliskanliklar.find(h => h.id === id);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-is]');
  if (e.target.id === 'perde') return sayfacikKapat();
  if (!el) return;
  const is = el.dataset.is, h = el.dataset.id ? bul(el.dataset.id) : null;
  const k = anah(U.gun);
  switch (is) {
    case 'gun-geri': U.gun = gunEkle(U.gun, -1); break;
    case 'gun-ileri': if (U.gun < bugun()) U.gun = gunEkle(U.gun, 1); break;
    case 'tik': {
      const once = zincir(h);
      degerYaz(h, k, tamam(h, k) ? 0 : 1); titret();
      if (tamam(h, k) && zincir(h) > once && zincir(h) > 1) tost(`🔥 ${zincir(h)} günlük zincir!`);
      break;
    }
    case 'arti': degerYaz(h, k, deger(h, k) + (Number(h.adim) || 1)); titret();
      if (tamam(h, k) && deger(h, k) - (Number(h.adim) || 1) < hedef(h)) tost(`✅ Hedef tamam! 🔥 ${zincir(h)} gün`);
      break;
    case 'eksi': degerYaz(h, k, deger(h, k) - (Number(h.adim) || 1)); break;
    case 'miktar': return miktarAc(h, k);
    case 'duzenle': return formAc(h);
    case 'sec': U.secili = el.dataset.id; break;
    case 'zgor': U.zGorunum = el.dataset.v; break;
    case 'idon': U.iDonem = el.dataset.v; break;
    case 'ay-geri': U.zAy = new Date(U.zAy.getFullYear(), U.zAy.getMonth() - 1, 1); break;
    case 'ay-ileri': U.zAy = new Date(U.zAy.getFullYear(), U.zAy.getMonth() + 1, 1); break;
    case 'yil-geri': U.zYil--; break;
    case 'yil-ileri': U.zYil++; break;
    case 'takvim-gun': {
      const sh = seciliAliskanlik(), gk = el.dataset.k;
      if (sh.tur === 'evet') { degerYaz(sh, gk, tamam(sh, gk) ? 0 : 1); titret(); break; }
      return miktarAc(sh, gk);
    }
    // form
    case 'f-emoji': formOku(); taslak.emoji = el.dataset.v; return formCiz();
    case 'f-renk': formOku(); taslak.renk = el.dataset.v; return formCiz();
    case 'f-tur': formOku(); taslak.tur = el.dataset.v; return formCiz();
    case 'f-saat-sil': formOku(); taslak.saat = ''; return formCiz();
    case 'f-kaydet': {
      formOku();
      if (!taslak.ad) { tost('Bir ad yaz'); return; }
      if (taslak.id) Object.assign(bul(taslak.id), taslak);
      else { taslak.id = 'h' + Date.now().toString(36); taslak.olusturma = anah(bugun()); S.aliskanliklar.push(taslak); U.secili = taslak.id; }
      kaydet(); sayfacikKapat(); tost('Kaydedildi'); break;
    }
    case 'f-sil':
      if (!confirm(`"${taslak.ad}" ve tüm geçmişi silinsin mi? Geri alınamaz.`)) return;
      S.aliskanliklar = S.aliskanliklar.filter(x => x.id !== taslak.id); delete S.kayit[taslak.id];
      kaydet(); sayfacikKapat(); tost('Silindi'); break;
    case 'kapat': sayfacikKapat(); return;
    // miktar
    case 'm-ekle': {
      const i = $('#mDeger'), mh = miktarHedef.h;
      i.value = el.dataset.v === 'hedef' ? hedef(mh) : (Number(i.value) || 0) + Number(el.dataset.v);
      return;
    }
    case 'm-kaydet': {
      const { h: mh, k: mk } = miktarHedef, once = tamam(mh, mk);
      degerYaz(mh, mk, Number($('#mDeger').value) || 0);
      sayfacikKapat();
      if (!once && tamam(mh, mk)) tost(`✅ Hedef tamam! 🔥 ${zincir(mh)} gün`);
      break;
    }
    // ayarlar
    case 'bildirim': return bildirimDegistir();
    case 'takvim': return takvimDosyasi();
    case 'yedekle': return yedekIndir();
    case 'paylas': return yedekPaylas();
    case 'yukle': return yuklemeIste();
    case 'sifirla':
      if (!confirm('Tüm alışkanlıklar ve geçmiş silinsin mi? Önce yedek almanı öneririm. Geri alınamaz.')) return;
      S = bosDurum(); kaydet(); tost('Tüm veriler silindi'); break;
    default: return;
  }
  ciz();
});

document.querySelectorAll('.alt-menu button').forEach(b => b.addEventListener('click', () => {
  U.sayfa = b.dataset.sayfa; window.scrollTo(0, 0); ciz();
}));
$('#fab').addEventListener('click', () => formAc(null));

document.addEventListener('change', e => {
  if (e.target.id === 'saat') { S.ayar.saat = e.target.value || '21:00'; kaydet(); tost(`Hatırlatma ${S.ayar.saat}`); }
  if (e.target.id === 'iceAl' && e.target.files[0]) yedekYukle(e.target.files[0]);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#perde').hidden) sayfacikKapat();
  if (e.key === 'Enter' && !$('#perde').hidden) {
    const b = document.querySelector('[data-is="m-kaydet"], [data-is="f-kaydet"]');
    if (b) { e.preventDefault(); b.click(); }
  }
});

// ---------- Yedekleme ----------
function yedekDosyasi() {
  const json = JSON.stringify({ uygulama: 'zincir', tarih: new Date().toISOString(), ...S }, null, 1);
  return new File([json], `zincir-yedek-${anah(bugun())}.json`, { type: 'application/json' });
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
    try { await navigator.share({ files: [f], title: 'Zincir yedeği' }); yedekAlindi(); tost('Yedek gönderildi'); }
    catch (e) { if (e.name !== 'AbortError') tost('Paylaşılamadı, indiriliyor'); else return; indir(f); yedekAlindi(); }
  } else { indir(f); yedekAlindi(); tost('Paylaşım yok, dosya indirildi'); }
}
async function yedekYukle(dosya) {
  try {
    const v = JSON.parse(await dosya.text());
    if (!v || !Array.isArray(v.aliskanliklar) || typeof v.kayit !== 'object') throw new Error('biçim');
    const gun = Object.values(v.kayit).reduce((a, x) => a + Object.keys(x).length, 0);
    if (!confirm(`${v.aliskanliklar.length} alışkanlık ve ${gun} kayıt yüklenecek. Şu anki veriler bunlarla değişsin mi?`)) return;
    const ayar = { ...S.ayar };
    S = { ...bosDurum(), aliskanliklar: v.aliskanliklar, kayit: v.kayit, ayar: { ...ayar, ...(v.ayar || {}), bildirim: ayar.bildirim } };
    kaydet(); U.secili = null; tost('Yedek yüklendi'); ciz();
  } catch (e) { tost('Bu dosya Zincir yedeği değil'); }
}

// ---------- Hatırlatıcı ----------
async function bildirimDegistir() {
  if (!('Notification' in window)) return tost('Bu tarayıcı bildirim desteklemiyor');
  if (S.ayar.bildirim && Notification.permission === 'granted') { S.ayar.bildirim = false; kaydet(); ciz(); return; }
  const izin = await Notification.requestPermission();
  if (izin !== 'granted') { tost('Bildirim izni verilmedi'); ciz(); return; }
  S.ayar.bildirim = true; kaydet(); ciz();
  arkaPlanKaydi();
  bildirimGoster('Hatırlatıcı açık ⛓', `Her gün ${S.ayar.saat} sonrası eksik alışkanlık kalırsa haber vereceğim.`);
}
async function bildirimGoster(baslik, govde) {
  try {
    const r = await navigator.serviceWorker?.getRegistration();
    const sec = { body: govde, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'gunluk' };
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
  const yeni = saatiGelenler().filter(h => !b.ids.includes(h.id));
  if (!yeni.length) return;
  b.ids.push(...yeni.map(h => h.id)); kaydet();
  if (yeni.length === 1) bildirimGoster(`${yeni[0].emoji} ${yeni[0].ad} zamanı ⏰`, `Saat ${hSaat(yeni[0])}. Zinciri kırma! 🔥 ${zincir(yeni[0])} gün`);
  else bildirimGoster('Zinciri kırma! ⛓', `Zamanı gelenler: ${yeni.map(h => h.emoji + ' ' + h.ad).join(', ')}`);
}
// SW arka planda localStorage okuyamaz; ihtiyacı olan özeti önbelleğe yazıyoruz
function durumuSwyeYaz() {
  if (!('caches' in window)) return;
  const bk = anah(bugun());
  const d = {
    bildirim: S.ayar.bildirim, gun: bk, bildirilen: bildirilenler(),
    // Ertesi gün uygulama açılmasa da SW hepsini bekleyen sayabilsin diye tüm liste + bugün yapılanlar
    hepsi: aktifler().map(h => ({ id: h.id, ad: `${h.emoji} ${h.ad}`, saat: hSaat(h) })),
    yapilan: aktifler().filter(h => tamam(h, bk)).map(h => h.id),
  };
  caches.open('zincir-durum').then(c => c.put('durum', new Response(JSON.stringify(d)))).catch(() => {});
}
async function arkaPlanKaydi() {
  try {
    const r = await navigator.serviceWorker.ready;
    if ('periodicSync' in r) await r.periodicSync.register('gunluk-hatirlatma', { minInterval: 60 * 60 * 1000 });
  } catch (e) { /* desteklenmiyor: takvim yolu var */ }
}
// Her farklı saat için ayrı, her gün tekrarlayan takvim etkinliği
function takvimDosyasi() {
  const g = anah(bugun()).replace(/-/g, '');
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const gruplar = {};
  for (const h of aktifler()) (gruplar[hSaat(h)] = gruplar[hSaat(h)] || []).push(h);
  if (!Object.keys(gruplar).length) gruplar[S.ayar.saat] = [];
  const satir = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zincir//TR', 'CALSCALE:GREGORIAN'];
  for (const [saat, l] of Object.entries(gruplar).sort()) {
    const [ss, dd] = saat.split(':');
    const ad = l.length === 1 ? `${l[0].emoji} ${l[0].ad}` : l.length ? l.map(h => h.emoji).join('') + ' alışkanlıkların' : 'alışkanlıkların';
    satir.push('BEGIN:VEVENT', `UID:zincir-${saat.replace(':', '')}-${Date.now()}@zincir`, `DTSTAMP:${now}`,
      `DTSTART:${g}T${ss}${dd}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
      `SUMMARY:⛓ Zincir: ${ad}`, `DESCRIPTION:${l.map(h => h.ad).join(', ') || 'Bugünü işaretle'}. Zinciri kırma!`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Zinciri kırma!', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  satir.push('END:VCALENDAR');
  indir(new File([satir.join('\r\n')], 'zincir-hatirlatici.ics', { type: 'text/calendar' }));
  tost(`${Object.keys(gruplar).length} hatırlatıcı · dosyayı aç, takvime ekle`);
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
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    gunDegistiMi(); ciz(); hatirlatKontrol();
  }
});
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
setInterval(() => { if (gunDegistiMi() && $('#perde').hidden) ciz(); hatirlatKontrol(); }, 60 * 1000);
ciz();
hatirlatKontrol();
durumuSwyeYaz();
