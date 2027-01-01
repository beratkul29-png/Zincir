package app.gelisim;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.*;
import org.json.*;

/** Hatırlatmalar: uygulama kapalıyken de telefonun alarmıyla çalışır, internet istemez.
 *  Web tarafı her değişiklikte güncel durumu yazar (app.js durumuSwyeYaz); kurallar sw.js arkaPlanHatirlat ile aynıdır. */
public class Alarm extends BroadcastReceiver {
  static final String KANAL = "hatirlatma", SAAT = "app.gelisim.SAAT", DENE = "app.gelisim.DENE";

  @Override public void onReceive(Context c, Intent i) {
    if (DENE.equals(i.getAction())) { goster(c, "Gelişim 🌱", "Deneme: uygulama kapalıyken de hatırlatmaların böyle gelecek.", "deneme", ""); return; }
    kontrol(c); kur(c);
  }

  static SharedPreferences depo(Context c) { return c.getSharedPreferences("durum", Context.MODE_PRIVATE); }
  static synchronized JSONObject oku(Context c) {
    try { return new JSONObject(depo(c).getString("d", "{}")); } catch (JSONException e) { return new JSONObject(); }
  }
  /** Web'den gelen durum: bugün burada gönderilmiş bildirimler unutulmaz, yoksa aynısı iki kez çalar. */
  static synchronized void yaz(Context c, String json) {
    try {
      JSONObject yeni = new JSONObject(json), eski = oku(c);
      JSONObject a = yeni.optJSONObject("bildirilen"), b = eski.optJSONObject("bildirilen");
      if (b != null && (a == null || b.optString("gun").compareTo(a.optString("gun")) > 0)) yeni.put("bildirilen", b);
      else if (b != null && b.optString("gun").equals(a.optString("gun"))) {
        Set<String> s = kume(a.optJSONArray("ids")); s.addAll(kume(b.optJSONArray("ids"))); a.put("ids", new JSONArray(s));
      }
      depo(c).edit().putString("d", yeni.toString()).commit();
    } catch (JSONException e) { /* bozuk veri yazılmaz */ }
  }
  static Set<String> kume(JSONArray a) { Set<String> s = new LinkedHashSet<>(); if (a != null) for (int i = 0; i < a.length(); i++) s.add(a.optString(i)); return s; }
  static String gun(Calendar t) { return String.format(Locale.ROOT, "%04d-%02d-%02d", t.get(Calendar.YEAR), t.get(Calendar.MONTH) + 1, t.get(Calendar.DAY_OF_MONTH)); }

  static synchronized void kontrol(Context c) {
    JSONObject d = oku(c); JSONArray hepsi = d.optJSONArray("hepsi");
    if (!d.optBoolean("bildirim") || hepsi == null || !izinVar(c)) return;
    Calendar t = Calendar.getInstance(); String bugun = gun(t), saat = String.format(Locale.ROOT, "%02d:%02d", t.get(Calendar.HOUR_OF_DAY), t.get(Calendar.MINUTE));
    JSONObject b = d.optJSONObject("bildirilen");
    Set<String> giden = b != null && bugun.equals(b.optString("gun")) ? kume(b.optJSONArray("ids")) : new LinkedHashSet<String>();
    int once = giden.size();

    JSONObject iz = d.optJSONObject("izle");
    if (iz != null && kume(iz.optJSONArray("gunler")).contains(bugun) && iz.optString("saat").compareTo(saat) <= 0 && giden.add("izle"))
      goster(c, "🎬 Bu haftanın videosu", "Bunu izlemen gerekiyor: " + iz.optString("ad"), "izle", "izle");
    JSONObject or = d.optJSONObject("oruc"), ms = or == null ? null : or.optJSONObject("mesaj");
    if (ms != null && ms.has(bugun) && or.optString("saat").compareTo(saat) <= 0 && giden.add("oruc"))
      goster(c, "🌙 Yarın oruç var", ms.optString(bugun), "oruc", "ramazan");

    if (!kume(d.optJSONArray("mola")).contains(bugun)) {
      Calendar p = (Calendar) t.clone(); p.add(Calendar.DAY_OF_MONTH, -((p.get(Calendar.DAY_OF_WEEK) + 5) % 7));
      boolean buHafta = gun(p).equals(d.optString("hafta"));
      Set<String> yapilan = bugun.equals(d.optString("gun")) ? kume(d.optJSONArray("yapilan")) : new HashSet<String>();
      List<String> adlar = new ArrayList<>();
      for (int i = 0; i < hepsi.length(); i++) {
        JSONObject h = hepsi.optJSONObject(i); if (h == null) continue;
        int haftada = h.optInt("haftada", 0); String id = h.optString("id");
        if (h.optString("saat").compareTo(saat) > 0 || yapilan.contains(id) || (haftada > 0 && buHafta && h.optInt("buHafta") >= haftada)) continue;
        if (giden.add(id)) adlar.add(h.optString("ad"));
      }
      if (!adlar.isEmpty()) {
        JSONArray sz = d.optJSONArray("sozler"); int n = sz == null ? 0 : sz.length();
        String soz = n == 0 ? "Zinciri kırma!" : sz.optString(t.get(Calendar.DAY_OF_YEAR) % n);
        if (adlar.size() == 1) goster(c, adlar.get(0) + " zamanı ⏰", soz, "gunluk", "zincir");
        else goster(c, "Zinciri kırma! 🌱", String.join(", ", adlar) + " · " + soz, "gunluk", "zincir");
      }
    }
    if (giden.size() == once) return;
    try {
      d.put("bildirilen", new JSONObject().put("gun", bugun).put("ids", new JSONArray(giden)));
      depo(c).edit().putString("d", d.toString()).commit();
    } catch (JSONException e) { /* olmaz */ }
  }

  /** Sıradaki hatırlatma saatine alarm kurar. */
  static void kur(Context c) {
    JSONObject d = oku(c); AlarmManager am = c.getSystemService(AlarmManager.class); PendingIntent pi = niyet(c, SAAT, 1);
    am.cancel(pi);
    if (!d.optBoolean("bildirim")) return;
    Set<String> s = new TreeSet<>(); JSONArray h = d.optJSONArray("hepsi");
    if (h != null) for (int i = 0; i < h.length(); i++) if (h.optJSONObject(i) != null) s.add(h.optJSONObject(i).optString("saat"));
    for (String k : new String[]{"izle", "oruc"}) if (d.optJSONObject(k) != null) s.add(d.optJSONObject(k).optString("saat"));
    long simdi = System.currentTimeMillis(), en = Long.MAX_VALUE;
    for (String x : s) {
      if (!x.matches("\\d\\d:\\d\\d")) continue;
      Calendar t = Calendar.getInstance(); t.set(Calendar.HOUR_OF_DAY, Integer.parseInt(x.substring(0, 2))); t.set(Calendar.MINUTE, Integer.parseInt(x.substring(3)));
      t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
      if (t.getTimeInMillis() <= simdi) t.add(Calendar.DAY_OF_MONTH, 1);
      en = Math.min(en, t.getTimeInMillis());
    }
    if (en != Long.MAX_VALUE) kurZaman(am, en, pi);
  }
  static void dene(Context c) { kurZaman(c.getSystemService(AlarmManager.class), System.currentTimeMillis() + 60000, niyet(c, DENE, 2)); }
  private static void kurZaman(AlarmManager am, long z, PendingIntent pi) {
    if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, z, pi);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, z, pi);
  }
  private static PendingIntent niyet(Context c, String is, int no) {
    return PendingIntent.getBroadcast(c, no, new Intent(c, Alarm.class).setAction(is), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  static boolean izinVar(Context c) { return c.getSystemService(NotificationManager.class).areNotificationsEnabled(); }
  static boolean goster(Context c, String baslik, String govde, String etiket, String ac) {
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    NotificationChannel k = new NotificationChannel(KANAL, "Hatırlatmalar", NotificationManager.IMPORTANCE_HIGH); k.enableVibration(true); nm.createNotificationChannel(k);
    if (!nm.areNotificationsEnabled()) return false;
    Intent i = new Intent(c, Ana.class).putExtra("ac", ac).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    nm.notify(etiket, 1, new Notification.Builder(c, KANAL).setSmallIcon(R.drawable.rozet).setColor(0xFFFF7A45).setContentTitle(baslik).setContentText(govde)
        .setStyle(new Notification.BigTextStyle().bigText(govde)).setAutoCancel(true).setShowWhen(true)
        .setContentIntent(PendingIntent.getActivity(c, etiket.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE)).build());
    return true;
  }
}
