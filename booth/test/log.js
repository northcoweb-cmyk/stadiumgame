const H = require('../src/sim.js');
const sim = H.create({ seed: +process.argv[2] || 7, periodLen: 1200 });
const S = sim.S; sim.begin();
let t = 0, lastOwner = null;
const T = +process.argv[3] || 120;
while (t < T) {
  sim.update(1 / 60); t += 1 / 60;
  if (S.mode === 'periodEnd') sim.nextPeriod();
  const o = S.puck.owner;
  if (o !== lastOwner) { if (o) console.log(t.toFixed(1), '   own', o.team, o.slot, sim.P(o.pid).last, 'u=' + (o.x * sim.dirOf(o.team)).toFixed(1), 'v=' + o.z.toFixed(1)); lastOwner = o; }
}
for (const e of S.events) if (e.type !== 'whistle') console.log(e.t.toFixed(1), e.type, e.text);
console.log(JSON.stringify(S.stats));
