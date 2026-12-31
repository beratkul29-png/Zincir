#!/usr/bin/env bash
# APK'yı derler (Gradle ve dış kütüphane yok). Kullanım: android/yap.sh [deneme]
# Çıktı: android/cikti/gelisim-imzasiz.apk · İmza bilgisayarda atılır: android/imzala.py
set -euo pipefail
cd "$(dirname "$0")"; KOK=..; C=cikti; rm -rf $C; mkdir -p $C/{www,res,sinif,dex}
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9]* | sort -V | tail -1); PL="$ANDROID_HOME/platforms/android-34/android.jar"
[ -f "$PL" ] || yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platforms;android-34" >/dev/null
SURUM=$(sed -n "s/.*zincir-v\([0-9]*\).*/\1/p" $KOK/sw.js | head -1)
# Web dosyaları: index.html'in istedikleri + okuyucu
cp $KOK/{index.html,manifest.webmanifest} $KOK/*.css $KOK/*.js web/*.js $C/www/; rm $C/www/sw.js; cp -r $KOK/icons $KOK/pdf $KOK/yazi $C/www/
sed -i -e 's#<script src="veri.js">#<script src="apk-once.js"></script>\n&#' -e 's#<script src="sade.js"></script>#&\n<script src="apk-sonra.js"></script>#' $C/www/index.html
[ "$(grep -c 'apk-' $C/www/index.html)" = 2 ]
"$BT/aapt2" compile --dir res -o $C/res/res.zip
mkdir -p $C/assets; mv $C/www $C/assets/www
"$BT/aapt2" link -o $C/ham.apk -I "$PL" --manifest AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 34 --version-code "$SURUM" --version-name "$SURUM" -A $C/assets --java $C/gen ${1:+--debug-mode} $C/res/res.zip
javac -encoding UTF-8 --release 11 -Xlint:-options -classpath "$PL" -d $C/sinif java/app/gelisim/*.java $C/gen/app/gelisim/R.java
"$BT/d8" --release --min-api 26 --lib "$PL" --output $C/dex $(find $C/sinif -name '*.class')
(cd $C/dex && zip -q -X ../ham.apk classes.dex)
"$BT/zipalign" -f -p 4 $C/ham.apk $C/gelisim-imzasiz.apk
echo "sürüm $SURUM · $(stat -c %s $C/gelisim-imzasiz.apk) bayt"
