const { chromium } = require('playwright'); const fs = require('fs');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log('CONSOLE', m.text()));
  await p.addInitScript(() => { window.__ffTest = true; });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  console.log('goto'); await p.goto('file://' + SP + 'wrapped.html'); console.log('loaded'); await p.waitForTimeout(1500);
  console.log('fps', await p.evaluate(() => window.__fps));
  await p.selectOption('#fLen', '180'); console.log('selected');
  await p.click('#goAir'); console.log('clicked');
  await p.evaluate(() => __faceoff.startGame()); console.log('started');
  for (let i = 0; i < 5; i++) { const t0 = Date.now(); const r = await p.evaluate(() => JSON.stringify(__faceoff.ff(2))); console.log('ff', r, Date.now() - t0, 'ms'); }
  await b.close();
})();
