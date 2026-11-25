const { chromium, devices } = require('playwright'); const fs = require('fs');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [name, opt] of [['phone', devices['iPhone 13']], ['tablet', { viewport: { width: 1024, height: 768 } }]]) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { window.__ffTest = true; });
    await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
    await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
    await p.goto('file://' + SP + 'wrapped.html'); await p.waitForTimeout(2500);
    await p.screenshot({ path: SP + name + '_setup.png' });
    await p.click('#goAir'); await p.evaluate(() => __faceoff.startGame()); await p.waitForTimeout(3000);
    await p.screenshot({ path: SP + name + '_live.png', fullPage: false });
    const ov = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, scr: (r => [r.width|0, r.height|0])(document.getElementById('screen').getBoundingClientRect()) }));
    console.log(name, JSON.stringify(ov), 'errors', errs);
    await ctx.close();
  }
  await b.close();
})();
