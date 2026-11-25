const H = require('../src/sim.js');
for (let g = 0; g < 6; g++) {
  const sim = H.create({ seed: 1000 + g, periodLen: 1200 }); const S = sim.S; sim.begin();
  let t = 0, stuck = 0, lx = 0, lz = 0, rep = 0;
  while (S.mode !== 'final' && t < 9000) {
    sim.update(1 / 60); t += 1 / 60; if (S.mode === 'periodEnd') sim.nextPeriod();
    const pk = S.puck;
    if (S.mode === 'live' && !pk.owner && Math.hypot(pk.x - lx, pk.z - lz) < 0.02) stuck += 1 / 60; else stuck = 0;
    lx = pk.x; lz = pk.z;
    if (stuck > 8 && rep < 1) { rep++;
      console.log(`g${g} stuck at ${pk.x.toFixed(2)},${pk.y.toFixed(2)},${pk.z.toFixed(2)} inNet=${pk.inNet}`);
      for (const s of S.skaters) console.log('   ', s.team, s.slot, s.x.toFixed(1), s.z.toFixed(1), 'blade', s.blade.x.toFixed(1), s.blade.z.toFixed(1), 't', s.tx.toFixed(1), s.tz.toFixed(1), 'cool', s.cool.toFixed(2), 'fall', s.fall.toFixed(1), s.boxed ? 'BOX' : '');
    }
  }
}
