/* ===================== FACEOFF LIVE: the broadcast ===================== */
(function () {
'use strict';
const H = window.HockeySim, TEAMS = H.TEAMS;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = a => a[(Math.random() * a.length) | 0];
const store = { get(k, d) { try { const v = localStorage.getItem('faceoff.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('faceoff.' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } } };

/* ---------------- core objects ---------------- */
const events = [];      // broadcast-side event log (sim events + annotations)
let sim, R, audio;
const audioQ = [];
sim = H.create({ seed: (Math.random() * 1e9) | 0, periodLen: 360, onEvent: e => onSimEvent(e), onSound: (k, p) => audioQ.push([k, p]) });
const S = sim.S;
R = window.ArenaRenderer.create($('cv'), sim, {});
audio = window.ArenaAudio.create();
const P = id => sim.P(id);
const nameOf = id => { const p = P(id); return p ? p.last : ''; };
const fullName = id => { const p = P(id); return p ? p.first + ' ' + p.last : ''; };
const teamName = t => TEAMS[t].name;
const ord = p => p === 1 ? '1st' : p === 2 ? '2nd' : p === 3 ? '3rd' : p === 4 ? 'OT' : (p - 3) + 'OT';
const clockTxt = c => { c = Math.max(0, c); if (c < 60) return (Math.floor(c * 10) / 10).toFixed(1); c = Math.ceil(c); return Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0'); };

const show = {
  phase: 'setup', name: '', micMode: 'ptt', voice: true, sponsor: 'Harbor Lane Realty', airT: 0, paused: false,
  breaksDone: {}, breakT: 0, interT: 0, finalShown: false, everSpoke: false, view: 'program', cc: true,
};

/* ---------------- capabilities: dictation, tts, sample ---------------- */
let dict = null, tts = null, sample = null;
const cap = { dictState: 'idle', ttsState: 'idle', dictTried: false };
function useCap(name) { try { return window.claude && window.claude.use ? window.claude.use(name).catch(() => null) : Promise.resolve(null); } catch (e) { return Promise.resolve(null); } }
useCap('dictation').then(d => {
  dict = d;
  if (!d) { $('typeForm').hidden = false; $('micLbl').textContent = 'Type your call below'; $('micBtn').disabled = true; return; }
  d.onPartial(({ text }) => onSpeech(text, false));
  d.onFinal(({ text }) => onSpeech(text, true));
  d.onState(({ state, reason }) => {
    cap.dictState = state;
    const b = $('micBtn');
    b.classList.toggle('live', state === 'listening');
    b.classList.toggle('starting', state === 'starting' || state === 'finishing');
    b.setAttribute('aria-pressed', state !== 'idle');
    if (state === 'idle' && reason && !['stopped', 'viewer_stopped', 'hidden'].includes(reason)) {
      if (reason === 'not_granted') { toast('Microphone is off for this page. Type your calls instead.', 'bad'); $('typeForm').hidden = false; }
      else if (reason === 'unavailable') { toast('Dictation isn\'t available in this browser. Type your calls instead.', 'bad'); $('typeForm').hidden = false; $('micBtn').disabled = true; }
      else if (reason === 'rate_limited') toast('Mic is busy, try again in a moment.', 'amber');
      else if (reason === 'upstream_error') toast('The speech service hiccuped. Press to talk again.', 'amber');
    }
    if (state === 'idle' && reason === 'viewer_stopped' && show.micMode === 'open') toast('Mic off. Press M or the mic button to go back on.', 'amber');
    micLabel();
  });
  micLabel();
});
useCap('tts').then(t => { tts = t; if (t) t.onState(({ state }) => { cap.ttsState = state; document.querySelector('.ana').classList.toggle('speaking', state === 'speaking'); }); });
useCap('sample').then(s => { sample = s; });
function micLive() { return cap.dictState !== 'idle'; }
function micLabel() {
  const l = $('micLbl'); if (!dict) return;
  const st = cap.dictState;
  if (show.micMode === 'ptt') l.textContent = st === 'listening' ? 'On air: talking' : st === 'starting' ? 'Opening mic…' : 'Hold to talk';
  else l.textContent = st === 'listening' ? 'Mic open: click to close' : st === 'starting' ? 'Opening mic…' : 'Mic closed: click to open';
  $('micBtn').querySelector('kbd').textContent = show.micMode === 'ptt' ? 'Space' : 'M';
}
function micStart() {   // must run synchronously inside a click / key handler
  if (!dict) return;
  if (tts && cap.ttsState === 'speaking') { try { tts.stop(); } catch (e) { /* ignore */ } }
  cap.dictTried = true;
  dict.start().catch(err => {
    if (err && err.code === 'not_granted') { toast('Microphone permission was declined. You can type your calls below.', 'bad'); $('typeForm').hidden = false; }
    else if (err && err.code === 'no_gesture') toast('Press the mic button to start talking.', 'amber');
    else if (err && err.code === 'unavailable') { $('typeForm').hidden = false; }
  });
}
function micStop() { if (dict && micLive()) dict.stop().catch(() => {}); }

/* ---------------- speech → words ---------------- */
let phraseDone = 0, partialTxt = '', finals = [];
const transcript = [];
let lastWordT = -99, lastWordWall = 0;
const recentWords = [];
function tokens(text) { return text.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9'\- ]+/g, ' ').split(/\s+/).filter(Boolean); }
function onSpeech(text, isFinal) {
  const ws = tokens(text);
  if (isFinal) {
    for (let i = phraseDone; i < ws.length; i++) onWord(ws[i]);
    phraseDone = 0; partialTxt = '';
    const t = text.trim();
    if (t) { finals.push(t); if (finals.length > 6) finals.shift(); transcript.push({ t: S.t, period: S.period, clock: S.clock, text: t, phase: show.phase }); onPhrase(t); }
  } else {
    if (!text) { partialTxt = ''; return; }
    for (let i = phraseDone; i < ws.length - 1; i++) onWord(ws[i]);   // last partial word may still change
    phraseDone = Math.max(phraseDone, ws.length - 1);
    partialTxt = text;
  }
  renderMe();
}
function renderMe() {
  const last = finals.slice(-2).join(' ');
  $('meText').innerHTML = esc(last) + (partialTxt ? ' <span class="p">' + esc(partialTxt) + '</span>' : '');
  ccMe(last.split(' ').slice(-14).join(' '), partialTxt);
}
$('typeForm').addEventListener('submit', e => { e.preventDefault(); const v = $('typeIn').value.trim(); if (!v) return; $('typeIn').value = ''; onSpeech(v, true); });

/* ---------------- vocabulary ---------------- */
const KW = {
  goal: ['goal', 'goals', 'scores', 'score', 'scored', 'lamp', 'twine', 'back of the net', 'in the net', 'he shoots he scores', 'it\'s in', 'finds the net', 'buries it', 'snipes', 'snipe'],
  shot: ['shot', 'shoots', 'fires', 'slapshot', 'slap', 'wrister', 'wrist', 'one-timer', 'one timer', 'snapshot', 'rips', 'blast', 'lets it go', 'lets one go', 'shooting', 'backhand', 'wraparound', 'tip', 'tipped', 'deflection'],
  save: ['save', 'saves', 'stop', 'stops', 'stopped', 'glove', 'blocker', 'pad', 'pads', 'robbed', 'denied', 'turned away', 'kick', 'smothers', 'covers', 'holds on', 'freezes', 'snags', 'snatches', 'rebound', 'kicks it out'],
  hit: ['hit', 'hits', 'check', 'checks', 'checked', 'drilled', 'crunched', 'levels', 'flattened', 'hammered', 'bodycheck', 'body check', 'boards', 'rubs out', 'lays', 'smashed', 'knocked'],
  post: ['post', 'crossbar', 'iron', 'pipe', 'bar', 'clang', 'ring'],
  block: ['block', 'blocks', 'blocked', 'gets in front', 'sacrifice'],
  penalty: ['penalty', 'penalties', 'tripping', 'hooking', 'slashing', 'roughing', 'boarding', 'charging', 'holding', 'interference', 'box', 'sin bin', 'two minutes', 'minor', 'whistle', 'arm up', 'power play', 'call'],
  breakaway: ['breakaway', 'alone', 'in alone', 'all alone', 'clear path', 'gets behind', 'free'],
  oddman: ['two on one', '2-on-1', '3-on-2', 'three on two', 'odd man', 'odd-man', 'rush', 'outnumbered'],
  faceoff: ['faceoff', 'face-off', 'draw', 'wins it', 'drop', 'puck drop'],
  icing: ['icing', 'iced'], offside: ['offside', 'off side', 'offsides'],
  takeaway: ['steal', 'steals', 'strips', 'pokes', 'poke', 'takeaway', 'picks off', 'intercepts', 'turnover', 'picked off'],
  excite: ['wow', 'unbelievable', 'incredible', 'what a', 'oh my', 'yes', 'huge', 'amazing', 'beauty', 'spectacular', 'are you kidding', 'how about that', 'oh baby', 'holy', 'massive', 'enormous', 'sensational', 'brilliant', 'unreal', 'goal goal', 'bang', 'boom', 'robbery', 'larceny', 'highway robbery'],
};
const VOCAB = ['blue line', 'red line', 'slot', 'crease', 'five hole', 'five-hole', 'top shelf', 'top cheese', 'bar down', 'breakaway', 'odd man', 'two on one', 'forecheck', 'backcheck', 'dump', 'chip', 'rebound', 'screen', 'tip', 'deflection', 'one-timer', 'one timer', 'wraparound', 'the point', 'half wall', 'neutral zone', 'zone entry', 'cycle', 'pinch', 'clear', 'penalty kill', 'power play', 'shorthanded', 'glove side', 'blocker side', 'short side', 'far side', 'stick side', 'the dot', 'circle', 'high slot', 'wrister', 'slapshot', 'backhand', 'boards', 'icing', 'offside', 'faceoff', 'save percentage', 'shots on goal', 'empty net', 'hat trick', 'butterfly', 'goaltender', 'netminder', 'winger', 'defenseman', 'centerman', 'line change', 'change on the fly', 'stretch pass', 'saucer pass', 'drop pass', 'tape to tape', 'between the legs', 'dangle', 'deke', 'snipe', 'sniper', 'grinder', 'enforcer', 'rush', 'odd-man'];
const nameIndex = {};
sim.players.forEach(p => { nameIndex[p.last.toLowerCase()] = p.id; nameIndex[String(p.num)] = nameIndex[String(p.num)] ?? p.id; });
const firstIndex = {}; sim.players.forEach(p => { firstIndex[p.first.toLowerCase()] = p.id; });
const NUMWORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, nine: 9, eleven: 11, thirteen: 13, fourteen: 14, seventeen: 17, nineteen: 19 };
function lev1(a, b) { // edit distance ≤ 1 for fuzzy names from speech-to-text
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function pidForWord(w, prev) {
  if (nameIndex[w] != null && isNaN(+w)) return nameIndex[w];
  if (/^\d+$/.test(w) && (prev === 'number' || prev === 'no' || prev === '#')) return nameIndex[w];
  if (/^#?\d+$/.test(w) && nameIndex[w.replace('#', '')] != null && w.length <= 3) return null;
  if (w.length >= 5) for (const k in nameIndex) if (isNaN(+k) && k.length >= 5 && lev1(w, k)) return nameIndex[k];
  return null;
}

/* ---------------- announcer scoring ---------------- */
const A = {
  majors: [], hits: 0, misses: 0, goalScores: [], liveT: 0, talkT: 0, deadAir: 0, silence: 0,
  correct: 0, wrong: 0, vocab: new Set(), excite: 0, prodDone: 0, prodMiss: 0, momentum: 0, bigExcite: 0,
  callLog: [], namesSaid: 0, words: 0, periodStats: {},
};
const MAJOR = new Set(['goal', 'save', 'post', 'penalty', 'breakaway', 'oddman', 'hit', 'block']);
function trackMajor(e) {
  if (!MAJOR.has(e.type)) return;
  if (e.type === 'hit' && !e.big) return;
  if (e.type === 'block' && Math.random() < 0.5) return;
  if (show.phase !== 'live') return;
  const m = { e, t: S.t, wall: performance.now(), type: e.type, pids: (e.pids || []).filter(x => x >= 0), nameHit: false, typeHit: false, status: 'pending', window: e.type === 'goal' ? 15 : 8.5, group: null };
  // group with an immediately preceding pending major (shot → save → rebound)
  const prev = A.majors[A.majors.length - 1];
  if (prev && prev.status === 'pending' && S.t - prev.t < 2.6) m.group = prev.group || prev;
  if (e.type === 'goal') { m.goalWord = false; m.scorerName = false; }
  A.majors.push(m); if (A.majors.length > 80) A.majors.shift();
}
function onWord(w) {
  show.everSpoke = true;
  A.words++;
  const now = S.t;
  const prev = recentWords[recentWords.length - 1];
  recentWords.push(w); if (recentWords.length > 14) recentWords.shift();
  lastWordT = now; lastWordWall = performance.now();
  const recent = ' ' + recentWords.join(' ') + ' ';
  const has = list => list.some(k => (k.includes(' ') || k.includes('-')) ? recent.endsWith(' ' + k + ' ') : k === w);
  // names
  let pid = pidForWord(w, prev);
  if (pid == null && /^\d+$/.test(w) && prev === 'number') pid = nameIndex[w];
  if (pid == null && NUMWORDS[w] && prev === 'number') pid = nameIndex[String(NUMWORDS[w])];
  if (pid != null) {
    A.namesSaid++;
    const inv = sim.involved(9);
    const ok = inv.has(pid) || S.mode !== 'live';
    if (S.mode === 'live' && show.phase === 'live') { if (ok) A.correct++; else A.wrong++; }
    spotFlash(pid);
    onNameSaid(pid);
  }
  // vocabulary & excitement
  for (const v of VOCAB) if (recent.endsWith(' ' + v + ' ')) A.vocab.add(v);
  if (has(KW.excite)) { A.excite++; const big = A.majors.find(m => (m.type === 'goal' || m.type === 'breakaway' || m.type === 'post' || (m.type === 'save' && m.e.big)) && now - m.t < 8); if (big) A.bigExcite++; }
  // match against pending majors
  for (const m of A.majors) {
    if (m.status !== 'pending' && m.status !== 'hit') continue;
    const age = now - m.t;
    if (age < -0.5 || age > m.window) continue;
    let hitNow = false;
    if (pid != null && m.pids.includes(pid)) { m.nameHit = true; hitNow = true; }
    const kws = KW[m.type] || [];
    if (has(kws)) { m.typeHit = true; hitNow = true; }
    if (m.type === 'save' && has(KW.shot)) { m.typeHit = true; hitNow = true; }
    if (m.type === 'goal') {
      if (has(KW.goal) && age < 8) m.goalWord = true;
      if (pid != null && pid === m.pids[0]) m.scorerName = true;
    }
    if (hitNow && m.status === 'pending') markHit(m);
  }
  producerWord(w, recent, pid);
}
function markHit(m) {
  const g = m.group || m;
  const members = A.majors.filter(x => x === g || x.group === g);
  if (members.some(x => x.status === 'hit')) { members.forEach(x => { if (x.status === 'pending') x.status = 'grouped'; }); return; }
  m.status = 'hit'; members.forEach(x => { if (x !== m && x.status === 'pending') x.status = 'grouped'; });
  A.hits++; A.momentum += m.type === 'goal' ? 0.05 : 0.018;
  const label = callLabel(m);
  logCall(true, label);
  if (m.type !== 'goal') toast('Called it: ' + label);
}
function callLabel(m) {
  const n = m.pids.length ? nameOf(m.pids[0]) : '';
  return ({ goal: 'Goal by ' + n, save: 'Save by ' + n, post: 'Post, ' + n, penalty: 'Penalty on ' + n, breakaway: n + ' breakaway', oddman: 'Odd-man rush', hit: 'Hit by ' + n, block: 'Block by ' + n })[m.type] || m.type;
}
function judgeMajors() {
  for (const m of A.majors) {
    if (m.type === 'goal' && !m.goalJudged && S.t - m.t >= m.window) {
      m.goalJudged = true;
      const sc = (m.goalWord ? 0.6 : 0) + (m.scorerName ? 0.4 : 0);
      A.goalScores.push(sc);
      if (sc >= 0.99) { toast('Perfect goal call: you called it and named ' + nameOf(m.pids[0]) + '.'); A.momentum += 0.06; }
      else if (sc > 0) toast(m.goalWord ? 'Goal call landed. Name the scorer next time.' : 'You named the scorer. Give us a big "GOAL!" next time.', 'amber');
      else { toast('Missed the goal call!', 'bad'); A.momentum -= 0.06; }
      if (m.status !== 'pending') continue;
    }
    if (m.status !== 'pending' || S.t - m.t < m.window) continue;
    {
      const g = m.group || m;
      const members = A.majors.filter(x => x === g || x.group === g);
      if (members.some(x => x.status === 'hit')) { m.status = 'grouped'; continue; }
      if (members.some(x => x.status === 'pending' && S.t - x.t < x.window)) continue;   // wait for the group
      members.forEach(x => { if (x.status === 'pending') x.status = 'miss'; });
      if (!show.everSpoke && !cap.dictTried) continue;
      A.misses++; A.momentum -= 0.02;
      logCall(false, callLabel(m));
    }
  }
}
function logCall(ok, label) {
  A.callLog.unshift({ ok, label, period: S.period, clock: S.clock });
  if (A.callLog.length > 60) A.callLog.pop();
  const li = document.createElement('li'); li.className = ok ? 'hit' : 'miss';
  li.innerHTML = `<time>${ord(S.period)} ${clockTxt(S.clock)}</time><span>${esc(label)}</span>`;
  $('callLog').prepend(li); while ($('callLog').children.length > 60) $('callLog').lastChild.remove();
}
function gradeNow() {
  const conf = clamp(A.liveT / 240, 0, 1);          // the first few minutes lean on a neutral prior
  const calls = (A.hits + 2.1) / (A.hits + A.misses + 3);
  const goals = A.goalScores.length ? (A.goalScores.reduce((a, b) => a + b, 0) + 0.7) / (A.goalScores.length + 1) : 0.7;
  const talk = lerp(0.72, A.liveT ? clamp(A.talkT / A.liveT * 1.15, 0, 1) : 0.72, clamp(A.liveT / 90, 0, 1));
  const acc = (A.correct + 3) / (A.correct + A.wrong + 3.5);
  const color = lerp(0.65, Math.min(1, A.vocab.size / 10) * 0.6 + Math.min(1, (A.excite + A.bigExcite) / 6) * 0.4, conf);
  const prod = (A.prodDone + 1.4) / (A.prodDone + A.prodMiss + 2);
  const total = calls * 0.3 + goals * 0.16 + talk * 0.22 + acc * 0.1 + color * 0.12 + prod * 0.1;
  return { total: Math.round(total * 100), parts: { calls, goals, talk, acc, color, prod } };
}
function letter(n) { return n >= 92 ? 'A+' : n >= 85 ? 'A' : n >= 79 ? 'B+' : n >= 72 ? 'B' : n >= 66 ? 'C+' : n >= 58 ? 'C' : n >= 48 ? 'D' : 'F'; }
function gradeReady() { return show.everSpoke || A.liveT > 30; }

/* ---------------- viewers ---------------- */
const V = { n: 0, target: 1180000, hist: [], peak: 0, sum: 0, cnt: 0 };
function updateViewers(dt) {
  if (show.phase === 'setup') return;
  const g = gradeNow().total;
  const close = Math.abs(S.score[0] - S.score[1]) <= 1 ? 0.06 : 0;
  const late = S.period >= 3 ? 0.05 : 0;
  A.momentum *= Math.pow(0.985, dt);
  const silentLive = show.phase === 'live' && S.mode === 'live' && A.silence > 6;
  if (silentLive) A.momentum -= 0.004 * dt;
  A.momentum = clamp(A.momentum, -0.35, 0.3);
  V.target = 1180000 * (0.62 + 0.62 * g / 100) * (1 + A.momentum + close + late) * (show.phase === 'break' ? 0.97 : 1);
  if (!V.n) V.n = 1020000;
  V.n += (V.target - V.n) * Math.min(1, dt * 0.35) + (Math.random() - 0.5) * 900 * dt * 60 * 0.05;
  V.peak = Math.max(V.peak, V.n); V.sum += V.n * dt; V.cnt += dt;
}
let vPrev = 0;
function drawViewers() {
  const el = $('viewers');
  if (show.phase === 'setup') { el.textContent = '—'; return; }
  el.textContent = Math.round(V.n).toLocaleString('en-US');
  el.className = V.n > vPrev + 400 ? 'up' : V.n < vPrev - 400 ? 'down' : '';
  vPrev = V.n;
  V.hist.push(V.n); if (V.hist.length > 120) V.hist.shift();
  const c = $('vSpark'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  if (V.hist.length < 2) return;
  const lo = Math.min(...V.hist), hi = Math.max(...V.hist), rng = Math.max(1, hi - lo);
  g.beginPath(); V.hist.forEach((v, i) => { const x = i / (V.hist.length - 1) * (c.width - 4) + 2, y = c.height - 3 - (v - lo) / rng * (c.height - 6); i ? g.lineTo(x, y) : g.moveTo(x, y); });
  g.strokeStyle = V.n >= V.hist[0] ? '#3ddc97' : '#ff6a5c'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(c.width - 2, c.height - 3 - (V.n - lo) / rng * (c.height - 6), 2, 0, 7); g.fill();
}

/* ---------------- producer (IFB) ---------------- */
const IFB = { cur: null, queue: [], doneCount: 0, history: [] };
function task(t) {   // { id, text, any:[], need:1, names:[], secs, pts, urgent, onDone }
  t.need = t.need || 1; t.got = new Set(); t.secs = t.secs || 12; t.start = performance.now();
  if (IFB.cur && IFB.cur.id === t.id) return;
  if (t.urgent || !IFB.cur) { if (IFB.cur && !IFB.cur.urgent) IFB.queue.unshift(IFB.cur); IFB.cur = t; t.start = performance.now(); }
  else { if (!IFB.queue.find(q => q.id === t.id)) IFB.queue.push(t); }
  renderIFB();
}
function producerWord(w, recent, pid) {
  const t = IFB.cur; if (!t || t.done) return;
  for (const k of t.any || []) if ((k.includes(' ') ? recent.endsWith(' ' + k + ' ') : k === w)) t.got.add(k);
  if (pid != null && (t.names || []).includes(pid)) t.got.add('#' + pid);
  if (t.fn && t.fn(w, recent, pid)) t.got.add('fn');
  if (t.got.size >= t.need) {
    t.done = true; A.prodDone++; A.momentum += 0.025;
    $('ifbNow').className = 'ifb-now done'; $('ifbNow').textContent = pick(['Perfect. That\'s the one.', 'Nice. Viewers are loving it.', 'Got it, good stuff.', 'That\'s what I wanted. Keep rolling.']);
    if (t.onDone) t.onDone();
    setTimeout(nextTask, 1500);
  }
}
function nextTask() { IFB.cur = null; while (IFB.queue.length) { const q = IFB.queue.shift(); if (!q.done) { q.start = performance.now(); IFB.cur = q; break; } } renderIFB(); }
function tickIFB() {
  const t = IFB.cur; if (!t || t.done) return;
  const el = (performance.now() - t.start) / 1000;
  $('ifbBar').firstChild.style.width = Math.min(100, el / t.secs * 100) + '%';
  if (el > t.secs && !show.paused) {
    t.done = true;
    if (t.pts !== 0) { A.prodMiss++; A.momentum -= 0.01; }
    $('ifbNow').className = 'ifb-now warn'; $('ifbNow').textContent = t.missText || 'Okay, moving on.';
    if (t.onMiss) t.onMiss();
    setTimeout(nextTask, 1400);
  }
}
function renderIFB() {
  const t = IFB.cur;
  $('ifbNow').className = 'ifb-now' + (t && t.urgent ? ' warn' : '');
  $('ifbNow').textContent = t ? t.text : pick(['Good. Keep calling it.', 'Looking good from the truck.', 'Stay with the puck.']);
  $('ifbBar').firstChild.style.width = '0%';
  $('ifbCount').textContent = A.prodDone ? `${A.prodDone} done` : '';
}
let lastNudge = 0;
function deadAirCheck() {
  if (show.phase !== 'live' || S.mode !== 'live') return;
  if (A.silence > 7 && performance.now() - lastNudge > 11000 && (!IFB.cur || IFB.cur.done)) {
    lastNudge = performance.now();
    const o = S.puck.owner;
    task({ id: 'dead' + lastNudge, text: o ? `Dead air! Talk to me. ${fullName(o.pid)} has the puck.` : 'Dead air! Talk to me. Where\'s the puck?', any: [], names: o ? [o.pid] : [], fn: () => true, secs: 6, urgent: true, missText: 'We\'re losing people. Keep talking.' });
    toast('Producer: Dead air. Viewers are tuning out.', 'bad');
  }
}

/* ---------------- Denny Ruiz, color analyst ---------------- */
const DENNY = { busy: false, last: 0, lastText: '', queue: null, abort: null, lines: [] };
function gameContext() {
  const pp = S.penalties.length ? S.penalties.map(p => `${teamName(p.team)} shorthanded (${nameOf(p.pid)} for ${p.call}, ${clockTxt(p.left)} left)`).join('; ') : 'even strength';
  const recent = events.filter(e => !e.quiet && e.text).slice(-7).map(e => `[${ord(e.period)} ${clockTxt(e.clock)}] ${e.text}`).join('\n');
  const goals = events.filter(e => e.type === 'goal').map(e => `${ord(e.period)} ${clockTxt(e.clock)} ${teamName(e.team)}: ${e.text}`).join('\n') || 'none yet';
  const top = sim.players.filter(p => p.pos !== 'G' && (p.game.g + p.game.a + p.game.sog) > 0).sort((a, b) => (b.game.g * 3 + b.game.a * 2 + b.game.sog) - (a.game.g * 3 + a.game.a * 2 + a.game.sog)).slice(0, 4).map(p => `${p.first} ${p.last} (${teamName(p.team)}) ${p.game.g}G ${p.game.a}A ${p.game.sog} shots`).join('; ');
  const g = [0, 1].map(t => { const gp = sim.players.find(p => p.team === t && p.pos === 'G'); return `${gp.first} ${gp.last} ${gp.game.sv} saves on ${gp.game.sa}`; }).join('; ');
  return `Matchup: Ironwood Forge (road, 12-8-3, coach Ray Castellano) at Lakeshore Blizzard (home, 14-6-2, coach Dana Whitfield), Harborview Arena.
Score: Blizzard ${S.score[0]}, Forge ${S.score[1]}. ${show.phase === 'intermission' ? 'Intermission after the ' + ord(S.period) + ' period' : 'Period: ' + ord(S.period) + ', ' + clockTxt(S.clock) + ' left'}. Shots on goal: Blizzard ${S.shots[0]}, Forge ${S.shots[1]}. Hits: ${S.hitsT[0]}-${S.hitsT[1]}. Faceoffs won: ${S.fow[0]}-${S.fow[1]}. Strength: ${pp}.
Goalies: ${g}. Notable skaters tonight: ${top || 'nobody on the scoresheet yet'}.
Goals: ${goals}
Last plays:
${recent || '(no plays yet)'}`;
}
const DENNY_STYLE = `You are Denny Ruiz, the color analyst on a live TV hockey broadcast of a fictional game. You played 11 NHL seasons as a defenseman; you're warm, quick, a little funny, and you notice details (gaps, sticks, screens, goalie depth, line changes). Your partner is the play-by-play announcer, a real person speaking live.
Rules: talk the way people talk on air. One or two short sentences, at most 38 words. No stage directions, no emojis, no quotation marks, no hashtags. Use only names and facts from the game data; never invent a score, a stat, or a player. Don't repeat your previous line.`;
function partnerName() { return show.name ? show.name.split(' ')[0] : ''; }
async function dennyAsk(kind, extra = {}) {
  if (DENNY.busy) { if (kind === 'reply' || kind === 'replay' || kind === 'inter') DENNY.queue = [kind, extra]; return; }
  const sinceLast = (performance.now() - DENNY.last) / 1000;
  if (kind === 'fill' && sinceLast < 22 && !extra.force) return;
  if (kind === 'reply' && sinceLast < 4 && !extra.force) return;
  DENNY.busy = true;
  let text = null;
  const said = extra.said || finals.slice(-2).join(' ');
  const task = {
    reply: `Your partner just said on air: "${said}". Respond to them directly${partnerName() ? ' (you can call them ' + partnerName() + ')' : ''}: answer if they asked you something, otherwise react and add one sharp observation about the game. ${S.mode === 'live' ? 'Play is live, so keep it to one quick sentence.' : 'Play is stopped, two sentences max.'}`,
    replay: `We're showing the replay of this goal: ${extra.goal}. Break down how it happened in two quick sentences (the setup, then the finish or the goalie's angle).`,
    fill: `Play is stopped and your partner is quiet. Fill with one quick observation about the game or a player, then hand it back.`,
    open: `The show just opened. ${said ? 'Your partner said: "' + said + '". ' : ''}Greet ${partnerName() || 'your partner'} and give your one key to the game for each team, briefly.`,
    inter: `It's the ${ord(S.period)} intermission. Give a quick read on the period, then ask your partner one specific question about what they saw.`,
    interReply: `Intermission. Your partner answered your question: "${said}". React to their point and add one thing to watch next period.`,
    penalty: `${extra.text} React in one short sentence about what it means.`,
    final: `The game just ended. Give your one-line takeaway and congratulate your partner on the call.`,
    save: `${extra.text} One short sentence on the goalie.`,
  }[kind] || 'React to the game in one sentence.';
  if (sample) {
    const ac = new AbortController(); DENNY.abort = ac;
    const timer = setTimeout(() => ac.abort(), 9000);
    try {
      const r = await sample(`${DENNY_STYLE}\n\nGame data:\n${gameContext()}\n\nYour previous line: ${DENNY.lastText || '(none)'}\n\nTask: ${task}\n\nReply with only the words Denny says.`, { modelTier: 'quick', signal: ac.signal, cache: false });
      text = (r && r.text || '').replace(/^["“]|["”]$/g, '').replace(/\*/g, '').trim();
    } catch (e) { text = null; }
    clearTimeout(timer);
  }
  if (!text) text = dennyFallback(kind, extra);
  DENNY.busy = false;
  if (text) dennySay(text);
  if (DENNY.queue) { const q = DENNY.queue; DENNY.queue = null; setTimeout(() => dennyAsk(q[0], q[1]), 1200); }
}
function dennyFallback(kind, extra) {
  const lead = S.score[0] === S.score[1] ? 'all square' : (S.score[0] > S.score[1] ? 'Blizzard up ' + (S.score[0] - S.score[1]) : 'Forge up ' + (S.score[1] - S.score[0]));
  const shots = `${S.shots[0]} to ${S.shots[1]} in shots`;
  const g0 = sim.players.find(p => p.team === 0 && p.pos === 'G'), g1 = sim.players.find(p => p.team === 1 && p.pos === 'G');
  const pn = partnerName() ? partnerName() + ', ' : '';
  switch (kind) {
    case 'replay': return pick([`Watch the setup here. ${extra.goal ? extra.goal.split('!')[1] || '' : ''} The goalie has to move post to post and he's a half-step late.`, `Look at the screen in front. The goalie never sees it leave the stick.`, `It starts with a won battle on the wall. Then it's a quick release and he picks his spot.`]);
    case 'open': return `${pn}great to be here. For the Blizzard, get pucks to the net on ${g1.last}. For the Forge, slow down Jake Miller's line.`;
    case 'inter': return `${lead}, ${shots}. ${pn}what stood out to you that period?`;
    case 'interReply': return pick([`That's a great point. Watch the first five minutes of the next period, it sets the tone.`, `I'm with you. If they keep that up, this one swings.`]);
    case 'penalty': return pick(['That\'s a lazy stick. You can\'t give this power play a look.', 'Tough call, but he left the ref no choice.']);
    case 'final': return `${pn}what a game to call. That one had a little bit of everything.`;
    case 'save': return pick([`${(extra.gpid != null ? P(extra.gpid).last : g0.last)} is seeing it well tonight.`, `Square to the shooter, nothing to look at. Textbook.`]);
    case 'fill': return pick([`${lead} here, ${shots}. The team that wins the next board battle wins this game.`, `Watch the gap the D are giving. They're backing in too far.`, `Faceoffs have been huge tonight, ${S.fow[0]} to ${S.fow[1]}.`]);
    default: return pick([`${pn}I see it the same way. ${lead}, and it's been a battle.`, `Absolutely. And look at the work down low, that's where this game is won.`, `You nailed it. ${shots} tells the story so far.`]);
  }
}
function dennySay(text) {
  text = text.charAt(0).toUpperCase() + text.slice(1);
  DENNY.last = performance.now(); DENNY.lastText = text;
  DENNY.lines.push({ t: S.t, period: S.period, clock: S.clock, text });
  $('anaText').textContent = text;
  ccAnalyst(text);
  if (show.voice && tts && !micLive()) {
    tts.speak(text, { voice: 'rounded', rate: 1.06 }).catch(() => {});
  }
}
function onPhrase(text) {
  const low = text.toLowerCase();
  const addressed = /\bdenny\b|\bdenni\b|\bdenise\b|what do you think|your thoughts|what did you see|what are you seeing|break (it|that) down|take us through/.test(low) || /\?\s*$/.test(text);
  if (show.phase === 'intermission' && DENNY.waitingAnswer) { DENNY.waitingAnswer = false; setTimeout(() => dennyAsk('interReply', { said: text }), 900); return; }
  if (addressed && (show.phase === 'live' || show.phase === 'open' || show.phase === 'intermission' || show.phase === 'final')) {
    if (show.phase === 'open' && !DENNY.openDone) { DENNY.openDone = true; setTimeout(() => dennyAsk('open', { said: text }), 700); return; }
    setTimeout(() => dennyAsk('reply', { said: text }), 700);
  } else if (show.phase === 'live' && S.mode !== 'live' && Math.random() < 0.3 && text.split(' ').length > 6) {
    setTimeout(() => { if (A.silence > 1.5) dennyAsk('reply', { said: text }); }, 2200);
  }
}
function tossToDenny() {
  if (micLive() && show.micMode === 'open') micStop();
  if (show.phase === 'open' && !DENNY.openDone) { DENNY.openDone = true; dennyAsk('open'); return; }
  if (show.phase === 'intermission') { dennyAsk('inter'); DENNY.waitingAnswer = true; return; }
  dennyAsk(finals.length ? 'reply' : 'fill', { force: true });
}

/* ---------------- graphics ---------------- */
function ccMe(final, partial) {
  if (!show.cc) return;
  const el = $('ccMe');
  el.innerHTML = esc(final) + (partial ? ' <span class="p">' + esc(partial.split(' ').slice(-10).join(' ')) + '</span>' : '');
  $('cc').hidden = !(final || partial) || show.phase === 'break';
  clearTimeout(ccMe.t); ccMe.t = setTimeout(() => { el.textContent = ''; if ($('ccAnalyst').hidden) $('cc').hidden = true; }, 4500);
}
function ccAnalyst(text) {
  const el = $('ccAnalyst'); el.textContent = 'DENNY: ' + text; el.hidden = false; $('cc').hidden = show.phase === 'break';
  clearTimeout(ccAnalyst.t); ccAnalyst.t = setTimeout(() => { el.hidden = true; if (!$('ccMe').textContent) $('cc').hidden = true; }, 2500 + text.length * 55);
}
function chip(text, ms = 3200) { const c = $('chip'); c.textContent = text; c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; clearTimeout(chip.t); chip.t = setTimeout(() => c.hidden = true, ms); }
function lowerThird(o, ms = 6500) {
  const t = o.team != null ? TEAMS[o.team] : null;
  const l3 = $('l3');
  l3.innerHTML = `<div class="top"><div class="tag" style="background:${o.tagBg || (t ? t.primary : '#0d1118')}">${esc(o.tag || '')}</div>${o.num != null ? `<div class="num" style="background:${t ? t.primary : '#222'}">${esc(o.num)}</div>` : ''}<div class="nm"><b>${esc(o.title)}</b><small>${esc(o.small || '')}</small></div></div>${o.sub ? `<div class="sub">${esc(o.sub)}</div>` : ''}`;
  l3.hidden = false; l3.style.animation = 'none'; void l3.offsetWidth; l3.style.animation = '';
  clearTimeout(lowerThird.t); lowerThird.t = setTimeout(() => l3.hidden = true, ms);
}
function statGraphic(title, rows, ms = 6000) {
  const g = $('statGfx');
  g.innerHTML = `<h4>${esc(title)}</h4>` + rows.map(r => `<div class="row"><span style="color:${TEAMS[1].away2 || '#f0b43c'}">${esc(r[1])}</span><span>${esc(r[0])}</span><span style="color:#8fd0ff">${esc(r[2])}</span></div>`).join('');
  g.hidden = false; clearTimeout(statGraphic.t); statGraphic.t = setTimeout(() => g.hidden = true, ms);
}
function playerL3(pid, why) {
  const p = P(pid); if (!p) return;
  const gm = p.game;
  const tonight = p.pos === 'G' ? `Tonight: ${gm.sv} saves on ${gm.sa} shots` : `Tonight: ${gm.g} G · ${gm.a} A · ${gm.sog} SOG · ${gm.hits} hits`;
  const season = p.pos === 'G' ? `${p.season.gaa} GAA · ${p.season.sv} SV%` : `${p.season.g} G · ${p.season.a} A · ${p.season.g + p.season.a} PTS this season`;
  lowerThird({ team: p.team, tag: why || TEAMS[p.team].abbr, num: p.num, title: p.first + ' ' + p.last, small: `${p.pos} · ${p.home}`, sub: `${tonight}   |   ${season}` }, 6000);
}
let bugCache = '';
function updateBug() {
  const per = S.period, perTxt = per <= 3 ? ord(per).toUpperCase() : per === 4 ? 'OT' : (per - 3) + 'OT';
  const pens = S.penalties;
  let pp = '';
  if (pens.length) {
    const short = [0, 1].map(t => pens.filter(p => p.team === t).length);
    const t = short[0] > short[1] ? 1 : short[1] > short[0] ? 0 : -1;
    const left = Math.min(...pens.map(p => p.left));
    if (t >= 0) pp = `PP ${TEAMS[t].abbr} <b>${clockTxt(left)}</b>`; else pp = `4 ON 4 <b>${clockTxt(left)}</b>`;
  } else if (S.delayed) pp = 'DELAYED PENALTY';
  const key = [S.score.join(), perTxt, clockTxt(S.clock), pp].join('|');
  if (key === bugCache) return; bugCache = key;
  for (const t of [0, 1]) { const el = $('bugT' + t); el.querySelector('i').style.background = TEAMS[t].primary; el.querySelector('.ab').textContent = TEAMS[t].abbr; el.querySelector('.sc').textContent = S.score[t]; }
  $('bugPer').textContent = perTxt; $('bugClock').textContent = clockTxt(S.clock);
  $('bugPP').hidden = !pp; $('bugPP').innerHTML = pp;
}
function flashScore(team) { const el = $('bugT' + team); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
function titleCard(on) {
  const tc = $('titleCard');
  if (!on) { tc.hidden = true; return; }
  tc.innerHTML = `<div class="k">ICECAST SPORTS PRESENTS</div><h2>Faceoff Live</h2><div class="m"><span style="background:${TEAMS[1].primary}">${TEAMS[1].city} ${TEAMS[1].name}</span><em>at</em><span style="background:${TEAMS[0].primary}">${TEAMS[0].city} ${TEAMS[0].name}</span></div><div class="k" style="margin-top:22px;letter-spacing:.3em">HARBORVIEW ARENA · LIVE${show.name ? ' · PLAY-BY-PLAY ' + esc(show.name.toUpperCase()) : ''}</div>`;
  tc.hidden = false;
}
function doWipe() { const w = $('wipe'); w.hidden = false; w.innerHTML = w.innerHTML; audio.stinger(); clearTimeout(doWipe.t); doWipe.t = setTimeout(() => w.hidden = true, 1050); }

/* ---------------- replay buffer & director ---------------- */
const buf = []; let lastRec = -1;
function record() { if (S.t - lastRec >= 1 / 30) { buf.push({ t: S.t, s: sim.snapshot() }); lastRec = S.t; while (buf.length && S.t - buf[0].t > 18) buf.shift(); } }
function angLerp(a, b, f) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * f; }
function snapAt(t) {
  if (!buf.length) return sim.snapshot();
  let i = buf.findIndex(b => b.t >= t); if (i <= 0) return buf[Math.max(0, i)].s; if (i < 0) return buf[buf.length - 1].s;
  const a = buf[i - 1], b = buf[i], f = (t - a.t) / Math.max(1e-6, b.t - a.t);
  const L = (x, y) => x + (y - x) * f;
  return {
    t, mode: a.s.mode, puck: a.s.puck.map((v, k) => k === 4 ? v : L(v, b.s.puck[k])),
    sk: a.s.sk.map((row, n) => row.map((v, j) => (j === 2 ? angLerp(v, b.s.sk[n][j], f) : (j === 11 || j === 12 || j === 14 || j === 16) ? v : L(v, b.s.sk[n][j])))),
    refs: a.s.refs.map((row, n) => row.map((v, j) => j === 2 ? angLerp(v, b.s.refs[n][j], f) : L(v, b.s.refs[n][j]))),
  };
}
const D = { shot: 'scenic', info: {}, seq: [], seqT: 0, replay: null, holdReasons: new Set() };
function hold(reason, on) { if (on) D.holdReasons.add(reason); else D.holdReasons.delete(reason); S.hold = D.holdReasons.size > 0; }
function cut(shot, info = {}) { D.shot = shot; D.info = info; }
function sequence(steps) { D.seq = steps.slice(); D.seqT = 0; startStep(); }
function startStep() {
  const st = D.seq[0]; if (!st) return;
  D.seqT = 0;
  if (st.replay) { doWipe(); setTimeout(() => { D.replay = { t0: st.replay[0], t1: st.replay[1], t: st.replay[0], speed: st.speed || 0.5 }; cut(st.shot, st.info || {}); $('replayTag').hidden = false; if (st.onStart) st.onStart(); }, 480); return; }
  cut(st.shot, st.info || {}); if (st.onStart) st.onStart();
}
function directorTick(dt) {
  if (D.replay) {
    D.replay.t += dt * D.replay.speed;
    if (D.replay.t >= D.replay.t1) { D.replay = null; doWipe(); $('replayTag').hidden = true; D.seq.shift(); setTimeout(startStep, 480); if (!D.seq.length) setTimeout(() => cut('game'), 480); }
    return;
  }
  if (D.seq.length) {
    D.seqT += dt;
    const st = D.seq[0];
    if (!st.replay && D.seqT >= st.dur) { D.seq.shift(); if (D.seq.length) startStep(); else { hold('seq', false); cut('game'); } }
  }
  // live play always on the game camera
  if (S.mode === 'live' && show.phase === 'live' && D.seq.length && !D.replay) { D.seq = []; hold('seq', false); cut('game'); }
}
function entityFor(pid, snap) { const row = snap.sk.find(r => r[14] === pid); return row ? { x: row[0], z: row[1] } : null; }
function cameraInfo(snap) {
  const info = Object.assign({}, D.info);
  if (D.shot === 'game') {
    const ds = snap.sk.filter(r => !r[11]).map(r => Math.hypot(r[0] - snap.puck[0], r[1] - snap.puck[2])).sort((a, b) => a - b);
    info.spread = clamp(ds[4] + 7, 12, 24);
    info.lead = S.mode === 'live' && !D.replay ? clamp(S.puck.vx * 0.35, -4, 4) : 0;
  }
  if (D.shot === 'close' && info.pid != null) { const e = entityFor(info.pid, snap); if (e) info.target = e; else info.target = { x: snap.puck[0], z: snap.puck[2] }; }
  return info;
}

/* ---------------- sim events → broadcast ---------------- */
let lastReplayable = null;
function onSimEvent(e) {
  events.push(e); if (events.length > 500) events.shift();
  pbpAdd(e);
  trackMajor(e);
  const big = e.big;
  switch (e.type) {
    case 'shot': audio.shot(e.kind === 'slap' || e.kind === 'one' ? 1.3 : 1); break;
    case 'save': audio.save(); crowdOoh(0.5); if (e.big) lastReplayable = { t: S.t, kind: 'save', e }; break;
    case 'post': audio.post(); crowdOoh(0.9); lastReplayable = { t: S.t, kind: 'post', e }; break;
    case 'hit': if (e.power > 5.5) { crowdOoh(0.5); lastReplayable = { t: S.t, kind: 'hit', e }; } break;
    case 'block': crowdOoh(0.25); break;
    case 'breakaway': crowd.surge = 1; audio.organ('tension'); break;
    case 'oddman': crowd.surge = 0.6; break;
    case 'whistle': if (e.reason !== 'goal' && e.reason !== 'period') { audio.whistle(); onWhistle(e); } break;
    case 'goal': onGoal(e); break;
    case 'penalty': setTimeout(() => { playerL3(e.pids[0], 'PENALTY'); chip(`${TEAMS[e.team].abbr} PENALTY · ${e.call.toUpperCase()} · 2:00`, 5000); }, 2600);
      if (show.phase === 'live') {
        task({ id: 'pen' + e.id, text: `Penalty! Tell them who went to the box and why: ${fullName(e.pids[0])}, ${e.call}.`, names: [e.pids[0]], any: [e.call, 'penalty', 'box', 'minutes', 'minor'], need: 2, secs: 14, urgent: true });
        task({ id: 'pp' + e.id, text: `Set up the power play. It's the Glacier Bank Power Play for the ${teamName(1 - e.team)}.`, any: ['power play', 'glacier', 'man advantage', 'penalty kill'], secs: 18 });
        setTimeout(() => { if (Math.random() < 0.6) dennyAsk('penalty', { text: e.text }); }, 5200);
      }
      break;
    case 'delayed': chip('DELAYED PENALTY · ' + TEAMS[e.team].abbr, 3500); break;
    case 'icing': chip('ICING · ' + TEAMS[e.team].abbr); break;
    case 'offside': chip('OFFSIDE · ' + TEAMS[e.team].abbr); break;
    case 'penaltyend': if (!e.quiet) chip(`${TEAMS[e.team].abbr} BACK TO FULL STRENGTH`, 2800); break;
    case 'periodEnd': audio.periodHorn(); onPeriodEnd(e); break;
    case 'final': break;
    case 'periodStart': if (e.period >= 4) chip('OVERTIME · NEXT GOAL WINS', 5000); break;
  }
}
function pbpAdd(e) {
  if (!e.text || e.type === 'whistle') return;
  const li = document.createElement('li');
  li.className = e.type === 'goal' ? 'goal big' : e.big ? 'big' : '';
  li.innerHTML = `<time>${ord(e.period)} ${clockTxt(e.clock)}</time><span>${esc(e.text)}</span>`;
  const list = $('pbpList'); list.prepend(li); while (list.children.length > 120) list.lastChild.remove();
}
function onWhistle(e) {
  if (show.phase !== 'live') return;
  const reason = e.reason;
  const recentPen = events.slice(-4).find(x => x.type === 'penalty' && S.t - x.t < 1);
  // commercial break?
  const fr = S.clock / S.periodLen, per = S.period;
  if (per <= 3 && !recentPen) for (const mark of (S.periodLen >= 300 ? [0.66, 0.33] : [0.5])) {
    const key = per + ':' + mark;
    if (fr < mark && !show.breaksDone[key] && S.clock > 20) { show.breaksDone[key] = true; startBreak(); return; }
  }
  const steps = [{ shot: 'game', dur: 1.3 }];
  let key = null;
  if (reason === 'freeze') { const g = sim.S.skaters.find(s => s.goalie && s.pid === (e.pids && e.pids[0])); key = g ? g.pid : null; }
  if (recentPen) key = recentPen.pids[0];
  const rp = lastReplayable && S.t - lastReplayable.t < 5 ? lastReplayable : null;
  if (key != null) steps.push({ shot: 'close', dur: 2.8, info: { pid: key, slowPush: true } });
  if (recentPen) steps.push({ shot: 'box', dur: 3, info: { team: recentPen.team } });
  if (rp && !recentPen) { steps.push({ replay: [rp.t - 3.2, rp.t + 0.7], speed: 0.5, shot: Math.random() < 0.5 ? 'end' : 'ice', info: { end: Math.sign(S.puck.x) || 1 }, onStart: () => { if (rp.kind === 'save' && Math.random() < 0.5) dennyAsk('save', { text: rp.e.text, gpid: rp.e.pids[0] }); } }); lastReplayable = null; }
  else if (Math.random() < 0.55) steps.push({ shot: pick(['crowd', 'bench', 'crowd', 'high']), dur: 2.6, info: { crowdAng: Math.random() * 8, team: Math.random() < 0.5 ? 0 : 1 } });
  if (Math.random() < 0.35 && !recentPen) setTimeout(() => statGraphic('Shots on goal', [['Shots', S.shots[1], S.shots[0]], ['Hits', S.hitsT[1], S.hitsT[0]], ['Faceoffs won', S.fow[1], S.fow[0]]]), 1500);
  steps.push({ shot: 'game', dur: 1.2 });
  hold('seq', true);
  sequence(steps);
  if (Math.random() < 0.3) setTimeout(() => audio.organ(pick(['charge', 'letsgo'])), 1800);
  // occasional producer asks at stoppages
  if (Math.random() < 0.35 && !recentPen) stoppageTask();
  // Denny fills if partner is quiet
  setTimeout(() => { if (S.mode !== 'live' && A.silence > 4.5 && show.phase === 'live' && Math.random() < 0.55) dennyAsk('fill'); }, 3500);
}
let lastStopTask = 0;
function stoppageTask() {
  if (performance.now() - lastStopTask < 25000) return; lastStopTask = performance.now();
  const r = Math.random();
  if (r < 0.35) task({ id: 'shots' + S.t, text: `Give the viewers the shots on goal: Blizzard ${S.shots[0]}, Forge ${S.shots[1]}.`, any: ['shots', 'shot'], secs: 13 });
  else if (r < 0.75) {
    const cands = sim.onIce.filter(s => !s.goalie); const s = pick(cands);
    pushCard('p' + s.pid);
    task({ id: 'feat' + s.pid + S.t, text: `Feature #${P(s.pid).num} ${fullName(s.pid)}. His hot card is up on your desk.`, names: [s.pid], secs: 15, onDone: () => playerL3(s.pid) });
  } else task({ id: 'den' + S.t, text: 'Throw it over to Denny for a thought.', any: ['denny'], secs: 12, onDone: () => setTimeout(() => dennyAsk('reply', { said: finals.slice(-1)[0] || '' }), 600) });
}
function onGoal(e) {
  const home = e.team === 0;
  audio.horn(home ? 4 : 0.0001);
  if (home) { R.flashJumbo('GOAL!', fullName(e.pids[0]).toUpperCase(), TEAMS[0].primary, '#ffffff', 7); audio.organ('charge'); }
  crowd.goal = home ? 1 : -1; crowd.goalT = 7;
  flashScore(e.team);
  if (show.phase !== 'live') return;
  task({ id: 'goal' + e.id, text: 'GOAL! Call it! Who scored?', any: KW.goal, names: [e.pids[0]], secs: 7, urgent: true, missText: 'We needed a goal call there!' });
  const p = P(e.pids[0]);
  const assists = e.pids.slice(1).map(nameOf);
  setTimeout(() => lowerThird({ team: e.team, tag: 'GOAL', num: p.num, title: p.first + ' ' + p.last, small: `${p.game.g === 1 ? '1st goal of the game' : p.game.g === 3 ? 'HAT TRICK!' : p.game.g + ' goals tonight'} · ${p.season.g + p.game.g} on the season`, sub: assists.length ? 'Assists: ' + assists.join(', ') : 'Unassisted', tagBg: e.team === 0 ? '#163f73' : '#a1202b' }, 7000), 2200);
  const tg = S.t;
  const end = Math.sign(S.puck.x) || 1;
  hold('seq', true);
  sequence([
    { shot: 'game', dur: 2.4 },
    { shot: 'close', dur: 3.4, info: { pid: e.pids[0], slowPush: true } },
    { shot: home ? 'crowd' : 'bench', dur: 2.4, info: { crowdAng: 3 + Math.random() * 4, team: e.team } },
    { replay: [tg - 5.2, tg + 0.8], speed: 0.5, shot: 'end', info: { end }, onStart: () => { task({ id: 'rp' + e.id, text: 'Replay is rolling. Walk us through it, then let Denny break it down.', names: e.pids, any: ['replay', 'look at', 'watch'], secs: 14 }); setTimeout(() => dennyAsk('replay', { goal: e.text }), 2500); } },
    { replay: [tg - 2.2, tg + 0.5], speed: 0.4, shot: 'ice', info: {} },
    { shot: 'game', dur: 1.5 },
  ]);
  setTimeout(() => statGraphic('Shots on goal', [['Score', S.score[1], S.score[0]], ['Shots', S.shots[1], S.shots[0]], [ord(S.period) + ' period shots', S.shotsByPeriod[1][Math.min(S.period, 4) - 1], S.shotsByPeriod[0][Math.min(S.period, 4) - 1]]], 5500), 26000);
}
function onPeriodEnd(e) {
  hold('seq', false); D.seq = []; D.replay = null; $('replayTag').hidden = true;
  if (S.mode === 'final' || S.winner != null) return;   // final handled in tick
  show.phase = 'periodEnd';
  cut('wide');
  chip(`END OF THE ${ord(e.period).toUpperCase()} · ${TEAMS[1].abbr} ${S.score[1]}  ${TEAMS[0].abbr} ${S.score[0]}`, 6000);
  task({ id: 'pe' + e.period, text: 'That\'s the end of the period. Give the score and toss to intermission.', any: ['period', 'intermission', 'end of', 'score', 'after'], secs: 12 });
  setTimeout(startIntermission, 6500);
}

/* ---------------- commercial breaks ---------------- */
const ADS = () => [
  { bg: 'linear-gradient(135deg,#0c2d57,#1b5ea8 60%,#bfe6ff)', h: 'Glacier Bank', p: 'Banking that never melts.', tag: 'Proud partner of the Glacier Bank Power Play', fg: '#fff', shapes: ['#bfe6ff', '#ffffff'] },
  { bg: 'linear-gradient(160deg,#f4f1ea,#ffffff 55%,#dfe9f5)', h: show.sponsor || 'Harbor Lane Realty', p: 'Your home team advantage. Let\'s find your next home.', tag: 'Official real estate partner of Faceoff Live', fg: '#123a6b', shapes: ['#8fd0ff', '#163f73'] },
  { bg: 'linear-gradient(135deg,#7f0d12,#d4202c)', h: 'Summit Auto Group', p: 'Get there. Zero down on every AWD model this month.', tag: 'Summit Auto · Ironwood · Lakeshore', fg: '#fff', shapes: ['#ff8a8a', '#ffd34d'] },
  { bg: 'linear-gradient(135deg,#ffcf33,#ff7b1c)', h: 'Frostbite Burgers', p: 'Try the Double Overtime. Two patties. No shootout.', tag: 'Now open late after every home game', fg: '#2b0b05', shapes: ['#fff3c4', '#c62828'] },
  { bg: 'linear-gradient(135deg,#0b3b2c,#13795b)', h: 'Coldwater Brewing', p: 'Brewed for the third period.', tag: 'Enjoy responsibly', fg: '#eafff6', shapes: ['#7ff0c4', '#ffffff'] },
];
let breakCount = 0;
function startBreak() {
  show.phase = 'tossBreak';
  hold('break', true);
  cut('scenic');
  task({ id: 'toss' + breakCount, text: 'TV timeout. Toss to break: "Stay with us, we\'ll be right back."', any: ['right back', 'stay with us', 'stay tuned', 'break', 'commercial', 'after this', 'be back', 'don\'t go', 'don\'t go anywhere'], secs: 7, urgent: true, missText: 'We\'re going to break anyway.' });
  setTimeout(() => {
    show.phase = 'break';
    doWipe();
    const ads = ADS(); const list = breakCount === 0 ? [ads[1], ads[0]] : [pick(ads), pick(ads)];
    if (list[0] === list[1]) list[1] = ads[(ads.indexOf(list[0]) + 1) % ads.length];
    breakCount++;
    setTimeout(() => runAds(list, 0), 500);
  }, 7000);
}
function runAds(list, i) {
  const ad = $('ad');
  if (i >= list.length) {
    ad.hidden = true; ad.innerHTML = ''; doWipe();
    show.phase = 'live'; hold('break', false); cut('game');
    task({ id: 'back' + breakCount, text: 'We\'re back! Welcome viewers back to Harborview.', any: ['welcome back', 'back here', 'we\'re back', 'back at', 'back to', 'back live', 'welcome'], secs: 10, urgent: true });
    audio.breakJingle();
    return;
  }
  const a = list[i];
  ad.hidden = false;
  ad.innerHTML = `<div class="adspot" style="background:${a.bg};color:${a.fg}">${a.shapes.map((c, k) => `<i class="shape" style="background:${c};width:${260 + k * 140}px;height:${260 + k * 140}px;left:${k ? 70 : 6}%;top:${k ? 8 : 52}%"></i>`).join('')}<h2>${esc(a.h)}</h2><p>${esc(a.p)}</p><div class="tagline">${esc(a.tag)}</div></div><div class="adsmall" style="color:${a.fg}">FACEOFF LIVE WILL RETURN</div>`;
  audio.breakJingle();
  setTimeout(() => runAds(list, i + 1), 7500);
}

/* ---------------- intermission ---------------- */
function periodSummary() {
  const g = gradeNow();
  const ps = A.periodStats[S.period] || {};
  const hits = A.hits - (ps.hits0 || 0), misses = A.misses - (ps.misses0 || 0);
  const quote = transcript.filter(t => t.period === S.period && t.text.split(' ').length > 5).sort((a, b) => b.text.length - a.text.length)[0];
  return { g, hits, misses, quote };
}
function startIntermission() {
  if (show.phase === 'final') return;
  show.phase = 'intermission'; show.interT = 0;
  hold('inter', true);
  cut('scenic');
  const s = periodSummary();
  const sbp = (t) => S.shotsByPeriod[t].slice(0, Math.min(S.period, 3));
  const goalsThis = events.filter(e => e.type === 'goal' && e.period === S.period);
  const el = $('inter');
  const gl = gradeReady() ? letter(s.g.total) : '—';
  el.innerHTML = `<div>
      <div class="k">${ord(S.period)} intermission report</div>
      <h2>${TEAMS[1].name} ${S.score[1]} · ${TEAMS[0].name} ${S.score[0]}</h2>
      <table><tr><td></td>${sbp(0).map((_, i) => `<td>${ord(i + 1)}</td>`).join('')}<td>Total</td></tr>
      <tr><td>${TEAMS[1].abbr} shots</td>${sbp(1).map(v => `<td>${v}</td>`).join('')}<td>${S.shots[1]}</td></tr>
      <tr><td>${TEAMS[0].abbr} shots</td>${sbp(0).map(v => `<td>${v}</td>`).join('')}<td>${S.shots[0]}</td></tr>
      <tr><td>Hits</td><td colspan="${sbp(0).length}">${S.hitsT[1]} - ${S.hitsT[0]}</td><td></td></tr>
      <tr><td>Faceoffs</td><td colspan="${sbp(0).length}">${S.fow[1]} - ${S.fow[0]}</td><td></td></tr></table>
      <p style="font:600 20px/1.4 var(--body);color:#c9d3e1;margin-top:16px">${goalsThis.length ? goalsThis.map(g => esc(g.text.replace('GOAL! ', ''))).join('<br>') : 'No goals this period.'}</p>
    </div>
    <div class="you"><div class="k" style="color:#ff6a5c">Your period on the call</div><div class="g">${gl}</div>
      <ul><li>${s.hits} big moments called, ${s.misses} missed</li><li>${Math.round((A.liveT ? A.talkT / A.liveT : 0) * 100)}% of live play with you talking</li><li>${A.vocab.size} hockey terms used · ${A.prodDone} producer cues hit</li><li>${Math.round(V.n).toLocaleString('en-US')} watching right now</li></ul>
      ${s.quote ? `<q>${esc(s.quote.text)}</q>` : ''}
    </div>
    <div class="go"><button class="primary" id="backToIce">Back to the ice <kbd style="color:#fff;border-color:rgba(255,255,255,.4)">Enter</kbd></button></div>`;
  el.hidden = false;
  $('backToIce').onclick = endIntermission;
  task({ id: 'inter' + S.period, text: 'Intermission. Recap the period, then ask Denny what he saw.', any: ['period', 'goal', 'shots', 'score', 'denny', 'lead', 'tied'], need: 2, secs: 35, onDone: () => { } });
  setTimeout(() => { if (show.phase === 'intermission') { dennyAsk('inter'); DENNY.waitingAnswer = true; } }, 9000);
  A.periodStats[S.period + 1] = { hits0: A.hits, misses0: A.misses };
}
function endIntermission() {
  if (show.phase !== 'intermission') return;
  $('inter').hidden = true; hold('inter', false);
  show.phase = 'live'; doWipe();
  sim.nextPeriod();
  cut('wide'); setTimeout(() => cut('game'), 2500);
  task({ id: 'ps' + S.period, text: `We're back for the ${ord(S.period)} period. Set the scene before the drop.`, any: ['period', 'back', 'welcome', 'underway', 'here we go', 'drop'], secs: 15 });
}

/* ---------------- show open & final ---------------- */
function goToAir() {
  show.name = $('fName').value.trim().slice(0, 24);
  show.micMode = $('fMic').value; show.voice = $('fVoice').checked;
  show.sponsor = $('fSponsor').value.trim() || 'Harbor Lane Realty';
  S.periodLen = +$('fLen').value; S.clock = S.periodLen;
  store.set('setup', { name: show.name, mic: show.micMode, voice: show.voice, sponsor: show.sponsor, len: S.periodLen });
  R.setSponsor(show.sponsor);
  audio.start();
  if (dict && show.micMode === 'open') micStart();
  $('setup').hidden = true;
  show.phase = 'open'; show.openT = 0;
  $('onair').className = 'onair live'; $('onairTxt').textContent = 'ON AIR';
  micLabel();
  titleCard(true); audio.horn(1.2); setTimeout(() => audio.breakJingle(), 300);
  cut('scenic');
  setTimeout(() => { titleCard(false); if (show.phase === 'open') { doWipe(); cut('wide'); } }, 6500);
  task({ id: 'open1', text: 'We\'re live! Welcome everyone to Harborview and set up tonight\'s matchup.', any: ['welcome', 'blizzard', 'forge', 'tonight', 'evening', 'harborview', 'lakeshore', 'ironwood'], need: 2, secs: 30, urgent: true });
  task({ id: 'open2', text: 'Bring in Denny for his keys to the game.', any: ['denny'], secs: 22, onDone: () => { if (!DENNY.openDone) { DENNY.openDone = true; setTimeout(() => dennyAsk('open', { said: finals.slice(-1)[0] || '' }), 800); } }, onMiss: () => { if (!DENNY.openDone) { DENNY.openDone = true; dennyAsk('open'); } } });
  pushCard('open');
  setTimeout(() => { if (show.phase === 'open') cut('scenic'); }, 14000);
  setTimeout(() => { if (show.phase === 'open') cut('wide'); }, 26000);
}
function startGame() {
  if (show.phase !== 'open') return;
  show.phase = 'live';
  sim.begin();
  cut('game'); titleCard(false);
  IFB.queue = []; if (IFB.cur) IFB.cur.done = true; IFB.cur = null;
  const c0 = sim.onIce.find(s => s.team === 0 && s.slot === 'C'), c1 = sim.onIce.find(s => s.team === 1 && s.slot === 'C');
  task({ id: 'drop', text: `Puck drop! ${fullName(c1.pid)} and ${fullName(c0.pid)} take the opening draw.`, names: [c0.pid, c1.pid], any: ['drop', 'underway', 'here we go', 'faceoff', 'draw'], secs: 12, urgent: true });
}
function finalReport() {
  if (show.finalShown) return; show.finalShown = true;
  show.phase = 'final'; hold('seq', false);
  setTimeout(() => dennyAsk('final'), 1200);
  task({ id: 'fin', text: 'That\'s the game! Give us the final and sign off.', any: ['final', 'goodnight', 'good night', 'thanks for watching', 'sign off', 'that\'ll do it', 'that does it', 'see you', 'wins'], secs: 40, urgent: true });
  setTimeout(renderFinal, 14000);
}
function stars() {
  const sc = sim.players.map(p => ({ p, v: p.pos === 'G' ? p.game.sv * 0.32 - p.game.ga * 1 + (p.game.ga === 0 && p.game.sa > 0 ? 3 : 0) : p.game.g * 3 + p.game.a * 2 + p.game.sog * 0.3 + p.game.hits * 0.15 + p.game.blk * 0.3 })).sort((a, b) => b.v - a.v);
  return sc.slice(0, 3).map(x => x.p);
}
function renderFinal() {
  const g = gradeNow(); const gl = gradeReady() ? letter(g.total) : '—';
  const w = S.score[0] > S.score[1] ? 0 : 1;
  const st = stars();
  const txt = [...transcript.map(t => ({ ...t, who: show.name || 'You' })), ...DENNY.lines.map(t => ({ ...t, who: 'Denny' }))].sort((a, b) => a.t - b.t).map(t => `[${ord(t.period)} ${clockTxt(t.clock)}] ${t.who}: ${t.text}`).join('\n');
  const goalCalls = A.goalScores.filter(x => x >= 0.99).length;
  const el = document.createElement('div'); el.id = 'final';
  el.innerHTML = `<div class="wrap">
    <div class="kicker">Final · ${S.period > 3 ? 'Overtime' : 'Regulation'}</div>
    <h2>${TEAMS[w].name} win ${Math.max(...S.score)}-${Math.min(...S.score)}</h2>
    <p class="match" style="margin-top:6px">${TEAMS[1].city} ${TEAMS[1].name} ${S.score[1]} · ${TEAMS[0].city} ${TEAMS[0].name} ${S.score[0]} · shots ${S.shots[1]}-${S.shots[0]}</p>
    <div class="cols">
      <div>
        <h3>Your broadcast grade</h3>
        <div class="gbig"><b>${gl}</b><span>${gradeReady() ? g.total + ' / 100' : 'You didn\'t call enough of the game to grade it.'}</span></div>
        ${meters(g)}
        <p class="gnote">${A.hits} big moments called, ${A.misses} missed · ${goalCalls} of ${A.goalScores.length} goals called perfectly · peak audience ${Math.round(V.peak).toLocaleString('en-US')} · average ${Math.round(V.cnt ? V.sum / V.cnt : 0).toLocaleString('en-US')}</p>
      </div>
      <div>
        <h3>Three stars</h3>
        <ol class="stars">${st.map(p => `<li><b>${esc(p.first + ' ' + p.last)}</b> (${TEAMS[p.team].abbr}) · ${p.pos === 'G' ? `${p.game.sv} saves` : `${p.game.g} G, ${p.game.a} A, ${p.game.sog} shots`}</li>`).join('')}</ol>
        <h3>Producer's notes</h3>
        <p class="gnote">${esc(coachNote(g))}</p>
      </div>
    </div>
    <h3>Broadcast transcript</h3>
    <div class="tx" id="txBox">${esc(txt || 'No words were picked up from the booth.')}</div>
    <div class="acts"><button class="primary" id="again">Call another game</button><button class="ghost" id="copyTx">Copy transcript</button><button class="ghost" id="closeFinal">Back to the arena</button></div>
  </div>`;
  document.body.appendChild(el);
  $('again').onclick = () => { try { location.reload(); } catch (e) { /* ignore */ } };
  $('closeFinal').onclick = () => el.remove();
  $('copyTx').onclick = () => { navigator.clipboard.writeText(txt).then(() => toast('Transcript copied.')).catch(() => { const r = document.createRange(); r.selectNodeContents($('txBox')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Press Ctrl+C or Cmd+C to copy the selected transcript.', 'amber'); }); };
}
function coachNote(g) {
  const p = g.parts, notes = [];
  if (p.talk < 0.55) notes.push('Fill more of the live play. Even "Miller, up the wall, chips it out" keeps people watching.');
  if (p.calls < 0.6) notes.push('Name the shooter as the puck leaves the stick, then the goalie on the save.');
  if (p.goals < 0.8) notes.push('On every goal, give a big "GOAL!" and the scorer\'s name within a few seconds.');
  if (p.color < 0.5) notes.push('Mix in hockey language: blue line, one-timer, glove side, five-hole, forecheck.');
  if (p.prod < 0.6) notes.push('Listen to your IFB. Hitting the producer\'s cues keeps the show on time.');
  if (!notes.length) notes.push('That was a broadcast-quality call. Clean, on time, and fun to listen to.');
  return notes.join(' ');
}
function meters(g) {
  const rows = [['Big-moment calls', g.parts.calls], ['Goal calls', g.parts.goals], ['Talk time (no dead air)', g.parts.talk], ['Name accuracy', g.parts.acc], ['Color & energy', g.parts.color], ['Producer cues', g.parts.prod]];
  return rows.map(([l, v]) => `<div class="meter ${v < 0.5 ? 'low' : v < 0.75 ? 'mid' : 'high'}"><div class="lab"><span>${l}</span><span>${Math.round(v * 100)}</span></div><div class="bar"><i style="width:${Math.round(v * 100)}%"></i></div></div>`).join('');
}

/* ---------------- spotting board ---------------- */
function buildSpot() {
  const box = $('spotTeams'); box.innerHTML = '';
  for (const t of [1, 0]) {
    const T = TEAMS[t];
    const col = document.createElement('div'); col.className = 'team-col';
    col.innerHTML = `<h3><i style="background:${T.primary}"></i>${esc(T.city)} ${esc(T.name)}<small id="spotSc${t}">0</small></h3>`;
    const groups = [['Line 1', ['LW', 'C', 'RW'], 1], ['Line 2', ['LW', 'C', 'RW'], 2], ['D pair 1', ['LD', 'RD'], 1], ['D pair 2', ['LD', 'RD'], 2], ['Goal', ['G'], 0]];
    for (const [lab, pos, line] of groups) {
      const u = document.createElement('div'); u.className = 'unit'; u.textContent = lab.toUpperCase(); col.appendChild(u);
      for (const ps of pos) {
        const p = sim.players.find(q => q.team === t && q.pos === ps && q.line === line); if (!p) continue;
        const b = document.createElement('button'); b.className = 'pl'; b.id = 'sp' + p.id;
        b.innerHTML = `<span class="n">${p.num}</span><span class="nm">${esc(p.last)}</span><span class="st"></span>`;
        b.title = `${p.first} ${p.last}, ${p.pos}`;
        b.onclick = () => { selectCard('p' + p.id); switchTab('cards'); };
        col.appendChild(b);
      }
    }
    box.appendChild(col);
  }
}
const spotFlashT = {};
function spotFlash(pid) { spotFlashT[pid] = performance.now(); }
function updateSpot() {
  const on = new Map(S.skaters.map(s => [s.pid, s]));
  for (const p of sim.players) {
    const b = $('sp' + p.id); if (!b) continue;
    const s = on.get(p.id);
    const boxed = s && s.boxed;
    b.classList.toggle('on', !!s && !boxed);
    b.classList.toggle('box', !!boxed);
    b.classList.toggle('puck', !!s && S.puck.owner === s);
    const pen = boxed ? S.penalties.find(x => x.pid === p.id) : null;
    const st = b.querySelector('.st');
    const txt = pen ? 'BOX ' + clockTxt(pen.left) : p.pos === 'G' ? (p.game.sa ? `${p.game.sv}/${p.game.sa}` : '') : (p.game.g || p.game.a || p.game.sog ? `${p.game.g}-${p.game.a} ${p.game.sog}s` : '');
    if (st.textContent !== txt) st.textContent = txt;
    b.style.outline = performance.now() - (spotFlashT[p.id] || 0) < 900 ? '1px solid var(--ice)' : '';
  }
  for (const t of [0, 1]) { const el = $('spotSc' + t); if (el) el.textContent = `${S.score[t]} G · ${S.shots[t]} SOG`; }
}
function onNameSaid(pid) {
  // the graphics operator pulls up a stat card when you talk about a player during a stoppage
  if (show.phase === 'live' && S.mode !== 'live' && !D.replay && $('l3').hidden && performance.now() - (onNameSaid.t || 0) > 9000) { onNameSaid.t = performance.now(); playerL3(pid); }
}

/* ---------------- hot cards ---------------- */
let cards = [], cardIdx = 0, pushedId = null;
function rundownCards() {
  const nm = show.name || 'your name';
  const c0 = sim.players.find(p => p.team === 0 && p.pos === 'C' && p.line === 1), c1 = sim.players.find(p => p.team === 1 && p.pos === 'C' && p.line === 1);
  const g0 = sim.players.find(p => p.team === 0 && p.pos === 'G'), g1 = sim.players.find(p => p.team === 1 && p.pos === 'G');
  return [
    { id: 'open', group: 'Rundown', title: 'Show open', body: [`Good evening and welcome to Harborview Arena! I'm ${nm}, alongside Denny Ruiz.`, `The Ironwood Forge (${TEAMS[1].record}) are in town to face the Lakeshore Blizzard (${TEAMS[0].record}).`, `In goal: ${g1.first} ${g1.last} for Ironwood, ${g0.first} ${g0.last} for Lakeshore. Denny, what are your keys tonight?`] },
    { id: 'drop', group: 'Rundown', title: 'Opening faceoff', body: [`${c1.first} ${c1.last} and ${c0.first} ${c0.last} line up at center ice.`, 'The puck is dropped and we are underway!'] },
    { id: 'toss', group: 'Rundown', title: 'Toss to break', body: ['Stay with us. More Faceoff Live from Harborview right after this.', 'Don\'t go anywhere, we\'ll be right back.'] },
    { id: 'back', group: 'Rundown', title: 'Back from break', body: ['Welcome back to Harborview Arena.', 'Score check: [score]. [Team] on the power play / even strength.'] },
    { id: 'pp', group: 'Rundown', title: 'Sponsor: power play', body: ['This Glacier Bank Power Play is brought to you by Glacier Bank. Banking that never melts.'] },
    { id: 'spon', group: 'Rundown', title: 'Sponsor: ' + show.sponsor, body: [`Tonight's broadcast is brought to you by ${show.sponsor}. Your home team advantage.`] },
    { id: 'inter', group: 'Rundown', title: 'Intermission', body: ['After [1/2] periods it\'s [score]. Shots [x]-[y].', 'Denny, what did you see from the [team] that period?'] },
    { id: 'sign', group: 'Rundown', title: 'Sign-off', body: ['That will do it from Harborview! Final score: [score].', `For Denny Ruiz, I'm ${nm}. Good night, everybody!`] },
  ];
}
function playerCard(p) {
  const g = p.game;
  const tonight = p.pos === 'G' ? `${g.sv} saves on ${g.sa} · ${g.ga} GA` : `${g.g} G · ${g.a} A · ${g.sog} SOG · ${g.hits} HITS${p.pos === 'C' ? ` · FO ${g.fow}-${g.fol}` : ''}`;
  const season = p.pos === 'G' ? `GP ${p.season.gp} · ${p.season.gaa} GAA · ${p.season.sv} SV%` : `GP ${p.season.gp} · ${p.season.g} G · ${p.season.a} A · ${p.season.g + p.season.a} PTS · ${p.season.pm >= 0 ? '+' : ''}${p.season.pm}`;
  return { id: 'p' + p.id, group: TEAMS[p.team].name, title: p.first + ' ' + p.last, num: p.num, small: `${p.pos} · shoots ${p.shoots} · age ${p.age}`, body: [`From ${p.home}.`, p.fact], kv: [`SEASON  ${season}`, `TONIGHT ${tonight}`] };
}
function teamCard(t) {
  const T = TEAMS[t];
  const top = sim.players.filter(p => p.team === t && p.pos !== 'G').sort((a, b) => (b.season.g + b.season.a) - (a.season.g + a.season.a)).slice(0, 3);
  return { id: 't' + t, group: 'Teams', title: `${T.city} ${T.name}`, small: `${T.record} · coach ${t === 0 ? 'Dana Whitfield' : 'Ray Castellano'}`, body: [`Top scorers: ${top.map(p => `${p.last} ${p.season.g + p.season.a} pts`).join(', ')}.`], kv: [`TONIGHT  ${S.score[t]} G · ${S.shots[t]} SOG · ${S.hitsT[t]} HITS · PP ${S.ppGoals[t]}/${S.ppOpp[t]}`] };
}
function myCards() { return store.get('cards', []).map((c, i) => ({ id: 'm' + i, group: 'My cards', title: c.title, body: [c.body], mine: i })); }
function rebuildCards() {
  const cur = cards[cardIdx] && cards[cardIdx].id;
  cards = [...rundownCards(), teamCard(1), teamCard(0), ...sim.players.filter(p => p.team === 1).map(playerCard), ...sim.players.filter(p => p.team === 0).map(playerCard), ...myCards()];
  const i = cards.findIndex(c => c.id === cur); cardIdx = i >= 0 ? i : 0;
}
function renderCard() {
  rebuildCards();
  const c = cards[cardIdx]; if (!c) return;
  $('bigCard').innerHTML = `${pushedId === c.id ? '<span class="pushed">PRODUCER PUSHED</span>' : ''}<h4><span>${esc(c.title)}</span><small>${esc(c.group)}</small></h4>${c.num != null ? `<span class="num">${c.num}</span>` : ''}${c.small ? `<p class="kv">${esc(c.small)}</p>` : ''}${c.body.filter(Boolean).map(b => `<p>${esc(b)}</p>`).join('')}${(c.kv || []).map(k => `<p class="kv">${esc(k)}</p>`).join('')}`;
  $('cPos').textContent = `${cardIdx + 1} / ${cards.length}`;
  document.querySelectorAll('#cardGroups button').forEach(b => b.classList.toggle('on', b.dataset.id === c.id));
}
function renderCardGroups() {
  rebuildCards();
  const groups = {};
  cards.forEach(c => (groups[c.group] = groups[c.group] || []).push(c));
  $('cardGroups').innerHTML = Object.entries(groups).filter(([g]) => g !== 'My cards').map(([g, list]) => `<h5>${esc(g)}</h5><div class="chips">${list.map(c => `<button data-id="${esc(c.id)}">${c.num != null ? c.num + ' ' : ''}${esc(c.num != null ? c.title.split(' ').slice(-1)[0] : c.title)}</button>`).join('')}</div>`).join('')
    + (groups['My cards'] ? `<h5>My cards</h5><div class="chips">${groups['My cards'].map(c => `<button data-id="${esc(c.id)}">${esc(c.title)}<span class="x" data-del="${c.mine}" title="Delete">×</span></button>`).join('')}</div>` : '');
  $('cardGroups').querySelectorAll('button').forEach(b => b.onclick = ev => {
    const del = ev.target.dataset && ev.target.dataset.del;
    if (del != null) { const list = store.get('cards', []); list.splice(+del, 1); store.set('cards', list); renderCardGroups(); renderCard(); return; }
    selectCard(b.dataset.id);
  });
  renderCard();
}
function selectCard(id) { rebuildCards(); const i = cards.findIndex(c => c.id === id); if (i >= 0) { cardIdx = i; renderCard(); } }
function pushCard(id) { pushedId = id; selectCard(id); }
$('cPrev').onclick = () => { cardIdx = (cardIdx - 1 + cards.length) % cards.length; renderCard(); };
$('cNext').onclick = () => { cardIdx = (cardIdx + 1) % cards.length; renderCard(); };
$('cardForm').addEventListener('submit', e => {
  e.preventDefault();
  const t = $('cTitle').value.trim(), b = $('cBody').value.trim();
  if (!t || !b) { toast('Give the card a title and some words.', 'amber'); return; }
  const list = store.get('cards', []); list.push({ title: t, body: b }); store.set('cards', list);
  $('cTitle').value = ''; $('cBody').value = '';
  renderCardGroups(); selectCard('m' + (list.length - 1)); toast('Card added to your stack.');
});

/* ---------------- desk tabs, stats, grade ---------------- */
function switchTab(name) {
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + name);
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => switchTab(b.dataset.tab));
function renderStats() {
  const row = (l, a, b) => `<tr><td>${a}</td><td>${l}</td><td>${b}</td></tr>`;
  const ppTxt = t => `${S.ppGoals[t]}/${S.ppOpp[t]}`;
  const blk = t => sim.players.filter(p => p.team === t).reduce((s, p) => s + p.game.blk, 0);
  $('statsBox').innerHTML = `<table class="stbl"><tr><th style="color:${TEAMS[1].trim}">${TEAMS[1].abbr}</th><th></th><th style="color:${TEAMS[0].secondary}">${TEAMS[0].abbr}</th></tr>
    ${row('Goals', S.score[1], S.score[0])}${row('Shots on goal', S.shots[1], S.shots[0])}${row('Hits', S.hitsT[1], S.hitsT[0])}${row('Faceoffs won', S.fow[1], S.fow[0])}${row('Blocked shots', blk(1), blk(0))}${row('Power play', ppTxt(1), ppTxt(0))}${row('Penalty minutes', S.pim[1], S.pim[0])}
    ${[1, 2, 3].map(i => row(ord(i) + ' period shots', S.shotsByPeriod[1][i - 1], S.shotsByPeriod[0][i - 1])).join('')}</table>
    <p class="gnote">Goalies: ${[1, 0].map(t => { const g = sim.players.find(p => p.team === t && p.pos === 'G'); return `${g.last} ${g.game.sv} saves on ${g.game.sa}`; }).join(' · ')}</p>`;
}
function renderGrade() {
  const g = gradeNow(), ready = gradeReady();
  $('gradeTop').textContent = ready ? letter(g.total) : '—';
  $('gradeBox').innerHTML = `<div class="gbig"><b>${ready ? letter(g.total) : '—'}</b><span>${ready ? g.total + ' / 100' : 'Start talking to get graded.'}</span></div>${meters(g)}
    <p class="gnote">${esc(coachNote(g))}</p>`;
}
function drawMonitors(sg, pg) {
  // booth desk monitors: stats + play-by-play
  sg.fillStyle = '#06090e'; sg.fillRect(0, 0, 512, 330);
  sg.fillStyle = '#8fd0ff'; sg.font = '700 22px "Barlow Condensed", Arial'; sg.fillText('GAME STATS', 16, 32);
  sg.font = '700 40px "Barlow Condensed", Arial'; sg.fillStyle = '#fff';
  sg.fillText(`${TEAMS[1].abbr} ${S.score[1]}   ${TEAMS[0].abbr} ${S.score[0]}`, 16, 80);
  sg.font = '500 20px "JetBrains Mono", monospace'; sg.fillStyle = '#c9d3e1';
  [['SOG', S.shots[1], S.shots[0]], ['HITS', S.hitsT[1], S.hitsT[0]], ['FOW', S.fow[1], S.fow[0]], ['PIM', S.pim[1], S.pim[0]]].forEach((r, i) => sg.fillText(`${r[0].padEnd(5)} ${String(r[1]).padStart(3)}  ${String(r[2]).padStart(3)}`, 16, 124 + i * 30));
  sg.fillStyle = '#ffb020'; sg.fillText(`${ord(S.period).toUpperCase()}  ${clockTxt(S.clock)}`, 16, 300);
  pg.fillStyle = '#06090e'; pg.fillRect(0, 0, 512, 330);
  pg.fillStyle = '#8fd0ff'; pg.font = '700 22px "Barlow Condensed", Arial'; pg.fillText('PLAY-BY-PLAY', 16, 32);
  pg.font = '500 16px "JetBrains Mono", monospace';
  events.filter(e => e.text && e.type !== 'whistle').slice(-9).reverse().forEach((e, i) => { pg.fillStyle = e.type === 'goal' ? '#ffb020' : e.big ? '#fff' : '#9aa6b8'; pg.fillText(`${clockTxt(e.clock).padStart(5)} ${e.text}`.slice(0, 44), 16, 64 + i * 29); });
}

/* ---------------- crowd & audio ---------------- */
const crowd = { level: 0.3, surge: 0, goal: 0, goalT: 0, ooh: 0, waveT: -1 };
function crowdOoh(v) { crowd.ooh = Math.max(crowd.ooh, v); }
function crowdTick(dt) {
  const pk = S.puck;
  const homeAttack = pk.x * sim.dirOf(0) > 7.6 ? 1 : 0;
  let lvl = 0.25 + homeAttack * 0.2 + (S.period >= 3 ? 0.1 : 0) + (Math.abs(S.score[0] - S.score[1]) <= 1 ? 0.05 : 0);
  crowd.surge *= Math.pow(0.3, dt); crowd.ooh *= Math.pow(0.25, dt);
  crowd.goalT -= dt;
  const goalOn = crowd.goalT > 0;
  const roar = (goalOn && crowd.goal > 0 ? 0.95 : 0) + crowd.surge * 0.5 + crowd.ooh * 0.6;
  if (goalOn && crowd.goal < 0) lvl *= 0.4;
  if (show.phase === 'break' || show.phase === 'intermission' || show.phase === 'setup') lvl *= 0.45;
  crowd.level += (lvl - crowd.level) * Math.min(1, dt);
  audio.crowd(crowd.level, Math.min(1, roar));
  // the wave during a long stoppage
  if (crowd.waveT >= 0) crowd.waveT += dt;
  if (crowd.waveT > 14) crowd.waveT = -1;
  if (crowd.waveT < 0 && S.mode !== 'live' && S.period === 2 && Math.random() < dt * 0.01) crowd.waveT = 0;
  while (audioQ.length) { const [k, p] = audioQ.shift(); if (k === 'boards') audio.boards(p / 6); else if (k === 'glass') audio.glass(p / 6); else if (k === 'hit') audio.hit(p / 4); else if (k === 'boardhit') { audio.hit(p / 3); audio.boards(p / 4); } }
}

/* ---------------- toasts ---------------- */
function toast(msg, kind) {
  const t = document.createElement('div'); t.className = 'toast' + (kind ? ' ' + kind : ''); t.textContent = msg;
  $('toasts').appendChild(t); while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  setTimeout(() => t.remove(), 4200);
}

/* ---------------- input ---------------- */
function setView(v) {
  show.view = v; R.viewMode = v;
  document.querySelectorAll('#camBar [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v));
  $('viewHint').textContent = v === 'program' ? 'What viewers at home are seeing.' : v === 'booth' ? 'Your seat in the press box. Drag to look around. Program feed top right.' : 'Free camera. Drag to orbit, scroll to zoom.';
}
document.querySelectorAll('#camBar [data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
let drag = null;
$('cv').addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; $('cv').setPointerCapture(e.pointerId); });
$('cv').addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; if (show.view === 'booth') R.lookBooth(dx, dy); else if (show.view === 'free') R.orbitBy(dx, dy); });
$('cv').addEventListener('pointerup', () => drag = null);
$('cv').addEventListener('wheel', e => { if (show.view === 'free') { e.preventDefault(); R.zoomBy(e.deltaY); } }, { passive: false });
const micBtn = $('micBtn');
micBtn.addEventListener('pointerdown', e => {
  if (!dict || show.phase === 'setup') return;
  e.preventDefault();
  if (show.micMode === 'ptt') { micStart(); micBtn.setPointerCapture(e.pointerId); }
  else { if (micLive()) micStop(); else micStart(); }
});
micBtn.addEventListener('pointerup', () => { if (show.micMode === 'ptt') micStop(); });
micBtn.addEventListener('pointercancel', () => { if (show.micMode === 'ptt') micStop(); });
$('tossBtn').onclick = tossToDenny;
$('goAir').onclick = goToAir;
$('btnMute').onclick = () => { audio.setMuted(!audio.muted); $('btnMute').textContent = audio.muted ? 'Sound off' : 'Sound on'; };
$('btnPause').onclick = togglePause; $('resume').onclick = togglePause;
function togglePause() { if (show.phase === 'setup') return; show.paused = !show.paused; $('pauseVeil').hidden = !show.paused; $('btnPause').textContent = show.paused ? 'Resume' : 'Pause'; }
let spaceDown = false;
window.addEventListener('keydown', e => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName);
  if (typing) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.repeat || spaceDown || show.phase === 'setup') return;
    spaceDown = true;
    if (show.micMode === 'ptt') micStart(); else { if (micLive()) micStop(); else micStart(); }
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'm' && show.phase !== 'setup') { if (micLive()) micStop(); else micStart(); }
  else if (k === 'd') tossToDenny();
  else if (k === '1') setView('program'); else if (k === '2') setView('booth'); else if (k === '3') setView('free');
  else if (k === '[') $('cPrev').click(); else if (k === ']') $('cNext').click();
  else if (k === 'escape') togglePause();
  else if (k === 's') $('btnMute').click();
  else if (k === 'c') { show.cc = !show.cc; if (!show.cc) $('cc').hidden = true; toast(show.cc ? 'Captions on' : 'Captions off', 'amber'); }
  else if (k === 'enter') { if (show.phase === 'open') startGame(); else if (show.phase === 'intermission') endIntermission(); }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') { spaceDown = false; if (show.micMode === 'ptt') micStop(); } });
window.addEventListener('blur', () => { if (spaceDown) { spaceDown = false; if (show.micMode === 'ptt') micStop(); } });

/* ---------------- layout: keep the feed 16:9 ---------------- */
function layout() {
  const box = $('screen').parentElement === $('stage') ? null : null;
  const scr = $('screen');
  const W = scr.clientWidth, Hh = scr.clientHeight;
  // graphics scale to the program picture
  let rect;
  if (show.view === 'program') {
    const ar = W / Hh;
    if (ar > 16 / 9) { const w = Hh * 16 / 9; rect = { x: (W - w) / 2, y: 0, w, h: Hh }; } else { const h = W * 9 / 16; rect = { x: 0, y: (Hh - h) / 2, w: W, h }; }
    // program renders full canvas; graphics fill the full area horizontally
    rect = { x: 0, y: 0, w: W, h: Hh };
  } else rect = { x: R.pipRect.x, y: R.pipRect.y, w: R.pipRect.w, h: R.pipRect.h };
  const sc = Math.min(rect.w / 1280, rect.h / 720);
  const ox = rect.x + (rect.w - 1280 * sc) / 2, oy = rect.y + (rect.h - 720 * sc) / 2;
  const g = $('gfxWrap');
  g.style.transform = `translate(${ox}px, ${oy}px) scale(${sc})`;
  g.style.width = (rect.w / sc) + 'px'; g.style.height = (rect.h / sc) + 'px';
  g.style.left = '0'; g.style.top = '0';
  g.style.transform = `translate(${rect.x}px, ${rect.y}px) scale(${sc})`;
}

/* ---------------- adaptive quality ---------------- */
let slowSecs = 0, quality = 'high';
function autoQuality(fps) {
  if (quality === 'low') return;
  slowSecs = fps < 34 ? slowSecs + 1 : 0;
  if (slowSecs >= 3) { quality = 'low'; R.setQuality('low'); toast('Switched to performance mode for a smoother picture.', 'amber'); }
}
/* ---------------- main loop ---------------- */
let lastT = performance.now(), uiT = 0, slowT = 0, tcStart = 0, fpsN = 0, fpsT = performance.now();
function tick(now) {
  const raw = (now - lastT) / 1000; lastT = now;
  const dt = Math.min(window.__ffTest ? 0.6 : 0.25, raw);   // catch up after slow frames, but not after a long tab switch
  fpsN++; if (now - fpsT > 1000) { window.__fps = fpsN * 1000 / (now - fpsT); fpsN = 0; fpsT = now; autoQuality(window.__fps); }
  if (!show.paused) {
    if (show.phase !== 'setup' || S.mode === 'pregame') for (let k = 0; k < dt - 1e-6; k += 0.1) sim.step(Math.min(0.1, dt - k));
    record();
    directorTick(dt);
    // announcer bookkeeping
    if (show.phase === 'live') {
      A.silence = S.t - lastWordT;
      if (S.mode === 'live') { A.liveT += dt; if (A.silence < 4) A.talkT += dt; else A.deadAir += dt; }
    }
    judgeMajors();
    tickIFB();
    deadAirCheck();
    updateViewers(dt);
    crowdTick(dt);
    if (show.phase === 'open') { show.openT += dt; if (show.openT > 34) startGame(); }
    if (show.phase === 'intermission') { show.interT += dt; if (show.interT > 75) endIntermission(); }
    if (S.mode === 'final' && show.phase !== 'final' && show.phase !== 'setup') { D.seq = []; cut('scenic'); setTimeout(() => cut('crowd', { crowdAng: 2 }), 6000); finalReport(); }
    if (show.phase === 'live' && S.period === Math.min(3, S.period) && S.mode === 'live' && S.clock < 60 && !show['lastMin' + S.period] && S.periodLen >= 180) { show['lastMin' + S.period] = true; task({ id: 'lm' + S.period, text: 'Under a minute left in the period. Build it up!', any: ['minute', 'seconds', 'left', 'time', 'clock'], secs: 15 }); }
  }
  // render
  const snap = D.replay ? snapAt(D.replay.t) : sim.snapshot();
  R.applySnapshot(snap, dt, { armUp: !!S.delayed && !D.replay });
  let shot = D.shot;
  if (show.phase === 'setup') shot = 'scenic';
  R.updateProgramCamera(shot, snap, dt, cameraInfo(snap));
  const pen = S.penalties[0];
  const stand = crowd.goalT > 0 ? 1 : 0;
  R.frame(dt, {
    board: { clock: clockTxt(S.clock), period: S.period <= 3 ? S.period : 'OT', score: S.score, shots: S.shots, pp: pen ? `POWER PLAY ${TEAMS[1 - pen.team].abbr}` : '' },
    hype: 0.15 + crowd.level * 0.6 + crowd.ooh * 0.5, stand, standSide: crowd.goal < 0 ? 1 : 0,
    wave: crowd.waveT >= 0 ? crowd.waveT * 0.9 : null,
    pip: show.view !== 'program', live: micLive(), drawMonitors,
  });
  // UI refresh
  uiT += dt; slowT += dt;
  if (uiT > 0.2) {
    uiT = 0; updateBug(); updateSpot(); layout(); drawViewers();
    if (show.phase !== 'setup') { const s = Math.floor((now - tcStart) / 1000); $('tc').textContent = [s / 3600, (s / 60) % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); }
    const oa = $('onair');
    if (show.phase === 'break') { oa.className = 'onair brk'; $('onairTxt').textContent = 'IN BREAK'; }
    else if (show.phase !== 'setup') { oa.className = 'onair live'; $('onairTxt').textContent = show.phase === 'intermission' ? 'INTERMISSION' : show.phase === 'final' ? 'POSTGAME' : 'ON AIR'; }
    $('liveTag').textContent = D.replay ? 'REPLAY' : 'LIVE';
  }
  if (slowT > 1) { slowT = 0; renderGrade(); if (!$('tab-stats').hidden) renderStats(); if (!$('tab-cards').hidden && cards[cardIdx] && cards[cardIdx].kv) renderCard(); }
  requestAnimationFrame(tick);
}

/* ---------------- boot ---------------- */
(function boot() {
  const saved = store.get('setup', null);
  if (saved) { $('fName').value = saved.name || ''; $('fMic').value = saved.mic || 'ptt'; $('fVoice').checked = saved.voice !== false; $('fSponsor').value = saved.sponsor || 'Harbor Lane Realty'; $('fLen').value = String(saved.len || 360); }
  buildSpot(); renderCardGroups(); renderStats(); renderGrade(); updateBug(); renderIFB();
  $('ifbBar').innerHTML = '<i></i>';
  setView('program');
  const origGo = goToAir;
  $('goAir').onclick = () => { tcStart = performance.now(); origGo(); };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { R.redrawStatic(); bugCache = ''; });
  window.__faceoff = { ff(sec, until) { let n = 0; while (n < sec * 60 && !S.hold && !(until && until())) { sim.update(1 / 60); n++; } return { n, hold: S.hold, mode: S.mode, phase: show.phase }; }, sim, show, A, D, V, IFB, DENNY, onSpeech, startGame, endIntermission, gradeNow, setView, events, transcript };
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(tick); });
})();
})();
