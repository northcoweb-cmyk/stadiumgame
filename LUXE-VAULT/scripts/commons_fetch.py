"""Fetch selected Commons images (960px standard thumbnail or original if smaller).
Usage: python3 -I commons_fetch.py cands.json selection.json rawdir
"""
import json, os, subprocess, sys, time
UA = "LuxeVaultAssetBot/1.0 (https://claude.ai; one-time asset fetch for an offline game build, attribution recorded)"
cands = json.load(open(sys.argv[1])); sel = json.load(open(sys.argv[2])); out = sys.argv[3]
os.makedirs(out, exist_ok=True)
for wid, (key, idx) in sel.items():
    dest = os.path.join(out, wid + ".img")
    if os.path.exists(dest): continue
    c = cands[key][idx]
    orig = c["url"].split("?")[0]
    # Always request a standard thumbnail size (Wikimedia asks clients to avoid originals).
    t = (c.get("thumb") or "").split("?")[0].replace("https://thumb.wikimedia.org/", "https://upload.wikimedia.org/")
    w = c["w"] or 0
    size = 960 if w > 960 else 500 if w > 500 else 330 if w > 330 else 0
    url = t.replace("/330px-", f"/{size}px-") if (t and size) else orig
    for attempt in range(6):
        # curl is used because Wikimedia's robot policy filter rejects some library clients.
        code = subprocess.run(["curl", "-s", "-A", UA, "-o", dest + ".part", "-w", "%{http_code}", url],
                              capture_output=True, text=True).stdout.strip()
        if code == "200":
            os.replace(dest + ".part", dest)
            print("ok", wid, file=sys.stderr); break
        print("  retry", wid, code, file=sys.stderr); time.sleep(15 * (attempt + 1))
    time.sleep(5)
