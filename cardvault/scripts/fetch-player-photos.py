#!/usr/bin/env python3
"""
Fetch freely licensed player photos from Wikimedia Commons and bundle them into
CARDVAULT (public/images/players/<id>.jpg) so they work offline.

Only files whose Commons license is CC BY, CC BY-SA, CC0 or Public Domain are
used. Anything else is skipped and that player keeps the illustrated jersey art.
Attribution for every photo is written to src/data/players/photos.json and shown
in the app (card detail + Settings > Photo credits).

Usage:  python3 scripts/fetch-player-photos.py [--force] [player_id ...]
Needs:  Python 3.9+ and Pillow (pip install pillow)
Hosts:  commons.wikimedia.org (API) and upload.wikimedia.org (images)
"""
import io
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "images" / "players"
CREDITS = ROOT / "src" / "data" / "players" / "photos.json"
UA = "CardVaultAssetFetcher/1.0 (offline asset build script for a card collecting game)"
API = "https://commons.wikimedia.org/w/api.php"
SIZE = (400, 520)  # card photo window aspect (~0.77)

# player id -> (Commons category / article title, sport keyword for fallback search)
PLAYERS = {
    "wembanyama": ("Victor Wembanyama", "basketball"), "lebron": ("LeBron James", "basketball"), "curry": ("Stephen Curry", "basketball"),
    "doncic": ("Luka Dončić", "basketball"), "edwards": ("Anthony Edwards (basketball)", "basketball"), "tatum": ("Jayson Tatum", "basketball"),
    "durant": ("Kevin Durant", "basketball"), "giannis": ("Giannis Antetokounmpo", "basketball"), "jokic": ("Nikola Jokić", "basketball"),
    "sga": ("Shai Gilgeous-Alexander", "basketball"), "risacher": ("Zaccharie Risacher", "basketball"), "sarr": ("Alex Sarr", "basketball"),
    "castle": ("Stephon Castle", "basketball"), "sheppard": ("Reed Sheppard", "basketball"), "bronny": ("Bronny James", "basketball"),
    "holmgren": ("Chet Holmgren", "basketball"), "bmiller": ("Brandon Miller (basketball)", "basketball"), "henderson-s": ("Scoot Henderson", "basketball"),
    "athompson": ("Amen Thompson", "basketball"), "morant": ("Ja Morant", "basketball"), "booker": ("Devin Booker", "basketball"),
    "jaquez": ("Jaime Jaquez Jr.", "basketball"), "kgeorge": ("Keyonte George", "basketball"), "haliburton": ("Tyrese Haliburton", "basketball"),
    "brunson": ("Jalen Brunson", "basketball"), "zion": ("Zion Williamson", "basketball"), "embiid": ("Joel Embiid", "basketball"),
    "banchero": ("Paolo Banchero", "basketball"), "jordan": ("Michael Jordan", "basketball"), "kobe": ("Kobe Bryant", "basketball"),
    "shaq": ("Shaquille O'Neal", "basketball"),
    "mahomes": ("Patrick Mahomes", "football"), "allen": ("Josh Allen (quarterback)", "football"), "lamar": ("Lamar Jackson", "football"),
    "burrow": ("Joe Burrow", "football"), "daniels": ("Jayden Daniels", "football"), "cwilliams": ("Caleb Williams", "football"),
    "jefferson": ("Justin Jefferson", "football"), "brady": ("Tom Brady", "football"), "maye": ("Drake Maye", "football"),
    "mhj": ("Marvin Harrison Jr.", "football"), "nabers": ("Malik Nabers", "football"), "bowers": ("Brock Bowers", "football"),
    "lamb": ("CeeDee Lamb", "football"), "chase": ("Ja'Marr Chase", "football"), "nix": ("Bo Nix", "football"),
    "mccarthy": ("J. J. McCarthy", "football"), "odunze": ("Rome Odunze", "football"), "hurts": ("Jalen Hurts", "football"),
    "stroud": ("C. J. Stroud", "football"), "nacua": ("Puka Nacua", "football"), "mcconkey": ("Ladd McConkey", "football"),
    "bthomas": ("Brian Thomas Jr.", "football"), "barkley": ("Saquon Barkley", "football"), "henry": ("Derrick Henry", "football"),
    "bijan": ("Bijan Robinson", "football"),
    "ohtani": ("Shohei Ohtani", "baseball"), "trout": ("Mike Trout", "baseball"), "judge": ("Aaron Judge", "baseball"),
    "soto": ("Juan Soto", "baseball"), "acuna": ("Ronald Acuña Jr.", "baseball"), "betts": ("Mookie Betts", "baseball"),
    "ghenderson": ("Gunnar Henderson", "baseball"), "carroll": ("Corbin Carroll", "baseball"), "mantle": ("Mickey Mantle", "baseball"),
    "griffey": ("Ken Griffey Jr.", "baseball"), "skenes": ("Paul Skenes", "baseball"), "holliday": ("Jackson Holliday", "baseball"),
    "langford": ("Wyatt Langford", "baseball"), "chourio": ("Jackson Chourio", "baseball"), "delacruz": ("Elly De La Cruz", "baseball"),
    "witt": ("Bobby Witt Jr.", "baseball"), "jrodriguez": ("Julio Rodríguez", "baseball"),
    "mcdavid": ("Connor McDavid", "hockey"), "crosby": ("Sidney Crosby", "hockey"), "matthews": ("Auston Matthews", "hockey"),
    "gretzky": ("Wayne Gretzky", "hockey"), "bedard": ("Connor Bedard", "hockey"), "fantilli": ("Adam Fantilli", "hockey"),
    "carlsson": ("Leo Carlsson", "hockey"), "cooley": ("Logan Cooley", "hockey"), "lhughes": ("Luke Hughes (ice hockey)", "hockey"),
    "faber": ("Brock Faber", "hockey"), "mintyukov": ("Pavel Mintyukov", "hockey"), "rossi": ("Marco Rossi (ice hockey)", "hockey"),
    "mackinnon": ("Nathan MacKinnon", "hockey"), "kucherov": ("Nikita Kucherov", "hockey"), "makar": ("Cale Makar", "hockey"),
    "ovechkin": ("Alexander Ovechkin", "hockey"), "draisaitl": ("Leon Draisaitl", "hockey"), "pastrnak": ("David Pastrňák", "hockey"),
}
LEGENDS = {"jordan", "kobe", "shaq", "brady", "mantle", "griffey", "gretzky"}

FREE = re.compile(r"^(cc[ -]?by(-sa)?([ -]\d(\.\d)?)?|cc0|public domain|pd\b|pd-|attribution)", re.I)
NOT_FREE = re.compile(r"(\bnc\b|-nc|\bnd\b|-nd|non-?commercial|no ?deriv|fair use)", re.I)
REJECT = re.compile(
    r"(signature|signed|autograph|\bcard\b|logo|statue|mural|grave|plaque|\bhouse\b|jersey|shoe|sneaker|banner|ticket|poster|trophy|"
    r"wedding|cartoon|drawing|painting|wax|figure|billboard|stamp|coin|bobble|street|sign\b|\.svg|chart|map|book|cover|magazine|museum|exhibit)",
    re.I,
)


def norm(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c)).lower()


def strip_html(s: str) -> str:
    s = re.sub(r"<[^>]*>", "", s or "")
    for a, b in (("&amp;", "&"), ("&quot;", '"'), ("&#39;", "'"), ("&nbsp;", " ")):
        s = s.replace(a, b)
    return re.sub(r"\s+", " ", s).strip()


_last_download = [0.0]


def get(url: str, binary=False, tries=6):
    last = None
    for i in range(tries):
        # Be polite: Wikimedia rate-limits bursts from anonymous clients.
        wait = (2.5 if binary else 1.5) - (time.time() - _last_download[0])
        if wait > 0:
            time.sleep(wait)
        _last_download[0] = time.time()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "*/*" if binary else "application/json"})
            with urllib.request.urlopen(req, timeout=40) as r:
                data = r.read()
                if binary:
                    return data
                return json.loads(data.decode("utf-8"))
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 404 or e.code == 400:
                break
            time.sleep(30 * (i + 1) if e.code == 429 else 1.5 * (i + 1))
        except Exception as e:  # transient proxy errors, non-JSON error pages
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"request failed: {last}")


def query_all(params: dict):
    """Run an API query, following continuation so every page gets its imageinfo."""
    pages: dict = {}
    cont: dict = {}
    for _ in range(8):
        data = get(API + "?" + urllib.parse.urlencode({**params, **cont}))
        for pid, page in data.get("query", {}).get("pages", {}).items():
            if pid in pages:
                if page.get("imageinfo") and not pages[pid].get("imageinfo"):
                    pages[pid]["imageinfo"] = page["imageinfo"]
            else:
                pages[pid] = page
        if "continue" not in data:
            break
        cont = data["continue"]
    return list(pages.values())


def candidates(title: str, sport: str):
    props = {
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiextmetadatafilter": "LicenseShortName|Artist|LicenseUrl|DateTimeOriginal|Credit",
        "format": "json",
        "action": "query",
    }
    q = dict(props, generator="categorymembers", gcmtitle=f"Category:{title}", gcmtype="file", gcmlimit="100")
    pages = query_all(q)
    if len([p for p in pages if p.get("imageinfo")]) < 3:
        name = re.sub(r" \(.*\)$", "", title)
        q = dict(props, generator="search", gsrsearch=f'"{name}" {sport}', gsrnamespace="6", gsrlimit="40")
        pages += query_all(q)
    return pages


def score(pid: str, title: str, page: dict):
    info = (page.get("imageinfo") or [{}])[0]
    if info.get("mime") != "image/jpeg":
        return None
    md = info.get("extmetadata", {})
    lic = strip_html(md.get("LicenseShortName", {}).get("value", ""))
    if not lic or not FREE.search(lic) or NOT_FREE.search(lic):
        return None
    t = page["title"]
    nt = norm(t)
    name = re.sub(r" \(.*\)$", "", title)
    # Both first and last name must appear in the file name (avoids relatives/teammates in the category).
    tokens = [norm(x).strip(".") for x in name.replace(".", "").split(" ") if x not in ("Jr.", "Sr.", "Jr", "Sr")]
    hay = nt.replace("'", "").replace("_", " ").replace(".", "")
    if not all(tok.replace("'", "") in hay for tok in (tokens[0], tokens[-1])):
        return None
    if REJECT.search(t):
        return None
    w, h = info.get("width", 0), info.get("height", 0)
    if w < 300 or h < 300:
        return None
    s = 0.0
    if "crop" in nt:
        s += 4
    ratio = h / w
    if 1.0 <= ratio <= 1.8:
        s += 3
    elif ratio < 0.75:
        s -= 2
    if re.search(r"( and | with |&| vs\.? |team|celebrat|parade|ceremony|crowd|fans)", nt):
        s -= 3
    if w >= 800:
        s += 1
    m = re.search(r"(19|20)\d\d", md.get("DateTimeOriginal", {}).get("value", "") or t)
    if m and pid not in LEGENDS:
        s += max(0, int(m.group(0)) - 2012) * 0.25
    return s, info, lic, md


def process(pid: str, force: bool, credits: dict):
    title, sport = PLAYERS[pid]
    out = OUT / f"{pid}.jpg"
    if not force and pid in credits and out.exists():
        return "cached"
    best = None
    for page in candidates(title, sport):
        r = score(pid, title, page)
        if r and (best is None or r[0] > best[0]):
            best = (r[0], page, r[1], r[2], r[3])
    if not best:
        return "no free photo"
    _, page, info, lic, md = best
    # Standard thumbnail width served from upload.wikimedia.org
    # Prefer a standard-size thumbnail (Wikimedia only serves fixed widths), else the original.
    orig = info["url"].split("?")[0]
    m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w)/(\w\w)/(.+)$", orig)
    urls = []
    if m:
        ow, oh = info.get("width", 1), info.get("height", 1)
        need = max(SIZE[0], SIZE[1] * ow / oh)  # width needed so the crop isn't upscaled
        widths = [w for w in (500, 960, 1280) if w >= need][:1] + [330]
        for w in widths:
            if ow > w:
                urls.append(f"https://upload.wikimedia.org/wikipedia/commons/thumb/{m.group(1)}/{m.group(2)}/{m.group(3)}/{w}px-{m.group(3)}")
    urls.append(orig)
    raw = None
    for u in urls:
        try:
            raw = get(u, binary=True, tries=2)
            break
        except Exception:
            continue
    if raw is None:
        return "download failed"
    img = Image.open(io.BytesIO(raw))
    img = ImageOps.exif_transpose(img).convert("RGB")
    # Portrait crop anchored near the top so faces stay in frame.
    img = ImageOps.fit(img, SIZE, Image.LANCZOS, centering=(0.5, 0.22))
    OUT.mkdir(parents=True, exist_ok=True)
    img.save(out, "JPEG", quality=80, optimize=True, progressive=True)
    credits[pid] = {
        "file": f"/images/players/{pid}.jpg",
        "title": page["title"].removeprefix("File:"),
        "author": strip_html(md.get("Artist", {}).get("value", "")) or "Unknown author",
        "license": lic,
        "licenseUrl": md.get("LicenseUrl", {}).get("value", ""),
        "source": info.get("descriptionurl", ""),
    }
    return f"ok {lic} {out.stat().st_size // 1024}KB {page['title']}"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    credits = json.loads(CREDITS.read_text()) if CREDITS.exists() else {}
    ids = args or list(PLAYERS)
    skipped = []
    for pid in ids:
        try:
            res = process(pid, force or bool(args), credits)
        except Exception as e:  # keep going; that card keeps its jersey art
            res = f"error {e}"
        print(f"{pid:12} {res}", flush=True)
        if not res.startswith(("ok", "cached")):
            skipped.append(pid)
        CREDITS.write_text(json.dumps(credits, indent=2, ensure_ascii=False) + "\n")
        time.sleep(0.4)
    print(f"\n{len(credits)}/{len(PLAYERS)} players have a freely licensed photo.")
    if skipped:
        print("Jersey art kept for:", ", ".join(skipped))


if __name__ == "__main__":
    main()
