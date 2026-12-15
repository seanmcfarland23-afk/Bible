import sys, math, random
from PIL import Image, ImageDraw, ImageFilter
motif, pct, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
S = 2; W, H = 1200 * S, 380 * S
NAVY, DEEP, GOLD, PALE, IVORY = (15, 31, 61), (7, 15, 33), (201, 162, 74), (240, 217, 150), (246, 241, 228)
SKY = {"mountain": (38, 58, 104), "sea": (22, 62, 98), "road": (88, 62, 84), "light": (30, 40, 86), "flame": (84, 40, 40),
       "scroll": (52, 46, 70), "city": (44, 48, 92), "desert": (104, 66, 58), "garden": (26, 72, 74), "throne": (58, 40, 98)}
random.seed(motif)
img = Image.new("RGB", (W, H), DEEP); d = ImageDraw.Draw(img, "RGBA")
lo = SKY.get(motif, SKY["scroll"])
for y in range(H):
    f = (y / H) ** 1.4
    d.line([(0, y), (W, y)], fill=tuple(int(DEEP[i] + (lo[i] - DEEP[i]) * f) for i in range(3)))
for _ in range(150):
    x, y, r = random.random() * W, random.random() * H * .62, random.choice([1, 1, 2, 3]) * S / 2
    d.ellipse([x - r, y - r, x + r, y + r], fill=IVORY + (random.randint(60, 210),))
def glow(cx, cy, r, col=PALE, a=120):
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
    gd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (a,))
    img.paste(Image.alpha_composite(img.convert("RGBA"), g.filter(ImageFilter.GaussianBlur(r * .55))).convert("RGB"))
def disc(cx, cy, r, col=PALE):
    glow(cx, cy, r * 3.2); ImageDraw.Draw(img).ellipse([cx - r, cy - r, cx + r, cy + r], fill=col)
def ridge(base, amp, col, freq=3.0, jag=0.0, ph=0.0):
    pts = [(0, H)]
    for i in range(0, 121):
        x = W * i / 120
        y = base - amp * (math.sin(i / 120 * math.pi * freq + ph) * .5 + .5) - jag * amp * abs(math.sin(i * 0.31 + ph * 3)) * .8
        pts.append((x, y))
    ImageDraw.Draw(img).polygon(pts + [(W, H)], fill=col)
def shade(k): return tuple(int(DEEP[i] * (1 - k) + NAVY[i] * k + lo[i] * k * .35) for i in range(3))
if motif == "mountain":
    disc(W * .72, H * .34, 46 * S); ridge(H * .78, H * .42, shade(1.0), 2.2, .5, .4); ridge(H * .86, H * .36, shade(.6), 3.1, .5, 2.0); ridge(H * .96, H * .22, shade(.2), 4.0, .3, 4.0)
elif motif == "sea":
    disc(W * .26, H * .28, 38 * S)
    for k in range(6): ridge(H * (.6 + k * .075), H * .035, shade(1 - k * .17), 9 + k * 2, 0, k * 1.3)
    d = ImageDraw.Draw(img); bx, by = W * .62, H * .63
    d.polygon([(bx - 70 * S, by), (bx + 70 * S, by), (bx + 48 * S, by + 26 * S), (bx - 48 * S, by + 26 * S)], fill=DEEP)
    d.line([(bx, by), (bx, by - 96 * S)], fill=DEEP, width=4 * S); d.polygon([(bx + 4 * S, by - 92 * S), (bx + 62 * S, by - 12 * S), (bx + 4 * S, by - 12 * S)], fill=GOLD)
elif motif == "road":
    disc(W * .5, H * .5, 50 * S, (236, 190, 120)); ridge(H * .72, H * .2, shade(1.0), 2.5, 0, 1.0); ridge(H * .84, H * .2, shade(.55), 3.2, 0, 3.0)
    d = ImageDraw.Draw(img, "RGBA"); pts = []
    for i in range(61):
        t = i / 60; pts.append((W * (.5 + .16 * math.sin(t * 5.2) * t), H * (.62 + .4 * t), 3 * S + 60 * S * t * t))
    d.polygon([(x - w, y) for x, y, w in pts] + [(x + w, y) for x, y, w in reversed(pts)], fill=GOLD + (215,))
elif motif == "light":
    cx, cy = W * .5, H * .44; glow(cx, cy, 150 * S, PALE, 150); d = ImageDraw.Draw(img, "RGBA")
    for i in range(24):
        a = i * math.pi / 12; L = (330 if i % 2 == 0 else 190) * S
        d.line([(cx, cy), (cx + math.cos(a) * L, cy + math.sin(a) * L)], fill=PALE + (90,), width=3 * S)
    d.ellipse([cx - 30 * S, cy - 30 * S, cx + 30 * S, cy + 30 * S], fill=IVORY); ridge(H * 1.0, H * .14, shade(.3), 2.0, 0, 0.5)
elif motif == "flame":
    for k in range(7):
        cx = W * (.2 + k * .1); hgt = H * (.34 + .3 * random.random()); wd = 46 * S
        glow(cx, H * .9 - hgt * .4, 90 * S, (230, 120, 50), 110); d = ImageDraw.Draw(img, "RGBA")
        d.polygon([(cx - wd, H), (cx - wd * .5, H - hgt * .55), (cx, H - hgt), (cx + wd * .55, H - hgt * .5), (cx + wd, H)], fill=(226, 138, 52, 235))
        d.polygon([(cx - wd * .5, H), (cx, H - hgt * .6), (cx + wd * .5, H)], fill=PALE + (240,))
    for _ in range(70):
        x, y = random.random() * W, random.random() * H * .8; d.ellipse([x, y, x + 3 * S, y + 3 * S], fill=(240, 180, 90, 200))
elif motif == "scroll":
    d = ImageDraw.Draw(img, "RGBA"); x0, x1, y0, y1 = W * .2, W * .8, H * .2, H * .98
    d.rectangle([x0, y0, x1, y1], fill=(236, 224, 196, 255))
    for xx in (x0, x1): d.rounded_rectangle([xx - 20 * S, y0 - 16 * S, xx + 20 * S, y1], radius=20 * S, fill=GOLD)
    y = y0 + 42 * S
    while y < y1 - 20 * S:
        x = x0 + 54 * S
        while x < x1 - 70 * S:
            L = random.randint(26, 120) * S; d.line([(x, y), (min(x + L, x1 - 54 * S), y)], fill=(70, 58, 60, 190), width=4 * S); x += L + 18 * S
        y += 30 * S
    disc(W * .9, H * .3, 20 * S)
elif motif == "city":
    disc(W * .8, H * .26, 34 * S); d = ImageDraw.Draw(img); x = 0
    while x < W:
        bw = random.randint(60, 150) * S; bh = random.randint(90, 230) * S; col = shade(random.choice([.35, .6, .9]))
        d.rectangle([x, H - bh, x + bw, H], fill=col)
        for c in range(0, bw, 30 * S): d.rectangle([x + c, H - bh - 14 * S, x + c + 16 * S, H - bh], fill=col)
        for _ in range(3):
            wx, wy = x + random.randint(10, 40) * S, H - random.randint(30, 80) * S
            if wx + 14 * S < x + bw: d.rectangle([wx, wy, wx + 10 * S, wy + 18 * S], fill=GOLD)
        x += bw
elif motif == "desert":
    cx = W * .7; g = Image.new("RGBA", (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(g)
    gd.rectangle([cx - 26 * S, 0, cx + 26 * S, H * .8], fill=(240, 160, 80, 210)); gd.rectangle([cx - 9 * S, 0, cx + 9 * S, H * .8], fill=PALE + (255,))
    img.paste(Image.alpha_composite(img.convert("RGBA"), g.filter(ImageFilter.GaussianBlur(14 * S))).convert("RGB"))
    ridge(H * .82, H * .16, (150, 104, 70), 1.6, 0, 0.3); ridge(H * .92, H * .16, (108, 74, 58), 2.3, 0, 2.2); ridge(H * 1.02, H * .14, (64, 46, 48), 3.0, 0, 4.1)
elif motif == "garden":
    disc(W * .2, H * .26, 34 * S); ridge(H * .84, H * .14, shade(1.0), 2.0, 0, 1.0); ridge(H * .96, H * .12, shade(.4), 2.8, 0, 3.0)
    d = ImageDraw.Draw(img, "RGBA"); tx, ty = W * .64, H * .86
    d.polygon([(tx - 18 * S, ty), (tx - 8 * S, ty - 130 * S), (tx + 8 * S, ty - 130 * S), (tx + 18 * S, ty)], fill=DEEP)
    for _ in range(34):
        a, r = random.random() * 6.28, random.random() * 104 * S; q = random.randint(22, 40) * S
        px, py = tx + math.cos(a) * r * 1.25, ty - 190 * S + math.sin(a) * r * .8
        d.ellipse([px - q, py - q, px + q, py + q], fill=random.choice([(34, 96, 84, 235), (48, 118, 96, 235), (24, 76, 70, 235)]))
    for _ in range(16):
        a, r = random.random() * 6.28, random.random() * 100 * S; px, py = tx + math.cos(a) * r * 1.2, ty - 190 * S + math.sin(a) * r * .75
        d.ellipse([px - 6 * S, py - 6 * S, px + 6 * S, py + 6 * S], fill=GOLD)
else:
    cx, cy = W * .5, H * 1.02; glow(cx, H * .72, 170 * S, PALE, 120); d = ImageDraw.Draw(img, "RGBA")
    for k, col in enumerate([PALE, GOLD, (150, 196, 170), (132, 160, 214), (170, 132, 210)]):
        r = (250 + k * 44) * S; d.arc([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=col + (220,), width=12 * S)
    for i in range(7):
        x = cx + (i - 3) * 92 * S; d.ellipse([x - 9 * S, H * .84, x + 9 * S, H * .84 + 18 * S], fill=PALE)
d = ImageDraw.Draw(img); d.rectangle([0, H - 10 * S, W, H], fill=DEEP); d.rectangle([0, H - 10 * S, max(6 * S, W * pct / 100), H], fill=GOLD)
img.resize((1200, 380), Image.LANCZOS).save(out)
