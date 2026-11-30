#!/usr/bin/env python3
"""
Cut each bundled player photo out of its background (like a real card's
player cut-out) and save it as a transparent WebP next to the photo.

Usage:  pip install "rembg[cpu]"  then  python3 scripts/make-cutouts.py [--force]
Output: public/images/players/cut/<id>.webp and a "cutout" field in src/data/players/photos.json
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageFilter
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parent.parent
PHOTOS = ROOT / "public" / "images" / "players"
OUT = PHOTOS / "cut"
CREDITS = ROOT / "src" / "data" / "players" / "photos.json"


def main():
    force = "--force" in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    credits = json.loads(CREDITS.read_text())
    session = new_session("isnet-general-use")
    for pid, entry in sorted(credits.items()):
        src = PHOTOS / f"{pid}.jpg"
        dest = OUT / f"{pid}.webp"
        if not src.exists():
            continue
        if force or not dest.exists():
            img = Image.open(src).convert("RGB")
            cut = remove(img, session=session, post_process_mask=True)
            # Clean the matte: drop faint haze and soften the edge by a hair.
            r, g, b, a = cut.split()
            a = a.point(lambda v: 0 if v < 24 else v).filter(ImageFilter.GaussianBlur(0.6))
            cut = Image.merge("RGBA", (r, g, b, a))
            cut.save(dest, "WEBP", quality=84, method=6)
            print(f"{pid:12} {dest.stat().st_size // 1024}KB", flush=True)
        entry["cutout"] = f"/images/players/cut/{pid}.webp"
    CREDITS.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + "\n")
    print(f"{sum(1 for e in credits.values() if 'cutout' in e)} cut-outs")


if __name__ == "__main__":
    main()
