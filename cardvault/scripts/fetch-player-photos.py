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
Hosts:  commons.wikimedia.org (category + file pages) and upload.wikimedia.org (images)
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

# Files reviewed by hand and rejected (player not visible / not a playing or portrait shot).
EXCLUDE = {
    "File:Giannis Antetokounmpo Free Throw 2026 Denver.jpg",
    "File:Bo Nix.jpg",
    "File:Anthony Edwards Argentina v Egypt 7 July 2026-069 (cropped).jpg",
    "File:Andrew Benintendi, Jackie Bradley, Mookie Betts (34100896001) (cropped).jpg",
    "File:Joel Embiid layup 2019 (cropped).jpg",
    "File:Zach Wilson and Puka Nacua, Vegas Kickoff Classic, Brigham Young University (BYU) Cougars 24, University of Arizona Wildcats 16, Allegiant Stadium, Las Vegas, Nevada (51427825570) (cropped).jpg",
}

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


def get(url: str, binary=False, tries=4):
    last = None
    for i in range(tries):
        # Be polite: Wikimedia rate-limits bursts from anonymous clients.
        wait = 2.0 - (time.time() - _last_download[0])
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
            if e.code in (400, 404) or (binary and e.code == 429):
                break  # thumbnails: fall through to the next size instead of waiting
            time.sleep(45 if e.code == 429 else 1.5 * (i + 1))
        except Exception as e:  # transient proxy errors, non-JSON error pages
            last = e
            time.sleep(1.5 * (i + 1))
    raise RuntimeError(f"request failed: {last}")


COMMONS = "https://commons.wikimedia.org/wiki/"


def html(url: str) -> str:
    return get(url, binary=True).decode("utf-8", "replace")


def search_files(title: str, sport: str):
    """Fallback: Commons full-text search restricted to the File namespace."""
    name = re.sub(r" \(.*\)$", "", title)
    q = urllib.parse.urlencode({"search": f'"{name}" {sport}', "title": "Special:Search", "ns6": "1", "fulltext": "1", "limit": "60"})
    page = html("https://commons.wikimedia.org/w/index.php?" + q)
    files = []
    for m in re.finditer(r'href="/wiki/(File:[^"#?]+)"', page):
        f = urllib.parse.unquote(m.group(1)).replace("_", " ")
        if f not in files and re.search(r"\.jpe?g$", f, re.I):
            files.append(f)
    return files


def category_files(title: str):
    """File names listed on the player's Commons category page (empty if it doesn't exist)."""
    try:
        page = html(COMMONS + urllib.parse.quote("Category:" + title.replace(" ", "_")))
    except RuntimeError:
        return []
    files = []
    for m in re.finditer(r'href="/wiki/(File:[^"#?]+)"', page):
        f = urllib.parse.unquote(m.group(1)).replace("_", " ")
        if f not in files and re.search(r"\.jpe?g$", f, re.I):
            files.append(f)
    return files


def name_score(pid: str, title: str, f: str):
    """Rank a file by its name before fetching its page."""
    nt = norm(f)
    name = re.sub(r" \(.*\)$", "", title)
    tokens = [norm(x).strip(".") for x in name.replace(".", "").split(" ") if x not in ("Jr.", "Sr.", "Jr", "Sr")]
    hay = nt.replace("'", "").replace(".", "")
    if not all(tok.replace("'", "") in hay for tok in (tokens[0], tokens[-1])):
        return None
    if REJECT.search(f) or f in EXCLUDE:
        return None
    sc = 0.0
    if "crop" in nt:
        sc += 4
    if re.search(r"( and | with |&| vs\.? |team|celebrat|parade|ceremony|crowd|fans)", nt):
        sc -= 3
    m = re.search(r"(19|20)\d\d", f)
    if m and pid not in LEGENDS and not re.search(r"\(\d{8,}\)", f[: m.start() + 5]):
        sc += max(0, int(m.group(0)) - 2012) * 0.25
    return sc


def file_info(f: str):
    """License, author, size and original URL parsed from a Commons file page."""
    page = html(COMMONS + urllib.parse.quote(f.replace(" ", "_")))
    lic = re.search(r'class="licensetpl(?:&#95;|_)short"[^>]*>([^<]*)', page)
    link = re.search(r'class="licensetpl(?:&#95;|_)link"[^>]*>([^<]*)', page)
    dims = re.search(r"Original file.{0,200}?\(([\d,]+)\s*×\s*([\d,]+)\s*pixels", page, re.S)
    orig = re.search(r'https://upload\.wikimedia\.org/wikipedia/commons/[0-9a-f]/[0-9a-f]{2}/[^"?&]+', page)
    author = re.search(r">\s*Author\s*</t[dh]>\s*<td[^>]*>(.*?)</td>", page, re.S)
    return {
        "license": strip_html(lic.group(1)) if lic else "",
        "licenseUrl": strip_html(link.group(1)) if link else "",
        "width": int(dims.group(1).replace(",", "")) if dims else 0,
        "height": int(dims.group(2).replace(",", "")) if dims else 0,
        "url": orig.group(0) if orig else "",
        "author": strip_html(author.group(1))[:120] if author else "",
        "source": COMMONS + urllib.parse.quote(f.replace(" ", "_")),
    }


def process(pid: str, force: bool, credits: dict):
    title, _sport = PLAYERS[pid]
    out = OUT / f"{pid}.jpg"
    if not force and pid in credits and out.exists():
        return "cached"
    def rank(files):
        r = sorted(((name_score(pid, title, f), f) for f in files), key=lambda x: -(x[0] or -99))
        return [(sc, f) for sc, f in r if sc is not None]

    ranked = rank(category_files(title))
    if len(ranked) < 3:
        seen = {f for _, f in ranked}
        ranked += [x for x in rank(search_files(title, _sport)) if x[1] not in seen]
        ranked.sort(key=lambda x: -x[0])
    ranked = ranked[:6]
    if not ranked:
        return "no matching photo found"
    throttled = False
    for _, f in ranked:
        info = file_info(f)
        lic = info["license"]
        if not lic or not FREE.search(lic) or NOT_FREE.search(lic) or not info["url"]:
            continue
        ow, oh = info["width"] or 1000, info["height"] or 1000
        if min(ow, oh) < 300:
            continue
        need = max(SIZE[0], SIZE[1] * ow / oh)  # width needed so the crop isn't upscaled
        m = re.match(r"https://upload\.wikimedia\.org/wikipedia/commons/(\w)/(\w\w)/(.+)$", info["url"])
        urls = []
        if m:
            for w in [w for w in (500, 960, 1280) if w >= need][:1] + [330]:
                if ow > w:
                    urls.append(f"https://upload.wikimedia.org/wikipedia/commons/thumb/{m.group(1)}/{m.group(2)}/{m.group(3)}/{w}px-{m.group(3)}")
        if ow <= 1600:
            urls.append(info["url"])
        raw = None
        for u in urls:
            try:
                raw = get(u, binary=True, tries=1)
                break
            except Exception:
                continue
        if raw is None:
            throttled = True
            continue
        img = Image.open(io.BytesIO(raw))
        img = ImageOps.exif_transpose(img).convert("RGB")
        # Portrait crop anchored near the top so faces stay in frame.
        img = ImageOps.fit(img, SIZE, Image.LANCZOS, centering=(0.5, 0.22))
        OUT.mkdir(parents=True, exist_ok=True)
        img.save(out, "JPEG", quality=80, optimize=True, progressive=True)
        credits[pid] = {
            "file": f"/images/players/{pid}.jpg",
            "title": f.removeprefix("File:"),
            "author": info["author"] or "Unknown author",
            "license": lic,
            "licenseUrl": info["licenseUrl"],
            "source": info["source"],
        }
        return f"ok {lic} {out.stat().st_size // 1024}KB {f}"
    return "download throttled (retry later)" if throttled else "no freely licensed photo"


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
