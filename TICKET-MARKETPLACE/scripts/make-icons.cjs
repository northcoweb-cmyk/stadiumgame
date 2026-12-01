// Renders public/icon.svg to PNG app icons using the preinstalled Playwright Chromium.
const { chromium } = require("playwright");
const fs = require("fs");
(async () => {
  const svg = fs.readFileSync("public/icon.svg", "utf8");
  const b = await chromium.launch();
  for (const [name, s, pad] of [["icon-192.png", 192, 0], ["icon-512.png", 512, 0], ["apple-touch-icon.png", 180, 0]]) {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.setContent(`<html><body style="margin:0;background:#0a0a0a">${svg.replace("<svg ", `<svg width="${s}" height="${s}" `)}</body></html>`);
    await p.screenshot({ path: "public/" + name });
    await p.close();
  }
  await b.close();
})();
