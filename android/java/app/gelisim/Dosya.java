package app.gelisim;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Paylaşılan geçici dosyaları (önbellek/paylas) yalnız seçilen uygulamaya, yalnız okumak için açar. */
public class Dosya extends ContentProvider {
  static File klasor(Context c) { File k = new File(c.getCacheDir(), "paylas"); k.mkdirs(); return k; }
  static Uri yaz(Context c, String ad, byte[] v) throws IOException {
    ad = ad.replaceAll("[\\\\/:*?\"<>|]", "-");
    File[] eski = klasor(c).listFiles(); if (eski != null) for (File f : eski) if (System.currentTimeMillis() - f.lastModified() > 864e5) f.delete();
    try (FileOutputStream o = new FileOutputStream(new File(klasor(c), ad))) { o.write(v); }
    return new Uri.Builder().scheme("content").authority("app.gelisim.dosya").appendPath(ad).build();
  }
  private File bul(Uri u) throws FileNotFoundException {
    String ad = u.getLastPathSegment(); File k = klasor(getContext()), f = new File(k, ad == null ? "" : ad);
    if (!k.equals(f.getParentFile()) || !f.isFile()) throw new FileNotFoundException();
    return f;
  }
  @Override public ParcelFileDescriptor openFile(Uri u, String kip) throws FileNotFoundException { return ParcelFileDescriptor.open(bul(u), ParcelFileDescriptor.MODE_READ_ONLY); }
  @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
    MatrixCursor m = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
    try { File f = bul(u); m.addRow(new Object[]{f.getName(), f.length()}); } catch (FileNotFoundException e) { /* boş */ }
    return m;
  }
  @Override public String getType(Uri u) { String a = String.valueOf(u.getLastPathSegment()); return a.endsWith(".png") ? "image/png" : a.endsWith(".ics") ? "text/calendar" : a.endsWith(".json") ? "application/json" : "application/octet-stream"; }
  @Override public boolean onCreate() { return true; }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
