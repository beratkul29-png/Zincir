#!/bin/sh
# Simgeleri üretir (Git Bash + Chrome). Kullanım: sh araclar/simge_uret.sh
cd "$(dirname "$0")/.." || exit 1
KOK=$(pwd -W); C="/c/Program Files/Google/Chrome/Application/chrome.exe"
cek() { "$C" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$TEMP/simge-$1" --force-device-scale-factor=1 --default-background-color=00000000 --window-size=512,512 --screenshot="$KOK/icons/$1" "file:///$KOK/araclar/simge.html?tur=$2" >/dev/null 2>&1; }
cek gelisim-512.png any & cek gelisim-maske-512.png maske & cek gelisim-rozet.png rozet & wait
