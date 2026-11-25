// Headless: simulate many games, report realism stats and invariant violations.
const H = require('../src/sim.js');
const N = +process.argv[2] || 20, PL = +process.argv[3] || 1200; // 20-minute periods by default
const agg = { goals: 0, shots: 0, att: 0, games: 0, pens: 0, icings: 0, offsides: 0, posts: 0, blocks: 0, hits: 0, frozen: 0, out: 0, passes: 0, passOk: 0, scrums: 0, saves: 0, ot: 0, stoppages: 0, liveTime: 0, maxStuck: 0, rebounds: 0, ppg: 0, ppo: 0, kinds: {} , takeaways: 0, faceoffs: 0, whistleReasons: {}, sogBy: {}, goalsBy: {}, breakaways: 0 };
const problems = [];
for (let g = 0; g < N; g++) {
  const sim = H.create({ seed: 1000 + g, periodLen: PL });
  const S = sim.S;
  sim.begin();
  let t = 0, stuck = 0, lastPx = 0, lastPz = 0;
  while (S.mode !== 'final' && t < PL * 6 + 2000) {
    sim.update(1 / 60); t += 1 / 60;
    if (S.mode === 'periodEnd') sim.nextPeriod();
    if (S.mode === 'live') agg.liveTime += 1 / 60;
    const pk = S.puck;
    if (![pk.x, pk.y, pk.z, pk.vx, pk.vz].every(Number.isFinite)) { problems.push(`g${g} NaN puck t=${t.toFixed(1)}`); break; }
    if (!H.inside(pk.x, pk.z, 0) && !pk.inNet && Math.abs(pk.x) < H.C.HL + 0.5) { /* allowed: in net region */ }
    if (Math.abs(pk.x) > H.C.HL + 0.2 || Math.abs(pk.z) > H.C.HW + 0.2) { problems.push(`g${g} puck escaped ${pk.x.toFixed(2)},${pk.z.toFixed(2)} mode ${S.mode}`); break; }
    for (const s of S.skaters) {
      if (s.boxed) continue;
      if (![s.x, s.z, s.vx, s.vz, s.face].every(Number.isFinite)) { problems.push(`g${g} NaN skater`); break; }
      if (!H.inside(s.x, s.z, 0.2)) { problems.push(`g${g} skater outside ${s.slot} ${s.x.toFixed(1)},${s.z.toFixed(1)}`); }
      if (Math.hypot(s.vx, s.vz) > 11.5) problems.push(`g${g} skater too fast ${Math.hypot(s.vx, s.vz).toFixed(1)}`);
    }
    if (S.mode === 'live') {
      if (Math.hypot(pk.x - lastPx, pk.z - lastPz) < 0.02 && !pk.owner) stuck += 1 / 60; else stuck = 0;
      agg.maxStuck = Math.max(agg.maxStuck, stuck);
    }
    lastPx = pk.x; lastPz = pk.z;
    if (problems.length > 30) break;
  }
  if (S.mode !== 'final') problems.push(`g${g} did not finish (mode ${S.mode}, period ${S.period})`);
  agg.games++;
  agg.goals += S.score[0] + S.score[1];
  agg.shots += S.shots[0] + S.shots[1];
  agg.ot += S.period > 3 ? 1 : 0;
  for (const e of S.events) {
    if (e.type === 'shot') { agg.att++; agg.kinds[e.kind] = (agg.kinds[e.kind] || 0) + 1; }
    if (e.type === 'goal') agg.goalsBy[e.kind] = (agg.goalsBy[e.kind] || 0) + 1;
    if (e.type === 'save') agg.saves++;
    if (e.type === 'whistle') { agg.stoppages++; agg.whistleReasons[e.reason] = (agg.whistleReasons[e.reason] || 0) + 1; }
    if (e.type === 'faceoff') agg.faceoffs++;
    if (e.type === 'breakaway') agg.breakaways++;
  }
  const st = S.stats;
  agg.pens += st.penalties; agg.icings += st.icings; agg.offsides += st.offsides; agg.posts += st.posts; agg.blocks += st.blocks; agg.hits += st.hits;
  agg.frozen += st.frozen; agg.out += st.outOfPlay; agg.passes += st.passes; agg.passOk += st.passOk; agg.rebounds += st.rebounds; agg.takeaways += st.takeaways;
  agg.att2=(agg.att2||0)+(st.att||0); for (const k of ['in','mid','far','point']) agg['d_'+k]=(agg['d_'+k]||0)+(st['d_'+k]||0); agg.ppg += S.ppGoals[0] + S.ppGoals[1]; agg.ppo += S.ppOpp[0] + S.ppOpp[1];
  if (g < 3) console.log(`game ${g}: ${S.score.join('-')} shots ${S.shots.join('-')} periods ${S.period}`);
}
const per60 = v => (v / agg.liveTime * 3600 / 2).toFixed(1);   // per team per 60 minutes of play
console.log('--- per team per 60 min of play (NHL ref in brackets)');
console.log('goals', per60(agg.goals), '[3.1]  shots on goal', per60(agg.shots), '[30]  attempts', per60(agg.att2), '[55]');
console.log('sh%', (agg.goals / agg.shots * 100).toFixed(1), '[9-10]  sv%', (1 - agg.goals / agg.shots).toFixed(3), '[.905]');
console.log('hits', per60(agg.hits), '[22]  blocks', per60(agg.blocks), '[14]  penalties', per60(agg.pens), '[3.2]  icings', per60(agg.icings), '[4]  offsides', per60(agg.offsides), '[3.5]');
console.log('posts', per60(agg.posts), '  frozen', per60(agg.frozen), '  out of play', per60(agg.out), '  takeaways', per60(agg.takeaways), ' breakaways', per60(agg.breakaways));
console.log('pass completion', (agg.passOk / agg.passes * 100).toFixed(1) + '%', ' passes/team/60', per60(agg.passes), '  PP%', (agg.ppg / Math.max(1, agg.ppo) * 100).toFixed(0), '[20]');
console.log('stoppages per 60 (both teams)', (agg.stoppages / agg.liveTime * 3600).toFixed(0), '[~70]  whistles', JSON.stringify(agg.whistleReasons));
console.log('shot kinds', JSON.stringify(agg.kinds), ' goals by kind', JSON.stringify(agg.goalsBy));
console.log('OT games', agg.ot, '/', agg.games, '  max loose-puck stuck (s)', agg.maxStuck.toFixed(1), ' rebounds/60', per60(agg.rebounds));
console.log('shot distance buckets <4.5/<9/<15/far', agg.d_in, agg.d_mid, agg.d_far, agg.d_point);
console.log('PROBLEMS', problems.length); problems.slice(0, 30).forEach(p => console.log('  ' + p));
