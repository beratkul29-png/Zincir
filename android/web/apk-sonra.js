'use strict';
/* Yalnız APK'da yüklenir, sade.js'ten SONRA: indirme, geri tuşu, hatırlatma ekranı ve ilk açılışta eski kayıtları getirme. */
indir = async f => {
  const v = await apkB64(f);
  if (f.name.endsWith('.ics') && APK.takvim(f.name, v)) return;
  tost(APK.kaydet(f.name, f.type || 'application/octet-stream', v) ? '✓ İndirilenler klasörüne kaydedildi' : 'Dosya kaydedilemedi');
};
window.apkGeri = () => {
  if (!$('#perde').hidden) { sayfacikKapat(); ciz(); return 1; }
  if (history.state) { history.back(); return 1; }
  return 0;
};
hatKur = () => {
  const izin = Notification.permission, ok = bildirimAcik(), s = hatSaatleri();
  sayfacikAc(`<h3>⏰ Hatırlatmaları kur</h3><ol class="adimlar">
    <li><b>${ok ? '✓ ' : ''}Bildirimler</b><span>${ok ? `Açık. Saatlerin: ${s.join(', ')}. Uygulama kapalıyken ve internet yokken de çalar.` : izin === 'denied' ? 'İzin kapalı. Açılan ekranda Bildirimler bölümünden izin ver.' : 'Uygulama kapalıyken ve internet yokken de çalar.'}</span>
      ${ok ? '' : izin === 'denied' ? '<button class="btn ana" data-apk="ayar">Telefon ayarını aç</button>' : '<button class="btn ana" data-is="hat-izin">Bildirimleri aç</button>'}</li>
    ${ok ? `<li><b>Dene</b><span>Düğmeye bas, uygulamayı kapat. Bir dakika sonra bildirim gelmeli.</span><button class="btn" data-apk="dene">1 dakika sonra dene</button></li>
    <li><b>Gelmezse</b><span>Bazı telefonlar pil için uygulamaları durdurur. Açılan ekranda <b>Pil</b> bölümünden <b>Kısıtlama yok</b> seç, varsa <b>Otomatik başlatma</b>yı aç.</span><button class="btn" data-apk="ayar">Telefon ayarını aç</button></li>` : ''}
    <li><b>Telefon takvimi (yedek yol)</b><span>Üstteki çalışıyorsa gerekmez, ikisi birden iki kez çalar.</span><button class="btn" data-is="takvim">Takvime ekle</button></li></ol>
    <div class="butonlar" style="margin-top:12px"><button class="btn" data-is="tamam-kapat">Tamam</button></div>`);
};
// İlk açılış: internet sürümündeki kayıtlar ayrı yerde durur, yedek dosyasıyla bir kez getirilir
const APK_TASI = 'gelisim.apkTasi', apkYdkUyari = ydkUyari;
ydkUyari = () => apkYdkUyari() || (bltDolu(S) || localStorage.getItem(APK_TASI) ? '' : `<div class="uyari apk-tasi"><span><b>Eski kayıtların mı var?</b> Eski uygulamada Ayarlar › Yedeği indir'e bas, sonra o dosyayı burada seç.</span>
  <div class="butonlar"><button class="btn" data-apk="yeni">Yok, yeni başlıyorum</button><label class="btn ana">Yedeği seç<input type="file" id="iceAl" accept=".json,application/json" hidden></label></div></div>`);
document.addEventListener('click', e => {
  const d = e.target.closest('[data-apk]'); if (!d) return;
  if (d.dataset.apk === 'ayar') APK.ayarAc();
  if (d.dataset.apk === 'dene') { APK.dene(); tost('Kuruldu, şimdi uygulamayı kapat'); }
  if (d.dataset.apk === 'yeni') { localStorage.setItem(APK_TASI, '1'); ciz(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('.adimlar [data-apk]')) hatKur(); });      // ayardan dönünce
document.head.insertAdjacentHTML('beforeend', '<style>[data-is=yukle]{display:none!important}.apk-tasi{flex-direction:column;align-items:stretch!important;gap:12px}.apk-tasi .butonlar{margin:0}.apk-tasi button.btn{background:var(--kart2);color:var(--yazi,inherit)}.apk-tasi label.btn{display:flex;align-items:center;justify-content:center;cursor:pointer}</style>');
// Durum çubuğu temanın rengini alsın
{ const m = $('meta[name="theme-color"]'), acikMi = r => [1, 3, 5].reduce((a, i, n) => a + parseInt(r.slice(i, i + 2), 16) * [.3, .59, .11][n], 0) > 150, ver = () => APK.renk(m.content, acikMi(m.content)); new MutationObserver(ver).observe(m, { attributes: true }); ver(); }
ciz();
