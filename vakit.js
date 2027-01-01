'use strict';
/* Namaz vakitleri: internetsiz, telefonda hesaplanır. app.js'ten ÖNCE yüklenir (yalnızca tanım).
   Açılar ve temkin Diyanet'inki; güneşin yeri, Diyanet gibi, günde bir kez (00:00 UTC) alınır.
   2027'nin tamamında 81 ilin Diyanet tablosuyla karşılaştırıldı: fark en çok 1 dk, vakitlerin %95'i dakikası dakikasına aynı. */
const ILLER = [
  ['Adana', 36.984, 35.312], ['Adıyaman', 37.75, 38.25], ['Afyonkarahisar', 38.719, 30.531], ['Ağrı', 39.719, 43.031], ['Aksaray', 38.344, 34.016], ['Amasya', 40.672, 35.812],
  ['Ankara', 39.953, 32.859], ['Antalya', 36.875, 30.672], ['Ardahan', 41.125, 42.703], ['Artvin', 41.203, 41.812], ['Aydın', 37.875, 27.844], ['Balıkesir', 39.641, 27.875],
  ['Bartın', 41.625, 32.328], ['Batman', 37.875, 41.109], ['Bayburt', 40.266, 40.203], ['Bilecik', 40.125, 29.969], ['Bingöl', 38.922, 40.484], ['Bitlis', 38.406, 42.109],
  ['Bolu', 40.734, 31.578], ['Burdur', 37.688, 30.281], ['Bursa', 40.188, 29.047], ['Çanakkale', 40.172, 26.391], ['Çankırı', 40.578, 33.625], ['Çorum', 40.578, 34.938],
  ['Denizli', 37.766, 29.078], ['Diyarbakır', 37.891, 40.203], ['Düzce', 40.859, 31.156], ['Edirne', 41.656, 26.547], ['Elazığ', 38.672, 39.219], ['Erzincan', 39.719, 39.469],
  ['Erzurum', 39.906, 41.266], ['Eskişehir', 39.734, 30.5], ['Gaziantep', 37.062, 37.375], ['Giresun', 40.922, 38.391], ['Gümüşhane', 40.469, 39.453], ['Hakkari', 37.562, 43.734],
  ['Hatay', 36.156, 36.141], ['Iğdır', 39.906, 44.047], ['Isparta', 37.734, 30.547], ['İstanbul', 41, 28.953], ['İzmir', 38.422, 27.141], ['Kahramanmaraş', 37.578, 36.922],
  ['Karabük', 41.172, 32.609], ['Karaman', 37.188, 33.203], ['Kars', 40.594, 43.078], ['Kastamonu', 41.359, 33.766], ['Kayseri', 38.719, 35.469], ['Kırıkkale', 39.844, 33.484],
  ['Kırklareli', 41.75, 27.188], ['Kırşehir', 39.156, 34.156], ['Kilis', 36.719, 37.109], ['Kocaeli', 40.797, 29.922], ['Konya', 37.875, 32.469], ['Kütahya', 39.406, 29.953],
  ['Malatya', 38.312, 38.312], ['Manisa', 38.609, 27.453], ['Mardin', 37.297, 40.719], ['Mersin', 36.781, 34.625], ['Muğla', 37.219, 28.359], ['Muş', 38.719, 41.469],
  ['Nevşehir', 38.625, 34.703], ['Niğde', 38.016, 34.672], ['Ordu', 40.953, 37.891], ['Osmaniye', 37.062, 36.234], ['Rize', 41.031, 40.5], ['Sakarya', 40.797, 30.422],
  ['Samsun', 41.266, 36.312], ['Siirt', 37.969, 41.938], ['Sinop', 42.062, 35.141], ['Sivas', 39.734, 37], ['Şanlıurfa', 37.172, 38.781], ['Şırnak', 37.469, 42.453],
  ['Tekirdağ', 40.984, 27.5], ['Tokat', 40.344, 36.531], ['Trabzon', 40.984, 39.688], ['Tunceli', 39.062, 39.516], ['Uşak', 38.719, 29.406], ['Van', 38.453, 43.375],
  ['Yalova', 40.688, 29.25], ['Yozgat', 39.797, 34.797], ['Zonguldak', 41.438, 31.766]];
const VKT_AD = ['İmsak', 'Güneş', 'Öğle', 'İkindi', 'Akşam', 'Yatsı'];
const VKT_KALA = ['İmsaka', 'Güneşin doğuşuna', 'Öğleye', 'İkindiye', 'Akşama', 'Yatsıya'];
const vktIl = () => ILLER.find(x => x[0] === S.ayar.sehir);
// k günü (YYYY-MM-DD) için altı vakit, Türkiye saatiyle gece yarısından dakika
function vakitler(k, [, enlem, boylam]) {
  const r = Math.PI / 180, { sin, cos, tan, asin, acos, atan, abs } = Math;
  const t = (Date.parse(k + 'T00:00:00Z') / 864e5 + 2440587.5 - 2451545) / 36525;
  const l = (280.46646 + t * (36000.76983 + t * .0003032)) % 360, m = r * (357.52911 + t * (35999.05029 - .0001537 * t)), e = .016708634 - t * .000042037;
  const c = sin(m) * (1.914602 - t * .004817) + sin(2 * m) * (.019993 - .000101 * t) + sin(3 * m) * .000289, o = r * (125.04 - 1934.136 * t);
  const ep = r * (23.439291 - .0130042 * t + .00256 * cos(o)), d = asin(sin(ep) * sin(r * (l + c - .00569 - .00478 * sin(o)))), y = tan(ep / 2) ** 2, L = r * l, f = r * enlem;
  const ogle = 900 - 4 * boylam - 4 / r * (y * sin(2 * L) - 2 * e * sin(m) + 4 * e * y * sin(m) * cos(2 * L) - .5 * y * y * sin(4 * L) - 1.25 * e * e * sin(2 * m));
  const aci = h => 4 / r * acos((sin(h) - sin(f) * sin(d)) / (cos(f) * cos(d)));
  return [ogle - aci(-18 * r), ogle - aci(-.833 * r) - 7, ogle + 5, ogle + aci(atan(1 / (1 + tan(abs(f - d))))) + 4, ogle + aci(-.833 * r) + 7, ogle + aci(-17 * r)].map(Math.round);
}
const vktSaat = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
const vktSure = n => [n >= 60 ? Math.floor(n / 60) + ' saat' : '', n % 60 ? n % 60 + ' dk' : ''].filter(Boolean).join(' ');
// Şimdi ve sıradaki vakit, telefonun saat dilimi ne olursa olsun Türkiye saatiyle
function vktSimdi(il) {
  const s = new Date(Date.now() + 108e5), k = s.toISOString().slice(0, 10), dk = s.getUTCHours() * 60 + s.getUTCMinutes(), l = vakitler(k, il);
  let i = l.findIndex(x => x > dk), v = l[i], gun = k;
  if (i < 0) { i = 0; gun = new Date(s.getTime() + 864e5).toISOString().slice(0, 10); v = vakitler(gun, il)[0]; }
  return { k, l, i, v, yarin: gun !== k, kala: v - dk + (gun !== k ? 1440 : 0), ad: ramazanMi(gun) && i === 4 ? 'İftara' : ramazanMi(gun) && i === 0 ? 'Sahurun bitişine' : VKT_KALA[i] };
}
function vakitSatiri() {
  const il = vktIl(), sb = sezonBilgi(bugun()), ay = sb.icinde ? `${sb.ayGun} ${sb.ayAd}` : '';
  if (!il) return `<button class="vkt" data-is="vkt-sehir"><div>Namaz vakitleri<small>Şehrini seç, sıradaki vakit burada görünsün</small></div><span>${ay} ›</span></button>`;
  const v = vktSimdi(il);
  return `<button class="vkt" data-is="vkt-ac"><div>${v.ad} ${vktSure(v.kala)}<small>${vktSaat(v.v)} · ${il[0]}</small></div><span>${ay} ›</span></button>`;
}
function vakitAc() {
  const il = vktIl(), v = vktSimdi(il);
  sayfacikAc(`<h3>${il[0]} namaz vakitleri</h3><p class="not" style="margin:-8px 0 8px">${uzunTarih(coz(v.k))}</p>
    ${v.l.map((x, i) => `<div class="vkt-sat ${!v.yarin && i === v.i ? 'sec' : ''}"><span>${VKT_AD[i]}</span>${!v.yarin && i === v.i ? `<small>${vktSure(v.kala)} kaldı</small>` : ''}<b>${vktSaat(x)}</b></div>`).join('')}
    <p class="not">İnternetsiz hesaplanır. Diyanet takvimiyle arasında en çok 1 dakika fark olabilir.</p>
    <div class="butonlar"><button class="btn" data-is="vkt-sehir">Şehri değiştir</button><button class="btn ana" data-is="kapat">Kapat</button></div>`);
}
const vktListe = ara => ILLER.filter(x => x[0].toLocaleLowerCase('tr').startsWith(ara.trim().toLocaleLowerCase('tr'))).map(x => `<button class="cip ${x[0] === S.ayar.sehir ? 'aktif' : ''}" data-is="vkt-sec" data-v="${x[0]}">${x[0]}</button>`).join('') || '<p class="not">Bu adla başlayan il yok.</p>';
function vakitSehirAc() {
  sayfacikAc(`<h3>Şehrini seç</h3><div class="alan"><input type="text" id="vktAra" placeholder="İl ara" autocomplete="off" maxlength="20"></div><div class="vkt-iller" id="vktIller">${vktListe('')}</div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button></div>`);
  $('#vktAra').oninput = e => { $('#vktIller').innerHTML = vktListe(e.target.value); };
}
function vakitTikla(is, el) {
  switch (is) {
    case 'vkt-ac': vakitAc(); return false;
    case 'vkt-sehir': vakitSehirAc(); return false;
    case 'vkt-sec': S.ayar.sehir = el.dataset.v; kaydet(); sayfacikKapat(); tost(`${el.dataset.v} için vakitler hazır`); return true;
  }
  return undefined;
}
// Kalan süre sayfa açıkken de ilerlesin
setInterval(() => { const e = document.querySelector('#sayfa .vkt'); if (e && !document.hidden) { const y = vakitSatiri(); if (e.outerHTML !== y) e.outerHTML = y; } }, 15000);
