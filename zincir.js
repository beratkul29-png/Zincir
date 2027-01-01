'use strict';
/* Zincir sekmesi: sade liste (son 5 gün) ve alışkanlık ayrıntısı. app.js'ten ÖNCE yüklenir (yalnızca tanım). */

const LISTE_GUN = 5;

// ---------- Puan: her günün etkisi zamanla azalır, tek bir boş gün emeği silmez ----------
// Map(gün → 0..1), ilk kayıttan bugüne
function puanSerisi(h) {
  const seri = new Map(), ilk = ilkKayit(h), bk = anah(bugun());
  if (!ilk) return seri;
  const sik = haftalik(h) ? Number(h.haftada) / 7 : 1, m = Math.pow(.5, Math.sqrt(sik) / 13);
  let p = 0;
  for (let d = coz(ilk), k = ilk; k <= bk; d = gunEkle(d, 1), k = anah(d)) {
    const t = tamam(h, k);
    if (t || !(k === bk || molaMi(k))) {         // bitmemiş bugün ve mola puanı düşürmez
      let v;
      if (haftalik(h)) { let n = 0; for (let i = 0; i < 7; i++) if (tamam(h, anah(gunEkle(d, -i)))) n++; v = Math.min(1, n / Number(h.haftada)); }
      else v = Math.min(1, deger(h, k) / hedefGun(h, k));
      p = p * m + v * (1 - m);
    }
    seri.set(k, p);
  }
  return seri;
}
const puanSon = seri => [...seri.values()].pop() || 0;

// Bütün zincirler: [{bas, bit, n}]
function zincirListesi(h) {
  const ilk = ilkKayit(h), l = [], bg = bugun();
  if (!ilk) return l;
  let su = null;
  const hf = haftalik(h), adim = hf ? 7 : 1;
  for (let d = hf ? haftaBasi(coz(ilk)) : coz(ilk); d <= bg; d = gunEkle(d, adim)) {
    const s = hf ? { ok: 'd', kirik: 'x' }[haftaSonucu(h, d).durum] : durum(h, d);
    if (s === 'd') { if (!su) l.push(su = { bas: d, n: 0 }); su.n++; su.bit = hf ? new Date(Math.min(gunEkle(d, 6), bg)) : d; }
    else if (s === 'x') su = null;
  }
  return l;
}

const halka = (p, ek = '') => `<i class="z-halka ${ek}" style="--p:${Math.round(p * 100)}"></i>`;
// Dolu kutunun üstünde okunur yazı rengi
function ustYazi(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  return (n >> 16) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114 > 140 ? '#15171d' : '#fff';
}

// ---------- Sekme ----------
function zincirSayfasi() {
  const h = U.zDetay && aktifler().find(x => x.id === U.secili);
  return h ? zincirDetay(h) : zincirListe();
}
function zincirListe() {
  const l = aktifler(), oruc = orucIlk(), tum = rozetListesi();
  if (!l.length && !oruc) return ilkAliskanlik();
  const gor = l.length ? anaGorunum() : 'hafta';
  return `<div class="mini-seg z-gor">${[['liste', 'Liste'], ['hafta', 'Hafta'], ['ay', 'Ay'], ['yil', 'Yıl']].map(([v, e]) => `<button class="${gor === v ? 'aktif' : ''}" data-is="gorunum" data-v="${v}">${e}</button>`).join('')}</div>`
    + (gor === 'hafta' ? zincirHafta(l, oruc) : aliskanlikKartlari(gor))
    + `<button class="yeni-sat" data-is="yeni-al">+ Yeni alışkanlık</button><button class="z-rozet" data-is="rozetler">Rozetlerim <span>${tum.filter(r => r.ok).length} / ${tum.length} ›</span></button>`;
}
function zincirHafta(l, oruc) {
  const gunler = Array.from({ length: LISTE_GUN }, (_, i) => gunEkle(bugun(), -i));
  const sat = l.map(h => {
    const ilk = ilkKayit(h);
    return `<div class="z-sat" style="--c:${h.renk}"><button class="z-ad" data-is="z-ac" data-id="${h.id}">${halka(puanSon(puanSerisi(h)))}<span>${kac(h.ad)}</span></button>${gunler.map(d => {
      const k = anah(d), st = durum(h, d), v = deger(h, k);
      const ic = h.tur === 'miktar' && v ? `<b>${v >= 10000 ? Math.round(v / 1000) + 'b' : sayi(v)}</b>` : st === 'd' ? '✓' : st === 'm' ? '❄' : st === 'x' && ilk && k > ilk ? '×' : '·';
      return `<button class="z-h ${st === 'd' ? 'd' : v ? 'k' : ''}" data-is="z-hucre" data-id="${h.id}" data-k="${k}" aria-label="${kac(h.ad)}, ${kisaTarih(d)}">${ic}</button>`;
    }).join('')}</div>`;
  }).join('');
  const osat = oruc ? `<div class="z-sat" style="--c:#f4dfa3"><button class="z-ad" data-is="git-ib" data-v="ramazan">${halka(orucEnUzun() ? orucZincir() / orucEnUzun() : 0)}<span>Oruç zinciri</span></button>${gunler.map(d => {
    const k = anah(d), s = orucSonuc(k);
    return `<button class="z-h ${s === 'd' ? 'd' : ''}" data-is="oruc-ac" data-k="${k}" aria-label="Oruç, ${kisaTarih(d)}">${s === 'd' ? '✓' : s === 'mz' ? '–' : ramazanMi(k) && k > oruc && k !== anah(bugun()) ? '×' : '·'}</button>`;
  }).join('')}</div>` : '';
  return `<div class="z-liste"><div class="z-sat z-bas"><span></span>${gunler.map((d, i) => `<span class="${i ? '' : 'bg'}">${GUNLER[haftaGunu(d)]}<br>${d.getDate()}</span>`).join('')}</div>${sat}${osat}</div>
    <p class="not">Güne dokun, işaretle. Ada dokun, ayrıntısını gör.</p>`;
}

function zincirDetay(h) {
  const seri = puanSerisi(h), p = puanSon(seri), once = seri.get(anah(gunEkle(bugun(), -30))) || 0, fark = Math.round((p - once) * 100);
  const say = h.tur === 'miktar' ? Object.values(S.kayit[h.id] || {}).reduce((a, v) => a + v, 0) : Object.keys(S.kayit[h.id] || {}).filter(k => tamam(h, k)).length;
  const kutu = (v, ad) => `<div><b>${v}</b><small>${ad}</small></div>`;
  let s = `<div class="z-detay" style="--c:${h.renk};--uy:${ustYazi(h.renk)}"><div class="z-ust"><button data-is="z-geri" aria-label="Listeye dön">‹</button><h2>${kac(h.ad)}</h2><button data-is="duzenle" data-id="${h.id}" aria-label="Düzenle">✎</button></div>
    <p class="z-alt">${siklikYazi(h)}${h.tur === 'miktar' ? ` · ${h.haftada ? '' : 'günde '}${sayi(hedef(h))} ${kac(h.birim || '')}` : ''} · ⏰ ${hSaat(h)}</p>`;
  s += `<section><h3>Genel bakış</h3><div class="z-genel">${halka(p, 'buyuk')}${kutu('%' + Math.round(p * 100), 'Puan')}${kutu((fark > 0 ? '+' : '') + fark, 'Son 30 gün')}${kutu(zincir(h), haftalik(h) ? 'Zincir (hafta)' : 'Zincir (gün)')}${kutu(sayi(say), h.tur === 'miktar' ? 'Toplam ' + kac(h.birim || '') : 'Toplam')}</div></section>`;
  if (!seri.size) return s + `<p class="not">İlk işaretlemenden sonra burada puanın, geçmişin ve zincirlerin görünür.</p></div>`;
  s += `<section><h3>Puan</h3>${puanGrafik(seri)}<p class="not">Düzenli yaptıkça yükselir. Bir gün atlamak puanı biraz düşürür, sıfırlamaz.</p></section>`;
  s += `<section><h3>Geçmiş <span class="z-sec">${[['hafta', 'Hafta'], ['ay', 'Ay']].map(([v, a]) => `<button class="${U.zGecmis === v ? 'aktif' : ''}" data-is="z-gecmis" data-v="${v}">${a}</button>`).join('')}</span></h3>${gecmisGrafik(h)}</section>`;
  s += `<section><h3>Takvim</h3>${takvimSerit(h)}<p class="not">Güne dokun: düzelt ya da not yaz. Eski günler için sola kaydır.</p></section>`;
  s += `<section><h3>En iyi zincirler</h3>${enIyiler(h)}</section>`;
  const notlar = Object.entries(S.notlar[h.id] || {}).sort((a, b) => b[0].localeCompare(a[0]));
  if (notlar.length) s += `<section><h3>Notlar</h3>${notlar.slice(0, 20).map(([k, m]) => `<button class="z-not" data-is="gun-git" data-id="${h.id}" data-k="${k}"><small>${uzunTarih(coz(k))}</small>${kac(m)}</button>`).join('')}</section>`;
  return s + `</div>`;
}

// Son 12 haftanın puanı
function puanGrafik(seri) {
  const G = 320, Y = 118, sol = 30, ust = 8, alt = 20, bg = bugun();
  const nk = Array.from({ length: 12 }, (_, i) => { const d = gunEkle(bg, -7 * (11 - i)); return { d, v: seri.get(anah(d)) ?? 0 }; });
  const x = i => sol + 8 + i * (G - sol - 16) / 11, y = v => ust + (1 - v) * (Y - ust - alt);
  return `<svg class="z-svg" viewBox="0 0 ${G} ${Y}" role="img" aria-label="Son 12 haftanın puanı, şimdi yüzde ${Math.round(nk[11].v * 100)}">
    ${[0, .5, 1].map(v => `<line x1="${sol}" x2="${G}" y1="${y(v)}" y2="${y(v)}"/><text x="${sol - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}</text>`).join('')}
    <polyline points="${nk.map((n, i) => x(i) + ',' + y(n.v).toFixed(1)).join(' ')}"/>
    <circle cx="${x(11)}" cy="${y(nk[11].v)}" r="4"/>
    ${nk.map((n, i) => (11 - i) % 3 ? '' : `<text x="${x(i)}" y="${Y - 4}" text-anchor="${i === 11 ? 'end' : 'middle'}">${kisaTarih(n.d)}</text>`).join('')}</svg>`;
}
function gecmisGrafik(h) {
  const bg = bugun(), ay = U.zGecmis === 'ay', n = ay ? 8 : 10;
  const l = Array.from({ length: n }, (_, i) => {
    const g = n - 1 - i, bas = ay ? new Date(bg.getFullYear(), bg.getMonth() - g, 1) : gunEkle(haftaBasi(bg), -7 * g), bit = ay ? ayBitis(bas) : gunEkle(bas, 6);
    let t = 0;
    for (let d = bas; d <= bit && d <= bg; d = gunEkle(d, 1)) { const k = anah(d); t += h.tur === 'miktar' ? deger(h, k) : tamam(h, k) ? 1 : 0; }
    return { t, ad: ay ? AYLAR[bas.getMonth()].slice(0, 3) : `${bas.getDate()}/${bas.getMonth() + 1}` };
  });
  const en = Math.max(...l.map(x => x.t), 1);
  return `<div class="z-cubuk">${l.map(x => `<div><small>${x.t ? sayi(x.t) : ''}</small><i style="height:${x.t ? Math.max(3, x.t / en * 72) : 1}px"></i><span>${x.ad}</span></div>`).join('')}</div>`;
}
// Haftalar sütun, günler satır; en yeni hafta sağda
function takvimSerit(h) {
  const bg = bugun(), bk = anah(bg), son = haftaBasi(bg), ilk = haftaBasi(coz(ilkKayit(h)));
  const n = Math.min(105, Math.max(14, Math.round(gunFarki(ilk, son) / 7) + 1)), notlar = S.notlar[h.id] || {};
  let s = '', ay = -1;
  for (let w = n - 1; w >= 0; w--) {
    const bas = gunEkle(son, -7 * w), a = gunEkle(bas, 6).getMonth();
    s += `<span>${a !== ay ? AYLAR[a].slice(0, 3) : ''}</span>`; ay = a;
    for (let i = 0; i < 7; i++) {
      const d = gunEkle(bas, i), k = anah(d);
      if (k > bk) { s += `<i></i>`; continue; }
      const v = deger(h, k), o = Math.round(Math.min(1, v / hedefGun(h, k)) * 100);
      s += `<button class="${tamam(h, k) ? 'd' : ''} ${k === bk ? 'bg' : ''} ${notlar[k] ? 'n' : ''}" ${o && o < 100 ? `style="--o:${o}"` : ''} data-is="gun-git" data-id="${h.id}" data-k="${k}" aria-label="${kisaTarih(d)}">${molaMi(k) && !v ? '❄' : d.getDate()}</button>`;
    }
  }
  return `<div class="z-takvim"><div class="z-kay">${s}</div><div class="z-gunler"><span></span>${GUNLER.map(g => `<span>${g}</span>`).join('')}</div></div>`;
}
function enIyiler(h) {
  const l = zincirListesi(h).sort((a, b) => b.n - a.n || b.bit - a.bit).slice(0, 5);
  if (!l.length) return `<p class="not">Henüz tamamlanan gün yok.</p>`;
  return `<div class="z-iyi">${l.map((z, i) => `<div><small>${kisaTarih(z.bas)}</small><div><i class="${i ? '' : 'en'}" style="width:${Math.max(14, z.n / l[0].n * 100)}%">${z.n}</i></div><small>${kisaTarih(z.bit)}</small></div>`).join('')}</div>`;
}

function zincirTikla(is, el) {
  switch (is) {
    case 'z-ac': U.secili = el.dataset.id; U.zDetay = true; history.pushState({ z: 1 }, ''); window.scrollTo(0, 0); return true;
    case 'z-geri': history.back(); return false;                      // popstate listeye döndürür
    case 'z-gecmis': U.zGecmis = el.dataset.v; return true;
    case 'z-hucre': {
      const h = bul(el.dataset.id), k = el.dataset.k;
      if (h.tur !== 'evet') { gunAc(h, k); return false; }
      degerYaz(h, k, deger(h, k) ? 0 : 1); titret(); return true;
    }
  }
  return undefined;
}
// Telefonun geri tuşu ayrıntıdan listeye döner, uygulamayı kapatmaz
function zincirBaslat() {
  window.addEventListener('popstate', () => { if (!U.zDetay) return; U.zDetay = false; sayfacikKapat(); if (U.sayfa === 'zincir') { window.scrollTo(0, 0); ciz(); } });
}
