# -*- coding: utf-8 -*-
"""Pure-Python icon pipeline (no Pillow):
decode PNG -> crop watermark -> resize -> emit Windows .ico + Android mipmap PNGs + TV banner
"""
import struct, zlib, os, sys

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                   "Flat_modern_app_icon_for_a_TV__2026-10-29T05-59-42.png")
OUT = os.path.dirname(SRC)

# ---------- PNG decode (8-bit RGB/RGBA/grayscale, filters 0-4) ----------
def decode_png(path):
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not a png"
    pos, idat, w, h, bitd, ctype = 8, b"", 0, 0, 8, 6
    palette = None
    while pos < len(data):
        ln = struct.unpack(">I", data[pos:pos+4])[0]
        typ = data[pos+4:pos+8]
        chunk = data[pos+8:pos+8+ln]
        if typ == b"IHDR":
            w, h, bitd, ctype = struct.unpack(">IIBB", chunk[:10])
        elif typ == b"IDAT":
            idat += chunk
        elif typ == b"PLTE":
            palette = chunk
        elif typ == b"IEND":
            break
        pos += 12 + ln
    assert bitd == 8, "bit depth %d unsupported" % bitd
    nch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    raw = zlib.decompress(idat)
    stride = w * nch
    out = bytearray(w * h * 4)  # RGBA output
    prev = bytearray(stride)
    p = 0
    for y in range(h):
        f = raw[p]; p += 1
        line = bytearray(raw[p:p+stride]); p += stride
        if f == 1:
            for i in range(nch, stride):
                line[i] = (line[i] + line[i-nch]) & 0xFF
        elif f == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 0xFF
        elif f == 3:
            for i in range(stride):
                a = line[i-nch] if i >= nch else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 0xFF
        elif f == 4:
            for i in range(stride):
                a = line[i-nch] if i >= nch else 0
                b = prev[i]
                c = prev[i-nch] if i >= nch else 0
                pa, pb, pc = abs(b-c), abs(a-c), abs(a+b-2*c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[i] = (line[i] + pr) & 0xFF
        for x in range(w):
            if ctype == 2:
                r, g, b, a = line[x*3], line[x*3+1], line[x*3+2], 255
            elif ctype == 6:
                r, g, b, a = line[x*4], line[x*4+1], line[x*4+2], line[x*4+3]
            elif ctype == 0:
                r = g = b = line[x]; a = 255
            elif ctype == 4:
                r = g = b = line[x*2]; a = line[x*2+1]
            elif ctype == 3:
                idx = line[x] * 3
                r, g, b = palette[idx], palette[idx+1], palette[idx+2]; a = 255
            o = (y*w + x) * 4
            out[o:o+4] = bytes((r, g, b, a))
        prev = line
    return w, h, out

# ---------- PNG encode (RGBA, filter 0) ----------
def encode_png(w, h, rgba):
    stride = w * 4
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        raw += rgba[y*stride:(y+1)*stride]
    comp = zlib.compress(bytes(raw), 9)

    def chunk(typ, dat):
        c = struct.pack(">I", len(dat)) + typ + dat
        return c + struct.pack(">I", zlib.crc32(typ + dat) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", comp) + chunk(b"IEND", b""))

# ---------- resize (box / area average) ----------
def resize(w, h, rgba, tw, th):
    acc = [0.0] * (tw * th * 4)
    cnt = [0.0] * (tw * th)
    sx, sy = w / tw, h / th
    for y in range(h):
        ty = min(th - 1, int(y / sy))
        rowo = y * w * 4
        for x in range(w):
            tx = min(tw - 1, int(x / sx))
            o = (ty * tw + tx) * 4
            i = rowo + x * 4
            a = rgba[i+3] / 255.0
            acc[o] += rgba[i] * a; acc[o+1] += rgba[i+1] * a
            acc[o+2] += rgba[i+2] * a; acc[o+3] += a
            cnt[ty * tw + tx] += 1
    out = bytearray(tw * th * 4)
    for k in range(tw * th):
        c = cnt[k] or 1.0
        o = k * 4
        if acc[o+3] > 0.001:
            out[o] = int(max(0, min(255, acc[o] / acc[o+3])))
            out[o+1] = int(max(0, min(255, acc[o+1] / acc[o+3])))
            out[o+2] = int(max(0, min(255, acc[o+2] / acc[o+3])))
            out[o+3] = int(max(0, min(255, acc[o+3] / c * 255)))
    return out

def crop(w, h, rgba, x0, y0, x1, y1):
    cw, ch = x1 - x0, y1 - y0
    out = bytearray(cw * ch * 4)
    for y in range(ch):
        so = ((y0 + y) * w + x0) * 4
        out[y*cw*4:(y+1)*cw*4] = rgba[so:so + cw*4]
    return cw, ch, out

# ---------- 1) load + crop watermark region ----------
w, h, img = decode_png(SRC)
print("src", w, h)
# watermark sits in the bottom-right corner; crop to centered square that drops it
cw, ch, img = crop(w, h, img, 40, 20, 940, 920)
print("cropped", cw, ch)

# ---------- 2) Windows .ico (PNG-compressed entries) ----------
ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]
entries = []
for s in ICO_SIZES:
    px = resize(cw, ch, img, s, s)
    entries.append((s, encode_png(s, s, px)))
ico = struct.pack("<HHH", 0, 1, len(entries))
offs = 6 + 16 * len(entries)
blobs = b""
for s, png in entries:
    ico += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(png), offs)
    blobs += png
    offs += len(png)
open(os.path.join(OUT, "app.ico"), "wb").write(ico + blobs)
print("app.ico written")

# ---------- 3) Android mipmap icons ----------
MIP = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
def rounded_mask(sw, sh, radius):
    # supersampled rounded-rect alpha mask
    ss = 4
    m = bytearray(sw * sh)
    for y in range(sh):
        for x in range(sw):
            hit = 0
            for yy in range(ss):
                fy = y + (yy + 0.5) / ss
                cy = min(max(fy, radius), sh - radius)
                for xx in range(ss):
                    fx = x + (xx + 0.5) / ss
                    cx = min(max(fx, radius), sw - radius)
                    if (fx - cx) ** 2 + (fy - cy) ** 2 <= radius ** 2 or \
                       (radius <= fx <= sw - radius) or (radius <= fy <= sh - radius):
                        hit += 1
            m[y*sw + x] = int(255 * hit / (ss*ss))
    return m
# simple: rounded rect = inside test directly (antialias via 2x2)
def rounded_alpha(sw, sh, radius):
    m = bytearray(sw * sh)
    ss = 3
    for y in range(sh):
        for x in range(sw):
            hit = 0
            for yy in range(ss):
                fy = y + (yy + 0.5) / ss
                for xx in range(ss):
                    fx = x + (xx + 0.5) / ss
                    inside = True
                    if fx < radius and fy < radius:
                        inside = (fx-radius)**2 + (fy-radius)**2 <= radius**2
                    elif fx > sw-radius and fy < radius:
                        inside = (fx-(sw-radius))**2 + (fy-radius)**2 <= radius**2
                    elif fx < radius and fy > sh-radius:
                        inside = (fx-radius)**2 + (fy-(sh-radius))**2 <= radius**2
                    elif fx > sw-radius and fy > sh-radius:
                        inside = (fx-(sw-radius))**2 + (fy-(sh-radius))**2 <= radius**2
                    if inside: hit += 1
            m[y*sw+x] = int(255 * hit / (ss*ss))
    return m

res_dir = os.path.join(OUT, "..", "build", "android", "app", "src", "main", "res")
for name, s in MIP.items():
    px = resize(cw, ch, img, s, s)
    # square icon: slight rounding (13% radius) like modern launcher icons
    m = rounded_alpha(s, s, int(s * 0.13))
    for k in range(s*s):
        px[k*4+3] = min(px[k*4+3], m[k])
    d = os.path.join(res_dir, "mipmap-" + name)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "ic_launcher.png"), "wb").write(encode_png(s, s, px))
    # round icon: circular mask
    px2 = resize(cw, ch, img, s, s)
    m2 = bytearray(s*s)
    r = s / 2.0
    ss = 3
    for y in range(s):
        for x in range(s):
            hit = 0
            for yy in range(ss):
                fy = y + (yy+0.5)/ss
                for xx in range(ss):
                    fx = x + (xx+0.5)/ss
                    if (fx-r)**2 + (fy-r)**2 <= (r*0.98)**2: hit += 1
            m2[y*s+x] = int(255*hit/(ss*ss))
    for k in range(s*s):
        px2[k*4+3] = min(px2[k*4+3], m2[k])
    open(os.path.join(d, "ic_launcher_round.png"), "wb").write(encode_png(s, s, px2))
    print("mipmap-" + name, "ok")

# ---------- 4) TV banner 320x180 (artwork centered on navy canvas) ----------
BW, BH = 320, 180
banner = bytearray(BW*BH*4)
bg = (14, 21, 38, 255)  # deep navy #0e1526
for k in range(BW*BH):
    banner[k*4:k*4+4] = bytes(bg)
isize = 150
ipx = resize(cw, ch, img, isize, isize)
iox, ioy = (BW - isize)//2, (BH - isize)//2
for y in range(isize):
    for x in range(isize):
        so = (y*isize + x)*4
        a = ipx[so+3] / 255.0
        if a > 0.01:
            do = ((ioy+y)*BW + iox + x)*4
            for c in range(3):
                banner[do+c] = int(banner[do+c]*(1-a) + ipx[so+c]*a)
            banner[do+3] = 255
os.makedirs(os.path.join(res_dir, "drawable"), exist_ok=True)
open(os.path.join(res_dir, "drawable", "banner.png"), "wb").write(encode_png(BW, BH, banner))
print("banner ok")

# ---------- 5) Android 8+ adaptive icon (anydpi-v26) ----------
# canvas 432px (=108dp@xxxhdpi), visible/safe zone ~66dp -> artwork fits inside ~264px
FG = 432
fg = bytearray(FG*FG*4)  # transparent
asize = 256
apx = resize(cw, ch, img, asize, asize)
aox, aoy = (FG-asize)//2, (FG-asize)//2
for y in range(asize):
    for x in range(asize):
        so = (y*asize + x)*4
        a = apx[so+3] / 255.0
        if a > 0.01:
            do = ((aoy+y)*FG + aox + x)*4
            for c in range(3):
                fg[do+c] = int(fg[do+c]*(1-a) + apx[so+c]*a)
            fg[do+3] = int(max(fg[do+3], a*255))
open(os.path.join(res_dir, "drawable", "ic_launcher_fg.png"), "wb").write(encode_png(FG, FG, fg))
os.makedirs(os.path.join(res_dir, "values"), exist_ok=True)
open(os.path.join(res_dir, "values", "ic_launcher_colors.xml"), "w").write(
    "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n"
    "  <color name=\"ic_launcher_bg\">#0E1526</color>\n</resources>\n")
os.makedirs(os.path.join(res_dir, "mipmap-anydpi-v26"), exist_ok=True)
ADAPT = ("<?xml version=\"1.0\" encoding=\"utf-8\"?>\n"
         "<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n"
         "    <background android:drawable=\"@color/ic_launcher_bg\"/>\n"
         "    <foreground android:drawable=\"@drawable/ic_launcher_fg\"/>\n"
         "</adaptive-icon>\n")
open(os.path.join(res_dir, "mipmap-anydpi-v26", "ic_launcher.xml"), "w").write(ADAPT)
open(os.path.join(res_dir, "mipmap-anydpi-v26", "ic_launcher_round.xml"), "w").write(ADAPT)
print("adaptive icon ok")
print("ALL DONE")
