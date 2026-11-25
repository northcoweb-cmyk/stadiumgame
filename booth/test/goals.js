const H = require('../src/sim.js');
let rows = [];
for (let g = 0; g < 6; g++) {
  const sim = H.create({ seed: 2000 + g, periodLen: 1200, onEvent: e => { if (e.type === 'goal') rows.push(Object.assign({}, sim.S.lastGoalDbg)); } });
  const S = sim.S; sim.begin(); let t = 0;
  while (S.mode !== 'final' && t < 8000) { sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') sim.nextPeriod(); }
}
for (const r of rows) console.log(r.kind.padEnd(6), 'dist', r.dist.toFixed(1), 'since', r.since.toFixed(2), 'react', r.react.toFixed(2), 'k', (r.k||0).toFixed(2), 'bf', r.bf.toFixed(2), 'z', r.z.toFixed(2), 'y', r.y.toFixed(2), 'gz', r.gz.toFixed(2), 'reb', r.reb);
