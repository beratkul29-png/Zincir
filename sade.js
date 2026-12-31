// Sade arayüz: aynı veriler, aynı işlevler; yalnız çizim değişir
const SV = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SAYFA_AD = { bugun: 'Bugün', ibadet: 'Üç Aylar', zincir: 'Zincir', gelisim: 'Gelişim', kitap: 'Kütüphane', ayarlar: 'Ayarlar' };
const MENU = {
  bugun: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M8.5 13.5l2.5 2.5 4.5-5"/>', ibadet: '<path d="M19.5 14.5A8 8 0 1 1 10 4.2a6.4 6.4 0 0 0 9.5 10.3z"/>',
  zincir: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/>',
  gelisim: '<path d="M4 19h16M7 15v-3M12 15V8M17 15V5"/>', kitap: '<path d="M12 7c-2-1.6-4.6-2-8-2v13c3.400 0 6 .4 8 2 2-1.600 4.600-2 8-2V5c-3.400 0-6 .4-8 2zM12 7v13"/>' };
document.querySelectorAll('.alt-menu button').forEach(b => { b.querySelector('span').innerHTML = SV(MENU[b.dataset.sayfa]); });
$('.ust-ayar').innerHTML = SV('<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.500"/><circle cx="8" cy="16" r="2.500"/>');
$('.ust-ayar').insertAdjacentHTML('beforebegin', `<button class="ust-ok" data-is="gun-geri" aria-label="Önceki gün">${SV('<path d="M14.500 6l-6 6 6 6"/>')}</button><button class="ust-ok" data-is="gun-ileri" aria-label="Sonraki gün">${SV('<path d="M9.500 6l6 6-6 6"/>')}</button>`);

// Sekiz köşeli yıldız (iki kare)
const YILDIZ = SV('<path d="M5.6 5.6h12.8v12.8H5.6z"/><path d="M12 2.950L21.050 12 12 21.050 2.950 12z"/>');
gununIcerigi = function () {
  const [ref, ayet] = siraAyet(), [s, a] = ref.split(':'), [, hadis, kaynak] = siraHadis();
  const oz = (hadis.match(/[«“"][^]*$/) || [hadis])[0];   // kapalıyken yalnız hadisin kendisi, dokununca râvisiyle tamamı
  const b = (ad, kisa, tam, k) => `<button onclick="this.classList.toggle('acik')"><small>${ad}</small><p class="ks">${kac(kisa)}</p><p class="tm">${kac(tam)}</p><em>${k}</em></button>`;
  return `<div class="gun-ic sade"><i class="yildiz">${YILDIZ}</i>${b('Bir ayet', ayet, ayet, `${SURE_ADLARI[s - 1]} sûresi, ${a}. âyet · Elmalılı meali`)}<i class="ayrac">${YILDIZ}</i>${b('Bir hadis', oz, hadis, `<span class="ks">${kac(kaynak.split(' - ')[0])}</span><span class="tm">${kac(kaynak)} · HadeethEnc.com</span>`)}</div>`;
};
kart = function (h, k, plansiz) {
  const v = deger(h, k), d = tamam(h, k), z = zincir(h), p = Math.min(100, v / hedef(h) * 100);
  let alt = h.tur === 'miktar' ? `<span data-is="miktar" data-id="${h.id}">${sayi(v)} / ${sayi(hedef(h))} ${kac(h.birim || '')}</span> · ` : '';
  if (haftalik(h)) { const r = haftaSonucu(h, haftaBasi(U.gun)); alt += `bu hafta ${r.yapilan}/${r.gereken} · `; }
  alt += `${z} ${zincirBirim(h)} zincir${h.saat ? ' · ⏰ ' + h.saat : ''}`;
  let ks = '';
  if (h.kitap) { const b = seciliKitap(); ks = `<div class="kitap-satir" data-is="${b ? 'kitap-sec-ac' : 'git-kitap'}" data-id="${h.id}">${b ? kac(b.ad) + ' · s.' + sayi(kitapSayfa(b)) + (b.sayfa ? '/' + sayi(b.sayfa) : '') + (okunanlar().length > 1 ? ' ▾' : '') : 'Okuduğun kitabı ekle ›'}</div>`; }
  return `<div class="kart ${d ? 'tamam' : ''} ${plansiz ? 'plansiz' : ''}" style="--c:${h.renk}">
    <button class="ikon" data-is="duzenle" data-id="${h.id}" aria-label="Düzenle">${kac(h.emoji)}</button>
    <div class="bilgi" data-is="gun-ac" data-id="${h.id}"><div class="ad">${kac(h.ad)}${notu(h, k) ? ' 📝' : ''}</div><div class="alt">${alt}</div>${ks}<div class="mini">${miniZincir(h)}</div></div>
    ${h.tur === 'miktar' && v > 0 ? `<button class="eksi" data-is="eksi" data-id="${h.id}" aria-label="Azalt">−</button>` : ''}
    <button class="isaret ${d ? 'd' : ''}" style="--p:${p}" data-is="${h.tur === 'evet' ? 'tik' : 'arti'}" data-id="${h.id}" aria-label="${h.tur === 'evet' ? 'İşaretle' : 'Artır'}">${d ? '✓' : h.tur === 'evet' ? '' : '+'}</button></div>`;
};
// Çizimden sonra: başlık sayfanın adı olur, gün okları başlığa taşınır, başlıklardaki simgeler gizlenir
function sadelestir() {
  const bg = anah(U.gun) === anah(bugun()), gunlu = U.sayfa === 'bugun' || (U.sayfa === 'ibadet' && U.iGor === 'ramazan');
  $('.baslik').textContent = U.sayfa === 'bugun' && !bg ? (gunFarki(U.gun, bugun()) === 1 ? 'Dün' : kisaTarih(U.gun)) : U.sayfa === 'ibadet' ? $('#ibadetAd').textContent : SAYFA_AD[U.sayfa] || 'Gelişim';
  $('#ustTarih').textContent = uzunTarih(gunlu ? U.gun : bugun());
  document.querySelectorAll('.ust-ok').forEach((b, i) => { b.style.display = gunlu ? '' : 'none'; b.disabled = i === 1 && bg; });
  document.querySelectorAll('#sayfa .gun-sec').forEach(e => e.classList.add('tasindi'));
  document.querySelectorAll('.ib-bas b, .bolum-bas > span, .uclu .e, .mini-seg button').forEach(e => { const n = e.firstChild; if (n && n.nodeType === 3) n.data = n.data.replace(/^[^\p{L}\d+]+/u, ''); });
  $('#fab').classList.toggle('gizli', U.sayfa === 'bugun' && !!aktifler().length);   // Bugün'de listenin sonundaki satır aynı işi görür
  const son = [...document.querySelectorAll('#sayfa > .kart, #sayfa > .pano-kart, #sayfa > .ay-pano')].pop();
  if (U.sayfa === 'bugun' && son && !$('.yeni-sat')) { son.insertAdjacentHTML('afterend', '<button class="yeni-sat">+ Yeni alışkanlık</button>'); $('.yeni-sat').onclick = () => formAc(null); }
}
new MutationObserver(sadelestir).observe($('#sayfa'), { childList: true });
ciz();

/* ---------- Alışkanlık formu: Loop düzeni ----------
   Yeni eklerken önce tür sorulur, sonra tek ekranda çerçeveli sade alanlar. Simge ve renk, düğmesine basınca açılır.
   Klavye yalnızca yazı kutusuna dokununca çıkar: formda hiçbir yerde focus() çağrılmaz. */
let fAcikKisim = null;      // 'simge' | 'renk' | null
const formAcEski = formAc;
formAc = h => { fAcikKisim = null; formAcEski(h); if (!h) formTurSor(); };
function formTurSor() {
  sayfacikAc(`<h3>Yeni alışkanlık</h3><div class="tur-sec">
    <button data-tur="evet"><b>Yaptım / yapmadım</b><span>Örnek: Bugün spor yaptın mı? Tek dokunuşla işaretlersin.</span></button>
    <button data-tur="miktar"><b>Miktar</b><span>Örnek: Bugün kaç sayfa okudun? Sayfa, dakika, km sayarsın.</span></button></div>
    <div class="butonlar"><button class="btn" data-is="kapat">Vazgeç</button></div>`);
}
formCiz = () => {
  const t = taslak, haf = haftalik(t), m = t.tur === 'miktar';
  const kutu = (ad, ic, s = '') => `<div class="fk ${s}"><label>${ad}</label>${ic}</div>`;
  sayfacikAc(`<h3>${t.id ? 'Alışkanlığı düzenle' : 'Yeni alışkanlık'}</h3><div class="loop-form">
    <div class="fsat ust3">${kutu('Ad', `<input type="text" id="fAd" value="${kac(t.ad)}" placeholder="${m ? 'Örn. Kitap okumak' : 'Örn. Spor'}" maxlength="40">`)}
      ${kutu('Simge', `<button data-kisim="simge" aria-expanded="${fAcikKisim === 'simge'}" aria-label="Simge seç">${kac(t.emoji)}</button>`)}
      ${kutu('Renk', `<button data-kisim="renk" aria-expanded="${fAcikKisim === 'renk'}" aria-label="Renk seç"><i style="background:${t.renk}"></i></button>`)}</div>
    ${fAcikKisim === 'simge' ? `<div class="fsecim"><div class="emojiler">${EMOJILER.map(e => `<button class="${e === t.emoji ? 'aktif' : ''}" data-is="f-emoji" data-v="${e}">${e}</button>`).join('')}</div>
      <input type="text" id="fEmoji" value="${kac(t.emoji)}" maxlength="8" aria-label="Kendi simgen"><small>Listede yoksa kutuya kendi simgeni yaz.</small></div>` : ''}
    ${fAcikKisim === 'renk' ? `<div class="fsecim renkler">${RENKLER.map(r => `<button style="background:${r}" class="${r === t.renk ? 'aktif' : ''}" data-is="f-renk" data-v="${r}" aria-label="Renk"></button>`).join('')}</div>` : ''}
    ${kutu('Takip', `<div class="iki">${[['evet', 'Yaptım / yapmadım'], ['miktar', 'Miktar']].map(([v, a]) => `<button class="${t.tur === v ? 'aktif' : ''}" data-is="f-tur" data-v="${v}">${a}</button>`).join('')}</div>`)}
    ${m ? `<div class="fsat uc">${kutu('Günlük hedef', `<input type="number" id="fHedef" value="${t.hedef}" min="1" inputmode="decimal">`)}
      ${kutu('Birim', `<input type="text" id="fBirim" value="${kac(t.birim)}" placeholder="sayfa, dk, km">`)}
      ${kutu('+ / − adımı', `<input type="number" id="fAdim" value="${t.adim}" min="0.1" step="any" inputmode="decimal">`)}</div>` : ''}
    ${kutu('Sıklık', `<div class="fsayac"><button data-is="f-hafta" data-v="-1" ${haf && t.haftada <= 1 ? 'disabled' : ''} aria-label="Azalt">−</button>
      <b>${haf ? `Haftada ${t.haftada} gün` : 'Her gün'}</b><button data-is="f-hafta" data-v="1" ${!haf ? 'disabled' : ''} aria-label="Artır">+</button></div>`)}
    <small class="fnot">${haf ? 'Hangi gün olduğu fark etmez; hafta hedefi tutarsa zincir 1 hafta uzar.' : 'Bir gün bile atlarsan zincir kırılır.'}</small>
    ${kutu('Hatırlatma', `<div class="fsaat"><input type="time" id="fSaat" value="${t.saat || ''}">${t.saat ? `<button data-is="f-saat-sil">Genel saate dön</button>` : `<span>Boş: genel saat (${S.ayar.saat})</span>`}</div>`)}
    ${t.id && aktifler().length > 1 ? (() => { const l = aktifler(), i = l.findIndex(h => h.id === t.id); return i < 0 ? '' : kutu('Listedeki yeri', `<div class="fsayac"><button data-is="yukari" data-id="${t.id}" ${i ? '' : 'disabled'} aria-label="Yukarı taşı">↑</button><b>${i + 1}. sırada</b><button data-is="asagi" data-id="${t.id}" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Aşağı taşı">↓</button></div>`); })() : ''}
    ${kutu('Açıklama (isteğe bağlı)', `<input type="text" id="fAcik" value="${kac(t.aciklama || '')}" placeholder="Örn. Yatmadan önce" maxlength="80">`)}
    ${m ? `<button class="oge fkitap" data-is="f-kitap"><div class="m">Kitap takibi<small>Okunan sayfalar Kütüphane'deki kitabına işlenir</small></div><span class="anahtar ${t.kitap ? 'acik' : ''}"></span></button>` : ''}
    </div><div class="butonlar">
      ${t.id ? `<button class="btn sil" data-is="f-sil">Sil</button><button class="btn" data-is="f-arsiv">Arşivle</button>` : `<button class="btn" data-is="kapat">Vazgeç</button>`}
      <button class="btn ana" data-is="f-kaydet">Kaydet</button></div>`);
};
formOku = () => {
  const t = taslak;
  t.ad = $('#fAd').value.trim(); t.aciklama = $('#fAcik').value.trim(); t.saat = $('#fSaat').value || '';
  if ($('#fEmoji')) t.emoji = $('#fEmoji').value.trim() || '⭐';
  if ($('#fBirim')) { t.birim = $('#fBirim').value.trim(); t.hedef = Number($('#fHedef').value) || 1; t.adim = Number($('#fAdim').value) || 1; }
};
$('#sayfacik').addEventListener('click', e => {
  const tur = e.target.closest('[data-tur]'), kis = e.target.closest('[data-kisim]');
  if (tur) { taslak.tur = tur.dataset.tur; if (taslak.tur === 'evet') taslak.emoji = '🏃'; formCiz(); }
  else if (kis) { formOku(); fAcikKisim = fAcikKisim === kis.dataset.kisim ? null : kis.dataset.kisim; formCiz(); }
  else if (e.target.closest('[data-is=f-emoji],[data-is=f-renk]')) fAcikKisim = null;   // seçince pencere kapanır
});
