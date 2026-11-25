const { chromium } = require('playwright'); const fs = require('fs');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + SP + 'wrapped.html'); await p.waitForTimeout(4000);
  console.log('fps setup', await p.evaluate(() => window.__fps));
  await p.click('#goAir'); await p.evaluate(() => __faceoff.startGame()); await p.waitForTimeout(4000);
  console.log('fps live', await p.evaluate(() => window.__fps));
  await b.close();
})();
