'use strict';
/* Kütüphane: Kur'an-ı Kerim, Riyâzü's-Sâlihîn ve kullanıcının kendi PDF'leri. Kitaplar yayıncısından bir kez indirilir,
   telefonda saklanır ve uygulama içinde (pdf.js) okunur. app.js'ten ÖNCE yüklenir (yalnızca tanım). */

const KTP_DEPO = 'gelisim-kitap';      // sw.js bu depoyu silmez
const KITAPLIK = [
  { id: 'kuran', emoji: '📖', ad: "Kur'an-ı Kerim", alt: 'Medine mushafı, Hafs · 604 sayfa', mb: 65, boyut: 65008727, sag: true, kirp: true, kayma: 3, son: 604,
    url: 'https://archive.org/cors/MushafMadinaHafsGreen1441/MushafMadinaHafsGreen1441.pdf' },
  { id: 'riyaz', emoji: '📗', ad: "Riyâzü's-Sâlihîn", alt: 'İmam Nevevî · Türkçe ve Arapça', mb: 6, boyut: 6532395, metin: true, kirp: true,
    url: 'https://d1.islamhouse.com/data/tr/ih_books/single/tk_Riad_righteous.pdf' },
];
const ktpBul = id => KITAPLIK.find(b => b.id === id) || S.pdfler.find(b => b.id === id);
const ktpYol = id => './kitap/' + id;
let ktpVar = new Set(), ktpInen = null;       // telefonda duranlar · { id, oran, kes }
async function ktpTara() {
  try { ktpVar = new Set((await (await caches.open(KTP_DEPO)).keys()).map(r => r.url.split('/kitap/')[1]).filter(Boolean)); } catch (e) { /* depo yok */ }
  if (U.sayfa === 'kitap' && $('#perde').hidden) ciz();
}
const pdfMi = async b => (await b.slice(0, 1024).text()).includes('%PDF');
async function ktpSakla(id, blob) {
  const c = await caches.open(KTP_DEPO);
  await c.put(ktpYol(id), new Response(blob, { headers: { 'Content-Type': 'application/pdf' } }));
  ktpVar.add(id);
  c.addAll(['pdf/pdf.min.mjs', 'pdf/pdf.worker.min.mjs']).catch(() => {});     // okuyucu da çevrimdışı dursun
}
async function ktpIndir(b) {
  if (ktpInen) return tost('Önceki kitap iniyor');
  const kes = new AbortController(); ktpInen = { id: b.id, oran: 0, kes }; ciz();
  let uyanik = null; try { uyanik = await navigator.wakeLock.request('screen'); } catch (e) { /* desteklenmiyor */ }      // ekran kapanıp indirme kesilmesin
  try {
    const r = await fetch(b.url, { signal: kes.signal });
    if (!r.ok) throw new Error('sunucu');
    const oku = r.body.getReader(), parca = []; let n = 0;
    for (;;) {
      const { done, value } = await oku.read(); if (done) break;
      parca.push(value); n += value.length;
      const o = Math.min(99, Math.floor(n / b.boyut * 100));
      if (o !== ktpInen.oran) { ktpInen.oran = o; const e = $('#ktpOran'); if (e) { e.textContent = `%${o}`; $('#ktpCubuk').style.width = o + '%'; } }
    }
    const blob = new Blob(parca, { type: 'application/pdf' });
    if (blob.size < b.boyut * .98 || !await pdfMi(blob)) throw new Error('eksik');
    await ktpSakla(b.id, blob); tost(`${b.emoji} ${b.ad} telefonda, artık internetsiz de açılır`);
  } catch (e) { tost(e.name === 'AbortError' ? 'İndirme durduruldu' : e.name === 'QuotaExceededError' ? 'Telefonda yeterli yer yok' : 'İndirilemedi, internetini kontrol edip yeniden dene'); }
  if (uyanik) uyanik.release().catch(() => {});
  ktpInen = null; if (U.sayfa === 'kitap') ciz();
}
async function ktpEkle(dosya) {
  if (!await pdfMi(dosya)) return tost('Bu dosya PDF değil');
  const id = yeniId('p');
  try { await ktpSakla(id, dosya); } catch (e) { return tost('Telefonda yeterli yer yok'); }
  S.pdfler.push({ id, emoji: '📄', ad: dosya.name.replace(/\.pdf$/i, '').slice(0, 80) }); kaydet(); ciz(); tost('Kütüphanene eklendi');
}
function ktpKart(b) {
  const iniyor = ktpInen && ktpInen.id === b.id, var_ = ktpVar.has(b.id), sf = S.okuma[b.id];
  const alt = iniyor ? `İniyor <b id="ktpOran">%${ktpInen.oran}</b> · ekranı açık tut` : [sf ? `${sf}. sayfada kaldın` : b.alt, var_ ? '' : b.url ? `${b.mb} MB, bir kez iner` : 'Dosya bu telefonda yok, yeniden ekle'].filter(Boolean).join(' · ');
  return `<div class="ktp"><span class="kapak">${b.emoji}</span><div class="m"><b>${kac(b.ad)}</b><small>${alt}</small>${iniyor ? `<div class="ktp-c"><em id="ktpCubuk" style="width:${ktpInen.oran}%"></em></div>` : ''}</div>
    ${iniyor ? '<button class="kucuk-btn" data-is="ktp-dur">Durdur</button>' : var_ ? `<button class="kucuk-btn onay" data-is="ktp-oku" data-v="${b.id}">Oku</button>` : b.url ? `<button class="kucuk-btn onay" data-is="ktp-indir" data-v="${b.id}">İndir</button>` : ''}
    ${!iniyor && (var_ || !b.url) ? `<button class="sira" data-is="ktp-sil" data-v="${b.id}" aria-label="Kaldır">✕</button>` : ''}</div>`;
}
const kutuphaneUst = () => `<h2>Kütüphanem</h2><div class="grup">${[...KITAPLIK, ...S.pdfler].map(ktpKart).join('')}</div>
  <div class="butonlar" style="margin-top:10px"><label class="btn">+ PDF ekle<input type="file" id="ktpDosya" accept="application/pdf,.pdf" hidden></label><button class="btn" data-is="kitap-yeni">+ Kitap ekle</button></div>`;

// ---------- Okuyucu ----------
let ok = null;       // { b, pdf, sf, n, zum, metin, bas, is }
let pdfKit = null;
async function ktpAc(b) {
  const r = await (await caches.open(KTP_DEPO)).match(ktpYol(b.id));
  if (!r) { ktpVar.delete(b.id); ciz(); return tost('Kitap telefonda bulunamadı, yeniden indir'); }
  const blob = await r.blob(), e = $('#okuyucu');
  e.innerHTML = `<header><button data-is="ok-kapat" aria-label="Kapat">‹</button><b>${kac(b.ad)}</b>${b.id === 'kuran' ? '<button data-is="ok-fihrist">Sûreler</button>' : ''}${b.metin ? '<button data-is="ok-metin" id="okMetin"></button>' : ''}<button data-is="ok-zum" id="okZum" aria-label="Büyüt">🔍</button></header>
    <div class="ok-alan" id="okAlan"><p class="ok-bekle">Açılıyor…</p></div>
    <footer><button data-is="ok-sol" aria-label="${b.sag ? 'Sonraki' : 'Önceki'} sayfa">‹</button><button data-is="ok-git" id="okSayfa"></button>${b.id === 'kuran' ? '<button data-is="ok-ekle" id="okEkle"></button>' : ''}<button data-is="ok-sag" aria-label="${b.sag ? 'Önceki' : 'Sonraki'} sayfa">›</button></footer>`;
  e.hidden = false; document.body.classList.add('kilit'); history.pushState({ ok: 1 }, '');
  try {
    if (!pdfKit) { pdfKit = await import('./pdf/pdf.min.mjs'); pdfKit.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.mjs', location.href).href; }
    // Dosya belleğe topluca alınmaz, okunan sayfanın parçaları verilir
    const tasi2 = new pdfKit.PDFDataRangeTransport(blob.size, null);
    tasi2.requestDataRange = async (a, z) => tasi2.onDataRange(a, new Uint8Array(await blob.slice(a, z).arrayBuffer()));
    const pdf = await pdfKit.getDocument({ range: tasi2, isEvalSupported: false, disableAutoFetch: true, disableStream: true }).promise;
    if (e.hidden) return pdf.destroy();
    const n = b.son || pdf.numPages;
    ok = { b, pdf, n, sf: Math.min(n, S.okuma[b.id] || 1), zum: 1, metin: !!b.metin && S.ayar.okMetin !== false, is: 0 };
    ok.bas = ok.sf; okCiz();
  } catch (h) { const a = $('#okAlan'); if (a) a.innerHTML = '<p class="ok-bekle">Kitap açılamadı. Kaldırıp yeniden indirmeyi dene.</p>'; }
}
async function okCiz() {
  const o = ok, no = ++o.is, alan = $('#okAlan');
  S.okuma[o.b.id] = o.sf; localStorage.setItem(ANAHTAR, JSON.stringify(S));
  $('#okSayfa').textContent = `${o.sf} / ${o.n}`;
  if ($('#okMetin')) $('#okMetin').textContent = o.metin ? 'Sayfa' : 'Metin';
  $('#okZum').textContent = o.zum > 1 ? '🔍−' : '🔍+';
  if ($('#okEkle')) { const n = o.sf - o.bas + 1; $('#okEkle').textContent = n > 0 ? `✓ ${n} sayfa okudum` : ''; $('#okEkle').hidden = n < 1; }
  try {
    const s = await o.pdf.getPage(o.sf + (o.b.kayma || 0));
    if (o !== ok || no !== o.is) return;
    if (o.metin) {
      const p = await okMetni(s); if (o !== ok || no !== o.is) return;
      alan.innerHTML = p.length ? `<div class="ok-metin ${o.zum > 1 ? 'iri' : ''}">${p.map(x => `<p>${kac(x)}</p>`).join('')}</div>` : '<p class="ok-bekle">Bu sayfada Türkçe metin yok. Üstten "Sayfa" görünümüne geç.</p>';
    } else {
      const v1 = s.getViewport({ scale: 1 }), kr = o.b.kirp ? await okKenar(s, v1) : { x: 0, y: 0, w: v1.width, h: v1.height };
      if (o !== ok || no !== o.is) return;
      const gen = Math.min(alan.clientWidth, alan.clientHeight * 1.25 * kr.w / kr.h) * o.zum, dpr = Math.min(3, window.devicePixelRatio || 1), ol = gen * dpr / kr.w;
      const v = s.getViewport({ scale: ol, offsetX: -kr.x * ol, offsetY: -kr.y * ol }), c = document.createElement('canvas');
      c.width = Math.round(kr.w * ol); c.height = Math.round(kr.h * ol); c.style.width = gen + 'px';
      if (o.cizim) o.cizim.cancel();
      o.cizim = s.render({ canvasContext: c.getContext('2d'), viewport: v }); await o.cizim.promise;
      if (o !== ok || no !== o.is) return;
      alan.innerHTML = ''; alan.append(c);
    }
    alan.scrollTop = 0; alan.scrollLeft = o.b.sag ? alan.scrollWidth : 0;
    s.cleanup();
  } catch (e) { if (o === ok && no === o.is && e.name !== 'RenderingCancelledException') alan.innerHTML = '<p class="ok-bekle">Bu sayfa gösterilemedi.</p>'; }
}
// Sayfanın dolu kısmı (beyaz kenarlar atılır, yazı büyür)
async function okKenar(s, v1) {
  const ol = 200 / v1.width, v = s.getViewport({ scale: ol }), c = document.createElement('canvas');
  c.width = 200; c.height = Math.ceil(v.height);
  const g = c.getContext('2d', { willReadFrequently: true }); await s.render({ canvasContext: g, viewport: v }).promise;
  const p = g.getImageData(0, 0, 200, c.height).data; let x0 = 200, x1 = 0, y0 = c.height, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < 200; x++) {
    const i = (y * 200 + x) * 4;
    if (p[i] + p[i + 1] + p[i + 2] < 660) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 - x0 < 60 || y1 - y0 < 60) return { x: 0, y: 0, w: v1.width, h: v1.height };
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(200, x1 + 4); y1 = Math.min(c.height, y1 + 4);
  return { x: x0 / ol, y: y0 / ol, w: (x1 - x0) / ol, h: (y1 - y0) / ol };
}
// PDF'teki Arapça yazı resim gibi gömülü; Türkçe satırları paragraf paragraf ayır
async function okMetni(s) {
  const parca = (await s.getTextContent()).items.filter(x => x.str !== undefined), tip = {};
  for (const x of parca) (tip[x.fontName] = tip[x.fontName] || []).push(x.str);
  // Arapça yazı tipinin kodları kontrol karakterlerine düşüyor; öyle yazı tiplerini bütünüyle atla
  for (const k in tip) { const t = tip[k].join(''); tip[k] = (t.match(/[\u0000-\u001f\u007f-\u009f\u0590-\u06ff\ue000-\uf8ff\ufffd]/g) || []).length > t.length * .05; }
  const satir = []; let su = null;
  for (const x of parca) {
    if (tip[x.fontName]) continue;
    const y = x.transform[5];
    if (!su || Math.abs(su.y - y) > 3) satir.push(su = { y, x: x.transform[4], t: '' });
    if (!su.t.trim()) su.x = x.transform[4];
    su.t += x.str;
  }
  const temiz = satir.map(l => ({ ...l, t: l.t.replace(/\s+/g, ' ').trim() })).filter(l => /[a-zçğıöşüA-ZÇĞİÖŞÜ]{2}/.test(l.t));
  const sol = Math.min(...temiz.map(l => l.x)), p = [];
  let once = null;
  for (const l of temiz) {
    const yeni = !p.length || /^\d{1,4}\s?[:-]/.test(l.t) || l.x > sol + 14 || Math.abs(once.y - l.y) > 34;
    if (yeni) p.push(l.t); else p[p.length - 1] += ' ' + l.t;
    once = l;
  }
  return p;
}
function okKapat() {
  const e = $('#okuyucu'); if (e.hidden) return;
  if (ok) { ok.pdf.destroy(); ok = null; }
  e.hidden = true; e.innerHTML = ''; document.body.classList.remove('kilit'); kaydet(); ciz();
}
function okGit(n) { if (!ok) return; n = Math.max(1, Math.min(ok.n, Math.round(n) || 1)); if (n < ok.bas) ok.bas = n; if (n !== ok.sf) { ok.sf = n; okCiz(); } }
const okIleri = yon => ok && okGit(ok.sf + (ok.b.sag ? -yon : yon));      // yon: 1 = ekranın sağındaki sayfa
function okFihrist() {
  sayfacikAc(`<h3>Nereye gidelim?</h3><div class="alan"><label>Cüz</label><div class="ok-cuz">${CUZ_SAYFA.map((s, i) => `<button data-is="ok-atla" data-v="${s}">${i + 1}</button>`).join('')}</div></div>
    <div class="grup">${SURE_ADLARI.map((ad, i) => `<button class="oge" style="background:var(--kart2)" data-is="ok-atla" data-v="${SURE_SAYFA[i]}"><div class="m">${i + 1}. ${ad}</div><span class="ok">s. ${SURE_SAYFA[i]}</span></button>`).join('')}</div>`);
}
function ktpTikla(is, el) {
  const v = el.dataset.v;
  switch (is) {
    case 'ktp-indir': ktpIndir(ktpBul(v)); return false;
    case 'ktp-dur': if (ktpInen) ktpInen.kes.abort(); return false;
    case 'ktp-oku': ktpAc(ktpBul(v)); return false;
    case 'ktp-sil': {
      const b = ktpBul(v);
      if (!confirm(b.url ? `${b.ad} telefondan kaldırılsın mı? Sonra yeniden indirebilirsin.` : `${b.ad} kütüphanenden silinsin mi? Dosyanın uygulamadaki kopyası da gider.`)) return false;
      caches.open(KTP_DEPO).then(c => c.delete(ktpYol(v))); ktpVar.delete(v);
      if (!b.url) { S.pdfler = S.pdfler.filter(x => x.id !== v); delete S.okuma[v]; kaydet(); }
      return true;
    }
    case 'kitap-yeni': kitapFormAc(null); return false;
    case 'ok-kapat': history.back(); return false;
    case 'ok-sol': okIleri(-1); return false;
    case 'ok-sag': okIleri(1); return false;
    case 'ok-zum': if (ok) { ok.zum = ok.zum > 1 ? 1 : 1.8; okCiz(); } return false;
    case 'ok-metin': if (ok) { ok.metin = !ok.metin; S.ayar.okMetin = ok.metin; okCiz(); } return false;
    case 'ok-git': { if (!ok) return false; const n = prompt(`Hangi sayfa? (1 – ${ok.n})`, ok.sf); if (n) { ok.bas = Math.max(1, Math.min(ok.n, parseInt(n) || ok.sf)); okGit(ok.bas); } return false; }
    case 'ok-fihrist': okFihrist(); return false;
    case 'ok-atla': sayfacikKapat(); if (ok) { ok.bas = Number(v); if (ok.sf === ok.bas) okCiz(); else okGit(ok.bas); } return false;
    case 'ok-ekle': {
      const h = bagli('kuran'), n = ok.sf - ok.bas + 1, bk = anah(bugun());
      if (!h) { tost("Önce Üç Aylar'dan Kur'an okuma takibini başlat"); return false; }
      miktarYaz(h, bk, deger(h, bk) + n); ok.bas = ok.sf + 1; titret(); tost(`📖 Bugüne ${n} sayfa eklendi`); okCiz(); return false;
    }
  }
  return undefined;
}
function ktpBaslat() {
  ktpTara();
  window.addEventListener('popstate', () => { if (!$('#okuyucu').hidden) { sayfacikKapat(); okKapat(); } });
  document.addEventListener('change', e => { if (e.target.id === 'ktpDosya' && e.target.files[0]) ktpEkle(e.target.files[0]); });
  kaydirKur($('#okuyucu'), yon => okIleri(yon));
}
