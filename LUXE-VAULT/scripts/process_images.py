"""Crop, resize and compress verified Commons photos into public/watches/<brand>/,
and write src/data/image-manifest.json.

Usage:
  python3 -I process_images.py <cands.json> <rawdir> <review.json> <project_root>

review.json maps watchId -> {
  "key": candidate group, "idx": candidate index,
  "verification": "verified-reference" | "verified-model",
  "crop": [cx, cy, side]   # centre (0..1 of width/height) and side (fraction of the shorter edge)
  "photoShows": optional text, "notes": optional text
}
Watches in the catalog without an approved review entry are recorded as "missing".
"""
import html, json, os, re, sys
from PIL import Image, ImageOps

cands = json.load(open(sys.argv[1]))
raw = sys.argv[2]
review = json.load(open(sys.argv[3]))
root = sys.argv[4]
catalog = json.load(open(os.path.join(root, "src/data/watches.json")))["watches"]

def clean(s):
    s = re.sub(r"<[^>]+>", "", s or "")
    return html.unescape(re.sub(r"\s+", " ", s)).strip()

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")

records = []
for w in catalog:
    r = review.get(w["id"])
    if not r:
        records.append({"watchId": w["id"], "file": None, "source": "Wikimedia Commons", "sourceUrl": None, "author": None,
                        "license": None, "licenseUrl": None, "verification": "missing",
                        "notes": "No freely licensed photograph of this reference could be verified."})
        continue
    c = cands[r["key"]][r["idx"]]
    im = ImageOps.exif_transpose(Image.open(os.path.join(raw, r.get("raw", w["id"]) + ".img"))).convert("RGB")
    W, H = im.size
    cx, cy, side = r.get("crop", [0.5, 0.5, 1.0])
    s = side * min(W, H)
    x0 = min(max(0, cx * W - s / 2), W - s)
    y0 = min(max(0, cy * H - s / 2), H - s)
    sq = im.crop((round(x0), round(y0), round(x0 + s), round(y0 + s)))
    out_dir = os.path.join(root, "public/watches", slug(w["brand"]))
    os.makedirs(out_dir, exist_ok=True)
    big = sq.resize((min(720, sq.width), min(720, sq.width)), Image.LANCZOS)
    big.save(os.path.join(out_dir, w["id"] + ".webp"), "WEBP", quality=74, method=6)
    sq.resize((300, 300), Image.LANCZOS).save(os.path.join(out_dir, w["id"] + ".thumb.webp"), "WEBP", quality=70, method=6)
    rec = {
        "watchId": w["id"],
        "file": f"watches/{slug(w['brand'])}/{w['id']}.webp",
        "source": "Wikimedia Commons",
        "sourceUrl": c["page"],
        "sourceTitle": c["title"],
        "author": clean(c["artist"]) or "Unknown (see source page)",
        "license": c["license"],
        "licenseUrl": c.get("licenseUrl"),
        "verification": r["verification"],
        "modifications": "Cropped to square and resized/compressed to WebP for the game.",
    }
    if r.get("photoShows"): rec["photoShows"] = r["photoShows"]
    if r.get("notes"): rec["notes"] = r["notes"]
    records.append(rec)

meta = {
    "description": "Provenance of every watch photograph bundled with LUXE VAULT.",
    "policy": "Only photographs from Wikimedia Commons under free licences (public domain, CC0, CC BY, CC BY-SA) were used. "
              "Each was compared visually against the catalog reference. Replica/homage adverts, counterfeits, watermarked stock images, "
              "re-uploads of manufacturer marketing images and photos of printed catalogues were rejected. Watches with no acceptable photo are marked 'missing' and show a labelled placeholder.",
    "verificationLevels": {
        "verified-reference": "The file title/description states this exact reference and the photo visually matches it.",
        "verified-model": "The file documents the model; the reference was identified visually from case, dial and bezel details.",
        "missing": "No acceptable photo found; none is bundled.",
    },
}
json.dump({"meta": meta, "images": records}, open(os.path.join(root, "src/data/image-manifest.json"), "w"), indent=1, ensure_ascii=False)
ok = sum(1 for r in records if r["file"])
print(f"{ok} photos bundled, {len(records) - ok} missing")
