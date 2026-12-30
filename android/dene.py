# Sanal telefonda deneme sürümünü gerçekten kullanır (GitHub'da çalışır). İnternet kapalıdır.
import subprocess,json,socket,base64,os,struct,time,urllib.request,sys,re
P='app.gelisim'; C='android/cikti/foto'; os.makedirs(C,exist_ok=True); hata=[]
def adb(*a,ham=False,izin=True):
    r=subprocess.run(['adb',*a],capture_output=True,timeout=120); return r.stdout if ham else (r.stdout+r.stderr).decode(errors='replace').strip()
def sh(k): return adb('shell',k)
def foto(ad): time.sleep(.8); open(f'{C}/{ad}.png','wb').write(adb('exec-out','screencap','-p',ham=True))
def bak(ad,ok,ek=''):
    print('OK  ' if ok else 'HATA',ad,str(ek)[:400],flush=True)
    if not ok: hata.append(ad)
class Sayfa:
    def __init__(s):
        for _ in range(40):
            pid=sh(f'pidof {P}').split()
            if pid:
                adb('forward','tcp:9222',f'localabstract:webview_devtools_remote_{pid[0]}')
                try:
                    l=[x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json/list',timeout=5)) if 'appassets' in x['url']]
                    if l: break
                except Exception: pass
            time.sleep(.5)
        yol=l[0]['webSocketDebuggerUrl'].split('9222',1)[1]; s.s=socket.create_connection(('127.0.0.1',9222)); s.s.settimeout(60); s.n=0; s.b=b''
        s.s.sendall(f'GET {yol} HTTP/1.1\r\nHost: 127.0.0.1:9222\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {base64.b64encode(os.urandom(16)).decode()}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        while b'\r\n\r\n' not in s.b: s.b+=s.s.recv(4096)
        s.b=s.b.split(b'\r\n\r\n',1)[1]
        for _ in range(60):
            if s.js("document.readyState==='complete'&&typeof apkGeri==='function'"): break
            time.sleep(.3)
    def al(s,n):
        while len(s.b)<n:
            d=s.s.recv(1<<20)
            if not d: raise EOFError
            s.b+=d
        r,s.b=s.b[:n],s.b[n:]; return r
    def js(s,k):
        s.n+=1; d=json.dumps({'id':s.n,'method':'Runtime.evaluate','params':{'expression':'(async()=>{'+k+'})()' if 'return' in k else k,'awaitPromise':True,'returnByValue':True,'userGesture':True}}).encode(); m=os.urandom(4); n=len(d)
        h=b'\x81'+(bytes([128|n]) if n<126 else b'\xfe'+struct.pack('>H',n) if n<65536 else b'\xff'+struct.pack('>Q',n)); s.s.sendall(h+m+bytes(x^m[i&3] for i,x in enumerate(d)))
        while True:
            v=b''
            while True:
                a,b=s.al(2); n=b&127
                if n==126: n=struct.unpack('>H',s.al(2))[0]
                elif n==127: n=struct.unpack('>Q',s.al(8))[0]
                v+=s.al(n)
                if a&128: break
            r=json.loads(v)
            if r.get('id')==s.n:
                if 'exceptionDetails' in r['result']: return 'HATA '+json.dumps(r['result']['exceptionDetails'])[:400]
                return r['result']['result'].get('value')
ac=lambda: sh(f'am start -W -n {P}/.Ana')
on=lambda: next((l for l in sh('dumpsys activity activities').splitlines() if 'ResumedActivity' in l),'')
sh('settings put global airplane_mode_on 1; svc wifi disable; svc data disable; settings put system time_12_24 24')
bak('kurulum','Success' in adb('install','-r',sys.argv[1])); sh('logcat -c'); print(ac()); s=Sayfa(); foto('01_ilk')
bak('telefon tarayıcısı',True,s.js('navigator.userAgent')); bak('internetsiz açıldı',s.js("location.hostname+' '+document.querySelectorAll('.alt-menu button').length").startswith('appassets'))
bak('eski kayıt kartı',s.js("!!document.querySelector('.apk-tasi #iceAl')")); bak('service worker yok',s.js("!('serviceWorker' in navigator)"))
# örnek veri
print(s.js("""prog={d:1,sec:new Set(['namaz','kuran','zikir'])};progUygula();S.aliskanliklar.push({id:'sp',ad:'Spor',emoji:'🏃',renk:'#ff7a45',tur:'evet',olusturma:'2026-06-01'});kaydet();rozetKontrol(true);sayfacikKapat();ciz();return S.aliskanliklar.length"""))
s.js("document.querySelector('[data-is=tik][data-id=sp]').click();document.querySelectorAll('.kutlama,.kutla').forEach(e=>e.remove())"); foto('02_bugun')
bak('işaretleme',s.js("Object.keys(S.kayit.sp).length")==1); bak('kart kalktı',s.js("!document.querySelector('.apk-tasi')"))
for i,q in enumerate(['ibadet','zincir','gelisim','kitap']): s.js(f"document.querySelector('[data-sayfa={q}]').click()"); foto(f'03_{i}_{q}')
bak('okunabilir hata yok','Uncaught' not in sh("logcat -d | grep -i 'chromium.*console'"),sh("logcat -d | grep -i 'chromium.*console' | head -5"))
# geri tuşu
sh('input keyevent 4'); time.sleep(1); bak('geri: Bugün',s.js('U.sayfa')=='bugun',s.js('U.sayfa'))
s.js("formAc(null)"); time.sleep(.3); sh('input keyevent 4'); time.sleep(.8); bak('geri: pencere kapanır',s.js("$('#perde').hidden") and P in on())
sh('input keyevent 4'); time.sleep(1.2); bak('geri: Bugün\'den çıkar',P not in on(),on()); ac(); time.sleep(1)
# ezber metni
s.js("ayAc(sureOge(sureBul('Âyetel Kürsî')),0)"); foto('04_ayet'); s.js('sayfacikKapat()')
# yedek indir + paylaş + geri yükle
s.js('yedekIndir()'); time.sleep(1.5); d=sh('ls -l /sdcard/Download'); bak('yedek dosyası','gelisim-yedek-' in d,d)
ad=re.search(r'gelisim-yedek-\S+json',d); icer=sh(f'cat /sdcard/Download/{ad.group(0)}') if ad else ''
try: bak('yedek içeriği',len(json.loads(icer)['aliskanliklar'])>=4)
except Exception as e: bak('yedek içeriği',False,e)
s.js('yedekPaylas()'); time.sleep(2.5); foto('05_paylas'); bak('paylaşım penceresi','hooser' in on() or 'esolver' in on(),on()); sh('input keyevent 4'); time.sleep(1); ac(); time.sleep(1)
# dosya seçici (kullanıcı gibi dokunarak)
s.js("U.sayfa='ayarlar';ciz();document.querySelector('#iceAl').closest('label').scrollIntoView({block:'center'})"); time.sleep(.5)
o=s.js("const b=document.querySelector('#iceAl').closest('label').getBoundingClientRect();return [(b.x+b.width/2)*devicePixelRatio,(b.y+b.height/2)*devicePixelRatio,screen.height*devicePixelRatio-innerHeight*devicePixelRatio]")
ust=int(re.search(r'top=(\d+)',sh("dumpsys window | grep -i 'statusBars' | grep frame | head -1") or 'top=0').group(1)) if False else 0
m=re.search(r'type=statusBars.*?frame=\[\d+,\d+\]\[\d+,(\d+)\]',sh('dumpsys window')); ust=int(m.group(1)) if m else 60
sh(f'input tap {int(o[0])} {int(o[1])+ust}'); time.sleep(3); foto('06_dosya_sec'); bak('dosya seçici','documentsui' in on().lower(),on())
sh('uiautomator dump /sdcard/u.xml'); x=sh('cat /sdcard/u.xml'); b=re.search(r'text="gelisim-yedek[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x)
if b:
    s.js("S.kayit={};1"); x0,y0,x1,y1=map(int,b.groups())
    for _ in range(4):
        sh(f'input tap {(x0+x1)//2} {(y0+y1)//2}' if _<2 else 'input keyevent 61 61 61; input keyevent 20 66' if _==2 else 'input keyevent 20 66'); time.sleep(2.5)
        print('  dokunuş',_,b.group(0)[-60:],on()[-70:],flush=True)
        if 'documentsui' not in on().lower(): break
    print(sh("logcat -d | grep -E 'START u0|ActivityTaskManager: Displayed|JavaBinder|app.gelisim.*Exception|SecurityException' | tail -12"),flush=True)
    foto('07_onay')
    sh('uiautomator dump /sdcard/u.xml'); q=re.search(r'text="(?:Tamam|TAMAM)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',sh('cat /sdcard/u.xml'))
    if q: x0,y0,x1,y1=map(int,q.groups()); sh(f'input tap {(x0+x1)//2} {(y0+y1)//2}'); time.sleep(1.5)
    bak('yedekten geri yükleme',s.js("Object.keys(S.kayit.sp||{}).length")==1)
else: bak('yedek seçicide görünüyor',False); sh('input keyevent 4')
# kitap okuyucu: küçük bir PDF
pdf=b'%PDF-1.4\n'; yer=[]
for n,g in enumerate([b'<</Type/Catalog/Pages 2 0 R>>',b'<</Type/Pages/Kids[3 0 R]/Count 1>>',b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>',b'<</Length 41>>stream\nBT /F 28 Tf 40 200 Td (Deneme kitabi) Tj ET\nendstream',b'<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'],1): yer.append(len(pdf)); pdf+=b'%d 0 obj'%n+g+b'endobj\n'
xr=len(pdf); pdf+=b'xref\n0 6\n0000000000 65535 f \n'+b''.join(b'%010d 00000 n \n'%y for y in yer)+b'trailer<</Size 6/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF'%xr
print(s.js(f"const b=Uint8Array.from(atob('{base64.b64encode(pdf).decode()}'),c=>c.charCodeAt(0));await ktpEkle(new File([b],'Deneme.pdf'));S.okMod[S.pdfler[0].id]={{m:'sepya',sor:false}};await ktpAc(S.pdfler[0]);await new Promise(r=>setTimeout(r,2500));return 1")); foto('08_kitap')
yeni=s.js('typeof structuredClone')=='function'      # 2022 öncesi WebView kitap açamaz, uyarı yazar
bak('PDF açıldı' if yeni else 'PDF: eski WebView uyarısı',s.js("$('#okAlan').innerText.includes('WebView')") if not yeni else s.js("$('#okAlan canvas')?1:0")==1,s.js("$('#okAlan').innerText.slice(0,80)")); sh('input keyevent 4'); time.sleep(1); bak('geri: okuyucu kapanır',s.js("$('#okuyucu').hidden"))
# bildirim izni (gerçek pencereden) ve kapalıyken hatırlatma
s.js("U.sayfa='ayarlar';ciz();hatKur()"); foto('09_hat'); s.js("document.querySelector('[data-is=hat-izin]').click()"); time.sleep(2); foto('10_izin')
sh('uiautomator dump /sdcard/u.xml'); q=re.search(r'permission_allow_button"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',sh('cat /sdcard/u.xml'))
if q: x0,y0,x1,y1=map(int,q.groups()); sh(f'input tap {(x0+x1)//2} {(y0+y1)//2}'); time.sleep(2)
bak('bildirim izni',s.js('Notification.permission')=='granted' and s.js('S.ayar.bildirim')); foto('11_hat_acik')
bil=lambda: sh("dumpsys notification --noredact | grep -E 'android.(title|text)=' ")
bak('açılış bildirimi','Hatırlatıcı açık' in bil(),bil()); sh('service call notification 1')
def saat(dk): return sh(f"date -d @$(($(date +%s)+{dk*60})) +%H:%M")
def kur(ad):
    hd=saat(3); s.js(f"sayfacikKapat();S.aliskanliklar=S.aliskanliklar.filter(h=>h.id==='sp');S.aliskanliklar[0].ad='{ad}';S.kayit={{}};S.aliskanliklar[0].saat='{hd}';S.ayar.bildirilen=null;S.ibadet.orucHat=false;kaydet();1"); return hd
hd=kur('Spor'); a=sh(f"dumpsys alarm | grep -A3 'app.gelisim.SAAT' | head -8"); bak('alarm kuruldu','app.gelisim' in a,hd+' '+a)
sh('input keyevent 3'); time.sleep(1); 
for _ in range(12):
    sh(f'am kill {P}'); time.sleep(2)
    if not sh(f'pidof {P}'): break
bak('uygulama kapalı',sh(f'pidof {P}')=='')
for _ in range(115):
    if 'Spor zamanı' in bil(): break
    time.sleep(2)
bak('kapalıyken hatırlatma geldi','Spor zamanı' in bil(),sh('date +%H:%M:%S')+' '+bil()); sh('cmd statusbar expand-notifications'); time.sleep(1.5); foto('12_bildirim'); sh('cmd statusbar collapse')
# kapanıp açılınca kayıt duruyor, aynı bildirim yinelenmiyor
ac(); s=Sayfa(); time.sleep(1); bak('kayıtlar duruyor',s.js("S.aliskanliklar[0].ad")=='Spor'); bak('bildirim yinelenmez',s.js("S.ayar.bildirilen.ids.includes('sp')"),s.js("JSON.stringify(S.ayar.bildirilen)"))
s.js("S.ayar.tema='acik';kaydet();temaUygula();U.sayfa='bugun';ciz()"); time.sleep(2); foto('13_acik_tema')
# yeniden başlatma: alarm geri kurulur
sh('sync'); adb('reboot'); adb('wait-for-device')
for _ in range(90):
    if sh('getprop sys.boot_completed')=='1': break
    time.sleep(2)
for _ in range(30):
    a=sh("dumpsys alarm | grep 'app.gelisim.SAAT'")
    if a: break
    time.sleep(2)
bak('telefon yeniden başlayınca alarm duruyor','app.gelisim' in a,a[:200])
c=sh("logcat -d -b crash"); bak('çökme yok',P not in c,c[-1500:] if P in c else '')
print('SONUÇ:','hepsi tamam' if not hata else 'HATALI: '+', '.join(hata))
