const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.goto('file://' + path.resolve(__dirname, 'rtest.html'));
  console.log('painted', await p.evaluate(() => paintDesk()));
  await p.evaluate(() => window.runTo(3, 'booth', 'game'));
  await p.screenshot({ path: SP + 'desk.png' });
  await b.close();
})();
