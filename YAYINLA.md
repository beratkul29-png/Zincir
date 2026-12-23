# Gelişim — telefona yükleme

Uygulama tek klasörlük statik bir web sitesi. Telefona "uygulama gibi"
yüklenmesi için https adresinde durması gerekiyor (GitHub Pages, ücretsiz).

## İlk yayın (bir kez)
1. github.com'a giriş yap → **New repository** → ad: `zincir`, **Public**, boş (README ekleme).
2. Bu klasörde:
   ```
   git remote add origin https://github.com/KULLANICI_ADIN/zincir.git
   git push -u origin main
   ```
   (İlk push'ta açılan "GitHub ile giriş" penceresini onayla.)
3. Depoda **Settings → Pages → Branch: main / (root) → Save**.
4. 1-2 dakika sonra adres: `https://KULLANICI_ADIN.github.io/zincir/`

## Telefonda
Chrome'da adresi aç → **⋮ → Ana ekrana ekle / Uygulamayı yükle**.

## Güncelleme
Kodu değiştirdikten sonra:
```
git add -A
git commit -m "değişiklik"
git push
```
Telefondaki uygulama bir sonraki açılışta yeni sürümü alır. Veriler (alışkanlıklar,
geçmiş) telefonda kalır, güncellemeden etkilenmez. Yedek telefonda kendiliğinden alınır (Ayarlar → Otomatik yedek).

## Bilgisayarda denemek
`..\AutoCut\bin\python\python.exe -m http.server 8765 --directory .` → http://localhost:8765
