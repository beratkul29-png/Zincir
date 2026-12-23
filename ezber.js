'use strict';
/* Ezber ve İzle bölümleri. ibadet.js'ten sonra, app.js'ten ÖNCE yüklenir (yalnızca tanım). */

// Hazır video listesi: { id: 'değişmeyen kimlik', ad: 'başlık', url: 'https://…' }. Açılışta kullanıcının listesine eklenir.
const HAZIR_LISTE = [];

const SURELER = [['Fâtiha', 7], ['Fîl', 5], ['Kureyş', 4], ['Mâûn', 7], ['Kevser', 3], ['Kâfirûn', 6], ['Nasr', 3], ['Tebbet', 5],
  ['İhlâs', 4], ['Felak', 5], ['Nâs', 6], ['Âyetel Kürsî', 1], ['Âmenerrasûlü', 2], ['Haşr sûresi son 3 âyet', 3], ['Asr', 3], ['Hümeze', 9],
  ['Tekâsür', 8], ['Kâria', 11], ['Âdiyât', 11], ['Zilzâl', 8], ['Beyyine', 8], ['Kadr', 5], ['Alak', 19], ['Tîn', 8],
  ['İnşirâh', 8], ['Duhâ', 11], ['Leyl', 21], ['Şems', 15], ['Beled', 20], ['Fecr', 30], ['Gâşiye', 26], ["A'lâ", 19],
  ['Târık', 17], ['Burûc', 22], ['İnşikâk', 25], ['Mutaffifîn', 36], ['İnfitâr', 19], ['Tekvîr', 29], ['Abese', 42], ['Nâziât', 46],
  ['Nebe', 40], ['Mülk', 30], ['Yâsîn', 83]];
const TEKRAR_ARA = [1, 3, 7, 16, 30, 60];      // biten ezber kaç gün sonra yeniden sorulur

const bosEzber = () => ({ liste: [], kayit: {} });
const bosIzle = () => ({ liste: [], silinen: [], gun: 4, saat: '20:00', normal: 1, ramazan: 1 });   // gun: 0 = Pazartesi
const ramazanMi = k => SEZONLAR.some(s => k >= s.ramazan && k < s.bayram);

// ---------- Ezber ----------
const ezberSay = k => S.ezber.kayit[k] || 0;
const ezberSirada = () => S.ezber.liste.find(e => !e.tamam);
const ezberBiten = () => S.ezber.liste.filter(e => e.tamam);
const tekrarlar = () => { const bk = anah(bugun()); return ezberBiten().filter(e => e.sonraki && e.sonraki <= bk); };
// k gününe n ayet işle; sıradaki ezber ilerler, bitince tekrar takvimine girer
function ezberIsle(k, n) {
  n = Math.round(n);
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
    if (!--S.ezber.kayit[k]) delete S.ezber.kayit[k];
    const s = ezberSirada(), e = s && s.yapilan ? s : ezberBiten().sort((a, b) => a.tamam.localeCompare(b.tamam)).pop();
    if (!e || !e.yapilan) continue;
    e.yapilan--; e.tamam = null; e.sonraki = null;
  }
}
function ezberBolumu() {
  const k = anah(bugun()), h = bagli('ezber'), e = ezberSirada(), tk = tekrarlar(), sb = sezonBilgi(bugun());
  let s = '';
  if (tk.length) s += `<div class="ib-kart"><div class="ib-bas"><b>🔁 Bugün tekrar et</b><span>${tk.length} ezber</span></div>${tk.map(x =>
    `<div class="tekrar-sat"><span>${kac(x.ad)}</span><button data-is="ez-tekrar" data-v="${x.id}" data-n="0">Unuttum</button><button class="ar" data-is="ez-tekrar" data-v="${x.id}" data-n="1">Okudum</button></div>`).join('')}</div>`;
  if (!h) s += `<div class="program-cagri"><b>Ezbere başla</b><p>Her gün birkaç âyet. Ramazan'da günlük hedefin kendiliğinden artar, biten ezberler unutulmasın diye tekrar edilir.</p>
    <button class="btn ana" data-is="bag-ekle" data-v="ezber">Ezber takibini başlat</button></div>`;
  else {
    const hd = hedefGun(h, k), n = ezberSay(k);
    s += `<div class="ib-kart"><div class="ib-bas"><b>🧠 ${e ? kac(e.ad) : 'Sıradaki ezber'}</b><span>bugün ${n} / ${hd} ${kac(h.birim)}${ramazanMi(k) ? ' · Ramazan' : ''}</span></div>`;
    if (e) s += `<div class="ayetler">${e.toplam <= 50 ? Array.from({ length: e.toplam }, (_, i) => `<i class="${i < e.yapilan ? 'd' : ''}">${i + 1}</i>`).join('')
      : `<div class="cubuk"><em style="width:${e.yapilan / e.toplam * 100}%"></em></div>`}</div>
      <div class="ib-alt"><span><b>${e.yapilan}</b> / ${e.toplam} ${kac(e.birim || 'âyet')}</span></div>
      <div class="butonlar"><button class="btn sil" data-is="ez-ekle" data-n="-1" ${n ? '' : 'disabled'} aria-label="Geri al">−1</button><button class="btn ana" data-is="ez-ekle" data-n="1">+1 ezberledim</button></div>`;
    else s += `<p class="not" style="margin:0">Listeye bir sûre ya da dua ekle, sırayla gidelim.</p>`;
    s += `</div><div class="ib-kart"><div class="ib-bas"><b>Günlük hedef</b></div>
      ${ayarSat('Normal günlerde', h.hedef, 'ez-hedef', 'hedef', 'günde ' + h.birim)}
      ${ayarSat("Ramazan'da", h.ramazan || h.hedef, 'ez-hedef', 'ramazan', !ramazanMi(k) && sb.icinde ? `${gunFarki(bugun(), coz(sb.s.ramazan))} gün sonra başlar` : 'günde ' + h.birim)}</div>`;
  }
  const kalan = S.ezber.liste.filter(x => !x.tamam), biten = ezberBiten();
  s += `<h2>Ezber listem</h2>`;
  if (kalan.length) s += `<div class="grup">${kalan.map((x, i) => `<div class="oge"><div class="m">${kac(x.ad)}<small>${x.yapilan} / ${x.toplam} ${kac(x.birim || 'âyet')}${i === 0 ? ' · şimdi bu' : ''}</small></div>
    ${i ? `<button class="sira" data-is="ez-one" data-v="${x.id}" aria-label="Öne al">↑</button>` : ''}<button class="sira" data-is="ez-sil" data-v="${x.id}" aria-label="Sil">✕</button></div>`).join('')}</div>`;
  s += `<button class="btn ince" data-is="ez-yeni">+ Ezber ekle</button>`;
  if (biten.length) s += `<h2>Ezberlediklerim · ${biten.length}</h2><div class="grup">${biten.map(x => `<div class="oge"><div class="m">✓ ${kac(x.ad)}<small>${kisaTarih(coz(x.tamam))} · ${x.sonraki ? 'sıradaki tekrar ' + kisaTarih(coz(x.sonraki)) : 'yerleşti'}</small></div>
    <button class="sira" data-is="ez-sil" data-v="${x.id}" aria-label="Sil">✕</button></div>`).join('')}</div>`;
  return s;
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
  if (v) s += `<div class="ib-kart izle-kart"><div class="ib-bas"><b>${yap >= pay ? '✓ Bu hafta tamam' : '🎬 Bu haftanın videosu'}</b><span>${yap} / ${pay} izlendi</span></div>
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
    case 'ez-hedef': { const h = bagli('ezber'), r = h.ramazan || h.hedef; v === 'hedef' ? hedefDegis(h, Math.max(1, h.hedef + n), r) : hedefDegis(h, h.hedef, Math.max(1, r + n)); kaydet(); return true; }
    case 'ez-tekrar': {
      const e = bulE();
      e.asama = n ? e.asama + 1 : 0;
      e.sonraki = e.asama < TEKRAR_ARA.length ? anah(gunEkle(bugun(), TEKRAR_ARA[e.asama])) : null;
      tost(e.sonraki ? `Sıradaki tekrar ${kisaTarih(coz(e.sonraki))}` : `${e.ad} iyice yerleşti`); kaydet(); titret(); return true;
    }
    case 'ez-one': { const e = bulE(); S.ezber.liste = [e, ...S.ezber.liste.filter(x => x !== e)]; kaydet(); return true; }
    case 'ez-sil': if (!confirm('Bu ezber listeden silinsin mi?')) return false; S.ezber.liste = S.ezber.liste.filter(e => e.id !== v); kaydet(); return true;
    case 'ez-yeni': ezberEkleAc(); return false;
    case 'ez-sec': if (!ezSec.delete(v)) ezSec.add(v); el.classList.toggle('aktif'); return false;
    case 'ez-kaydet': {
      const ad = $('#ezAd').value.trim(), l = [...ezSec].map(i => SURELER[i]).map(([a, t]) => ({ ad: a, toplam: t }));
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
