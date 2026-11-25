// Controlled shooting gallery: shots from fixed spots at fixed targets; measure save rates.
const H = require('../src/sim.js');
function trial(fromU, fromV, tz, ty, speed, seed) {
  const sim = H.create({ seed, periodLen: 1200 }); const S = sim.S; sim.begin();
  for (let i = 0; i < 60 * 12 && S.mode !== 'live'; i++) sim.update(1 / 60);
  // move all skaters far away except the defending goalie
  const d = sim.dirOf(0);
  for (const s of S.skaters) if (!s.goalie) { s.x = -d * 5 + (s.team ? 1 : -1) * 0.1; s.z = (S.skaters.indexOf(s) - 6) * 1.6; s.vx = s.vz = 0; s.tx = s.x; s.tz = s.z; }
  const g = S.skaters.find(s => s.goalie && s.team === 1);
  const pk = S.puck; pk.owner = null; pk.x = fromU * d; pk.z = fromV; pk.y = 0; pk.vx = pk.vz = 0;
  for (let i = 0; i < 90; i++) { sim.update(1 / 60); pk.x = fromU * d; pk.z = fromV; pk.vx = pk.vz = 0; pk.owner = null; }   // goalie settles
  const gx = d * H.C.GOAL_X, dx = gx - pk.x, dz = tz - pk.z, L = Math.hypot(dx, dz), t = L / speed;
  const vy = (ty + 0.5 * 9.81 * t * t) / t;
  pk.vx = dx / L * speed; pk.vz = dz / L * speed; pk.vy = vy; pk.y = 0.01;
  pk.shot = { by: null, pid: S.skaters[0].pid, team: 0, t: S.t, kind: 'wrist', onNet: true, from: { x: pk.x, z: pk.z }, dist: L, blocked: false, saved: false };
  g.react = S.t + 0.1;
  const s0 = S.score[0];
  for (let i = 0; i < 60; i++) { sim.update(1 / 60); for (const s of S.skaters) if (!s.goalie) { s.x = s.tx; s.z = s.tz; } }
  return { goal: S.score[0] > s0, gz: g.z, gx: g.x * d };
}
const spots = [[17, 0, 'slot 10m'], [21, 3, 'slot 6m R'], [19, -6, 'L circle'], [24, 0, 'in tight 3m'], [9.5, 6, 'point'], [25, 4.5, 'sharp angle']];
const targets = [[0.64, 0.12, 'low far'], [-0.64, 0.12, 'low near'], [0.64, 0.95, 'high'], [-0.64, 0.95, 'high2'], [0, 0.05, '5-hole'], [0.2, 0.6, 'body']];
for (const [u, v, nm] of spots) {
  let row = nm.padEnd(12);
  for (const [tz, ty] of targets) { let goals = 0; for (let k = 0; k < 6; k++) goals += trial(u, v, tz, ty, 27, 50 + k).goal ? 1 : 0; row += ' ' + (goals + '/6').padStart(5); }
  console.log(row);
}
const r = trial(17, 0, 0.64, 0.12, 27, 1); console.log('goalie pos (u,z) after slot shot', r.gx.toFixed(2), r.gz.toFixed(2));
