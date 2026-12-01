// Dev helper: search Wikimedia Commons for freely licensed photos and print license metadata.
// Usage: node scripts/commons-search.mjs "Capital One Arena"
const q = process.argv[2];
const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q)}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1400`;
const r = await fetch(url, { headers: { "User-Agent": "ticket-marketplace-build/1.0 (asset attribution script)" } });
const j = await r.json();
for (const p of Object.values(j.query?.pages || {})) {
  const ii = p.imageinfo?.[0]; if (!ii || !/jpeg|png/.test(ii.mime)) continue;
  const m = ii.extmetadata || {};
  const strip = (s) => (s || "").replace(/<[^>]+>/g, "").trim().slice(0, 70);
  console.log([p.title, `${ii.width}x${ii.height}`, strip(m.LicenseShortName?.value), strip(m.Artist?.value), strip(m.DateTimeOriginal?.value)].join(" | "));
}
