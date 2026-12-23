// GitHub Actions göndericisi (.github/workflows/bildirim.yml çalıştırır). Dış kütüphane yok; tarayıcıda da denenebilir.
export const PAY = 30 * 60e3, GERI = 180 * 60e3, FARK = 3 * 3600e3;      // ileri bakış, en çok geri bakış, Türkiye saati (UTC+3)
const b64 = d => btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const yazi = o => b64(new TextEncoder().encode(JSON.stringify(o)));
const coz = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

// Uygulamanın kopyaladığı kod: { e: telefonun bildirim adresi, x, y, d: anahtar, t: ['21:00', …] }
export function kodCoz(kod) {
  const k = JSON.parse(new TextDecoder().decode(coz(kod.trim())));
  if (!/^https:\/\//.test(k.e) || !k.d || !Array.isArray(k.t) || !k.t.every(s => /^\d\d:\d\d$/.test(s))) throw new Error('kod eksik');
  return k;
}
// (bas, son] aralığına düşen hatırlatma anları
export function anlar(saatler, bas, son) {
  const l = [], g = new Date(bas + FARK);
  for (let i = 0; i < 3; i++) for (const s of saatler) {
    const [h, m] = s.split(':').map(Number), t = Date.UTC(g.getUTCFullYear(), g.getUTCMonth(), g.getUTCDate() + i, h, m) - FARK;
    if (t > bas && t <= son) l.push(t);
  }
  return l.sort((a, b) => a - b);
}
// Bu çalışmanın kapsadığı aralık: öncekinin bıraktığı yerden başlar, atlanan ya da geciken çalışmanın saatleri de kaçmaz
export const aralik = (bu, once) => [Math.max(once === null ? bu : once + PAY, bu - GERI), bu + PAY];

export async function istek(k, simdi = Date.now()) {
  const a = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const g = yazi({ typ: 'JWT', alg: 'ES256' }) + '.' + yazi({ aud: new URL(k.e).origin, exp: Math.floor(simdi / 1000) + 6 * 3600, sub: 'https://beratkul29-png.github.io/Zincir/' });
  const im = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, a, new TextEncoder().encode(g)));
  const acik = b64(Uint8Array.from([4, ...coz(k.x), ...coz(k.y)]));
  return { method: 'POST', headers: { TTL: '7200', Urgency: 'high', 'Content-Length': '0', Authorization: `vapid t=${g}.${im}, k=${acik}` } };
}
async function gonder(k) {
  for (let i = 0; ; i++) {
    const r = await fetch(k.e, await istek(k)).catch(() => ({ status: 0 }));
    if (r.ok) return console.log('Sinyal gönderildi.');
    if (r.status === 404 || r.status === 410) return console.log('::warning::Telefonun bildirim kaydı artık geçersiz. Uygulamada Ayarlar > Hatırlatmaları kur bölümünden yeni kod al.');
    if (i === 2) throw new Error('Gönderilemedi, yanıt: ' + r.status);
    await new Promise(s => setTimeout(s, 10e3));
  }
}
async function calis(env) {
  if (!env.BILDIRIM) return console.log('BILDIRIM gizli değeri henüz girilmemiş, yapılacak iş yok.');
  let k; try { k = kodCoz(env.BILDIRIM); } catch (e) { throw new Error('BILDIRIM değeri okunamadı. Uygulamadan kodu yeniden kopyala.'); }
  if (env.GITHUB_EVENT_NAME !== 'schedule') return gonder(k);      // elle çalıştırma = deneme
  const r = await fetch(`${env.GITHUB_API_URL}/repos/${env.GITHUB_REPOSITORY}/actions/workflows/bildirim.yml/runs?event=schedule&per_page=20`,
    { headers: { Authorization: 'Bearer ' + env.GITHUB_TOKEN, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('Çalışma listesi okunamadı: ' + r.status);
  const l = (await r.json()).workflow_runs, bu = l.find(x => String(x.id) === env.GITHUB_RUN_ID);
  const an = bu ? Date.parse(bu.created_at) : Date.now();
  const once = l.filter(x => String(x.id) !== env.GITHUB_RUN_ID && Date.parse(x.created_at) < an && !['failure', 'cancelled', 'timed_out', 'startup_failure'].includes(x.conclusion))
    .map(x => Date.parse(x.created_at)).sort((a, b) => b - a)[0] ?? null;
  const sira = anlar(k.t, ...aralik(an, once));
  if (!sira.length) return console.log('Bu aralıkta hatırlatma yok.');
  // Geçmişte kalan saatler tek sinyalde toplanır, gelecektekiler için saati beklenir
  const gec = sira.filter(t => t <= Date.now());
  if (gec.length) await gonder(k);
  for (const t of sira.slice(gec.length)) { await new Promise(s => setTimeout(s, Math.max(0, t - Date.now()))); await gonder(k); }
}
if (typeof process !== 'undefined' && process.env.GITHUB_ACTIONS) calis(process.env).catch(e => { console.log('::error::' + e.message); process.exit(1); });
