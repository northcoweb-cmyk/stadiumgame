const H = require('../src/sim.js'); const tot = {};
for (let g = 0; g < 4; g++) { const sim = H.create({ seed: 5000 + g, periodLen: 1200 }); const S = sim.S; sim.begin(); let t = 0;
  while (S.period < 2 && t < 3000) { sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') break; }
  for (const k of ['in_reb', 'in_quick', 'in_carry']) tot[k] = (tot[k] || 0) + (S.stats[k] || 0); }
console.log(tot);
