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

gununIcerigi = function () {
  const [ref, ayet] = siraAyet(), [s, a] = ref.split(':'), [, hadis, kaynak] = siraHadis();
  const oz = (hadis.match(/[«“"][^]*$/) || [hadis])[0];   // kapalıyken yalnız hadisin kendisi, dokununca râvisiyle tamamı
  const b = (kisa, tam, k) => `<button onclick="this.classList.toggle('acik')"><p class="ks">${kac(kisa)}</p><p class="tm">${kac(tam)}</p><em>${k}</em></button>`;
  return `<div class="gun-ic sade">${b(ayet, ayet, `${SURE_ADLARI[s - 1]} sûresi, ${a}. âyet · Elmalılı meali`)}${b(oz, hadis, `Hadis · <span class="ks">${kac(kaynak.split(' - ')[0])}</span><span class="tm">${kac(kaynak)} · HadeethEnc.com</span>`)}</div>`;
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
  const bg = anah(U.gun) === anah(bugun()), gunlu = U.sayfa === 'bugun' || (U.sayfa === 'ibadet' && U.iGor === 'gun');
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
