// Generates DATA_SOURCES.md and IMAGE_ATTRIBUTION.md from the bundled JSON.
import fs from "node:fs";
const events = JSON.parse(fs.readFileSync("src/data/events.json", "utf8"));
const venues = JSON.parse(fs.readFileSync("src/data/venues.json", "utf8"));
const images = JSON.parse(fs.readFileSync("src/data/images.json", "utf8"));
const vname = Object.fromEntries(venues.map((v) => [v.id, `${v.name} (${v.city}, ${v.state})`]));
let md = `# Event & venue data sources\n\nAll events were checked on **${events[0].checkedOn}**. Status: **official** = listed by a team, league, venue, promoter or institution; **press** = news outlet, press/tour announcement or official tourism listing; **listed** = only third-party listing sites (shown in the app as *Unconfirmed listing*).\n\nVerification was performed via search-engine-indexed copies of these pages (direct page fetches were blocked in the build sandbox). Schedules change — confirm with the official source.\n\n| Date | Time (ET) | Event | Venue | Status | Sources |\n|---|---|---|---|---|---|\n`;
for (const e of events) md += `| ${e.date}${e.endDate ? `–${e.endDate}` : ""} | ${e.time ?? "TBA"} | ${e.title} | ${vname[e.venueId]} | ${e.verification.status} | ${e.sources.map((s) => `[${s.label}](${s.url})`).join("<br>")} |\n`;
md += `\n## Venues\n\n| Venue | Address | Model | Section scheme | Sources |\n|---|---|---|---|---|\n`;
for (const v of venues) md += `| ${v.name} | ${v.address}, ${v.city}, ${v.state} ${v.zip} | ${Object.keys(v.layouts).join(", ")} (${v.modelAccuracy}) | ${v.sectionScheme} | ${v.sources.map((s) => `[${s.label}](${s.url})`).join("<br>")} |\n`;
fs.writeFileSync("DATA_SOURCES.md", md);
let im = `# Image attribution\n\nAll bundled photos come from Wikimedia Commons under the licenses below, resized to ≤1400 px JPEG. No AI-generated imagery is used; where no verified licensed photo is bundled, the app shows a typographic poster.\n\n| File | Title | Author | License | Source |\n|---|---|---|---|---|\n`;
for (const [k, v] of Object.entries(images)) im += `| public/${v.src} | ${v.title} | ${v.author} | ${v.licenseUrl ? `[${v.license}](${v.licenseUrl})` : v.license} | [Commons](${v.sourceUrl}) |\n`;
fs.writeFileSync("IMAGE_ATTRIBUTION.md", im);
console.log("docs written:", events.length, "events,", Object.keys(images).length, "images");
