#!/usr/bin/env python3
"""
Download team, league and card-brand logos and bundle them into CARDVAULT
(public/images/logos) so they work offline.

- Team + league logos: ESPN's public logo CDN (dark-background variants when available).
- Topps + Upper Deck logos: Wikimedia Commons (public-domain text logos).

Logos are trademarks of their respective owners and are used here for
identification in a non-commercial fan game.

Usage:  python3 scripts/fetch-logos.py
Needs:  Python 3.9+ and Pillow
Hosts:  site.api.espn.com, a.espncdn.com, upload.wikimedia.org
"""
import io
import json
import re
import time
import unicodedata
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "images" / "logos"
MAP = ROOT / "src" / "data" / "logos.json"
UA = "CardVaultAssetFetcher/1.0 (offline asset build script for a card collecting game)"
SIZE = 192

LEAGUES = {"NBA": "basketball/nba", "NFL": "football/nfl", "MLB": "baseball/mlb", "NHL": "hockey/nhl"}
BRANDS = {
    "topps": "https://upload.wikimedia.org/wikipedia/commons/2/29/Topps_Logo.svg",
    "upperdeck": "https://upload.wikimedia.org/wikipedia/commons/0/04/Upper_Deck_Logo.svg",
}
# Teams that are no longer in ESPN's live team lists.
DIRECT = {"nhl-ari": "https://a.espncdn.com/i/teamlogos/nhl/500/ari.png"}


def get(url: str) -> bytes:
    last = None
    for i in range(4):
        try:
            # Wikimedia asks for a descriptive user agent; other hosts get Python's default.
            headers = {"User-Agent": UA} if "wikimedia" in url else {}
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except Exception as e:
            last = e
            time.sleep(2 * (i + 1))
    raise RuntimeError(f"{url}: {last}")


def norm(s: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]", "", s.lower())


def our_teams():
    src = (ROOT / "src" / "data" / "players" / "teams.ts").read_text()
    return [
        {"id": m.group(1), "sport": m.group(2), "full": m.group(3) + " " + m.group(4)}
        for m in re.finditer(r"t\('([\w-]+)', '(\w+)', '([^']+)', '([^']+)'", src)
    ]


def save_png(raw: bytes, path: Path):
    img = Image.open(io.BytesIO(raw)).convert("RGBA")
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img.thumbnail((SIZE, SIZE), Image.LANCZOS)
    canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    canvas.paste(img, ((SIZE - img.width) // 2, (SIZE - img.height) // 2), img)
    # Palette-compress (keeps transparency) so all logos stay small for offline caching.
    canvas.quantize(colors=200, method=Image.Quantize.FASTOCTREE).save(path, "PNG", optimize=True)


def main():
    (OUT / "teams").mkdir(parents=True, exist_ok=True)
    (OUT / "leagues").mkdir(parents=True, exist_ok=True)
    (OUT / "brands").mkdir(parents=True, exist_ok=True)
    result = {"teams": {}, "leagues": {}, "brands": {}}

    espn = {}
    for sport, path in LEAGUES.items():
        data = json.loads(get(f"https://site.api.espn.com/apis/site/v2/sports/{path}/teams"))
        for t in data["sports"][0]["leagues"][0]["teams"]:
            team = t["team"]
            logos = team.get("logos", [])
            dark = next((l["href"] for l in logos if "dark" in l.get("rel", [])), None)
            full = next((l["href"] for l in logos if "default" in l.get("rel", [])), logos[0]["href"] if logos else None)
            espn[(sport, norm(team["displayName"]))] = dark or full
        lg = f"https://a.espncdn.com/i/teamlogos/leagues/500/{sport.lower()}.png"
        save_png(get(lg), OUT / "leagues" / f"{sport.lower()}.png")
        result["leagues"][sport] = f"/images/logos/leagues/{sport.lower()}.png"
        print("league", sport)

    for t in our_teams():
        url = DIRECT.get(t["id"]) or espn.get((t["sport"], norm(t["full"])))
        if not url:
            print("MISSING", t["id"], t["full"])
            continue
        dest = OUT / "teams" / f"{t['id']}.png"
        if not dest.exists():
            save_png(get(url), dest)
        result["teams"][t["id"]] = f"/images/logos/teams/{t['id']}.png"
        print("team", t["id"])
        time.sleep(0.15)

    for name, url in BRANDS.items():
        dest = OUT / "brands" / f"{name}.svg"
        if not dest.exists():
            try:
                dest.write_bytes(get(url))
            except RuntimeError as e:
                print("brand download failed (re-run later):", name, e)
                continue
        result["brands"][name] = f"/images/logos/brands/{name}.svg"
        print("brand", name)
        time.sleep(1)

    MAP.write_text(json.dumps(result, indent=2) + "\n")
    print(f"\n{len(result['teams'])} team logos, {len(result['leagues'])} league logos, {len(result['brands'])} brand logos")


if __name__ == "__main__":
    main()
