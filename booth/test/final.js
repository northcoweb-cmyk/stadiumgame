const { chromium } = require('playwright'); const fs = require('fs');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
const LOG = SP + 'final.log'; fs.writeFileSync(LOG, ''); const log = (...a) => fs.appendFileSync(LOG, a.join(' ') + '\n');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { window.__ffTest = true; });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + SP + 'wrapped.html'); await p.waitForTimeout(2000);
  await p.selectOption('#fLen', '180');
  await p.click('#goAir'); await p.evaluate(() => __faceoff.startGame());
  // a goal call test: wait for a goal, speak
  for (let i = 0; i < 200; i++) {
    const st = await p.evaluate(() => { const f = __faceoff, S = f.sim.S; if (!S.hold) f.ff(30, () => S.mode === 'final' || f.show.phase === 'intermission' || f.show.phase === 'periodEnd'); return { mode: S.mode, phase: f.show.phase, hold: S.hold, per: S.period, fs: f.show.finalShown }; });
    if (i % 8 === 0) log(i, JSON.stringify(st), await p.evaluate(() => JSON.stringify({ holds: [...__faceoff.D.holdReasons], seq: __faceoff.D.seq.length, rep: !!__faceoff.D.replay, clock: __faceoff.sim.S.clock.toFixed(1) })));
    if (st.phase === 'intermission') await p.evaluate(() => __faceoff.endIntermission());
    if (st.mode === 'final') { log('final reached', JSON.stringify(st)); break; }
    await p.waitForTimeout(st.hold || st.phase === 'periodEnd' ? 1500 : 50);
  }
  for (let k = 0; k < 6; k++) { await p.waitForTimeout(4000); log(await p.evaluate(() => JSON.stringify({ phase: __faceoff.show.phase, fs: __faceoff.show.finalShown, el: !!document.getElementById('final'), mode: __faceoff.sim.S.mode }))); }
  await p.screenshot({ path: SP + 'final.png' });
  log('errors', errs);
  await b.close();
})();
