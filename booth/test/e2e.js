const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
const page = fs.readFileSync(path.join(__dirname, '..', 'faceoff-live.html'), 'utf8');
const wrapped = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light}body{margin:0;font:14px system-ui}[hidden]{display:none!important}</style></head><body>${page}</body></html>`;
fs.writeFileSync(SP + 'wrapped.html', wrapped);
const vp = JSON.parse(process.argv[2] || '{"width":1280,"height":800}');
const tag = process.argv[3] || 'd';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.addInitScript(() => { window.__ffTest = true; });
  await p.goto('file://' + SP + 'wrapped.html');
  await p.waitForTimeout(2500);
  const shot = async n => { await p.screenshot({ path: `${SP}${tag}_${n}.png` }); };
  await shot('0setup');
  // horizontal overflow check
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log('horizontal overflow px', ov);
  await p.fill('#fName', 'Sam Rivers');
  await p.click('#goAir');
  await p.waitForTimeout(2500); await shot('1open');
  await p.evaluate(() => __faceoff.onSpeech('Good evening and welcome to Harborview Arena, the Blizzard host the Forge tonight. Denny what are your keys?', true));
  await p.waitForTimeout(4000);
  const st1 = await p.evaluate(() => ({ phase: __faceoff.show.phase, ifb: document.getElementById('ifbNow').textContent, denny: document.getElementById('anaText').textContent, prod: __faceoff.A.prodDone }));
  console.log('after open speech', JSON.stringify(st1));
  await p.evaluate(() => __faceoff.startGame());
  await p.waitForTimeout(6000); await shot('2live');
  // simulate calling: name the puck carrier a few times
  for (let i = 0; i < 4; i++) {
    await p.evaluate(() => { const o = __faceoff.sim.S.puck.owner; const n = o ? __faceoff.sim.P(o.pid).last : 'the puck'; __faceoff.onSpeech(n + ' carries it up the ice, looking for a pass', true); });
    await p.waitForTimeout(2500);
  }
  // fast-forward helper that waits out broadcast holds (replays, breaks) in real time
  const ffUntil = async (cond, maxReal = 90000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < maxReal) {
      const r = await p.evaluate(c => __faceoff.ff(40, new Function('return ' + c)), cond);
      if (await p.evaluate(c => !!(new Function('return ' + c))(), cond)) return true;
      if (r.hold) await p.waitForTimeout(1200);
    }
    return false;
  };
  const s0 = await p.evaluate(() => __faceoff.sim.S.score[0] + __faceoff.sim.S.score[1]);
  const gotGoal = await ffUntil(`__faceoff.sim.S.score[0] + __faceoff.sim.S.score[1] > ${s0}`);
  const g = await p.evaluate(() => { const f = __faceoff; const e = f.events.filter(e => e.type === 'goal').slice(-1)[0]; return { score: f.sim.S.score.slice(), text: e && e.text, scorer: e && f.sim.P(e.pids[0]).last }; });
  console.log('goal', gotGoal, JSON.stringify(g));
  await p.evaluate(s => __faceoff.onSpeech('He shoots, he scores! ' + s + ' with the goal!', true), g.scorer);
  await p.waitForTimeout(3500); await shot('3goal_close');
  await p.waitForTimeout(6000); await shot('4replay');
  const st2 = await p.evaluate(() => ({ replay: !!__faceoff.D.replay, shot: __faceoff.D.shot, hold: __faceoff.sim.S.hold, denny: document.getElementById('anaText').textContent }));
  console.log('during replay', JSON.stringify(st2));
  await p.waitForTimeout(16000);
  const st3 = await p.evaluate(() => ({ mode: __faceoff.sim.S.mode, hold: __faceoff.sim.S.hold, seq: __faceoff.D.seq.length, shot: __faceoff.D.shot, goalScores: __faceoff.A.goalScores }));
  console.log('after replay', JSON.stringify(st3));
  await shot('5after');
  await p.click('[data-view="booth"]'); await p.waitForTimeout(1500); await shot('6booth');
  await p.click('[data-view="program"]');
  // commercial break
  const gotBreak = await ffUntil(`__faceoff.show.phase === 'tossBreak' || __faceoff.show.phase === 'break'`);
  console.log('break reached', gotBreak, await p.evaluate(() => __faceoff.sim.S.clock.toFixed(1)));
  await p.evaluate(() => __faceoff.onSpeech('Stay with us, we will be right back', true));
  await p.waitForTimeout(9500); await shot('7ad');
  await p.waitForTimeout(16000);
  console.log('after break', await p.evaluate(() => __faceoff.show.phase + ' hold=' + __faceoff.sim.S.hold));
  // end of period → intermission
  const gotInter = await ffUntil(`__faceoff.show.phase === 'intermission' || __faceoff.show.phase === 'periodEnd'`, 150000);
  await p.waitForTimeout(8000); await shot('8inter');
  console.log('intermission', gotInter, await p.evaluate(() => __faceoff.show.phase));
  await p.evaluate(() => __faceoff.endIntermission());
  await p.waitForTimeout(3000);
  console.log('period', await p.evaluate(() => __faceoff.sim.S.period + ' ' + __faceoff.show.phase + ' ' + __faceoff.sim.S.mode));
  // rest of the game
  let fin = false; const t0 = Date.now();
  while (!fin && Date.now() - t0 < 200000) {
    fin = await ffUntil(`__faceoff.sim.S.mode === 'final' || __faceoff.show.phase === 'intermission'`, 60000);
    if (await p.evaluate(() => __faceoff.show.phase === 'intermission')) { await p.waitForTimeout(1000); await p.evaluate(() => __faceoff.endIntermission()); fin = false; }
    else if (await p.evaluate(() => __faceoff.sim.S.mode === 'final')) fin = true;
  }
  await p.waitForTimeout(16000); await shot('9final');
  console.log('final', await p.evaluate(() => ({ score: __faceoff.sim.S.score, period: __faceoff.sim.S.period, finalEl: !!document.getElementById('final'), grade: __faceoff.gradeNow().total })).then(JSON.stringify));
  console.log('ERRORS', errs.length, errs.slice(0, 8));
  await b.close();
})();
