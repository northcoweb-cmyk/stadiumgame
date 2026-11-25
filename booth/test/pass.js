const H = require('../src/sim.js');
const tot = {};
for (let g = 0; g < 3; g++) {
  const sim = H.create({ seed: 4000 + g, periodLen: 1200 }); const S = sim.S; sim.begin(); let t = 0;
  // classify each pass outcome
  let cur = null;
  while (S.period < 2 && t < 3000) {
    const before = S.puck.pass;
    sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') break;
    const pk = S.puck;
    if (before && before !== pk.pass) {
      let k;
      if (pk.owner === before.to) k = 'ok'; else if (pk.owner && pk.owner.team === before.from.team) k = 'mate';
      else if (pk.owner) k = 'intercepted'; else if (S.mode !== 'live') k = 'whistle'; else k = 'loose(' + (pk.pass ? 'newpass' : 'deflect/bobble') + ')';
      if (before.kind === 'draw') k = 'draw_' + k;
      tot[k] = (tot[k] || 0) + 1;
    }
    if (pk.pass && !pk.owner) {
      const ps = pk.pass; const age = S.t - ps.t;
      if (age > 3 && !ps.flag) { ps.flag = 1; tot['>3s'] = (tot['>3s'] || 0) + 1; }
    }
  }
}
console.log(tot);
