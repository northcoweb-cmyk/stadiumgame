const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const THREE_JS = fs.readFileSync('/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/t3/package/build/three.min.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.goto('file://' + path.resolve(__dirname, 'rtest.html'));
  const shots = JSON.parse(process.argv[2] || '[[20,"program","game"]]');
  let i = 0;
  for (const [secs, view, shot, extra] of shots) {
    const t0 = Date.now();
    const mode = await p.evaluate(([a, b, c, d]) => window.runTo(a, b, c, d), [secs, view, shot, extra || {}]);
    await p.screenshot({ path: `/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/r${i++}.png` });
    console.log('shot', i - 1, view, shot, 'mode', mode, (Date.now() - t0) + 'ms');
  }
  console.log('errors', errs.slice(0, 10));
  await b.close();
})();
