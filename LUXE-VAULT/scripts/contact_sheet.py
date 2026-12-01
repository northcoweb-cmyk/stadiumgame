"""Download Commons thumbnails for candidate review and build labelled contact sheets.
Usage: python3 -I contact_sheet.py cands.json thumbsdir sheetsdir key1 key2 ...
"""
import io, json, os, sys, time, urllib.request
from PIL import Image, ImageDraw

UA = "LuxeVaultAssetBot/1.0 (https://claude.ai; one-time asset fetch for an offline game build, attribution recorded)"
cands = json.load(open(sys.argv[1]))
tdir, sdir = sys.argv[2], sys.argv[3]
os.makedirs(tdir, exist_ok=True); os.makedirs(sdir, exist_ok=True)

def fetch(url, dest):
    if os.path.exists(dest): return True
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                open(dest, "wb").write(r.read()); return True
        except Exception as e:
            print("  retry", url[-60:], e, file=sys.stderr); time.sleep(8 * (attempt + 1))
    return False

for key in sys.argv[4:]:
    items = cands.get(key, [])
    tiles = []
    for i, c in enumerate(items):
        if not c.get("thumb"): continue
        dest = os.path.join(tdir, f"{key}__{i}.jpg")
        turl = c["thumb"].split("?")[0].replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")
        if fetch(turl, dest):
            time.sleep(1.2)
            try:
                im = Image.open(dest).convert("RGB"); im.thumbnail((300, 300))
                tiles.append((i, im))
            except Exception as e:
                print("bad", dest, e, file=sys.stderr)
    if not tiles: continue
    cols = 4; rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 310, rows * 330), (30, 30, 30))
    d = ImageDraw.Draw(sheet)
    for n, (i, im) in enumerate(tiles):
        x, y = (n % cols) * 310 + 5, (n // cols) * 330 + 25
        sheet.paste(im, (x, y))
        d.rectangle([x, y - 22, x + 40, y - 2], fill=(200, 160, 60))
        d.text((x + 6, y - 19), str(i), fill=(0, 0, 0))
    sheet.save(os.path.join(sdir, f"{key}.jpg"), quality=80)
    print("sheet", key, len(tiles), file=sys.stderr)
