'use strict';
/* Yalnız APK'da yüklenir (android/yap.sh ekler), app.js'ten ÖNCE: tarayıcıda olup WebView'da olmayanları telefona bağlar. */
delete Navigator.prototype.serviceWorker;      // dosyalar zaten telefonda; arka plan işini Alarm.java yapar
let apkIzinSon = null;
window.apkIzin = s => { if (apkIzinSon) apkIzinSon(s); apkIzinSon = null; };
window.Notification = class { constructor(b, s = {}) { if (!APK.bildir(b, s.body || '', s.tag || 'gunluk', (s.data || {}).ac || '')) throw new Error('izin'); }
  static get permission() { return APK.izinDurumu(); }
  static requestPermission() { return new Promise(r => { apkIzinSon = r; APK.izinIste(); }); } };
const apkB64 = async d => { const b = new Uint8Array(await d.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const apkEk = (ad, v) => Object.defineProperty(navigator, ad, { value: v, configurable: true });
apkEk('canShare', () => true);
apkEk('share', async ({ files: [f], title }) => { if (!APK.paylas(f.name, f.type, await apkB64(f), title || 'Gelişim')) throw new Error('paylaşılamadı'); });
apkEk('wakeLock', { request: async () => { APK.ekranAcik(true); return { release: async () => APK.ekranAcik(false) }; } });
