"""Zincir simgelerini üretir (bağımlılık yok). Kullanım: python simge_uret.py"""
import math, struct, zlib, os

ZEMIN = (20, 22, 28)
TURUNCU = (255, 122, 69)
SARI = (255, 197, 61)


def kutu_sdf(px, py, cx, cy, hw, hh, r):
    # Yuvarlatılmış dikdörtgen işaretli uzaklık (döndürülmüş koordinatta)
    qx = abs(px - cx) - hw + r
    qy = abs(py - cy) - hh + r
    dis = math.hypot(max(qx, 0), max(qy, 0))
    return dis + min(max(qx, qy), 0) - r


def halka(px, py, cx, cy, aci, hw, hh, kal):
    c, s = math.cos(-aci), math.sin(-aci)
    dx, dy = px - cx, py - cy
    rx, ry = dx * c - dy * s, dx * s + dy * c
    d = kutu_sdf(rx, ry, 0, 0, hw, hh, hh)
    return abs(d) - kal / 2  # halka kalınlığı


def ciz(boyut, maskeli):
    N = 3  # süper örnekleme
    olcek = 0.78 if maskeli else 1.0  # maskeli simgede güvenli alan
    kenar_r = 0 if maskeli else 0.22
    satirlar = []
    for y in range(boyut):
        satir = bytearray([0])
        for x in range(boyut):
            top = [0.0, 0.0, 0.0, 0.0]
            for sy in range(N):
                for sx in range(N):
                    u = (x + (sx + .5) / N) / boyut  # 0..1
                    v = (y + (sy + .5) / N) / boyut
                    # Arka plan (yuvarlatılmış kare)
                    if kenar_r and kutu_sdf(u, v, .5, .5, .5, .5, kenar_r) > 0:
                        continue
                    renk = ZEMIN
                    # merkeze göre ölçekli koordinat
                    cu = .5 + (u - .5) / olcek
                    cv = .5 + (v - .5) / olcek
                    a = -math.pi / 4
                    h1 = halka(cu, cv, .37, .63, a, .25, .12, .075)
                    h2 = halka(cu, cv, .63, .37, a, .25, .12, .075)
                    # Geçme görünümü: üstte sağ-üst halka, ama sol-alt halkanın bir bölümü üstten geçer
                    ust_bolge = (cu + cv) < 1.0  # iki kesişim noktası eksenin iki yanında
                    if ust_bolge:
                        if h2 < 0: renk = SARI
                        if h1 < 0: renk = TURUNCU
                    else:
                        if h1 < 0: renk = TURUNCU
                        if h2 < 0: renk = SARI
                    top[0] += renk[0]; top[1] += renk[1]; top[2] += renk[2]; top[3] += 255
            n = N * N
            satir += bytes([int(top[0] / n), int(top[1] / n), int(top[2] / n), int(top[3] / n)])
        satirlar.append(bytes(satir))
    ham = b''.join(satirlar)

    def parca(tip, veri):
        return struct.pack('>I', len(veri)) + tip + veri + struct.pack('>I', zlib.crc32(tip + veri) & 0xffffffff)

    return (b'\x89PNG\r\n\x1a\n' + parca(b'IHDR', struct.pack('>IIBBBBB', boyut, boyut, 8, 6, 0, 0, 0))
            + parca(b'IDAT', zlib.compress(ham, 9)) + parca(b'IEND', b''))


if __name__ == '__main__':
    hedef = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
    os.makedirs(hedef, exist_ok=True)
    for ad, boyut, maskeli in [('icon-192.png', 192, False), ('icon-512.png', 512, False), ('icon-maskable-512.png', 512, True)]:
        with open(os.path.join(hedef, ad), 'wb') as f:
            f.write(ciz(boyut, maskeli))
        print(ad, 'yazıldı')
