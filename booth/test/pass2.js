const H = require('../src/sim.js');
const sim = H.create({ seed: 4001, periodLen: 1200 }); const S = sim.S; sim.begin(); let t = 0;
let cur = null, n = 0; const hist = { lt05: 0, lt1: 0, lt2: 0, ge2: 0 }; const byOutcome = {};
while (S.period < 2 && t < 1500) {
  sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') break;
  const pk = S.puck;
  if (pk.pass && pk.pass !== (cur && cur.p) && pk.pass.kind === 'pass') cur = { p: pk.pass, min: 99, minT: 0, spd: Math.hypot(pk.vx, pk.vz), D: Math.hypot(pk.pass.to.x - pk.x, pk.pass.to.z - pk.z), rv: Math.hypot(pk.pass.to.vx, pk.pass.to.vz), cool: pk.pass.to.cool, tgt: [pk.pass.to.tx, pk.pass.to.tz] };
  if (cur) {
    const r = cur.p.to;
    const d = Math.hypot(r.blade.x - pk.x, r.blade.z - pk.z);
    if (d < cur.min) { cur.min = d; cur.minT = S.t - cur.p.t; cur.relAt = Math.hypot(pk.vx - r.vx, pk.vz - r.vz); cur.fall = r.fall; cur.rcool = r.cool; }
    if (pk.pass !== cur.p) {
      const out = pk.owner === r ? 'ok' : pk.owner ? (pk.owner.team === r.team ? 'mate' : 'int') : 'none';
      const b = cur.min < 0.6 ? 'lt05' : cur.min < 1 ? 'lt1' : cur.min < 2 ? 'lt2' : 'ge2';
      hist[b]++; byOutcome[out + '_' + b] = (byOutcome[out + '_' + b] || 0) + 1;
      if (out !== 'ok' && n++ < 12) console.log(out, 'minDist', cur.min.toFixed(2), 'at', cur.minT.toFixed(2), 's  passSpd', cur.spd.toFixed(1), 'D', cur.D.toFixed(1), 'rel', (cur.relAt || 0).toFixed(1), 'recvSpd', cur.rv.toFixed(1), 'fall', (cur.fall||0).toFixed(1), 'cool', (cur.rcool||0).toFixed(2));
      cur = null;
    }
  }
}
console.log(hist, byOutcome);
