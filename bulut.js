'use strict';
/* Otomatik yedek: veriler kullanıcının kendi GitHub hesabındaki GİZLİ depoya yazılır.
   app.js'ten ÖNCE yüklenir (yalnızca tanım). Anahtar yalnız bu cihazda durur: S'ye, yedek dosyasına ve SW'ye girmez. */

const BLT_ANAHTAR = 'zincir.bulut', BLT_DEPO = 'gelisim-yedek', BLT_DOSYA = 'gelisim-yedek.json', BLT_API = 'https://api.github.com';
const BLT_ARA = 10 * 60 * 1000;      // açıkken en sık 10 dakikada bir
const BLT_LINK = {
  depo: `https://github.com/new?name=${BLT_DEPO}&visibility=private`,
  anahtar: 'https://github.com/settings/personal-access-tokens/new?name=Gelisim+yedek&expires_in=365&contents=write',
};
let bltMesgul = false;
let B = (() => { try { return JSON.parse(localStorage.getItem(BLT_ANAHTAR)) || {}; } catch (e) { return {}; } })();
const bltYaz = () => localStorage.setItem(BLT_ANAHTAR, JSON.stringify(B));
const bltAcik = () => !!B.token;

// Yedeklenecek hal; her açılışta değişen alanlar karşılaştırmaya girmez
function bltParmak() {
  const { sonYedek, bildirilen, ...ayar } = S.ayar, t = JSON.stringify({ ...S, ayar });
  let h = 5381;
  for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0;
  return h + '.' + t.length;
}
// Verinin büyüklüğü: boşalmış bir telefon dolu yedeğin üstüne yazmasın diye
function bltDolu(s) {
  const n = o => Object.keys(o || {}).length, i = s.ibadet || {};
  return Object.values(s.kayit || {}).reduce((a, x) => a + n(x), 0) + n(s.notlar) + n(s.muhasebe) + n(i.namaz) + n(i.oruc) + n(i.zikir) + n(i.gunluk)
    + n((s.ezber || {}).kayit) + (s.aliskanliklar || []).length + (s.kitaplar || []).length + (s.hedefler || []).length;
}
const bltB64 = t => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };

class BltHata extends Error { constructor(tur) { super(tur); this.tur = tur; } }
async function bltIstek(yol, secenek = {}, token = B.token) {
  let r;
  const kes = new AbortController(), sure = setTimeout(() => kes.abort(), 25000);
  try {
    r = await fetch(BLT_API + yol, { cache: 'no-store', signal: kes.signal, ...secenek,
      headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, ...(secenek.body ? { 'Content-Type': 'application/json' } : {}), ...(secenek.headers || {}) } });
  } catch (e) { throw new BltHata('ag'); } finally { clearTimeout(sure); }
  if (r.ok) return r;
  if (r.status === 401) throw new BltHata('anahtar');
  if (r.status === 403 || r.status === 429) throw new BltHata(r.headers.get('x-ratelimit-remaining') === '0' || r.status === 429 ? 'ag' : 'izin');
  if (r.status === 404) throw new BltHata('yok');
  if (r.status === 409 || r.status === 422) throw new BltHata('cakisma');
  throw new BltHata('ag');
}
const bltYol = (b = B) => `/repos/${b.sahip}/${BLT_DEPO}/contents/${BLT_DOSYA}`;
// Buluttaki yedek: { sha, veri } ya da null
async function bltOku(b = B) {
  try {
    const { sha } = await (await bltIstek(bltYol(b), { headers: { Accept: 'application/vnd.github.object+json' } }, b.token)).json();
    const veri = await (await bltIstek(bltYol(b), { headers: { Accept: 'application/vnd.github.raw+json' } }, b.token)).json();
    return { sha, veri };
  } catch (e) { if (e.tur === 'yok') return null; throw e; }
}
async function bltGonder() {
  const parmak = bltParmak(), dolu = bltDolu(S), icerik = JSON.stringify({ uygulama: 'zincir', tarih: new Date().toISOString(), cihaz: B.cihaz, ...S }, null, 1);
  const put = async () => (await (await bltIstek(bltYol(), { method: 'PUT',
    body: JSON.stringify({ message: 'Yedek ' + new Date().toLocaleString('tr-TR'), content: bltB64(icerik), ...(B.sha ? { sha: B.sha } : {}) }) })).json()).content.sha;
  let sha;
  try { sha = await put(); } catch (e) {
    if (e.tur !== 'cakisma') throw e;
    const u = await bltOku();                 // önceki gönderim ulaşmış ama yanıtı gelmemiş olabilir
    if (u && u.veri.cihaz !== B.cihaz) throw e;
    B.sha = u ? u.sha : null; sha = await put();
  }
  Object.assign(B, { sha, parmak, dolu, son: Date.now(), hata: null }); bltYaz();
  S.ayar.sonYedek = new Date().toISOString(); localStorage.setItem(ANAHTAR, JSON.stringify(S));
}
// zorla: kullanıcı "Şimdi yedekle" dedi (azalma uyarısını da onaylamış sayılır)
async function bltYedekle(zorla) {
  if (!bltAcik() || bltMesgul) return false;
  if (!zorla) {
    if (['cakisma', 'azaldi', 'anahtar', 'izin', 'yok'].includes(B.hata)) return false;     // kullanıcının kararı gerekiyor
    if (B.parmak === bltParmak()) return true;
    if (B.dolu >= 10 && bltDolu(S) < B.dolu / 2) { B.hata = 'azaldi'; bltYaz(); bltCiz(); return false; }
  }
  bltMesgul = true;
  try { await bltGonder(); return true; }
  catch (e) { B.hata = e.tur || 'ag'; bltYaz(); return false; }
  finally { bltMesgul = false; bltCiz(); }
}
const bltCiz = () => { if ($('#perde').hidden && ['bugun', 'ayarlar'].includes(U.sayfa)) ciz(); };
function bltZamani() { if (bltAcik() && Date.now() - (B.son || 0) > BLT_ARA) bltYedekle(); }

// ---------- Ekranlar ----------
const BLT_SORUN = {
  ag: 'İnternet gelince yeniden denenecek', anahtar: 'Anahtarın süresi dolmuş ya da silinmiş', izin: 'Anahtarın yazma izni yok', yok: `${BLT_DEPO} deposu bulunamadı`,
  cakisma: 'Bulutta başka bir cihazın yedeği var', azaldi: 'Kayıtlar çok azaldığı için yedek durduruldu',
};
const bltSaat = t => new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });
function bltUyari() {
  if (!bltAcik() || !B.hata || (B.hata === 'ag' && Date.now() - (B.son || 0) < 3 * 864e5)) return '';
  return `<div class="uyari">☁️ <span><b>Otomatik yedek durdu.</b> ${BLT_SORUN[B.hata]}.</span><button data-is="blt-ac">Çöz</button></div>`;
}
const bltSatir = () => `<button class="oge" data-is="blt-ac"><div class="m">☁️ Otomatik yedek<small>${!bltAcik() ? 'Kapalı · GitHub hesabına kendiliğinden yedekler' : B.hata ? BLT_SORUN[B.hata] : 'Açık · son yedek ' + bltSaat(B.son)}</small></div><span class="ok">›</span></button>`;
function bltAc() {
  if (!bltAcik()) return bltBaglaEkrani();
  const karar = ['cakisma', 'azaldi'].includes(B.hata);
  sayfacikAc(`<h3>☁️ Otomatik yedek</h3>
    <p class="blt-durum">${B.hata ? '⚠️ ' + BLT_SORUN[B.hata] + '.' : '✓ Çalışıyor.'}${B.son ? `<br><small>Son yedek ${bltSaat(B.son)}</small>` : ''}</p>
    ${karar ? `<p class="not" style="margin:0 0 12px">Telefonundaki kayıtlar doğruysa "Bu telefonu yedekle", eksikse "Buluttakini yükle" de. Eski yedekler her durumda saklanır.</p>` : ''}
    <div class="dikey">
      ${['anahtar', 'izin', 'yok'].includes(B.hata) ? `<button class="btn ana" data-is="blt-yeniden">Yeniden bağla</button>` : `<button class="btn ana" data-is="blt-simdi">${karar ? 'Bu telefonu yedekle' : 'Şimdi yedekle'}</button>
      ${karar ? `<button class="btn" data-is="blt-yukle" data-v="">Buluttakini yükle</button>` : ''}<button class="btn" data-is="blt-eski">Eski yedeklerden geri dön</button>`}
      <button class="btn sil" data-is="blt-kapat">Otomatik yedeği kapat</button></div>`);
}
function bltBaglaEkrani() {
  sayfacikAc(`<h3>☁️ Otomatik yedeği aç</h3>
    <p class="not" style="margin:0 0 12px">Kayıtların kendi GitHub hesabındaki gizli bir depoda saklanır, yalnız sen görürsün. Bir kez kurarsın.</p>
    <ol class="adimlar">
      <li><b>Gizli depoyu aç</b><span>Açılan sayfada <b>Private</b> seçili olsun, <b>Create repository</b> de. Daha önce açtıysan geç.</span><a class="btn" href="${BLT_LINK.depo}" target="_blank" rel="noopener">1. Depoyu oluştur</a></li>
      <li><b>Anahtar al</b><span><b>Only select repositories</b> seç, listeden <b>${BLT_DEPO}</b> deposunu işaretle. En altta <b>Generate token</b> de ve çıkan yazıyı kopyala.</span><a class="btn" href="${BLT_LINK.anahtar}" target="_blank" rel="noopener">2. Anahtarı oluştur</a></li>
      <li><b>Buraya yapıştır</b><span>Anahtar yalnız bu telefonda kalır. Kimseyle paylaşma.</span><input type="password" id="bltToken" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></li></ol>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button><button class="btn ana" data-is="blt-bagla">Bağla</button></div>`);
}
let bltAday = null;
async function bltBagla(dugme) {
  const token = $('#bltToken').value.trim();
  if (!/^[\w-]{20,}$/.test(token)) return tost('Anahtarı eksiksiz yapıştır');
  dugme.disabled = true; dugme.textContent = 'Bağlanıyor…';
  try {
    const sahip = (await (await bltIstek('/user', {}, token)).json()).login;
    const depo = await (await bltIstek(`/repos/${sahip}/${BLT_DEPO}`, {}, token)).json();
    if (!depo.private) { tost('Bu depo herkese açık. GitHub ayarlarından gizli (Private) yap'); return; }
    const b = { token, sahip, cihaz: B.cihaz || yeniId('c') }, u = await bltOku(b);
    if (!u) { B = b; bltYaz(); return await bltIlk(); }
    b.sha = u.sha;
    if (u.veri.cihaz === b.cihaz) { B = b; bltYaz(); return await bltIlk(); }
    bltAday = { b, u };                       // bulutta yedek var: hangisi kalacak, kullanıcı seçsin
    sayfacikAc(`<h3>Bulutta yedeğin var</h3><div class="grup" style="margin-bottom:12px">
      <div class="oge"><div class="m">☁️ Buluttaki<small>${bltSaat(u.veri.tarih)} · ${bltDolu(u.veri)} kayıt</small></div></div>
      <div class="oge"><div class="m">📱 Bu telefondaki<small>${bltDolu(S)} kayıt</small></div></div></div>
      <div class="dikey"><button class="btn ${bltDolu(S) < bltDolu(u.veri) ? 'ana' : ''}" data-is="blt-sec" data-v="bulut">Buluttakini bu telefona yükle</button>
      <button class="btn ${bltDolu(S) < bltDolu(u.veri) ? '' : 'ana'}" data-is="blt-sec" data-v="telefon">Bu telefondakini yedekle</button></div>
      <p class="not">Yüklersen telefondaki kayıtların yerine buluttaki gelir. Yedeklersen buluttaki eski sürüm geçmişte kalır.</p>`);
  } catch (e) {
    tost({ anahtar: 'GitHub bu anahtarı kabul etmedi', yok: `${BLT_DEPO} deposu görünmüyor: depoyu oluştur ve anahtarda seç`, izin: 'Anahtarın izni eksik: Contents "Read and write" olmalı' }[e.tur] || 'Bağlanılamadı, internetini kontrol et');
  } finally { if (dugme.isConnected) { dugme.disabled = false; dugme.textContent = 'Bağla'; } }
}
async function bltIlk() {
  const ok = await bltYedekle(true);
  sayfacikKapat(); ciz();
  tost(ok ? '☁️ Otomatik yedek açık, ilk yedek alındı' : BLT_SORUN[B.hata]);
}
function bltVeriAl(v, sha) {
  if (!v || !Array.isArray(v.aliskanliklar)) { tost('Buluttaki yedek okunamadı'); return false; }
  veriYerlestir(v);
  Object.assign(B, { sha, dolu: bltDolu(S), parmak: bltParmak(), son: Date.now(), hata: null }); bltYaz();
  sayfacikKapat(); tost('☁️ Yedek yüklendi'); return true;
}
async function bltYukle(ref) {      // ref: eski sürüm; boşsa en yeni
  try {
    const u = await bltOku(); if (!u) return tost('Bulutta yedek yok');
    const v = ref ? await (await bltIstek(bltYol() + '?ref=' + ref, { headers: { Accept: 'application/vnd.github.raw+json' } })).json() : u.veri;
    if (!confirm(`${bltSaat(v.tarih)} tarihli yedek (${bltDolu(v)} kayıt) yüklenecek. Telefondaki ${bltDolu(S)} kaydın yerine geçsin mi?`)) return;
    if (bltVeriAl(v, u.sha) && ref) { B.parmak = null; bltYaz(); bltYedekle(true); }
    ciz();
  } catch (e) { tost(BLT_SORUN[e.tur] || 'Yedek okunamadı'); }
}
async function bltEskiler() {
  try {
    const l = await (await bltIstek(`/repos/${B.sahip}/${BLT_DEPO}/commits?path=${BLT_DOSYA}&per_page=100`)).json(), gunler = new Map();
    for (const c of l) { const k = anah(new Date(c.commit.committer.date)); if (!gunler.has(k)) gunler.set(k, c); }     // her günün son yedeği
    sayfacikAc(`<h3>Eski yedekler</h3><div class="grup">${[...gunler.values()].slice(0, 20).map(c =>
      `<button class="oge" style="background:var(--kart2)" data-is="blt-yukle" data-v="${kac(c.sha)}"><div class="m">${bltSaat(c.commit.committer.date)}</div><span class="ok">›</span></button>`).join('')}</div>
      <div class="butonlar" style="margin-top:12px"><button class="btn" data-is="kapat">Kapat</button></div>`);
  } catch (e) { tost(BLT_SORUN[e.tur] || 'Liste alınamadı'); }
}
function bltTikla(is, el) {
  const v = el.dataset.v;
  switch (is) {
    case 'blt-ac': bltAc(); return false;
    case 'blt-yeniden': bltBaglaEkrani(); return false;
    case 'blt-bagla': bltBagla(el); return false;
    case 'blt-sec': {
      const { b, u } = bltAday; B = b; bltYaz();
      if (v === 'bulut') return bltVeriAl(u.veri, u.sha);
      bltIlk(); return false;
    }
    case 'blt-simdi':
      el.disabled = true; el.textContent = 'Yedekleniyor…';
      (async () => {
        if (B.hata === 'cakisma') { try { const u = await bltOku(); B.sha = u ? u.sha : null; } catch (e) { /* gönderim kendi hatasını yazar */ } }
        const ok = await bltYedekle(true); sayfacikKapat(); ciz(); tost(ok ? '☁️ Yedeklendi' : BLT_SORUN[B.hata] || 'Yedek sürüyor');
      })();
      return false;
    case 'blt-yukle': bltYukle(v); return false;
    case 'blt-eski': bltEskiler(); return false;
    case 'blt-kapat':
      if (!confirm('Otomatik yedek kapansın mı? Buluttaki yedekler silinmez.')) return false;
      B = { cihaz: B.cihaz }; bltYaz(); sayfacikKapat(); return true;
  }
  return undefined;
}
function bltBaslat() {
  setTimeout(bltZamani, 3000);
  setInterval(bltZamani, 60 * 1000);
  window.addEventListener('online', bltZamani);
  // Uygulamadan çıkarken son değişiklikleri gönder
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && Date.now() - (B.son || 0) > 30000) bltYedekle(); });
}
