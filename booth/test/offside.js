const H = require('../src/sim.js');
for (let g = 0; g < 3; g++) {
  const sim = H.create({ seed: 3000 + g, periodLen: 1200, onEvent: e => { if (e.type === 'offside') console.log(JSON.stringify(sim.S.offDbg)); if (e.type === 'icing') { const s = sim.S; console.log('ICING', JSON.stringify(s.icDbg || {})); } } });
  const S = sim.S; sim.begin(); let t = 0;
  while (S.period < 2 && t < 3000) { sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') break; }
}
