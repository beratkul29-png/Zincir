'use strict';
/* Ramazan modu: oruç zinciri (üç aylarda haftada 2, Ramazan'da her gün, sonrasında haftada 1), namaz ve zikir; Ramazan'da günlük liste.
   ibadet.js'ten sonra, app.js'ten ÖNCE yüklenir (yalnızca tanım). */

const RAM_LISTE = [['sahur', '🌄', 'Sahura kalktım'], ['oruc', '🌙', 'Orucumu tuttum'], ['namaz', '🕌', '5 vakit namaz'], ['cuz', '📖', ''],
  ['teravih', '🌃', 'Teravih kıldım'], ['sadaka', '🤲', 'Sadaka ya da bir iyilik'], ['dua', '🍽️', 'İftarda dua ettim']];
const RAM_GECE = ['gece', '✨', 'Gece namazı ve dua (son 10 gün)'];

// ---------- Oruç zinciri ----------
const orucSonuc = k => S.ibadet.oruc[k] ? 'd' : S.ibadet.mazeret[k] || molaMi(k) ? 'mz' : '';
const orucIlk = () => Object.keys(S.ibadet.oruc).sort()[0] || null;
// Bir haftanın Ramazan dışı günleri: { yap, hedef, son: haftanın sayılan son günü }
// Üç aylarda haftada 2, diğer zamanlarda 1. Bayram ve Ramazan'a denk gelen günler ile mazeret hedefi azaltır.
function orucHafta(bas) {
  let bos = 0, mz = 0, yap = 0, tam = 1, son = null;
  for (let i = 0; i < 7; i++) {
    const d = gunEkle(bas, i), k = anah(d);
    if (ramazanMi(k) || ORUCSUZ.includes(k)) continue;
    bos++; son = k;
    const s = orucSonuc(k); if (s === 'd') yap++; else if (s) mz++;
    if (sezonBilgi(d).icinde) tam = 2;
  }
  return { yap, tam, son, hedef: Math.max(0, (bos === 7 ? tam : Math.floor(tam * bos / 7)) - mz) };
}
// Zincir tutulan oruçları sayar; biten hafta hedefin altındaysa ya da Ramazan'da bir gün boş geçtiyse kırılır
function orucHesap() {
  const ilk = orucIlk(), bk = anah(bugun()); let n = 0, en = 0;
  if (ilk) for (let bas = haftaBasi(coz(ilk)), ilkHafta = true; anah(bas) <= bk; bas = gunEkle(bas, 7), ilkHafta = false) {
    const h = orucHafta(bas);
    for (let i = 0; i < 7; i++) {
      const k = anah(gunEkle(bas, i));
      if (k <= bk && ramazanMi(k)) { const s = orucSonuc(k); if (s === 'd') n++; else if (!s && k < bk && k > ilk) n = 0; }
      if (k === h.son) { if (k < bk && h.yap < h.hedef && !ilkHafta) n = 0; else n += h.yap; }
      en = Math.max(en, n);
    }
  }
  return { n, en };
}
const orucZincir = () => orucHesap().n, orucEnUzun = () => orucHesap().en;
// Oruç için önerilen gün: Ramazan'da her gün; haftada 2 iken pazartesi ve perşembe, haftada 1 iken perşembe (hafta hedefi tutana kadar)
function orucGunu(k) {
  if (ORUCSUZ.includes(k)) return false;
  if (ramazanMi(k)) return true;
  const g = coz(k).getDay(); if (g !== 1 && g !== 4) return false;
  const h = orucHafta(haftaBasi(coz(k)));
  return (h.tam === 2 || g === 4) && h.hedef > 0 && (h.yap < h.hedef || !!S.ibadet.oruc[k]);
}
// Koşulu sağlayan art arda gün sayısı (bugün henüz olmadıysa dünden sayar)
function ardisik(kosul) {
  let n = 0;
  for (let i = 0; i < 1500; i++) {
    const k = anah(gunEkle(bugun(), -i));
    if (kosul(k)) n++; else if (i && !molaMi(k)) break;
  }
  return n;
}
const sonrakiOruc = () => { for (let i = 1; i < 12; i++) { const k = anah(gunEkle(bugun(), i)); if (orucGunu(k)) return k; } return null; };
const gunAdi = k => GUN_UZUN[coz(k).getDay()];
const orucAdi = k => ramazanMi(k) ? `${sezonBilgi(coz(k)).ayGun}. gün orucu` : `${gunAdi(k)} orucu`;

// Ramazan'a kadar pazartesi ve perşembeler ayrı renkte
const ppRenk = () => { const sb = sezonBilgi(bugun()); return sb.icinde && sb.ay !== 'ramazan'; };
function orucHucre(k) {
  const bk = anah(bugun()), s = orucSonuc(k), d = coz(k), pp = ppRenk() && !ramazanMi(k) && [1, 4].includes(d.getDay());
  return `<button class="${s} ${pp ? 'pp' : ''} ${k === bk ? 'bg' : ''}" data-is="oruc-ac" data-k="${k}" ${k > bk || ORUCSUZ.includes(k) ? 'disabled' : ''} aria-label="${uzunTarih(d)}${s === 'd' ? ', oruçlu' : ''}">${s === 'd' ? '✓' : s === 'mz' ? '–' : d.getDate()}</button>`;
}
// Son üç hafta ve gelecek hafta: günler ve haftanın hedefi
function orucTablosu() {
  const hb = haftaBasi(bugun()), bk = anah(bugun());
  return `<div class="oruclar"><div class="ob">${GUNLER.map((g, i) => `<span class="${ppRenk() && (i === 0 || i === 3) ? 'pp' : ''}">${g}</span>`).join('')}<span></span></div>${[2, 1, 0, -1].map(w => {
    const bas = gunEkle(hb, -7 * w), h = orucHafta(bas), ok2 = h.yap >= h.hedef;
    return `<div>${Array.from({ length: 7 }, (_, i) => orucHucre(anah(gunEkle(bas, i)))).join('')}<b class="${ok2 && h.yap ? 'tm' : ''}">${h.yap}/${Math.max(h.hedef, h.yap && !h.hedef ? h.yap : h.hedef)}</b></div>`;
  }).join('')}</div>${ppRenk() ? '<p class="pp-not"><i></i>Pazartesi ve perşembe orucu günleri</p>' : ''}`;
}
function orucAc(k) {
  const v = S.ibadet.oruc[k], mz = S.ibadet.mazeret[k];
  const dg = (n, ad, sec) => `<button class="btn ${sec ? 'ana' : ''}" data-is="oruc-yaz" data-k="${k}" data-v="${n}">${ad}</button>`;
  sayfacikAc(`<h3>🌙 ${uzunTarih(coz(k))}</h3><div class="dikey">
    ${ramazanMi(k) ? dg('r', 'Orucumu tuttum', v === 'r') : dg('n', 'Tuttum (nafile)', v === 'n') + dg('k', 'Tuttum (kaza orucu olarak)', v === 'k')}
    ${dg('m', 'Mazeretim vardı', mz && !v)}${v || mz ? dg('', 'İşareti kaldır', false) : ''}</div>
    <p class="not">Mazeret (hastalık, yolculuk vb.) zinciri kırmaz, oruç sayısına da eklenmez.</p>`);
}
function orucYaz(k, v) {
  delete S.ibadet.oruc[k]; delete S.ibadet.mazeret[k];
  if (v === 'm') S.ibadet.mazeret[k] = 1; else if (v) S.ibadet.oruc[k] = v;
  kaydet();
}

// ---------- Ramazan günlük listesi ----------
const ramListe = gun => gun > 20 ? [...RAM_LISTE, RAM_GECE] : RAM_LISTE;
const ramTamam = (k, id) => id === 'oruc' ? !!S.ibadet.oruc[k] : id === 'namaz' ? namazSay(k) === 5 : !!(S.ibadet.gunluk[k] || {})[id];
function ramYuzde(k) { const l = ramListe(sezonBilgi(coz(k)).ayGun); return Math.round(l.filter(([id]) => ramTamam(k, id)).length / l.length * 100); }
function ramListeKarti(k, s) {
  const gun = gunFarki(coz(s.ramazan), coz(k)) + 1, top = gunFarki(coz(s.ramazan), coz(s.bayram)), l = ramListe(gun);
  const cuz = gun === top && top < 30 ? `${top}. ve 30. cüzleri okudum` : `${gun}. cüzü okudum`;
  return `<div class="ib-kart" data-ad="liste" data-acik><div class="ib-bas"><b>${k === anah(bugun()) ? 'Bugünün listesi' : `${gun} Ramazan`}</b><span>%${ramYuzde(k)}</span></div>
    ${l.map(([id, e, ad]) => `<button class="ram-sat ${ramTamam(k, id) ? 'd' : ''}" data-is="ram-tik" data-k="${k}" data-v="${id}"><i>✓</i><span>${e} ${id === 'cuz' ? cuz : ad}</span>${id === 'namaz' ? `<small>${namazSay(k)}/5</small>` : ''}</button>`).join('')}</div>`;
}
function ramHarita(s) {
  const bk = anah(bugun()), n = gunFarki(coz(s.ramazan), coz(s.bayram)), sec = U.ramGun || bk;
  return `<div class="ib-kart"><div class="ib-bas"><b>Ramazan'ın günleri</b><span>${orucSay(s.ramazan, anah(gunEkle(coz(s.bayram), -1)), 'r')} / ${n} oruç</span></div><div class="harita" style="margin:0"><div style="margin:0">${Array.from({ length: n }, (_, i) => {
    const k = anah(gunEkle(coz(s.ramazan), i));
    if (k > bk) return `<i class="gel">${i + 1}</i>`;
    const o = ramYuzde(k);
    return `<i class="${k === sec ? 'bg' : ''} ${S.ibadet.oruc[k] ? 'or' : ''} ${o >= 60 ? 'koy' : ''}" style="--o:${o}" data-is="ram-gun" data-k="${k}">${i + 1}</i>`;
  }).join('')}</div></div><p class="not">Güne dokun, listesini doldur. Noktalı günler oruçlu.</p></div>`;
}

// ---------- Sekme ----------
function ramazanBolumu() {
  const bg = bugun(), bk = anah(bg), sb = sezonBilgi(bg), ram = ramazanMi(bk), s = sb.icinde ? sb.s : sb.sonraki;
  const zn = orucZincir(), kutu = (e, v, a) => `<div class="kutu"><div class="e">${e}</div><div class="s">${v}<small>${a}</small></div></div>`;
  let h = `<div class="uclu">${kutu('🌙 Oruç zinciri', zn, 'oruç')}${kutu('🕌 5 vakit', ardisik(k => namazSay(k) === 5), 'gün')}${kutu('📿 Zikir', ardisik(k => zikirSay(k) > 0), 'gün')}</div>`;
  if (ram) {
    const k = U.ramGun && ramazanMi(U.ramGun) && U.ramGun <= bk ? U.ramGun : bk;
    h += ramListeKarti(k, s);
    h += `<div class="ib-kart"><div class="ib-bas"><b>🕌 Namaz takibi</b><span>${k === bk ? 'bugün' : kisaTarih(coz(k))} ${namazSay(k)}/5</span></div>${vakitDugmeleri(k)}</div>`;
    return h + ramHarita(s) + zikirKarti(bk) + orucHatirlatKarti(sb);
  }
  // Oruç zinciri
  const hf = orucHafta(haftaBasi(bg)), bugunOruc = orucGunu(bk), snr = sonrakiOruc(), so = orucSonuc(bk);
  h += `<div class="ib-kart"><div class="ib-bas"><b>🔥 Oruç zinciri</b><span>bu hafta ${hf.yap}/${hf.hedef}</span></div>
    <p class="oruc-kural">${sb.icinde ? "Ramazan'a kadar <b>haftada 2</b>, Ramazan'da <b>her gün</b>, sonra <b>haftada 1</b>." : '<b>Haftada 1</b> oruç. Üç aylar gelince kendiliğinden haftada 2 olur.'}</p>`;
  if (bugunOruc) h += `<button class="btn ${so === 'd' ? '' : 'ana'} tam" data-is="oruc-ac" data-k="${bk}">${so === 'd' ? '✓ Bugün oruçlusun' : so === 'mz' ? 'Bugün mazeretlisin' : `Bugün ${orucAdi(bk).toLocaleLowerCase('tr')} · işaretle`}</button>`;
  else if (hf.yap >= hf.hedef && hf.yap) h += `<p class="siradaki">✓ Bu haftanın orucu tamam.</p>`;
  else if (snr) h += `<p class="siradaki">Önerilen gün: <b>${orucAdi(snr)}</b>, ${gunFarki(bg, coz(snr)) === 1 ? 'yarın' : gunFarki(bg, coz(snr)) + ' gün sonra'} (${kisaTarih(coz(snr))})</p>`;
  h += orucTablosu() + `<p class="not">Hangi gün tuttuğun fark etmez, hafta içinde sayı tamamlansın yeter. En uzun ${orucEnUzun()}, toplam ${orucSay('0', '9999')} oruç. Geçmiş günlere dokunup işaretleyebilirsin.</p></div>`;
  h += `<div class="ib-kart"><div class="ib-bas"><b>🕌 Namaz takibi</b><span>bugün ${namazSay(bk)}/5 vakit</span></div>${vakitDugmeleri(bk)}
    <div class="yedi">${Array.from({ length: 7 }, (_, i) => { const k = anah(gunEkle(bg, i - 6)), n = namazSay(k); return `<div><i style="--o:${n * 20}">${n}</i><small>${GUNLER[(coz(k).getDay() + 6) % 7]}</small></div>`; }).join('')}</div></div>`;
  h += zikirKarti(bk) + orucHatirlatKarti(sb);
  return h;
}

// ---------- Hatırlatma: oruç gününden önceki akşam ----------
function orucOzet() {
  if (S.ibadet.orucHat === false) return null;
  const m = {};
  for (let i = 0; i < 10; i++) {
    const k = anah(gunEkle(bugun(), i)), y = anah(gunEkle(bugun(), i + 1));
    if (orucGunu(y)) m[k] = ramazanMi(y) ? (ramazanMi(k) ? null : 'Yarın Ramazan başlıyor, bu gece ilk sahur.') : `Yarın ${orucAdi(y).toLocaleLowerCase('tr')}. Niyet et, sahura kalk.`;
    if (!m[k]) delete m[k];
  }
  return { saat: S.ibadet.orucSaat, mesaj: m };
}
function orucHatirlat(b) {
  const o = orucOzet(), m = o && o.mesaj[anah(bugun())];
  if (!m || simdiSaat() < o.saat || b.ids.includes('oruc')) return;
  b.ids.push('oruc'); kaydet();
  bildirimGoster('🌙 Yarın oruç var', m, 'oruc', 'ramazan');
}
function orucHatirlatKarti(sb) {
  const acik = S.ibadet.orucHat !== false, bitti = ramazanMi(anah(bugun()));
  if (bitti) return '';
  return `<div class="ib-kart"><div class="ib-bas"><b>Oruç hatırlatması</b><span>bir önceki akşam</span></div>
    <button class="ayar-sat" style="width:100%;text-align:left" data-is="oruc-hat"><span>Akşamdan hatırlat<small>${S.ayar.bildirim ? 'Bildirim açık' : "Bildirimler kapalı, Ayarlar'dan aç"}</small></span><i class="anahtar ${acik ? 'acik' : ''}"></i></button>
    <label class="ayar-sat"><span>Saat</span><input type="time" id="orSaat" value="${S.ibadet.orucSaat}"></label>
    <button class="btn ince" data-is="oruc-ics">📅 Telefon takvimime ekle</button>
    <p class="not">Uygulama kapalıyken bile haber verir${sb.icinde ? "; Ramazan'a kadar her pazar ve çarşamba akşamı" : ', her çarşamba akşamı'}.</p></div>`;
}
function orucTakvim() {
  const sb = sezonBilgi(bugun()), son = sb.icinde ? gunEkle(coz(sb.s.ramazan), -2) : gunEkle(bugun(), 120);
  let d = bugun(); while (!(sb.icinde ? [0, 3] : [3]).includes(d.getDay())) d = gunEkle(d, 1);
  const c = x => anah(x).replace(/-/g, ''), t = S.ibadet.orucSaat.replace(':', '') + '00', now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const sat = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gelisim//TR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:oruc-hatirlatma@gelisim', `DTSTAMP:${now}`,
    `DTSTART:${c(d)}T${t}`, 'DURATION:PT15M', `RRULE:FREQ=WEEKLY;BYDAY=${sb.icinde ? 'SU,WE' : 'WE'};UNTIL=${c(son)}T235959`, 'SUMMARY:🌙 Yarın oruç var', 'DESCRIPTION:Bu haftanın orucu. Niyet et\\, sahura kalk.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Yarın oruç var', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  indir(new File([sat.join('\r\n')], 'oruc-hatirlatma.ics', { type: 'text/calendar' }));
  tost('Dosyayı aç, takvime ekle');
}
// Bugün sayfasındaki hatırlatma
function orucUyarisi() {
  const bk = anah(bugun()), y = anah(gunEkle(bugun(), 1)), sb = sezonBilgi(bugun());
  if (!sb.icinde && !orucZincir()) return '';
  if (ramazanMi(bk)) return `<div class="uyari">🌙 <span><b>${sb.ayGun} Ramazan</b> · günün listesi %${ramYuzde(bk)}</span><button data-is="git-ib" data-v="ramazan">Aç</button></div>`;
  if (orucGunu(bk) && !orucSonuc(bk)) return `<div class="uyari">🌙 <span><b>Bugün ${orucAdi(bk).toLocaleLowerCase('tr')}</b> · zincir ${orucZincir()}</span><button data-is="oruc-ac" data-k="${bk}">İşaretle</button></div>`;
  if (orucGunu(y)) return `<div class="uyari">🌙 <span><b>Yarın ${ramazanMi(y) ? 'Ramazan başlıyor' : orucAdi(y).toLocaleLowerCase('tr')}</b>, sahura niyet et.</span></div>`;
  return '';
}

function ramazanTikla(is, el) {
  const v = el.dataset.v, k = el.dataset.k;
  switch (is) {
    case 'oruc-ac': orucAc(k); return false;
    case 'oruc-yaz': orucYaz(k, v); titret(); sayfacikKapat(); if (v && v !== 'm') tost(`🌙 Allah kabul etsin · zincir ${orucZincir()}`); return true;
    case 'oruc-hat': S.ibadet.orucHat = S.ibadet.orucHat === false; kaydet(); return true;
    case 'oruc-ics': orucTakvim(); return false;
    case 'ram-gun': U.ramGun = k; return true;
    case 'ram-tik': {
      if (v === 'namaz') { tost('Vakitleri aşağıdan işaretle'); return false; }
      if (v === 'oruc') orucYaz(k, S.ibadet.oruc[k] ? '' : 'r');
      else {
        const g = S.ibadet.gunluk[k] = S.ibadet.gunluk[k] || {};
        if (g[v]) delete g[v]; else g[v] = 1;
        if (!Object.keys(g).length) delete S.ibadet.gunluk[k];
        kaydet();
      }
      titret(); if (ramYuzde(k) === 100) tost('🌙 Günün listesi tamam, Allah kabul etsin');
      return true;
    }
  }
  return undefined;
}
