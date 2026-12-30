"""Render the app icon: a gold cross rising from an open book on a navy field.

    python3 tools/make_icons.py            # writes icons/apple-touch-icon.png, icon-192.png, icon-512.png
    python3 tools/make_icons.py out_dir    # writes the same files into out_dir

Drawn at 2048 px and scaled down for clean edges. All artwork stays inside the central
circle used by maskable icons (radius 40% of the size), so iOS corner rounding and Android
masks never clip it. Needs Pillow (pip install pillow).
"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

N = 2048
U = N / 1024.0          # artwork is designed on a 1024 grid
DEEP, NAVY, GOLD, PALE, IVORY = (7, 15, 33), (20, 38, 76), (201, 162, 74), (240, 217, 150), (250, 245, 232)


def P(x, y):
    return (x * U, y * U)


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(len(a)))


def bez(p0, p1, p2, p3, n=48):
    out = []
    for i in range(n + 1):
        t = i / n
        a = (1 - t) ** 3; b = 3 * (1 - t) ** 2 * t; c = 3 * (1 - t) * t * t; d = t ** 3
        out.append((a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]))
    return out


def radial(size, center, r, inner, outer, power=1.0):
    """A radial gradient image."""
    w, h = size
    g = Image.new("RGB", size)
    px = g.load()
    cx, cy = center
    for y in range(h):
        for x in range(w):
            t = min(1.0, math.hypot(x - cx, y - cy) / r) ** power
            px[x, y] = lerp(inner, outer, t)
    return g


def linear(size, p0, p1, stops):
    """A linear gradient between two points with colour stops [(t, rgb), ...]."""
    w, h = size
    g = Image.new("RGB", size)
    px = g.load()
    dx, dy = p1[0] - p0[0], p1[1] - p0[1]
    L = dx * dx + dy * dy
    for y in range(h):
        for x in range(w):
            t = max(0.0, min(1.0, ((x - p0[0]) * dx + (y - p0[1]) * dy) / L))
            for k in range(len(stops) - 1):
                if t <= stops[k + 1][0]:
                    a, b = stops[k], stops[k + 1]
                    px[x, y] = lerp(a[1], b[1], (t - a[0]) / max(1e-6, b[0] - a[0]))
                    break
    return g


def mask_of(poly):
    m = Image.new("L", (N, N), 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    return m


def fill(img, poly, src):
    img.paste(src, (0, 0), mask_of(poly))


def glow(img, poly_or_box, color, blur, alpha, ellipse=False):
    layer = Image.new("RGB", (N, N), color)
    m = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(m)
    (d.ellipse if ellipse else d.polygon)(poly_or_box, fill=int(255 * alpha))
    m = m.filter(ImageFilter.GaussianBlur(blur))
    img.paste(Image.composite(layer, img, m), (0, 0))


def screen(img, src, m):
    """Add light: screen-blend src into img through mask m."""
    lit = ImageChops.screen(img, src)
    img.paste(Image.composite(lit, img, m), (0, 0))


def render():
    small = 256  # gradients are computed small and scaled up (they are smooth)
    s = small / 1024.0
    bg = radial((small, small), (512 * s, 470 * s), 640 * s, (30, 54, 104), DEEP, 1.15).resize((N, N), Image.BICUBIC)
    img = bg.copy()

    # soft rays of light from behind the cross
    rays = Image.new("L", (N, N), 0)
    d = ImageDraw.Draw(rays)
    cx, cy = 512, 520
    for i in range(16):
        a = -math.pi / 2 + (i - 7.5) * 0.19
        w = 0.035 + 0.02 * (i % 3)
        d.polygon([P(cx, cy), P(cx + math.cos(a - w) * 700, cy + math.sin(a - w) * 700), P(cx + math.cos(a + w) * 700, cy + math.sin(a + w) * 700)], fill=34 if i % 2 else 22)
    fade = radial((small, small), (512 * s, 520 * s), 470 * s, (255, 255, 255), (0, 0, 0), 1.3).convert("L").resize((N, N), Image.BICUBIC)
    rays = ImageChops.multiply(rays, fade).filter(ImageFilter.GaussianBlur(10 * U))
    screen(img, Image.new("RGB", (N, N), PALE), rays)
    glow(img, [P(512 - 250, 520 - 250), P(512 + 250, 520 + 250)], (214, 170, 84), 120 * U, 0.42, ellipse=True)

    # the cross, slightly flared at its ends
    def flared(cx, top, bottom, arm_y, arm, w, flare):
        h = w / 2
        f = flare
        return [P(cx - h - f, top), P(cx + h + f, top), P(cx + h, top + 56), P(cx + h, arm_y - h),
                P(cx + arm - 56, arm_y - h), P(cx + arm, arm_y - h - f), P(cx + arm, arm_y + h + f), P(cx + arm - 56, arm_y + h),
                P(cx + h, arm_y + h), P(cx + h, bottom), P(cx - h, bottom), P(cx - h, arm_y + h),
                P(cx - arm + 56, arm_y + h), P(cx - arm, arm_y + h + f), P(cx - arm, arm_y - h - f), P(cx - arm + 56, arm_y - h),
                P(cx - h, arm_y - h), P(cx - h, top + 56)]
    cross = flared(512, 182, 700, 320, 140, 62, 6)
    glow(img, cross, (255, 214, 140), 30 * U, 0.4)
    gold = linear((small, small), (380 * s, 170 * s), (640 * s, 700 * s), [(0, (255, 240, 196)), (0.35, PALE), (0.7, GOLD), (1, (150, 112, 44))]).resize((N, N), Image.BICUBIC)
    fill(img, cross, gold)
    # a bright bevel on the cross's lit edges
    hi = Image.new("L", (N, N), 0)
    ImageDraw.Draw(hi).line(cross[:2] + [cross[2]], fill=150, width=int(5 * U))
    ImageDraw.Draw(hi).line([cross[16], cross[15], cross[14]], fill=110, width=int(4 * U))
    screen(img, Image.new("RGB", (N, N), IVORY), hi.filter(ImageFilter.GaussianBlur(2 * U)))

    # the open book
    gx, gy = 512, 656           # top of the gutter
    by = 812                    # bottom of the gutter
    L_top = bez(P(gx, gy), P(gx - 90, 610), P(gx - 210, 600), P(gx - 316, 622))
    L_bot = bez(P(gx - 316, 768), P(gx - 210, 746), P(gx - 90, 760), P(gx, by))
    R_top = [(2 * gx * U - x, y) for (x, y) in L_top]
    R_bot = [(2 * gx * U - x, y) for (x, y) in L_bot]
    left = L_top + L_bot
    right = R_top + R_bot
    # page block (thickness) under the pages
    thick = 22
    Lb = [(x, y + thick * U) for (x, y) in L_bot]
    Rb = [(x, y + thick * U) for (x, y) in R_bot]
    shadow = [P(200, 780), P(824, 780), P(812, 860), P(212, 860)]
    glow(img, shadow, (0, 0, 0), 30 * U, 0.55)
    fill(img, L_bot + R_bot[::-1] + Rb + Lb[::-1], Image.new("RGB", (N, N), (150, 112, 46)))
    # gilt edge lines on the page block
    d = ImageDraw.Draw(img)
    for k in range(1, 4):
        off = k * thick / 4 * U
        d.line([(x, y + off) for (x, y) in L_bot] + [(x, y + off) for (x, y) in R_bot[::-1]], fill=lerp((150, 112, 46), PALE, 0.55 - k * 0.1), width=int(2 * U))
    pageL = linear((small, small), (196 * s, 600 * s), (512 * s, 760 * s), [(0, (226, 206, 160)), (0.55, IVORY), (0.92, (236, 222, 188)), (1, (196, 170, 120))]).resize((N, N), Image.BICUBIC)
    pageR = linear((small, small), (828 * s, 600 * s), (512 * s, 760 * s), [(0, (214, 192, 146)), (0.55, (244, 236, 214)), (0.92, (228, 212, 176)), (1, (190, 162, 112))]).resize((N, N), Image.BICUBIC)
    fill(img, left, pageL)
    fill(img, right, pageR)
    # lines of text on each page, following the page curve
    d = ImageDraw.Draw(img)
    for side in (-1, 1):
        for k in range(5):
            t0 = 0.17 + k * 0.13
            pts = []
            for j in range(21):
                q = 0.12 + j / 20 * 0.74
                x = gx + side * (316 * (1 - (1 - q) ** 1.08))
                top = 600 + 22 * (abs(q - 0.66) * 1.6) - 18 * math.sin(q * math.pi)
                bot = 760 - 18 * math.sin(q * math.pi) + 8 * q
                y = top + (bot - top) * t0 + 8 * (1 - q) ** 2
                pts.append(P(x, y))
            if k == 4:
                pts = pts[:13] if side < 0 else pts[:16]
            d.line(pts, fill=(176, 150, 104), width=int(5 * U))
    # the gutter, shaded
    gut = Image.new("L", (N, N), 0)
    ImageDraw.Draw(gut).line([P(gx, gy), P(gx, by)], fill=160, width=int(22 * U))
    gut = gut.filter(ImageFilter.GaussianBlur(12 * U))
    img.paste(Image.composite(Image.new("RGB", (N, N), (120, 92, 50)), img, gut), (0, 0))
    ImageDraw.Draw(img).line([P(gx, gy + 2), P(gx, by - 2)], fill=(130, 100, 52), width=int(3 * U))
    # gold rim on the page tops
    ImageDraw.Draw(img).line(L_top, fill=PALE, width=int(3 * U))
    ImageDraw.Draw(img).line(R_top, fill=PALE, width=int(3 * U))

    # a faint vignette
    vig = radial((small, small), (512 * s, 500 * s), 760 * s, (0, 0, 0), (255, 255, 255), 2.2).convert("L").resize((N, N), Image.BICUBIC)
    img.paste(Image.composite(Image.new("RGB", (N, N), DEEP), img, vig.point(lambda v: int(v * 0.55))), (0, 0))
    return img


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    big = render()
    for name, size in (("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)):
        big.resize((size, size), Image.LANCZOS).save(os.path.join(out, name), optimize=True)
        print("wrote", os.path.join(out, name))


if __name__ == "__main__":
    main()
