# kuran.js üretir: python araclar/kuran_uret.py <klasör: tanzil.txt, uth.json, yazir.json, tr1.json>
# tanzil.txt = tanzil.net Uthmani (txt-2); json'lar = api.alquran.cloud quran-uthmani, tr.yazir, tr.transliteration
import json, re, sys
K = sys.argv[1] + '/'
kod = open('ezber.js', encoding='utf8').read()
ist = [(m[0], int(m[1])) for m in re.findall(r"\['([^'\\]+)', (\d+), \d+", kod[kod.index('const SURELER'):kod.index('// Ezber planı')].replace('"A\'lâ"', "'A’lâ'"))]
NO = dict(zip("Fâtiha Yâsîn Mülk Nebe Nâziât Abese Tekvîr İnfitâr Mutaffifîn İnşikâk Burûc Târık A’lâ Gâşiye Fecr Beled Şems Leyl Duhâ İnşirâh Tîn Alak Kadr Beyyine Zilzâl Âdiyât Kâria Tekâsür Asr Hümeze Fîl Kureyş Mâûn Kevser Kâfirûn Nasr Tebbet İhlâs Felak Nâs".split(), [1, 36, 67, *range(78, 115)]))
PARCA = {'Âyetel Kürsî': (2, 255, 255, 'Bakara'), 'Âmenerrasûlü': (2, 285, 286, 'Bakara'), 'Haşr sûresi son 3 âyet': (59, 22, 24, 'Haşr')}
ham = open(K + 'tanzil.txt', encoding='utf8').read(); telif = ham[ham.index('# PLEASE'):].strip()
A = {}
for s in ham.splitlines():
    p = s.split('|')
    if len(p) == 3: A[int(p[0]), int(p[1])] = p[2]
def api(f): return {(s['number'], a['numberInSurah']): a['text'] for s in json.load(open(K + f, encoding='utf8'))['data']['surahs'] for a in s['ayahs']}
U, M, O = api('uth.json'), api('yazir.json'), api('tr1.json')
assert len(A) == len(U) == len(M) == len(O) == 6236
harf = lambda t: re.sub('[^\u0621-\u063a\u0641-\u064a\u0671]', '', t)
S, fark = {}, 0
for ad, n in ist:
    if ad in PARCA: s, a, b, yer = PARCA[ad]
    else:
        s, a, yer = NO[ad], 1, None; b = max(k[1] for k in A if k[0] == s); assert b == n, (ad, n, b)
    ar = [A[s, i] for i in range(a, b + 1)]
    for i in range(a, b + 1):
        if harf(A[s, i]) != harf(U[s, i]): fark += 1; print('FARK', ad, i, A[s, i][:60], '|', U[s, i][:60])
    e = {'no': s, 'ilk': a}
    if yer: e['yer'] = yer
    elif s != 1:
        w = ar[0].split(' '); e['bes'] = ' '.join(w[:4]); ar[0] = ' '.join(w[4:]); assert harf(e['bes']) == harf('بسم ٱلله ٱلرحمن ٱلرحيم'), ad
    e.update(a=ar, o=[O[s, i].strip() for i in range(a, b + 1)], m=[M[s, i].strip() for i in range(a, b + 1)])
    assert all(e['a'] + e['o'] + e['m']) ; S[ad.replace('’', "'")] = e
print(len(S), 'bölüm', sum(len(e['a']) for e in S.values()), 'âyet, harf farkı', fark)
with open('kuran.js', 'w', encoding='utf8', newline='\n') as f:
    f.write("'use strict';\n/* Ezber bölümündeki âyetler (yalnızca veri; ELLE DEĞİŞTİRME, araclar/kuran_uret.py ile üretilir).\n   a: Arapça metin, o: okunuş (tr.transliteration), m: Elmalılı Hamdi Yazır meali (tr.yazir). Kaynak: https://tanzil.net\n   Besmele, sûrenin ilk âyetinden ayrı satırda durur (bes); metnin kendisi değiştirilmemiştir.\n\n" + telif + "\n*/\nconst KURAN = {\n")
    f.write(',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(e, ensure_ascii=False, separators=(',', ':')) for k, e in S.items()) + '\n};\n')
