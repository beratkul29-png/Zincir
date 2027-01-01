package app.gelisim;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.*;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.EditText;
import java.io.*;
import java.util.*;

/** Gelişim: bütün dosyalar APK'nın içinde (assets/www). Telefonda uydurma bir https adresinden açılır ki
 *  localStorage, IndexedDB ve kitap deposu tarayıcıdaki gibi çalışsın; bu adrese hiç internetten gidilmez. */
public class Ana extends Activity {
  static final String EV = "appassets.androidplatform.net", ADRES = "https://" + EV + "/index.html";
  static final int DOSYA_SEC = 1, IZIN = 2, KAYDET = 3;
  private WebView web; private ValueCallback<Uri[]> secim; private byte[] bekleyen;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this); web.setBackgroundColor(0xFF14161C); web.setOverScrollMode(View.OVER_SCROLL_NEVER); setContentView(web);
    WebSettings a = web.getSettings();
    a.setJavaScriptEnabled(true); a.setDomStorageEnabled(true); a.setTextZoom(100); a.setAllowFileAccess(false); a.setAllowContentAccess(false); a.setSupportZoom(false);
    web.addJavascriptInterface(new Kopru(), "APK");
    web.setWebViewClient(new Istemci()); web.setWebChromeClient(new Pencere());
    String ac = ac(getIntent());
    web.loadUrl(ADRES + (ac.isEmpty() || b != null ? "" : "?ac=" + ac));
  }
  private static String ac(Intent i) { String s = i == null ? null : i.getStringExtra("ac"); return "izle".equals(s) || "ramazan".equals(s) || "zincir".equals(s) ? s : ""; }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); String s = ac(i); if (!s.isEmpty()) web.evaluateJavascript("bolumAc('" + s + "')", null); }
  @Override public void onBackPressed() { web.evaluateJavascript("window.apkGeri?apkGeri():0", s -> { if (!"1".equals(s)) moveTaskToBack(true); }); }
  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  private void disaAc(Uri u) {
    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { js("tost('Bunu açacak uygulama yok')"); }
  }
  private void js(String k) { web.evaluateJavascript(k, null); }

  class Istemci extends WebViewClient {
    @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r) {
      Uri u = r.getUrl(); if (!EV.equals(u.getHost())) return null;
      String y = u.getPath() == null || u.getPath().length() < 2 ? "index.html" : u.getPath().substring(1);
      try { return new WebResourceResponse(tur(y), y.endsWith(".png") ? null : "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-cache"), getAssets().open("www/" + y)); }
      catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Yok", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0])); }
    }
    private String tur(String y) {
      return y.endsWith(".html") ? "text/html" : y.endsWith(".css") ? "text/css" : y.endsWith("js") ? "text/javascript" : y.endsWith(".png") ? "image/png" : y.endsWith(".ttf") ? "font/ttf" : "application/json";
    }
    @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
      Uri u = r.getUrl(); if (EV.equals(u.getHost())) return false;
      if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) disaAc(u);
      return true;
    }
    @Override public boolean onRenderProcessGone(WebView w, RenderProcessGoneDetail d) { recreate(); return true; }
  }

  class Pencere extends WebChromeClient {
    private AlertDialog.Builder kutu(String m, JsResult r) { return new AlertDialog.Builder(Ana.this).setMessage(m).setNegativeButton("Vazgeç", (d, i) -> r.cancel()).setOnCancelListener(d -> r.cancel()); }
    @Override public boolean onJsConfirm(WebView w, String u, String m, JsResult r) { kutu(m, r).setPositiveButton("Tamam", (d, i) -> r.confirm()).show(); return true; }
    @Override public boolean onJsPrompt(WebView w, String u, String m, String v, JsPromptResult r) {
      EditText e = new EditText(Ana.this); e.setInputType(android.text.InputType.TYPE_CLASS_NUMBER); e.setText(v); e.selectAll();
      AlertDialog d = kutu(m, r).setView(e).setPositiveButton("Tamam", (x, i) -> r.confirm(e.getText().toString())).create();
      d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE); d.show(); e.requestFocus(); return true;
    }
    @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> c, FileChooserParams p) {
      if (secim != null) secim.onReceiveValue(null);
      secim = c; boolean pdf = Arrays.toString(p.getAcceptTypes()).contains("pdf");      // yedek dosyasının türünü her telefon farklı yazar, hepsi gösterilir
      try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(pdf ? "application/pdf" : "*/*"), DOSYA_SEC); }
      catch (ActivityNotFoundException e) { secim = null; return false; }
      return true;
    }
  }

  @Override protected void onActivityResult(int is, int sonuc, Intent v) {
    Uri u = sonuc == RESULT_OK && v != null ? v.getData() : null;
    if (is == DOSYA_SEC && secim != null) { secim.onReceiveValue(u == null ? null : new Uri[]{u}); secim = null; }
    if (is == KAYDET && u != null && bekleyen != null) {
      try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(bekleyen); } catch (IOException e) { js("tost('Dosya kaydedilemedi')"); }
      bekleyen = null;
    }
  }
  private String izin() {
    if (Alarm.izinVar(this)) return "granted";
    return Build.VERSION.SDK_INT >= 33 && (!Alarm.depo(this).getBoolean("soruldu", false) || shouldShowRequestPermissionRationale(android.Manifest.permission.POST_NOTIFICATIONS)) ? "default" : "denied";
  }
  @Override public void onRequestPermissionsResult(int is, String[] p, int[] s) { if (is == IZIN) js("apkIzin('" + izin() + "')"); }

  /** Sayfanın telefondan isteyebildikleri. Yalnız APK'nın kendi sayfası açılır, dış bağlantılar tarayıcıya gider. */
  class Kopru {
    @JavascriptInterface public String izinDurumu() { return izin(); }
    @JavascriptInterface public void izinIste() {
      runOnUiThread(() -> {
        if (Build.VERSION.SDK_INT < 33 || !"default".equals(izin())) { js("apkIzin('" + izin() + "')"); return; }
        Alarm.depo(Ana.this).edit().putBoolean("soruldu", true).commit();
        requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, IZIN);
      });
    }
    @JavascriptInterface public boolean bildir(String b, String g, String e, String ac) { return Alarm.goster(Ana.this, b, g, e, ac); }
    @JavascriptInterface public void durum(String j) { Alarm.yaz(Ana.this, j); Alarm.kur(Ana.this); }
    @JavascriptInterface public String durumOku() { return Alarm.oku(Ana.this).toString(); }
    @JavascriptInterface public void dene() { Alarm.dene(Ana.this); }
    @JavascriptInterface public void ayarAc() { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))); }
    @JavascriptInterface public String surum() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException e) { return ""; } }
    @JavascriptInterface public void ekranAcik(boolean a) { runOnUiThread(() -> { if (a) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
    @JavascriptInterface public void renk(String r, boolean acik) {
      final int k; try { k = Color.parseColor(r); } catch (IllegalArgumentException e) { return; }
      runOnUiThread(() -> {
        Window p = getWindow(); p.setStatusBarColor(k); p.setNavigationBarColor(k); p.getDecorView().setBackgroundColor(k); web.setBackgroundColor(k);
        p.getDecorView().setSystemUiVisibility(acik ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
      });
    }
    /** Dosyayı İndirilenler'e yazar; Android 10'dan eskide yerini kullanıcı seçer. */
    @JavascriptInterface public boolean kaydet(String ad, String tur, String b64) {
      byte[] v = Base64.decode(b64, Base64.DEFAULT);
      if (Build.VERSION.SDK_INT < 29) {
        bekleyen = v; runOnUiThread(() -> startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(tur).putExtra(Intent.EXTRA_TITLE, ad), KAYDET)); return true;
      }
      ContentValues c = new ContentValues(); c.put(MediaStore.MediaColumns.DISPLAY_NAME, ad); c.put(MediaStore.MediaColumns.MIME_TYPE, tur); c.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
      Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c); if (u == null) return false;
      try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(v); return true; } catch (IOException e) { getContentResolver().delete(u, null, null); return false; }
    }
    @JavascriptInterface public boolean paylas(String ad, String tur, String b64, String baslik) {
      try {
        Uri u = Dosya.yaz(Ana.this, ad, Base64.decode(b64, Base64.DEFAULT));
        Intent i = new Intent(Intent.ACTION_SEND).setType(tur).putExtra(Intent.EXTRA_STREAM, u).putExtra(Intent.EXTRA_SUBJECT, baslik).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri(ad, u)); startActivity(Intent.createChooser(i, baslik)); return true;
      } catch (IOException | ActivityNotFoundException e) { return false; }
    }
    /** Takvim dosyasını doğrudan takvim uygulamasında açar. */
    @JavascriptInterface public boolean takvim(String ad, String b64) {
      try {
        Uri u = Dosya.yaz(Ana.this, ad, Base64.decode(b64, Base64.DEFAULT));
        startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "text/calendar").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); return true;
      } catch (IOException | ActivityNotFoundException e) { return false; }
    }
  }
}
