"""Generate LUXE VAULT app icons and iPhone launch images (no external assets).
Usage: python3 -I make_icons.py public/icons
"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
GOLD = (214, 186, 128)
GOLD_HI = (240, 222, 178)
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"
for cand in ["/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf", "/usr/share/fonts/truetype/freefont/FreeSerif.ttf"]:
    if os.path.exists(cand):
        SERIF = cand
        break


def marble(w, h):
    img = Image.new("RGB", (w, h), (10, 9, 8))
    px = img.load()
    cx, cy = w / 2, h * 0.38
    for y in range(h):
        for x in range(w):
            d = math.hypot((x - cx) / w, (y - cy) / h)
            g = max(0.0, 0.16 - d * 0.22)
            vein = 0.02 * max(0.0, 1 - abs(((x * 0.7 + y) % (w * 0.9)) - w * 0.45) / 6)
            r = 10 + 255 * (g * 0.78 + vein)
            gg = 9 + 255 * (g * 0.66 + vein)
            b = 8 + 255 * (g * 0.43 + vein * 0.8)
            px[x, y] = (int(min(255, r)), int(min(255, gg)), int(min(255, b)))
    return img


def emblem(size, pad_ratio=0.0):
    s = size
    img = marble(s, s)
    d = ImageDraw.Draw(img)
    pad = s * (0.2 + pad_ratio)
    # outer and inner rings (watch bezel)
    for i, (rr, wdt, col) in enumerate([(0.5 - pad / s, max(2, s // 90), GOLD), (0.5 - pad / s - 0.035, max(1, s // 260), GOLD_HI)]):
        r = s * rr
        d.ellipse([s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r], outline=col, width=wdt)
    # hour markers
    r1 = s * (0.5 - pad / s - 0.055)
    r2 = r1 - s * 0.035
    for k in range(12):
        a = k / 12 * 2 * math.pi
        wdt = max(2, s // 120) if k % 3 == 0 else max(1, s // 300)
        d.line([s / 2 + math.sin(a) * r1, s / 2 - math.cos(a) * r1, s / 2 + math.sin(a) * r2, s / 2 - math.cos(a) * r2], fill=GOLD, width=wdt)
    font = ImageFont.truetype(SERIF, int(s * 0.25))
    text = "LV"
    bb = d.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text((s / 2 - tw / 2 - bb[0], s / 2 - th / 2 - bb[1]), text, font=font, fill=GOLD_HI)
    return img


for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (32, "favicon-32.png")]:
    big = emblem(512) if size != 512 else None
    im = (big or emblem(512)).resize((size, size), Image.LANCZOS)
    im.save(os.path.join(OUT, name), optimize=True)
emblem(512, pad_ratio=0.08).save(os.path.join(OUT, "icon-maskable-512.png"), optimize=True)


def splash(w, h, name):
    img = marble(w // 4, h // 4).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(2))
    e = emblem(360).resize((360, 360), Image.LANCZOS)
    mask = Image.new("L", (360, 360), 0)
    ImageDraw.Draw(mask).ellipse([4, 4, 356, 356], fill=255)
    img.paste(e, (w // 2 - 180, int(h * 0.42) - 180), mask)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(SERIF, 64)
    t = "L U X E   V A U L T"
    bb = d.textbbox((0, 0), t, font=font)
    d.text((w / 2 - (bb[2] - bb[0]) / 2, int(h * 0.42) + 240), t, font=font, fill=GOLD_HI)
    img.save(os.path.join(OUT, name), optimize=True)


splash(1179, 2556, "splash-1179x2556.png")
splash(1170, 2532, "splash-1170x2532.png")
print("icons written to", OUT)
