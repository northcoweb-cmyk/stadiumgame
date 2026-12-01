// Build-time helper (NOT needed to run the app): downloads freely licensed photos from
// Wikimedia Commons into public/images and writes src/data/images.json with attribution.
// Usage: node scripts/fetch-images.mjs
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const MANIFEST = {
  "venue-capital-one-arena": "File:Capital One Arena interior 2017-04-19.jpg",
  "venue-capital-one-arena-exterior": "File:Capital One Arena.jpeg",
  "venue-capital-one-arena-concert": "File:Muse Concert - Verizon Center - February 1, 2016.jpg",
  "venue-northwest-stadium": "File:FedExField 2020.jpg",
  "venue-nationals-park": "File:Nationals Park in 2021.jpg",
  "venue-nationals-park-pano": "File:Nationals Park Panorama 2011.05.02 - Washington Nationals v San Francisco Giants.jpg",
  "venue-cfg-bank-arena": "File:CFG Bank Arena.jpg",
  "venue-the-anthem": "File:The Anthem, Washington, DC 2021 - Statehood Now.jpg",
  "venue-eaglebank-arena": "File:Patriot Center Inside 2011.jpg",
  "venue-merriweather": "File:Merriweather Post Pavillion from the lawn.jpg",
  "venue-mt-bank-stadium": "File:M&T Bank Stadium 20220706.jpg",
  "venue-metlife-stadium": "File:New York Giants vs Detroit Lions - 20 nov. 2022 - MetLife Stadium - file 03.jpg",
  "venue-national-theatre": "File:The National Theatre - Washington DC (53840478595).jpg",
  "venue-warner-theatre": "File:Warner Theatre (Washington, D.C.) (53840386939).jpg",
  "venue-dar-constitution-hall": "File:DAR Constitution Hall (53843647157).jpg",
  "perf-pentatonix": "File:Pentatonix 2015.jpg",
  "perf-def-leppard": "File:Def Leppard (14825665090).jpg",
  "perf-gracie-abrams": "File:Gracie Abrams - 51938266823.jpg",
  "perf-tso": "File:Trans-Siberian Orchestra 2.jpg",
  "perf-trixie-mattel": "File:Trixie Mattel Portrait.jpg",
  "perf-riley-green": "File:Welcome Riley Green (7).jpg",
  "perf-jeff-dunham": "File:Jeff Dunham and Walter.jpg",
  "perf-fantasia": "File:Fantasia Barrino.jpg",
  "perf-brett-goldstein": "File:Brett Goldstein at the 2015 Sci-Fi-London Film Festival.jpg",
  "perf-morgan-jay": "File:Morgan Jay performs at the Wiltern in Los Angeles on April 11.jpg",
  "perf-nick-cannon": "File:Nick Cannon by David Shankbone.jpg",
  "perf-wwe-raw": "File:WWE Monday Night Raw (14527446394).jpg",
  "game-capitals": "File:VerizonCenterCaps19112007.jpg",
  "game-wizards": "File:Washington Wizards B-Ball Game (364283090).jpg",
  "game-gmu": "File:GMU basketball game.jpg",
  "game-army-navy": "File:125th playing of the Army-Navy football game attended by United States Secretary of Defense Lloyd Austin at Northwest Stadium, Landover, Maryland on December 14, 2024 - 2.jpg",
};

const strip = (s) => (s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const out = fs.existsSync("src/data/images.json") ? JSON.parse(fs.readFileSync("src/data/images.json", "utf8")) : {};
const titles = Object.values(MANIFEST);
const meta = {};
for (let i = 0; i < titles.length; i += 20) {
  const chunk = titles.slice(i, i + 20).join("|");
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=${encodeURIComponent(chunk)}&prop=imageinfo&iiprop=url|extmetadata|size&iiurlwidth=1400`;
  const j = await (await fetch(url, { headers: { "User-Agent": "ticket-marketplace-build/1.0" } })).json();
  const norm = {};
  for (const n of j.query.normalized || []) norm[n.to] = n.from;
  for (const p of Object.values(j.query.pages)) meta[norm[p.title] || p.title] = p;
}
fs.mkdirSync("public/images", { recursive: true });
fs.mkdirSync("scripts/.cache", { recursive: true });
for (const [key, title] of Object.entries(MANIFEST)) {
  if (out[key] && fs.existsSync(`public/images/${key}.jpg`)) continue;
  const p = meta[title];
  const ii = p?.imageinfo?.[0];
  if (!ii) { console.error("MISSING", key, title); continue; }
  const m = ii.extmetadata || {};
  const tmp = `scripts/.cache/${key}`;
  if (!fs.existsSync(tmp) || fs.statSync(tmp).size < 5000) {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    const src = ii.url.split("?")[0];
    for (let a = 0; a < 4 && !fs.existsSync(tmp); a++) {
      try { execFileSync("curl", ["-sSf", "-A", "ticket-marketplace-build/1.0 (educational project)", "-o", tmp, src]); } catch { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); await new Promise((r) => setTimeout(r, 60000 * (a + 1))); }
    }
    if (!fs.existsSync(tmp)) { console.error("FAILED", key); continue; }
    await new Promise((r) => setTimeout(r, 30000));
  }
  execFileSync("convert", [tmp, "-auto-orient", "-resize", "1400x1400>", "-strip", "-quality", "78", "-interlace", "Plane", `public/images/${key}.jpg`]);
  out[key] = {
    src: `images/${key}.jpg`,
    title: title.replace(/^File:/, "").replace(/\.\w+$/, ""),
    author: strip(m.Artist?.value) || "Unknown",
    license: strip(m.LicenseShortName?.value),
    licenseUrl: strip(m.LicenseUrl?.value) || null,
    sourceUrl: ii.descriptionurl,
    credit: strip(m.Credit?.value).slice(0, 200),
    dateTaken: strip(m.DateTimeOriginal?.value).slice(0, 40),
    modified: "Resized/re-encoded to max 1400px JPEG; otherwise unaltered (cropping is done visually via CSS object-fit).",
  };
  fs.writeFileSync("src/data/images.json", JSON.stringify(out, null, 2));
  console.log("ok", key, out[key].license, out[key].author.slice(0, 40));
}
fs.writeFileSync("src/data/images.json", JSON.stringify(out, null, 2));
