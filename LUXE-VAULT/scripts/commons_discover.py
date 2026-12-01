"""Discover candidate Wikimedia Commons photographs for each watch query.
Writes candidates JSON (title, thumb url, license, artist, description).
Usage: python3 -I commons_discover.py queries.json out.json
"""
import json, sys, time, urllib.parse, urllib.request
UA = "LuxeVaultAssetBot/1.0 (https://claude.ai; one-time asset fetch for an offline game build, attribution recorded)"
API = "https://commons.wikimedia.org/w/api.php"
def get(params):
    q = urllib.parse.urlencode(params)
    for attempt in range(6):
        try:
            req = urllib.request.Request(API + "?" + q, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.load(r)
        except Exception as e:
            wait = 10 * (attempt + 1)
            print("  retry", attempt, e, "wait", wait, file=sys.stderr); time.sleep(wait)
    return {}
queries = json.load(open(sys.argv[1]))
out = {}
try: out = json.load(open(sys.argv[2]))
except Exception: pass
for key, q in queries.items():
    if key in out: continue
    d = get({"action":"query","format":"json","generator":"search","gsrsearch":q,"gsrnamespace":6,
             "gsrlimit":14,"prop":"imageinfo","iiprop":"url|extmetadata|size|mime","iiurlwidth":330,
             "iiextmetadatafilter":"LicenseShortName|Artist|ImageDescription|LicenseUrl|AttributionRequired|Credit"})
    res = []
    for p in sorted((d.get("query",{}).get("pages",{}) or {}).values(), key=lambda p: p.get("index",99)):
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata",{})
        if not ii.get("mime","").startswith("image/") or "svg" in ii.get("mime",""): continue
        res.append({"title":p["title"],"thumb":ii.get("thumburl"),"url":ii.get("url"),"page":ii.get("descriptionurl"),
            "w":ii.get("width"),"h":ii.get("height"),
            "license":md.get("LicenseShortName",{}).get("value"),"licenseUrl":md.get("LicenseUrl",{}).get("value"),
            "artist":md.get("Artist",{}).get("value"),"desc":(md.get("ImageDescription",{}).get("value") or "")[:400]})
    out[key] = res
    print(key, len(res), file=sys.stderr)
    json.dump(out, open(sys.argv[2],"w"), indent=1)
    time.sleep(6)
