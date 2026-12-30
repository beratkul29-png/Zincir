# APK'yı bu bilgisayardaki anahtarla imzalar (APK Signature Scheme v2; Java gerekmez, openssl yeter).
# python android/imzala.py girdi.apk cikti.apk anahtar_klasoru   — anahtar yoksa bir kez üretir, KAYBOLURSA güncelleme kurulamaz.
import sys,os,struct,hashlib,subprocess,shutil
g,c,k=sys.argv[1:4]; ossl=shutil.which('openssl') or r'C:\Program Files\Git\mingw64\bin\openssl.exe'
oz,ser=os.path.join(k,'gelisim-anahtar.pem'),os.path.join(k,'gelisim-sertifika.pem')
def o(*a,**kw): return subprocess.run([ossl,*a],check=True,capture_output=True,**kw).stdout
if not os.path.exists(oz):
    os.makedirs(k,exist_ok=True); o('req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','10950','-subj','/CN=Gelisim','-keyout',oz,'-out',ser)
der=o('x509','-in',ser,'-outform','DER'); acik=o('pkey','-pubin','-outform','DER',input=o('x509','-in',ser,'-pubkey','-noout'))
v=open(g,'rb').read(); e=v.rfind(b'PK\x05\x06'); cd=struct.unpack('<I',v[e+16:e+20])[0]
assert v[cd-16:cd]!=b'APK Sig Block 42','zaten imzalı'
u=lambda b: struct.pack('<I',len(b))+b
par=[b[i:i+1048576] for b in (v[:cd],v[cd:e],v[e:]) for i in range(0,len(b),1048576)]      # EOCD'deki adres = imza bloğunun yeri = cd
oz2=hashlib.sha256(b'\x5a'+struct.pack('<I',len(par))+b''.join(hashlib.sha256(b'\xa5'+u(p)).digest() for p in par)).digest()
A=struct.pack('<I',0x0103)      # RSA PKCS#1 v1.5 + SHA-256
veri=u(u(A+u(oz2)))+u(u(der))+u(b''); imza=o('dgst','-sha256','-sign',oz,input=veri)
blok=u(u(u(veri)+u(u(A+u(imza)))+u(acik))); cift=struct.pack('<QI',len(blok)+4,0x7109871a)+blok
n=len(cift)+24; dolgu=-(n+8)%4096
if dolgu: dolgu+=4096 if dolgu<12 else 0; cift+=struct.pack('<QI',dolgu-8,0x42726577)+bytes(dolgu-12)
n=len(cift)+24; b=struct.pack('<Q',n)+cift+struct.pack('<Q',n)+b'APK Sig Block 42'
son=bytearray(v[e:]); son[16:20]=struct.pack('<I',cd+len(b)); open(c,'wb').write(v[:cd]+b+v[cd:e]+son); print('imzalandı',c,os.path.getsize(c))
