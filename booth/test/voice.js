// Verifies the dictation / tts / sample wiring against a mock of the artifact runtime.
const { chromium } = require('playwright'); const fs = require('fs');
const SP = '/tmp/claude-0/-home-user-stadiumgame/08253fb9-b1b6-5389-b246-80d61794e5d5/scratchpad/';
const THREE_JS = fs.readFileSync(SP + 't3/package/build/three.min.js');
const LOG = SP + 'voice.log'; fs.writeFileSync(LOG, ''); const log = (...a) => fs.appendFileSync(LOG, a.join(' ') + '\n');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    window.__ffTest = true;
    const calls = window.__calls = { start: 0, stop: 0, speak: [], sample: [], gesture: [] };
    const h = { partial: [], final: [], state: [], tstate: [] };
    let state = 'idle';
    const setState = (s, reason) => { state = s; h.state.forEach(f => f({ state: s, reason })); };
    const dictation = Object.freeze({
      start() { calls.start++; calls.gesture.push(!!(navigator.userActivation && navigator.userActivation.isActive)); setState('starting'); return new Promise(r => setTimeout(() => { setState('listening'); r(); }, 60)); },
      stop() { calls.stop++; return new Promise(r => setTimeout(() => { setState('idle', 'stopped'); r(); }, 30)); },
      active: () => state !== 'idle',
      onPartial(f) { h.partial.push(f); return () => {}; }, onFinal(f) { h.final.push(f); return () => {}; }, onState(f) { h.state.push(f); return () => {}; },
    });
    const tts = Object.freeze({
      speak(text) { if (state !== 'idle') return Promise.reject({ code: 'busy' }); calls.speak.push(text); h.tstate.forEach(f => f({ state: 'speaking' })); return new Promise(r => setTimeout(() => { h.tstate.forEach(f => f({ state: 'idle', reason: 'completed' })); r(); }, 300)); },
      stop() {}, onState(f) { h.tstate.push(f); return () => {}; },
    });
    const sample = Object.assign(async (input, opts) => { calls.sample.push({ input, opts }); await new Promise(r => setTimeout(r, 150)); return { text: 'Great question, partner. Watch Miller\'s line, they have been all over the Forge tonight.', truncated: false }; }, { json: async () => ({}), limits: async () => ({}) });
    window.__mock = { emitPartial: t => h.partial.forEach(f => f({ text: t })), emitFinal: t => h.final.forEach(f => f({ text: t })) };
    const caps = { dictation, tts, sample };
    window.claude = Object.freeze({ use: name => new Promise(r => setTimeout(() => r(caps[name] || null), 50)) });
  });
  await p.route('**/three.min.js', r => r.fulfill({ body: THREE_JS, contentType: 'application/javascript' }));
  await p.route('https://fonts.googleapis.com/**', r => r.fulfill({ body: '', contentType: 'text/css' }));
  await p.goto('file://' + SP + 'wrapped.html'); await p.waitForTimeout(2000);
  log('typed form hidden (dictation available):', await p.evaluate(() => document.getElementById('typeForm').hidden));
  await p.fill('#fName', 'Sam Rivers');
  await p.click('#goAir');
  await p.evaluate(() => __faceoff.startGame());
  await p.waitForTimeout(1500);
  // hold Space → mic starts inside the key gesture
  await p.keyboard.down('Space'); await p.waitForTimeout(300);
  log('after space down: start calls', await p.evaluate(() => __calls.start), 'gesture active at start():', await p.evaluate(() => __calls.gesture[0]), 'button live:', await p.evaluate(() => document.getElementById('micBtn').classList.contains('live')));
  // live words: partials then a final
  const carrier = await p.evaluate(() => { const o = __faceoff.sim.S.puck.owner || __faceoff.sim.onIce.find(s => !s.goalie); return __faceoff.sim.P(o.pid).last; });
  await p.evaluate(c => { __mock.emitPartial(c); __mock.emitPartial(c + ' carries it'); __mock.emitPartial(c + ' carries it over the blue'); __mock.emitFinal(c + ' carries it over the blue line.'); }, carrier);
  await p.waitForTimeout(400);
  log('words processed:', await p.evaluate(() => __faceoff.A.words), 'vocab:', await p.evaluate(() => [...__faceoff.A.vocab].join(',')), 'correct names:', await p.evaluate(() => __faceoff.A.correct), 'CC:', await p.evaluate(() => document.getElementById('ccMe').textContent));
  // ask Denny a question while still holding Space: Denny must answer in captions, not speak (mic live)
  await p.evaluate(() => __mock.emitFinal('Denny, what are you seeing from the Blizzard so far?'));
  await p.waitForTimeout(1500);
  log('sample calls:', await p.evaluate(() => __calls.sample.length), 'tts speaks while mic live:', await p.evaluate(() => __calls.speak.length), 'denny caption:', await p.evaluate(() => document.getElementById('anaText').textContent));
  const prompt = await p.evaluate(() => __calls.sample[0] && __calls.sample[0].input);
  log('prompt mentions partner words:', prompt && prompt.includes('what are you seeing'), 'has score line:', prompt && /Score: Blizzard \d+, Forge \d+/.test(prompt), 'modelTier:', await p.evaluate(() => __calls.sample[0] && __calls.sample[0].opts.modelTier));
  await p.keyboard.up('Space'); await p.waitForTimeout(400);
  log('after space up: stop calls', await p.evaluate(() => __calls.stop), 'button live:', await p.evaluate(() => document.getElementById('micBtn').classList.contains('live')));
  // toss to Denny with mic off → he should speak out loud
  await p.keyboard.press('d'); await p.waitForTimeout(1500);
  log('tts speaks after toss (mic off):', await p.evaluate(() => __calls.speak.length), JSON.stringify(await p.evaluate(() => __calls.speak[0])));
  log('errors', JSON.stringify(errs));
  await b.close();
})();
