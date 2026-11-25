/* ===================== HOCKEY SIMULATION =====================
   Pure JS, no rendering. Units: metres, seconds. NHL rink.
   x runs the length of the rink, z the width, y is up.            */
(function (root) {
'use strict';

const HL = 30.48, HW = 12.95, CR = 8.53;          // half length, half width, corner radius
const GOAL_X = 27.13, BLUE = 7.62;                 // goal line, blue lines (from centre)
const GOAL_HW = 0.915, GOAL_H = 1.22, NET_D = 1.12, POST_R = 0.03, CREASE_R = 1.83;
const BOARD_H = 1.07, GLASS_H = 2.45;
const DOT_END_X = 21.03, DOT_Z = 6.71, DOT_NZ_X = 6.1, CIRCLE_R = 4.57;
const PUCK_R = 0.038, SK_R = 0.38, G = 9.81;
const STEP = 1 / 60, PSUB = 8;

const C = { HL, HW, CR, GOAL_X, BLUE, GOAL_HW, GOAL_H, NET_D, POST_R, CREASE_R, BOARD_H, GLASS_H,
  DOT_END_X, DOT_Z, DOT_NZ_X, CIRCLE_R, PUCK_R, SK_R };

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
  const t = L2 < 1e-9 ? 0 : clamp(((px - ax) * dx + (pz - az) * dz) / L2, 0, 1);
  return { d: hyp(px - (ax + dx * t), pz - (az + dz * t)), t };
}

/* Inner boundary of the rounded-rectangle boards. Returns null when inside,
   else the clamped point and inward normal. */
function boundary(x, z, r) {
  const ax = Math.abs(x), az = Math.abs(z), sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1;
  const cx = HL - CR, cz = HW - CR;
  if (ax > cx && az > cz) {
    const dx = ax - cx, dz = az - cz, d = hyp(dx, dz), lim = CR - r;
    if (d > lim) return { pen: d - lim, nx: -sx * dx / d, nz: -sz * dz / d, x: sx * (cx + dx / d * lim), z: sz * (cz + dz / d * lim) };
    return null;
  }
  if (ax > HL - r) return { pen: ax - (HL - r), nx: -sx, nz: 0, x: sx * (HL - r), z };
  if (az > HW - r) return { pen: az - (HW - r), nx: 0, nz: -sz, x, z: sz * (HW - r) };
  return null;
}
function inside(x, z, r) { return !boundary(x, z, r); }
function clampIn(p, r) { const b = boundary(p.x, p.z, r); if (b) { p.x = b.x; p.z = b.z; } return p; }

/* ---------------- teams & rosters (fictional) ---------------- */
const TEAMS = [
  { city: 'Lakeshore', name: 'Blizzard', abbr: 'LSB', primary: '#163f73', secondary: '#8fd0ff', trim: '#ffffff', pants: '#0d2443',
    arena: 'Harborview Arena', record: '14-6-2', coach: 'Dana Whitfield' },
  { city: 'Ironwood', name: 'Forge', abbr: 'IRN', primary: '#a1202b', secondary: '#16161a', trim: '#f0b43c', pants: '#16161a',
    arena: '', record: '12-8-3', coach: 'Ray Castellano' },
];
const ROSTER_DEF = [
  // team 0 — Lakeshore Blizzard
  [['C', 19, 'Jake', 'Miller', 'L', 'Duluth, MN', 27, 88], ['LW', 11, 'Tyler', 'Brooks', 'L', 'Kitchener, ON', 24, 84], ['RW', 27, 'Owen', 'Carter', 'R', 'Boston, MA', 29, 85],
   ['C', 14, 'Ryan', 'Hayes', 'L', 'Red Deer, AB', 31, 80], ['LW', 9, 'Cole', 'Bennett', 'L', 'Fargo, ND', 22, 78], ['RW', 22, 'Evan', 'Walsh', 'R', 'Cork, Ireland', 26, 79],
   ['LD', 4, 'Marcus', 'Reed', 'L', 'Detroit, MI', 28, 84], ['RD', 44, 'Sam', 'Foster', 'R', 'Regina, SK', 30, 82],
   ['LD', 6, 'Luke', 'Grant', 'L', 'Madison, WI', 25, 77], ['RD', 2, 'Nate', 'Dawson', 'R', 'Halifax, NS', 33, 78],
   ['G', 31, 'Max', 'Sullivan', 'L', 'Burlington, VT', 28, 86]],
  // team 1 — Ironwood Forge
  [['C', 91, 'Dylan', 'Price', 'L', 'Calgary, AB', 26, 87], ['LW', 17, 'Mason', 'Holt', 'L', 'Erie, PA', 23, 83], ['RW', 8, 'Connor', 'Shaw', 'R', 'Sudbury, ON', 28, 84],
   ['C', 21, 'Blake', 'Turner', 'R', 'Omaha, NE', 30, 79], ['LW', 13, 'Ethan', 'Fisher', 'L', 'Brandon, MB', 21, 78], ['RW', 26, 'Logan', 'Pierce', 'R', 'Tampa, FL', 27, 80],
   ['LD', 5, 'Trevor', 'Novak', 'L', 'Pilsen, Czechia', 29, 83], ['RD', 77, 'Jordan', 'Hale', 'R', 'Saskatoon, SK', 31, 82],
   ['LD', 3, 'Caleb', 'Burke', 'L', 'Anchorage, AK', 24, 77], ['RD', 55, 'Wes', 'Parker', 'R', 'Rochester, NY', 26, 79],
   ['G', 30, 'Erik', 'Strand', 'L', 'Uppsala, Sweden', 30, 85]],
];
const FACTS = {
  Miller: 'Captain. Led the team in scoring three straight seasons.', Brooks: 'Fastest skater on the team, clocked at 24.1 mph at the skills competition.',
  Carter: 'Has a booming one-timer from the right circle. Hometown kid made good.', Hayes: 'Faceoff specialist, wins 57% of his draws.',
  Bennett: 'Rookie of the month in October.', Walsh: 'First Irish-born player in team history.', Reed: 'Leads all Blizzard D in ice time, 23 minutes a night.',
  Foster: 'Shot-blocking machine. Blocked 9 shots in one game last week.', Grant: 'Converted forward, still loves to jump into the rush.',
  Dawson: 'Veteran of 700+ games. Alternate captain.', Sullivan: 'Two shutouts this month. Known for a lightning glove hand.',
  Price: 'Captain and the league\'s second-leading scorer.', Holt: 'Plays a heavy game, leads the Forge in hits.', Shaw: 'Sniper. Eight power-play goals already.',
  Turner: 'Penalty-kill ace. Has two shorthanded goals.', Fisher: 'Youngest player in the league this season.', Pierce: 'Scored the overtime winner in their last meeting.',
  Novak: 'Big shot from the point, 101 mph.', Hale: 'Plus-11 on the season, best on the club.', Burke: 'Grew up playing outdoors in Anchorage.',
  Parker: 'Quarterbacks the second power-play unit.', Strand: 'Butterfly technician. Save percentage .921.',
};
function buildRoster(rng) {
  const players = [];
  ROSTER_DEF.forEach((list, team) => list.forEach((d, i) => {
    const [pos, num, first, last, shoots, home, age, ovr] = d;
    const j = () => Math.round(clamp(ovr + (rng() - .5) * 14, 55, 97));
    const isF = pos === 'C' || pos === 'LW' || pos === 'RW', isD = pos === 'LD' || pos === 'RD';
    const r = { spd: j(), shot: isD ? j() - 6 : j(), pass: j(), hands: isD ? j() - 5 : j(), def: isD ? j() + 4 : j() - 6, chk: j(), fo: pos === 'C' ? j() : 50, react: pos === 'G' ? ovr : 0 };
    if (last === 'Hayes') r.fo = 92; if (last === 'Brooks') r.spd = 96; if (last === 'Shaw' || last === 'Carter') r.shot = 93; if (last === 'Holt') r.chk = 94;
    const gp = 22 + (team ? 1 : 0);
    const g = pos === 'G' ? 0 : Math.round((isF ? (ovr - 60) / 3.2 : (ovr - 62) / 7) * (0.8 + rng() * 0.4));
    const a = pos === 'G' ? 1 : Math.round((isF ? (ovr - 58) / 2.6 : (ovr - 60) / 3.3) * (0.8 + rng() * 0.4));
    players.push({ id: team * 20 + i, team, pos, num, first, last, shoots, home, age, ovr, r, line: pos === 'G' ? 0 : (i < 3 || i === 6 || i === 7) ? 1 : 2,
      fact: FACTS[last] || '', season: { gp, g, a, pm: Math.round((rng() - .4) * 14), gaa: pos === 'G' ? (2.2 + rng() * .6).toFixed(2) : null, sv: pos === 'G' ? (0.905 + rng() * .02).toFixed(3) : null },
      game: { g: 0, a: 0, sog: 0, att: 0, hits: 0, blk: 0, pim: 0, toi: 0, fow: 0, fol: 0, sa: 0, sv: 0, ga: 0, tk: 0, gv: 0 } });
  }));
  return players;
}

const SLOTS = ['C', 'LW', 'RW', 'LD', 'RD', 'G'];

/* =========================== SIM =========================== */
function create(opts = {}) {
  const seed = opts.seed != null ? opts.seed : (Math.random() * 1e9) | 0;
  const rng = mulberry32(seed);
  const rnd = (a = 0, b = 1) => a + (b - a) * rng();
  const gauss = () => { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const players = buildRoster(rng);
  const byId = {}; players.forEach(p => byId[p.id] = p);
  const P = id => byId[id];
  const periodLen = opts.periodLen || 300;

  const S = {
    seed, t: 0, hold: false, period: 1, clock: periodLen, periodLen, mode: 'pregame', modeT: 0,
    score: [0, 0], shots: [0, 0], hitsT: [0, 0], fow: [0, 0], pim: [0, 0], ppGoals: [0, 0], ppOpp: [0, 0], shotsByPeriod: [[0, 0, 0, 0], [0, 0, 0, 0]],
    puck: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, lastTeam: null, inNet: 0, shot: null, pass: null, iceT: null, frozenT: 0, spin: 0 },
    skaters: [], refs: [], events: [], penalties: [], delayed: null, faceoff: null, stop: null, goalInfo: null,
    lineOn: [{ F: 1, D: 1 }, { F: 1, D: 1 }], lineT: [{ F: 0, D: 0 }, { F: 0, D: 0 }],
    touches: [], possTeam: null, possT: 0, lastPossTeam: null, poss: [], zoneEntry: null, ot: false, winner: null,
    stats: { passes: 0, passOk: 0, icings: 0, offsides: 0, posts: 0, blocks: 0, hits: 0, takeaways: 0, frozen: 0, outOfPlay: 0, penalties: 0, rebounds: 0 },
  };

  // Build on-ice slot entities
  for (let team = 0; team < 2; team++) for (const slot of SLOTS) {
    S.skaters.push({ team, slot, pid: -1, x: 0, z: 0, vx: 0, vz: 0, face: 0, tx: 0, tz: 0, tspeed: 0, blade: { x: 0, z: 0 },
      stride: rnd(0, 6), fall: 0, cool: 0, decideT: 0, plan: null, boxed: false, celebrate: 0, shootAnim: 0, shootType: '', hitCool: 0,
      goalie: slot === 'G', butter: 0, react: 0, glove: 1, saveT: -9, holdT: 0, mark: null, wantsSpeed: 0, pokeT: 0, recv: 0, ownT: 0, hands: 0 });
  }
  const sk = (team, slot) => S.skaters.find(s => s.team === team && s.slot === slot);
  function assignLines() {
    for (let team = 0; team < 2; team++) for (const s of S.skaters) {
      if (s.team !== team || s.boxed) continue;
      const line = s.goalie ? 0 : (s.slot === 'LD' || s.slot === 'RD') ? S.lineOn[team].D : S.lineOn[team].F;
      const p = players.find(p => p.team === team && p.pos === s.slot && p.line === line);
      if (p) s.pid = p.id;
    }
  }
  assignLines();
  S.refs = [{ kind: 'ref', x: 0, z: 10, vx: 0, vz: 0, face: 0, stride: 0, tx: 0, tz: 0 }, { kind: 'ref', x: 0, z: -10, vx: 0, vz: 0, face: 0, stride: 1, tx: 0, tz: 0 },
    { kind: 'lines', x: -BLUE, z: -11, vx: 0, vz: 0, face: 0, stride: 2, tx: 0, tz: 0 }, { kind: 'lines', x: BLUE, z: 11, vx: 0, vz: 0, face: 0, stride: 3, tx: 0, tz: 0 }];

  const dirOf = team => (team === 0 ? 1 : -1) * (S.period % 2 === 1 ? 1 : -1);  // direction a team attacks
  const ownNetX = team => -dirOf(team) * GOAL_X;
  const oppNetX = team => dirOf(team) * GOAL_X;
  const active = () => S.skaters.filter(s => !s.boxed);
  const teamSk = team => S.skaters.filter(s => s.team === team && !s.boxed);
  const name = s => s && s.pid >= 0 ? P(s.pid).last : '';
  const strength = team => teamSk(team).filter(s => !s.goalie).length;

  /* ---------------- events ---------------- */
  let evId = 0;
  function ev(type, data) {
    const e = Object.assign({ id: ++evId, t: S.t, period: S.period, clock: S.clock, type, big: false, pids: [] }, data);
    S.events.push(e); if (S.events.length > 600) S.events.shift();
    if (opts.onEvent) opts.onEvent(e);
    return e;
  }
  const fmtClock = c => { c = Math.max(0, Math.ceil(c)); return Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0'); };

  /* ---------------- puck helpers ---------------- */
  function touch(s) {
    const pk = S.puck; const pid = s.pid; const team = s.team;
    pk.lastTouch = pid; pk.lastTeam = team;
    const last = S.touches[S.touches.length - 1];
    if (!last || last.pid !== pid) S.touches.push({ pid, team, t: S.t });
    if (S.touches.length > 8) S.touches.shift();
    if (pk.iceT != null && pk.iceT !== team) pk.iceT = null;    // anyone touching cancels icing threat (handled at goal line)
    if (pk.iceT === team) pk.iceT = null;
    if (S.delayed && S.delayed.team === team && !s.goalie) whistle('penalty');
    if (S.delayed && S.delayed.team === team && s.goalie && s.holdT > 0) whistle('penalty');
  }
  function setOwner(s) {
    const pk = S.puck;
    const prev = pk.owner;
    if (prev === s) return;
    pk.owner = s; pk.shot = null;
    if (s) {
      touch(s);
      s.ownT = 0; s.decideT = rnd(0.05, 0.2); s.plan = null; s.hands = 0;
      if (pk.pass) {
        const ps = pk.pass;
        if (ps.to === s) { S.stats.passOk++; } else S.stats['pass_' + (ps.from.team === s.team ? 'mate' : 'int')] = (S.stats['pass_' + (ps.from.team === s.team ? 'mate' : 'int')] || 0) + 1;
        if (ps.to !== s && ps.to && ps.to.oneTimer) ps.to.oneTimer = false; else if (ps.to && ps.to.oneTimer) ps.to.oneTimer = false;
        else if (ps.from.team !== s.team) { ev('intercept', { team: s.team, pids: [s.pid, ps.from.pid], text: `${name(s)} picks off the pass from ${name(ps.from)}` }); P(s.pid).game.tk++; P(ps.from.pid).game.gv++; }
        pk.pass = null;
      }
      if (S.possTeam !== s.team) {
        if (S.possTeam != null && S.mode === 'live' && !s.goalie) {
          // change of possession
          S.touches = [{ pid: s.pid, team: s.team, t: S.t }];
        }
        S.possTeam = s.team; S.possT = 0;
      }
      S.lastPossTeam = s.team;
      S.poss.push({ t: S.t, pid: s.pid, team: s.team }); if (S.poss.length > 200) S.poss.shift();
    }
  }
  function release(s, vx, vy, vz) {
    const pk = S.puck;
    pk.owner = null; pk.vx = vx; pk.vy = vy; pk.vz = vz; pk.x = s.blade.x; pk.z = s.blade.z; pk.y = vy > 0 ? 0.02 : 0;
    s.cool = 0.32; s.plan = null;
    // icing threat: released from own side of red line
    const u = pk.x * dirOf(s.team);
    pk.iceT = (u < 0 && strength(s.team) >= strength(1 - s.team)) ? s.team : null;
  }

  /* ---------------- whistle / stoppages ---------------- */
  function whistle(reason, info = {}) {
    if (S.mode !== 'live') return;
    const pk = S.puck;
    S.mode = 'stoppage'; S.modeT = 0;
    let spot = null;
    const endDot = (end, zs) => ({ x: end * DOT_END_X, z: (zs >= 0 ? 1 : -1) * DOT_Z });
    const nzDot = (side, zs) => ({ x: side * DOT_NZ_X, z: (zs >= 0 ? 1 : -1) * DOT_Z });
    const zs = pk.z;
    let text = '', type = 'whistle';
    if (reason === 'goal') { spot = { x: 0, z: 0 }; }
    else if (reason === 'freeze') { const end = pk.x > 0 ? 1 : -1; spot = endDot(end, zs); text = info.text || 'The goaltender covers it up. Whistle.'; type = 'freeze'; S.stats.frozen++; }
    else if (reason === 'icing') { const end = -dirOf(info.team); spot = endDot(end, zs); text = `Icing on the ${TEAMS[info.team].name}.`; type = 'icing'; S.stats.icings++; }
    else if (reason === 'offside') { const side = dirOf(info.team); spot = nzDot(side, zs); text = `Offside. ${info.who} was over the line early.`; type = 'offside'; S.stats.offsides++; }
    else if (reason === 'out') { const end = Math.abs(pk.x) > BLUE ? (pk.x > 0 ? 1 : -1) : 0; spot = end ? endDot(end, zs) : nzDot(pk.x > 0 ? 1 : -1, zs); text = 'Puck out of play, over the glass.'; type = 'out'; S.stats.outOfPlay++; }
    else if (reason === 'scrum') { const end = Math.abs(pk.x) > BLUE ? (pk.x > 0 ? 1 : -1) : 0; spot = end ? endDot(end, zs) : nzDot(pk.x > 0 ? 1 : -1, zs); text = 'Puck frozen along the boards. Whistle.'; type = 'scrum'; }
    else if (reason === 'penalty') {
      const d = S.delayed; S.delayed = null;
      const end = -dirOf(d.team); spot = endDot(end, pk.z);
      applyPenalty(d);
      type = 'penalty_whistle';
      text = `Whistle. ${P(d.pid).last} heads to the box for ${d.call}.`;
    }
    else if (reason === 'period') { spot = { x: 0, z: 0 }; }
    if (reason !== 'goal' && reason !== 'period' && S.delayed) {   // a stoppage while a penalty is delayed: assess it
      const d = S.delayed; S.delayed = null; applyPenalty(d);
      const end = -dirOf(d.team); spot = endDot(end, pk.z);
    }
    pk.owner = null; pk.shot = null; pk.pass = null; pk.iceT = null; S.delayedOff = null;
    S.faceoff = { x: spot.x, z: spot.z, t: 0, ready: false };
    if (text) ev(type, { text, team: info.team != null ? info.team : null, pids: info.pids || [], big: type === 'penalty_whistle' });
    ev('whistle', { reason, text: '' });
    lineChanges();
  }
  function applyPenalty(d) {
    const s = S.skaters.find(s => s.pid === d.pid && !s.boxed);
    if (!s) return;
    s.boxed = true; s.vx = s.vz = 0;
    const pen = { team: d.team, pid: d.pid, slot: s.slot, left: 120, call: d.call };
    S.penalties.push(pen);
    S.pim[d.team] += 2; P(d.pid).game.pim += 2; S.ppOpp[1 - d.team]++;
    ev('penalty', { team: d.team, pids: [d.pid], call: d.call, text: `${TEAMS[d.team].name} penalty: ${P(d.pid).first} ${P(d.pid).last}, two minutes for ${d.call}. ${TEAMS[1 - d.team].name} to the power play.`, big: true });
  }
  function callPenalty(off, victim, call) {
    if (S.delayed || S.mode !== 'live' || off.goalie) return;
    if (S.penalties.filter(p => p.team === off.team).length >= 2) return;
    S.stats.penalties++;
    S.delayed = { team: off.team, pid: off.pid, call, victim: victim && victim.pid };
    ev('delayed', { team: off.team, pids: [off.pid, victim ? victim.pid : -1], call, text: `Arm goes up. Delayed penalty on ${P(off.pid).last} for ${call}.`, big: true });
    // whistle immediately if offending team has the puck
    if (S.puck.owner && S.puck.owner.team === off.team) whistle('penalty');
  }
  function lineChanges() {
    for (let team = 0; team < 2; team++) {
      if (S.lineT[team].F > 42) { S.lineOn[team].F = 3 - S.lineOn[team].F; S.lineT[team].F = 0; ev('change', { team, text: `${TEAMS[team].name} change lines.`, quiet: true }); }
      if (S.lineT[team].D > 52) { S.lineOn[team].D = 3 - S.lineOn[team].D; S.lineT[team].D = 0; }
    }
    assignLines();
  }

  /* ---------------- faceoff layout ---------------- */
  function taker(team) {
    const c = sk(team, 'C'); if (!c.boxed) return c;
    return teamSk(team).find(s => s.slot === 'LW' || s.slot === 'RW') || teamSk(team).find(s => !s.goalie);
  }
  function faceoffSpots(fx, fz) {
    const spots = new Map();
    const takers = [taker(0), taker(1)];
    for (const s of S.skaters) {
      if (s.boxed) continue;
      const d = dirOf(s.team);
      let x, z;
      if (s.goalie) { x = ownNetX(s.team) + d * 0.6; z = 0; }
      else {
        const isCentre = fx === 0 && fz === 0;
        if (takers[s.team] === s) { x = fx - d * 0.62; z = fz; }
        else if (s.slot === 'LW' || s.slot === 'RW') {
          const side = (s.slot === 'LW' ? 1 : -1) * d;
          x = fx - d * (isCentre ? 1.2 : 1.1); z = fz + side * (isCentre ? 6.4 : 3.9);
        } else {
          const side = (s.slot === 'LD' ? 1 : -1) * d;
          x = fx - d * (isCentre ? 9 : 6.2); z = fz * (isCentre ? 1 : 0.55) + side * (isCentre ? 4.2 : 2.6);
          // defending D in own end stays in front of net, not behind goal line
          const ux = x * d; if (ux < -GOAL_X + 2.2) x = d * (-GOAL_X + 2.2);
        }
      }
      const p = clampIn({ x, z }, SK_R + 0.4);
      spots.set(s, { x: p.x, z: p.z });
    }
    // avoid stacking: nudge if two spots overlap
    const arr = [...spots.values()];
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const a = arr[i], b = arr[j], d = hyp(a.x - b.x, a.z - b.z);
      if (d < 0.9) { const dz = (b.z >= a.z ? 1 : -1) * (0.95 - d); b.z += dz; clampIn(b, SK_R + 0.4); }
    }
    return spots;
  }

  /* ---------------- shots ---------------- */
  function shotQuality(u, v) {        // u: distance along attacking axis, v: lateral (team frame)
    const dx = GOAL_X - u, d = hyp(dx, v);
    if (dx < 0.3) return 0.01;                 // behind the net
    const ang = Math.abs(Math.atan2(v, dx));
    return Math.exp(-d / 6.5) * Math.pow(Math.cos(Math.min(ang, 1.45)), 1.6);
  }
  function goalieOf(team) { return S.skaters.find(s => s.team === team && s.goalie); }
  function takeShot(s, kind) {
    const pk = S.puck, pl = P(s.pid), d = dirOf(s.team), gx = oppNetX(s.team);
    const g = goalieOf(1 - s.team);
    // pick target: shooter looks for open space beside the goalie
    const bx = s.blade.x, bz = s.blade.z;
    const opts2 = [];
    for (const tz of [-0.64, -0.38, 0, 0.38, 0.64]) for (const ty of [0.12, 0.55, 0.95]) {
      if (tz === 0 && ty > 0.2) continue;
      // where along the shot line the goalie stands
      const sd = segDist(g.x, g.z, bx, bz, gx, tz);
      const gw = ty < 0.45 ? 0.42 : ty < 1 ? 0.36 : 0.30;
      let open = sd.d - gw;
      if (tz === 0) open = g.butter > 0.5 ? -0.3 : 0.05;
      const corner = Math.abs(tz) > 0.6 ? 0.06 : 0;
      opts2.push({ tz, ty, sc: open + corner + rnd(0, 0.12) });
    }
    opts2.sort((a, b) => b.sc - a.sc);
    const tgt = opts2[0];
    const types = { wrist: [24, 29], snap: [27, 32], slap: [31, 41], back: [17, 22], one: [29, 37], tip: [16, 22], wrap: [9, 13] };
    const [lo, hi] = types[kind];
    const power = (pl.r.shot - 50) / 47;
    const v0 = lerp(lo, hi, clamp(power * 0.7 + rnd(0, 0.4), 0, 1));
    const dist = hyp(gx - bx, tgt.tz - bz);
    const pressure = nearestOpp(s).d < 1.6 ? 1 : 0;
    const err = (0.26 + (97 - pl.r.shot) / 100 * 0.42 + pressure * 0.2 + (kind === 'slap' ? 0.18 : 0) + (kind === 'one' ? 0.14 : 0) + (kind === 'back' ? 0.2 : 0)) * clamp(dist / 9, 1.0, 2.2);
    const aimZ = tgt.tz + gauss() * err * 0.75, aimY = clamp(tgt.ty + gauss() * err * 0.5, 0.02, 2.4);
    const dx = gx - bx, dz = aimZ - bz, L = hyp(dx, dz);
    const t = L / v0;
    const vy = (aimY - 0.03 + 0.5 * G * t * t) / t;
    const hx = dx / L * v0, hz = dz / L * v0;
    s.shootAnim = 0.001; s.shootType = kind;
    release(s, hx, vy, hz);
    pk.iceT = null;
    // predicted on target (ignoring goalie & blockers)
    const onNet = Math.abs(aimZ) < GOAL_HW - PUCK_R && aimY < GOAL_H - 0.02;
    pk.shot = { by: s, pid: s.pid, team: s.team, t: S.t, kind, onNet, from: { x: bx, z: bz }, dist, aim: { z: aimZ, y: aimY }, blocked: false, saved: false };
    pl.game.att++; { const bk = dist < 4.5 ? 'in' : dist < 9 ? 'mid' : dist < 15 ? 'far' : 'point'; S.stats['d_' + bk] = (S.stats['d_' + bk] || 0) + 1; if (bk === 'in') { const reb = S.t - (S.lastSaveT || -9) < 2.5; const k2 = reb ? 'in_reb' : s.ownT < 0.6 ? 'in_quick' : 'in_carry'; S.stats[k2] = (S.stats[k2] || 0) + 1; } } S.stats.att = (S.stats.att || 0) + 1; S.stats['k_' + kind] = (S.stats['k_' + kind] || 0) + 1;
    const kindTxt = { wrist: 'wrist shot', snap: 'snapshot', slap: 'slapshot', back: 'backhand', one: 'one-timer', tip: 'tip', wrap: 'wraparound' }[kind];
    const zoneTxt = shotZoneText(bx * d, bz * d);
    ev('shot', { team: s.team, pids: [s.pid], kind, text: `${pl.last} ${kind === 'one' ? 'one-times it' : 'lets go a ' + kindTxt} ${zoneTxt}`, big: false, dist, onNet });
    // goalie notices
    g.react = S.t + 0.06 + (100 - P(g.pid).r.react) / 100 * 0.17 + screenAmount(g, bx, bz) * 0.16 + rnd(0, 0.05);
    g.reactKind = kind;
  }
  function shotZoneText(u, v) {
    const dx = GOAL_X - u;
    if (u < BLUE + 3.5) return 'from the point';
    if (dx < 6 && Math.abs(v) < 3) return 'from in close';
    if (Math.abs(v) < 4 && dx < 12) return 'from the slot';
    if (Math.abs(v) > 6) return 'from the ' + (v > 0 ? 'left' : 'right') + ' wing';
    return 'from the top of the circle';
  }
  function screenAmount(g, bx, bz) {
    let a = 0;
    for (const o of active()) {
      if (o.goalie) continue;
      const sd = segDist(o.x, o.z, bx, bz, g.x, g.z);
      if (sd.t > 0.55 && sd.t < 0.97 && sd.d < 0.6) a += 1 - sd.d / 0.6;
    }
    return clamp(a, 0, 1.2);
  }

  /* ---------------- passing ---------------- */
  function passTo(s, r, kind = 'pass') {
    const pl = P(s.pid);
    const dx0 = r.x - s.blade.x, dz0 = r.z - s.blade.z, D0 = hyp(dx0, dz0);
    let spd = clamp(9 + D0 * 0.55, 10, 21);
    if (kind === 'dump') spd = rnd(15, 21);
    if (kind === 'rim') spd = rnd(7, 9.5);
    const rb = r.blade || r;
    let tx = rb.x, tz = rb.z;
    for (let i = 0; i < 3; i++) { const tt = hyp(tx - s.blade.x, tz - s.blade.z) / spd * 1.08; tx = rb.x + (r.vx || 0) * tt; tz = rb.z + (r.vz || 0) * tt; }
    // aim slightly in front of receiver's stick
    const err = (0.12 + (97 - pl.r.pass) / 100 * 0.6) * clamp(D0 / 12, 0.4, 2);
    tx += gauss() * err; tz += gauss() * err;
    const p = clampIn({ x: tx, z: tz }, 0.5);
    const dx = p.x - s.blade.x, dz = p.z - s.blade.z, L = hyp(dx, dz) || 1;
    const sauce = (kind === 'pass' && laneRisk(s, p.x, p.z) > 0.6 && rng() < 0.3) ? rnd(1.2, 2.2) : 0;
    release(s, dx / L * spd, sauce, dz / L * spd);
    S.puck.pass = { from: s, to: r, t: S.t, kind };
    r.recv = S.t;
    S.stats.passes++;
    s.shootAnim = 0.001; s.shootType = 'pass';
  }
  function laneRisk(s, tx, tz, noGoalie) {
    let risk = 0;
    const D = hyp(tx - s.blade.x, tz - s.blade.z), spd = clamp(9 + D * 0.55, 10, 21);
    for (const o of active()) {
      if (o.team === s.team || (noGoalie && o.goalie)) continue;
      const sd = segDist(o.x, o.z, s.blade.x, s.blade.z, tx, tz);
      const tArrive = sd.t * D / spd;                       // when the puck passes this defender
      const reach = o.goalie ? 0.8 : 1.15 + Math.max(0, tArrive - 0.28) * 4.5;
      if (sd.d < reach && sd.t > 0.06) risk = Math.max(risk, 1 - sd.d / reach);
    }
    return risk;
  }
  function nearestOpp(s, px, pz) {
    px = px == null ? s.x : px; pz = pz == null ? s.z : pz;
    let best = null, bd = 1e9;
    for (const o of active()) { if (o.team === s.team || o.goalie) continue; const d = hyp(o.x - px, o.z - pz); if (d < bd) { bd = d; best = o; } }
    return { o: best, d: bd };
  }

  /* ---------------- carrier decision ----------------
     Every option is scored on one scale: roughly the chance this
     possession ends in a goal if the player picks it.            */
  function xg(u, v) {
    const dx = GOAL_X - u, d = hyp(dx, v);
    if (dx < 0.4) return 0.006;
    const ang = Math.abs(Math.atan2(v, dx));
    return 0.36 * Math.exp(-d / 5.2) * Math.pow(Math.cos(Math.min(ang, 1.45)), 1.4);
  }
  function posVal(u, v) {
    if (u > BLUE) return 0.034 + 0.55 * xg(u, v);
    if (u > -BLUE) return 0.018 + 0.014 * (u + BLUE) / (2 * BLUE);
    return 0.011 + 0.006 * (u + GOAL_X) / (GOAL_X - BLUE);
  }
  function teammatesOffside(s) {
    const d = dirOf(s.team);
    return teamSk(s.team).some(m => m !== s && !m.goalie && m.x * d > BLUE + 0.2);
  }
  function decideCarrier(s, dt) {
    const pk = S.puck, pl = P(s.pid), d = dirOf(s.team);
    const u = s.x * d, v = s.z * d;
    s.ownT += dt; s.decideT -= dt;
    const press = nearestOpp(s);
    const pressed = press.d < 1.8;
    // one-timer / quick shot when receiving in a scoring spot
    if (s.ownT < 0.05 && s.oneTimer) {
      s.oneTimer = false;
      if (xg(u, v) > 0.05 && u > BLUE && rng() < 0.8) { takeShot(s, 'one'); return; }
    }
    if (s.decideT > 0 && !(pressed && s.ownT > 0.3 && rng() < dt * 2.5)) { steerCarry(s); return; }
    s.decideT = rnd(0.15, 0.28);
    if (s.ownT < 0.25) { steerCarry(s); return; }

    const options = [];
    const teamPP = strength(s.team) - strength(1 - s.team);
    const skill = 0.8 + (pl.r.shot - 60) / 90;
    const traffic = teamSk(s.team).filter(m => m !== s && !m.goalie && (oppNetX(s.team) - m.x) * d < 4 && Math.abs(m.z) < 2.5).length;
    // --- shooting
    if (u > BLUE + 0.4 && u < GOAL_X + 0.2) {
      const lane = laneRisk(s, oppNetX(s.team), 0, true);
      const isD = s.slot === 'LD' || s.slot === 'RD';
      let kind = isD && u < BLUE + 6 ? (rng() < 0.6 ? 'slap' : 'wrist') : (rng() < 0.3 ? 'snap' : 'wrist');
      const handed = pl.shoots === 'L' ? 1 : -1;     // backhand when cut across to the off side
      if (v * handed < -2 && GOAL_X - u < 7 && rng() < 0.5) kind = 'back';
      const sc = xg(u, v) * skill * (1 - lane * 0.55) * (kind === 'back' ? 0.75 : 1) + 0.011 + traffic * 0.012 + (s.ownT > 2.5 ? 0.008 : 0) + (pressed ? -0.004 : 0.003);
      options.push({ k: 'shoot', sc: sc * 0.5, kind });
    }
    // wraparound from behind the net
    if (u > GOAL_X - 0.2 && u < GOAL_X + 2.3 && Math.abs(v) < 2.8) options.push({ k: 'shoot', sc: 0.03 + rnd(0, 0.02), kind: 'wrap' });
    // --- passing
    const offsideRisk = u < BLUE;
    for (const r of teamSk(s.team)) {
      if (r === s || r.goalie || r.fall > 0) continue;
      const ru = r.x * d, rv = r.z * d;
      const D = hyp(r.x - s.x, r.z - s.z);
      if (D < 3 || D > 34) continue;
      const risk = laneRisk(s, r.x + r.vx * 0.45, r.z + r.vz * 0.45);
      if (risk > 0.72) continue;
      if (offsideRisk && ru > BLUE + 0.1) continue;               // would be offside
      if (ru < -BLUE && u > -BLUE + 1) continue;                  // no passes back into own zone
      const open = nearestOpp(r).d;
      const oneT = ru > BLUE + 3 && xg(ru, rv) > 0.06 && open > 1.8;
      let val = posVal(ru, rv) + (oneT ? xg(ru, rv) * 0.45 : 0);
      val *= clamp(0.2 + open / 3.2, 0.25, 1.1);
      const sc = val * (1 - risk * 0.85) - risk * 0.018 - D * 0.00035 - 0.004 + (pressed ? 0.006 : 0);
      options.push({ k: 'pass', sc, r, oneT });
    }
    // --- dump in (neutral zone, defenders stacked at the line)
    if (u > 0.5 && u < BLUE + 0.5 && teamPP <= 0) {
      const ahead = active().filter(o => o.team !== s.team && !o.goalie && o.x * d > u && o.x * d < u + 8 && Math.abs(o.z - s.z) < 6).length;
      options.push({ k: 'dump', sc: 0.016 + ahead * 0.0045 + (pressed ? 0.004 : 0) });
    }
    // --- clear / rim (own zone under pressure)
    if (u < -BLUE + 1 && pressed) options.push({ k: 'rim', sc: 0.012 + (teamPP < 0 ? 0.01 : 0) });
    // --- keep carrying
    let cu = Math.min(u + 2, GOAL_X - 5), cv = v * 0.85;
    if (offsideRisk && teammatesOffside(s)) cu = Math.min(cu, BLUE - 0.5);
    // is a defender standing between the carrier and the net?
    let walled = 0;
    if (u > BLUE) for (const o of teamSk(1 - s.team)) {
      if (o.goalie) continue;
      const sd = segDist(o.x, o.z, s.x, s.z, oppNetX(s.team), 0);
      if (sd.d < 1.6 && sd.t > 0.02 && sd.t < 0.85) walled = Math.max(walled, 1 - sd.d / 1.6);
    }
    let carry = posVal(cu, cv) * (pressed ? 0.62 : 1) * (u > BLUE ? 0.86 : 1) * (1 - walled * 0.5) - (s.ownT > 3.5 ? 0.006 : 0);
    if (u > BLUE && s.ownT > 5) carry -= 0.01;
    options.push({ k: 'carry', sc: carry });

    for (const o of options) o.sc *= Math.exp(gauss() * 0.18);
    options.sort((a, b) => b.sc - a.sc);
    const best = options[0];
    if (best.k === 'shoot') return takeShot(s, best.kind);
    if (best.k === 'pass') { if (best.oneT) best.r.oneTimer = true; return passTo(s, best.r); }
    if (best.k === 'dump') {
      const cz = (s.z >= 0 ? -1 : 1) * rnd(4, 10) * (rng() < 0.6 ? 1 : -1);
      const tgt = { x: oppNetX(s.team) + d * 1.6, z: cz, vx: 0, vz: 0 };
      passTo(s, tgt, 'dump'); S.puck.pass = null;
      ev('dump', { team: s.team, pids: [s.pid], text: `${pl.last} dumps it in deep`, quiet: true });
      S.stats.passes--;
      return;
    }
    if (best.k === 'rim') {
      const side = s.z >= 0 ? 1 : -1;
      const tgt = { x: s.x + d * 11, z: side * (HW - 0.4), vx: 0, vz: 0 };
      passTo(s, tgt, 'rim'); S.puck.pass = null; S.stats.passes--;
      ev('clear', { team: s.team, pids: [s.pid], text: `${pl.last} rims it up the boards`, quiet: true });
      return;
    }
    steerCarry(s);
  }
  function steerCarry(s) {
    const d = dirOf(s.team);
    const u = s.x * d;
    const holdLine = u < BLUE && teammatesOffside(s);
    let best = null, bs = -1e9;
    const goalU = u > BLUE ? GOAL_X - 6 : GOAL_X - 8;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      const L = 4;
      const px = s.x + Math.cos(a) * L, pz = s.z + Math.sin(a) * L;
      if (!inside(px, pz, 1.0)) continue;
      const pu = px * d;
      let sc = (pu - u) * 0.35;                                  // progress
      if (u > BLUE) sc = -hyp(goalU - pu, pz * 0.8) * 0.4 + (pu - u) * 0.05;
      if (holdLine && pu > BLUE - 0.6) sc -= 4;                  // wait for teammates to tag up
      for (const o of active()) {
        if (o.team === s.team) continue;
        const od = hyp(o.x - px, o.z - pz);
        if (od < 3.2) sc -= (3.2 - od) * (o.goalie ? 0.4 : 1.1);
      }
      sc -= Math.abs(angDiff(s.face, a)) * 0.35;                // prefer current heading
      if (pu > GOAL_X - 0.5) sc -= 3;
      if (sc > bs) { bs = sc; best = a; }
    }
    if (best == null) best = Math.atan2(-s.z, (oppNetX(s.team) - s.x));
    s.tx = s.x + Math.cos(best) * 5; s.tz = s.z + Math.sin(best) * 5;
    s.tspeed = maxSpeed(s) * (holdLine ? 0.5 : 0.9);
  }
  function maxSpeed(s) {
    const pl = P(s.pid);
    let m = 7.1 + (pl.r.spd - 70) / 30 * 1.5;
    if (S.puck.owner === s) m *= 0.9;
    return m;
  }

  /* ---------------- team positioning ---------------- */
  function interceptPoint(s, maxT = 2.2) {
    const pk = S.puck;
    if (pk.owner) { const o = pk.owner; return { x: o.x + o.vx * 0.35, z: o.z + o.vz * 0.35, t: 0.35 }; }
    let x = pk.x, z = pk.z, vx = pk.vx, vz = pk.vz;
    const sp0 = maxSpeed(s);
    for (let t = 0; t <= maxT; t += 0.1) {
      const dist = hyp(x - s.x, z - s.z);
      const need = dist / (sp0 * 0.92) + 0.12;
      if (need <= t || t >= maxT - 0.05) return { x, z, t };
      x += vx * 0.1; z += vz * 0.1;
      const sp = hyp(vx, vz), dec = (0.6 + 0.0045 * sp * sp) * 0.1;
      if (sp > dec) { vx *= (sp - dec) / sp; vz *= (sp - dec) / sp; } else { vx = vz = 0; }
      const b = boundary(x, z, PUCK_R);
      if (b) { x = b.x; z = b.z; const vn = vx * b.nx + vz * b.nz; if (vn < 0) { vx -= 1.55 * vn * b.nx; vz -= 1.55 * vn * b.nz; } }
    }
    return { x, z, t: maxT };
  }
  function goalSide(mark, team, gap) {
    const nx = ownNetX(team);
    const dx = nx - mark.x, dz = 0 - mark.z, L = hyp(dx, dz) || 1;
    const g = Math.min(gap, L * 0.6);
    return { x: mark.x + dx / L * g, z: mark.z + dz / L * g };
  }
  function planTeam(team) {
    const pk = S.puck, d = dirOf(team);
    const mine = teamSk(team).filter(s => !s.goalie);
    const opp = teamSk(1 - team).filter(s => !s.goalie);
    const carrier = pk.owner;
    const hasPuck = carrier && carrier.team === team && !carrier.goalie;
    const oppHas = carrier && carrier.team !== team;
    const pu = pk.x * d, pv = pk.z * d;     // team frame
    const toWorld = (u, v) => ({ x: u * d, z: v * d });
    const onsideLimit = BLUE - 0.9;
    const puckInZone = pu > BLUE;
    const targets = new Map();

    // chaser for loose puck
    let chaser = null;
    const reacting = !carrier && pk.pass && pk.pass.from.team !== team && S.t - pk.pass.t < 0.3;
    if (reacting) return;      // defenders take a beat to read a pass
    if (!carrier) {
      let bt = 1e9;
      for (const s of mine) {
        if (s.fall > 0) continue;
        const ip = interceptPoint(s);
        let tt = hyp(ip.x - s.x, ip.z - s.z) / maxSpeed(s) + (pk.pass && pk.pass.to === s ? -1.5 : 0);
        if (s.slot === 'LD' || s.slot === 'RD') tt += pu > BLUE ? 1.2 : 0.2;   // D hold the line
        if (tt < bt) { bt = tt; chaser = s; }
      }
      if (chaser) {
        const ip = interceptPoint(chaser);
        let tg = { x: ip.x, z: ip.z, sp: maxSpeed(chaser), chase: true };
        if (pu < BLUE && ip.x * d > BLUE - 0.4 && pk.lastTeam === team) tg = { x: (BLUE - 0.6) * d, z: ip.z, sp: maxSpeed(chaser), chase: false };
        targets.set(chaser, tg);
      }
      // receiver keeps coming to the puck
      if (pk.pass && pk.pass.to.team === team && pk.pass.to.blade) {
        // receiver slides his stick onto the line of the pass
        const r = pk.pass.to, sp = hyp(pk.vx, pk.vz);
        if (sp > 2) {
          const ux = pk.vx / sp, uz = pk.vz / sp;
          const lead = 0.25;
          const bx = r.blade.x + r.vx * lead, bz = r.blade.z + r.vz * lead;
          const sProj = Math.max(0, (bx - pk.x) * ux + (bz - pk.z) * uz);
          const cx = pk.x + ux * sProj, cz = pk.z + uz * sProj;
          targets.set(r, { x: r.x + r.vx * lead + (cx - bx), z: r.z + r.vz * lead + (cz - bz), sp: Math.max(hyp(r.vx, r.vz), 3), chase: true, recv: true });
        } else { const ip = interceptPoint(r); targets.set(r, { x: ip.x, z: ip.z, sp: maxSpeed(r), chase: true }); }
      }
    }
    const offense = hasPuck || (!carrier && S.lastPossTeam === team && ((pk.pass && pk.pass.from.team === team) || pu > BLUE + 1));

    if (offense) {
      const side = pv >= 0 ? 1 : -1;
      let roles;
      if (puckInZone) {
        roles = { F: [[GOAL_X - 3.3, -side * 1.3], [GOAL_X - 8, -side * 3.2], [clamp(pu - 2.5, BLUE + 3, GOAL_X - 1), clamp(pv * 0.9, -10, 10)]],
          D: [[BLUE + 1.6, side * clamp(Math.abs(pv) * 0.8, 3.5, 8)], [BLUE + 2.6, -side * 2.8]] };
        if (strength(team) > strength(1 - team)) {   // power play umbrella
          roles = { F: [[GOAL_X - 2.2, 0.0], [GOAL_X - 7.5, -side * 7], [clamp(pu - 2, BLUE + 4, GOAL_X - 3), side * 8]], D: [[BLUE + 2.2, side * 4], [BLUE + 2.2, -side * 4]] };
        }
      } else if (pu > -BLUE) {          // neutral zone rush
        roles = { F: [[Math.min(pu + 5, onsideLimit + (puckInZone ? 20 : 0)), 9.5], [Math.min(pu + 3, onsideLimit), 0], [Math.min(pu + 5, onsideLimit), -9.5]],
          D: [[pu - 6, 4], [pu - 6, -4]] };
      } else {                          // breakout
        roles = { F: [[-16, 10.5], [pu + 5, -side * 2.5], [-16, -10.5]], D: [[pu - 1.5, -side * 5], [Math.max(pu - 3, -GOAL_X + 1), side * 3]] };
      }
      assignRoles(team, mine.filter(s => s.slot === 'C' || s.slot === 'LW' || s.slot === 'RW'), roles.F, carrier, targets, toWorld, puckInZone, onsideLimit);
      assignRoles(team, mine.filter(s => s.slot === 'LD' || s.slot === 'RD'), roles.D, carrier, targets, toWorld, puckInZone, onsideLimit);
    } else {
      // defense: one presser on the carrier, rest mark goal-side
      const threat = carrier || { x: pk.x, z: pk.z, vx: pk.vx, vz: pk.vz };
      const tu = threat.x * d;
      let presser = chaser;
      if (oppHas && !carrier.goalie) {
        let bc = 1e9;
        for (const s of mine) {
          if (s.fall > 0) continue;
          let c = hyp(s.x - carrier.x, s.z - carrier.z);
          const su = s.x * d;
          if (su > tu + 3) c += 6;                     // behind the play
          if ((s.slot === 'LD' || s.slot === 'RD') && tu > -BLUE) c += 5;   // D don't chase in neutral ice
          if (c < bc) { bc = c; presser = s; }
        }
        const gapP = tu < -BLUE ? 0.4 : tu < 0 ? 1.6 : 2.6;
        const gs = goalSide(carrier, team, gapP);
        targets.set(presser, { x: gs.x + carrier.vx * 0.3, z: gs.z + carrier.vz * 0.3, sp: maxSpeed(presser), press: true });
      }
      // a second defender collapses to the slot when the carrier drives the net
      if (oppHas && !carrier.goalie && hyp(carrier.x - ownNetX(team), carrier.z) < 10) {
        let sup = null, bc = 1e9;
        for (const s of mine) { if (targets.has(s) || s.fall > 0) continue; const c = hyp(s.x - carrier.x, s.z - carrier.z) + (s.slot.endsWith('D') ? -2 : 0); if (c < bc) { bc = c; sup = s; } }
        if (sup) { const nx = ownNetX(team); targets.set(sup, { x: lerp(carrier.x, nx, 0.55), z: lerp(carrier.z, 0, 0.6), sp: maxSpeed(sup), press: true }); }
      }
      // marks
      const free = mine.filter(s => !targets.has(s));
      const threats = opp.filter(o => o !== carrier && !o.boxed);
      const ourNet = { x: ownNetX(team), z: 0 };
      threats.sort((a, b) => hyp(a.x - ourNet.x, a.z) - hyp(b.x - ourNet.x, b.z));
      const used = new Set();
      // D take most dangerous first, then forwards
      const order = free.slice().sort((a, b) => (a.slot.endsWith('D') ? 0 : 1) - (b.slot.endsWith('D') ? 0 : 1));
      for (const s of order) {
        let best = null, bc = 1e9;
        for (const o of threats) {
          if (used.has(o)) continue;
          let c = hyp(o.x - s.x, o.z - s.z) * 0.5 + hyp(o.x - ourNet.x, o.z) * (s.slot.endsWith('D') ? 0.6 : 0.2);
          if (s.mark === o) c -= 2.5;
          if (c < bc) { bc = c; best = o; }
        }
        if (best) {
          used.add(best); s.mark = best;
          const bu = best.x * d;
          const gap = bu < -BLUE ? 1.0 : bu < 0 ? 2.4 : 4.5;
          const gs = goalSide(best, team, gap);
          // shade toward puck
          const sx = lerp(gs.x, threat.x, 0.18), sz = lerp(gs.z, threat.z, 0.18);
          let tx = sx, tz = sz;
          // D stay deeper than the puck in the neutral zone
          if (s.slot.endsWith('D')) { const uu = tx * d; const lim = Math.min(tu - 1.5, BLUE - 2); if (uu > lim) tx = lim * d; }
          targets.set(s, { x: tx, z: tz, sp: maxSpeed(s) * 0.92 });
        } else {
          const p = toWorld(-GOAL_X + 5, 0);
          targets.set(s, { x: lerp(p.x, threat.x, 0.3), z: lerp(p.z, threat.z, 0.3), sp: maxSpeed(s) * 0.8 });
        }
      }
    }
    // write targets
    for (const s of mine) {
      if (s === carrier) continue;
      const tg = targets.get(s);
      if (!tg) continue;
      const p = clampIn({ x: tg.x, z: tg.z }, SK_R + 0.3);
      s.tx = p.x; s.tz = p.z; s.tspeed = tg.sp; s.chase = !!tg.chase; s.press = !!tg.press;
    }
  }
  function assignRoles(team, group, roles, carrier, targets, toWorld, puckInZone, onsideLimit) {
    const d = dirOf(team);
    const list = group.filter(s => s !== carrier && !targets.has(s));
    let rl = roles.slice();
    if (group.includes(carrier)) {   // carrier takes the role nearest him
      let bi = 0, bd = 1e9;
      rl.forEach((r, i) => { const w = toWorld(r[0], r[1]); const dd = hyp(w.x - carrier.x, w.z - carrier.z); if (dd < bd) { bd = dd; bi = i; } });
      rl.splice(bi, 1);
    }
    // greedy with stickiness
    for (const s of list) {
      let bi = -1, bd = 1e9;
      rl.forEach((r, i) => { const w = toWorld(r[0], r[1]); let dd = hyp(w.x - s.x, w.z - s.z); if (s.roleKey === r.key) dd -= 2; if (dd < bd) { bd = dd; bi = i; } });
      if (bi < 0) break;
      const r = rl.splice(bi, 1)[0];
      let u = r[0], v = r[1];
      if (!puckInZone && u > onsideLimit) u = onsideLimit;
      const w = toWorld(u, v);
      targets.set(s, { x: w.x, z: w.z, sp: maxSpeed(s) * (puckInZone ? 0.75 : 0.95) });
    }
  }

  /* ---------------- skater motion ---------------- */
  function moveSkater(s, dt) {
    if (s.boxed) return;
    if (s.fall > 0) {
      s.fall -= dt;
      const sp = hyp(s.vx, s.vz), dec = 6 * dt;
      if (sp > dec) { s.vx *= (sp - dec) / sp; s.vz *= (sp - dec) / sp; } else s.vx = s.vz = 0;
    } else {
      const dx = s.tx - s.x, dz = s.tz - s.z, dist = hyp(dx, dz);
      let want = s.tspeed;
      // arrive: slow down as we get close (unless chasing)
      if (!s.chase) want = Math.min(want, Math.sqrt(2 * 5.5 * Math.max(0, dist - 0.25)) * 0.9);
      if (dist < 0.08) want = 0;
      const dvx = (dist > 1e-4 ? dx / dist * want : 0) - s.vx, dvz = (dist > 1e-4 ? dz / dist * want : 0) - s.vz;
      const dvm = hyp(dvx, dvz);
      const sp = hyp(s.vx, s.vz);
      const along = sp > 0.3 ? (dvx * s.vx + dvz * s.vz) / (dvm * sp + 1e-6) : 1;
      const pl = P(s.pid);
      let amax = along < -0.3 ? 9.5 : 5.2 + (pl.r.spd - 70) / 30 * 1.2;   // hockey stop vs push
      if (sp > 4 && along > -0.3) amax = Math.max(amax, 7);                // crossovers / edges
      const a = Math.min(dvm, amax * dt);
      if (dvm > 1e-6) { s.vx += dvx / dvm * a; s.vz += dvz / dvm * a; }
    }
    s.x += s.vx * dt; s.z += s.vz * dt;
    const b = boundary(s.x, s.z, SK_R);
    if (b) {
      s.x = b.x; s.z = b.z;
      const vn = s.vx * b.nx + s.vz * b.nz;
      if (vn < 0) { s.vx -= 1.2 * vn * b.nx; s.vz -= 1.2 * vn * b.nz; s.vx *= 0.9; s.vz *= 0.9; }
    }
    // goal nets are solid
    for (const sgn of [-1, 1]) {
      const gx0 = sgn * GOAL_X - (sgn > 0 ? 0.1 : -0.1), gx1 = sgn * (GOAL_X + NET_D);
      const lo = Math.min(gx0, gx1) - SK_R, hi = Math.max(gx0, gx1) + SK_R;
      if (s.x > lo && s.x < hi && Math.abs(s.z) < GOAL_HW + SK_R) {
        if (s.goalie && Math.abs(s.x) < GOAL_X + 0.05) continue;
        const pens = [[s.x - lo, -1, 0], [hi - s.x, 1, 0], [GOAL_HW + SK_R - Math.abs(s.z), 0, Math.sign(s.z) || 1]];
        pens.sort((a, b) => a[0] - b[0]);
        const [pen, nx, nz] = pens[0];
        s.x += nx * pen; s.z += nz * pen;
        const vn = s.vx * nx + s.vz * nz; if (vn < 0) { s.vx -= vn * nx; s.vz -= vn * nz; }
      }
    }
    const sp = hyp(s.vx, s.vz);
    s.stride += sp * dt * 0.95;
    // facing
    let want = s.face;
    const pk = S.puck;
    const toP = Math.atan2(pk.z - s.z, pk.x - s.x);
    if (pk.owner === s) want = sp > 0.6 ? Math.atan2(s.vz, s.vx) : toP;
    else if (sp > 1.0) {
      const va = Math.atan2(s.vz, s.vx);
      // skate backwards when retreating while watching the play
      const back = !s.chase && Math.abs(angDiff(va, toP)) > 2.2 && sp < 6.2 && S.mode === 'live';
      want = back ? toP : va;
      s.back = back;
    } else { want = toP; s.back = false; }
    if (S.mode !== 'live' && S.faceoff && sp < 0.8) want = Math.atan2(S.faceoff.z - s.z, S.faceoff.x - s.x);
    s.face += clamp(angDiff(s.face, want), -7 * dt, 7 * dt);
    // stick blade position
    const bf = Math.cos(s.face), bs = Math.sin(s.face);
    const hand = (P(s.pid).shoots === 'L' ? -1 : 1);       // left shot carries on the left
    let bx = s.x + bf * 0.95 - bs * hand * 0.28, bz = s.z + bs * 0.95 + bf * hand * 0.28;
    if (pk.owner === s) {   // stickhandling
      s.hands += dt * (5 + rng() * 2);
      const lat = Math.sin(s.hands * 1.6) * 0.3;
      bx += -bs * lat; bz += bf * lat;
    }
    s.blade.x += (bx - s.blade.x) * Math.min(1, dt * 18); s.blade.z += (bz - s.blade.z) * Math.min(1, dt * 18);
    clampIn(s.blade, PUCK_R + 0.01);
    if (s.shootAnim > 0) { s.shootAnim += dt; if (s.shootAnim > 0.55) s.shootAnim = 0; }
    s.cool = Math.max(0, s.cool - dt); s.hitCool = Math.max(0, s.hitCool - dt);
  }

  /* ---------------- goalies ---------------- */
  function moveGoalie(g, dt) {
    const pk = S.puck, d = dirOf(g.team), nx = ownNetX(g.team);
    const pu = (pk.x - nx) * d;            // distance out from goal line toward the play
    let tx, tz;
    if (g.holdT > 0) { tx = g.x; tz = g.z; }
    else if (pu < 0.25) {                  // puck behind the net: hug the post
      const side = pk.z >= 0 ? 1 : -1;
      tx = nx + d * 0.25; tz = side * 0.62;
    } else {
      const ang = Math.atan2(pk.z, pu);
      const dist = hyp(pu, pk.z);
      // challenge shooters far out, retreat to the line when the play is in tight
      let depth = clamp((dist - 1.5) * 0.11, 0.22, 1.15);
      if (Math.abs(ang) > 1.05) depth = Math.min(depth, 0.3);
      tx = nx + d * Math.max(0.22, Math.cos(ang) * depth); tz = Math.sin(ang) * depth;
      // seal the near post on sharp angles
      if (Math.abs(ang) > 0.9) tz = Math.sign(pk.z) * Math.max(Math.abs(tz), 0.45 + 0.2 * (Math.abs(ang) - 0.9));
      tz = clamp(tz, -0.75, 0.75);
    }
    // shot reaction: slide toward the predicted crossing point
    const shot = pk.shot && pk.shot.team !== g.team && !pk.owner;
    let k = 0;
    if (shot && S.t > g.react) {
      k = clamp((S.t - g.react) / 0.13, 0, 1);
      const vx = pk.vx;
      if (Math.abs(vx) > 1) {
        const tt = (g.x - pk.x) / vx;
        if (tt > 0 && tt < 1.2) { const cz = pk.z + pk.vz * tt; tz = clamp(lerp(tz, cz, 0.8), g.z - 0.55, g.z + 0.55); }
      }
      g.butter = Math.min(1, g.butter + dt * 9);
    } else if (!shot) {
      g.butter = Math.max(0, g.butter - dt * 1.6);
    }
    // anticipation: with the puck in tight the goalie is already down and sealed
    const pd = hyp(pk.x - nx, pk.z);
    if (pd < 7) k = Math.max(k, clamp((7 - pd) / 5, 0, 0.95));
    g.saveK = k;
    const maxV = shot && S.t > g.react ? 4.2 : 3.4;
    const dx = tx - g.x, dz = tz - g.z, dist = hyp(dx, dz);
    const want = Math.min(maxV, dist * 6);
    const dvx = (dist > 1e-4 ? dx / dist * want : 0) - g.vx, dvz = (dist > 1e-4 ? dz / dist * want : 0) - g.vz;
    const dvm = hyp(dvx, dvz), a = Math.min(dvm, 22 * dt);
    if (dvm > 1e-6) { g.vx += dvx / dvm * a; g.vz += dvz / dvm * a; }
    g.x += g.vx * dt; g.z += g.vz * dt;
    g.stride += hyp(g.vx, g.vz) * dt;
    // face the puck
    const want2 = Math.atan2(pk.z - g.z, pk.x - g.x);
    const faceOut = d > 0 ? 0 : Math.PI;
    const lim = 1.35;
    let fa = angDiff(faceOut, want2); fa = clamp(fa, -lim, lim);
    g.face += clamp(angDiff(g.face, faceOut + fa), -9 * dt, 9 * dt);
    const bf = Math.cos(g.face), bs = Math.sin(g.face);
    g.blade.x = g.x + bf * 0.55; g.blade.z = g.z + bs * 0.55;
    // holding the puck
    if (pk.owner === g) {
      g.holdT += dt;
      pk.x = g.x + bf * 0.3; pk.z = g.z + bs * 0.3; pk.y = 0.4;
      const opp = nearestOpp(g).d;
      if (g.holdFreeze || opp < 4.5) { if (g.holdT > 0.45) whistle('freeze', { pids: [g.pid], team: g.team, text: `${P(g.pid).last} covers it up.` }); }
      else if (g.holdT > 0.8) {       // play it to a defenceman
        const mates = teamSk(g.team).filter(s => !s.goalie && s.fall <= 0);
        mates.sort((a, b) => hyp(a.x - g.x, a.z - g.z) - hyp(b.x - g.x, b.z - g.z));
        const r = mates[0];
        if (r && laneRisk(g, r.x, r.z) < 0.4) { g.holdT = 0; passTo(g, r); g.cool = 0.8; pk.y = 0.02; }
        else if (g.holdT > 1.5) whistle('freeze', { pids: [g.pid], team: g.team, text: `${P(g.pid).last} smothers it.` });
      }
    } else g.holdT = 0;
  }
  // puck vs goalie body: called per puck substep
  function goalieContact(g, h) {
    const pk = S.puck;
    if (pk.owner || pk.inNet) return false;
    if (S.t - g.saveT < 0.25) return false;
    const dx = pk.x - g.x, dz = pk.z - g.z;
    const cf = Math.cos(g.face), sf = Math.sin(g.face);
    const fwd = dx * cf + dz * sf, lat = -dx * sf + dz * cf;   // lat > 0 = goalie's left
    if (Math.abs(fwd) > 0.32 || pk.y > 1.6) return false;
    const k = g.saveK || 0, bf = g.butter;
    const y = pk.y;
    let w;
    const gq = (P(g.pid).r.react - 70) / 100;   // goalie quality
    const set = clamp(1 - hyp(g.vx, g.vz) / 4, 0.55, 1);     // square & set vs moving
    if (y < 0.45) w = 0.47 * set + (0.18 + gq * 0.5) * Math.max(k, bf * 0.8);
    else if (y < 1.0) w = 0.51 * set + (0.12 + gq * 0.5) * k;
    else w = (lat * g.glove > 0 ? 0.42 * set + (0.33 + gq * 0.5) * k : 0.40 * set + (0.22 + gq * 0.5) * k);
    const hmax = bf > 0.5 ? 1.15 : 1.5;
    if (y > hmax + (k > 0.5 && lat * g.glove > 0 ? 0.3 : 0)) return false;
    if (Math.abs(lat) > w) return false;
    // five hole: standing goalie leaves a gap low between the pads
    if (y < 0.3 && Math.abs(lat) < 0.11 && bf < 0.45) return false;
    // ---- save!
    pk.iceT = null;
    const sp = hyp(pk.vx, pk.vz);
    const shot = pk.shot;
    g.saveT = S.t; S.lastSaveT = S.t;
    const d = dirOf(g.team);
    let kind;
    if (y < 0.45) kind = 'pad'; else if (y >= 0.9 && lat * g.glove > 0) kind = 'glove'; else if (lat * g.glove < -0.2) kind = 'blocker'; else kind = 'chest';
    const catchP = kind === 'glove' ? 0.82 : kind === 'chest' ? 0.55 : kind === 'pad' ? (sp < 14 ? 0.35 : 0.12) : 0.05;
    const counted = shot && shot.team !== g.team && !shot.saved && !shot.blocked && sp > 6;
    if (counted) {
      shot.saved = true;
      S.shots[shot.team]++; S.shotsByPeriod[shot.team][Math.min(S.period, 4) - 1]++; P(shot.pid).game.sog++;
      P(g.pid).game.sa++; P(g.pid).game.sv++;
    }
    if (rng() < catchP) {
      pk.vx = pk.vz = pk.vy = 0; pk.x = g.x + cf * 0.3; pk.z = g.z + sf * 0.3; pk.y = 0.4;
      pk.shot = null; setOwner(g); g.holdFreeze = rng() < 0.85; g.holdT = 0;
      if (counted) ev('save', { team: g.team, pids: [g.pid, shot.pid], kind, held: true, text: `${kind === 'glove' ? 'Glove save' : 'Save'} by ${P(g.pid).last}, and he holds on.`, big: shot.dist < 9 || kind === 'glove' });
      return true;
    }
    // rebound
    const out = Math.atan2(0, d);   // straight out from the net
    let ra = out + rnd(-1.1, 1.1);
    if (kind === 'blocker') ra = out + (lat > 0 ? 1 : -1) * d * rnd(0.9, 1.5) * -1;
    const rs = sp * rnd(0.12, 0.32);
    pk.vx = Math.cos(ra) * rs; pk.vz = Math.sin(ra) * rs; pk.vy = kind === 'pad' ? rnd(0, 1.2) : rnd(0.5, 3);
    pk.x = g.x + Math.cos(ra) * 0.38; pk.z = g.z + Math.sin(ra) * 0.38;
    pk.lastTouch = g.pid; pk.lastTeam = g.team; pk.shot = null; pk.pass = null;
    S.stats.rebounds++;
    if (counted) ev('save', { team: g.team, pids: [g.pid, shot.pid], kind, held: false, text: `${{ pad: 'Pad save', blocker: 'Blocker save', chest: 'Save', glove: 'Glove save' }[kind]} by ${P(g.pid).last}. Rebound!`, big: shot.dist < 9 });
    return true;
  }

  /* ---------------- puck physics ---------------- */
  function stepPuck(dt) {
    const pk = S.puck;
    if (pk.owner) {
      const o = pk.owner;
      if (!o.goalie) { pk.x = o.blade.x; pk.z = o.blade.z; pk.y = 0; pk.vx = o.vx; pk.vz = o.vz; pk.vy = 0; }
      return;
    }
    const h = dt / PSUB;
    for (let i = 0; i < PSUB; i++) {
      const px = pk.x, pz = pk.z, py = pk.y;
      if (pk.y > 0.001 || pk.vy > 0) {
        pk.vy -= G * h; pk.y += pk.vy * h;
        const sp = hyp(pk.vx, pk.vz); const dr = 1 - 0.0015 * sp * h; pk.vx *= dr; pk.vz *= dr;
        if (pk.y <= 0) {
          pk.y = 0;
          if (pk.vy < -1.5) { pk.vy = -pk.vy * 0.22; } else pk.vy = 0;
          pk.vx *= 0.9; pk.vz *= 0.9;
        }
      } else {
        const sp = hyp(pk.vx, pk.vz), dec = (0.6 + 0.0045 * sp * sp) * h;
        if (sp > dec) { pk.vx *= (sp - dec) / sp; pk.vz *= (sp - dec) / sp; } else pk.vx = pk.vz = 0;
      }
      pk.spin += hyp(pk.vx, pk.vz) * h * 3;
      pk.x += pk.vx * h; pk.z += pk.vz * h;
      if (pk.inNet && Math.abs(pk.x) < GOAL_X - 0.02) pk.inNet = 0;
      // --- nets (goal line crossing, posts, crossbar, net body)
      for (const sg of [-1, 1]) {
        const gl = sg * GOAL_X;
        const crossed = (px - gl) * (pk.x - gl) <= 0 && px !== pk.x;
        if (crossed) {
          const f = (gl - px) / (pk.x - px);
          const cz = pz + (pk.z - pz) * f, cy = py + (pk.y - py) * f;
          const az = Math.abs(cz);
          const goingIn = (pk.x - px) * sg > 0;
          if (goingIn && pk.inNet !== sg) {
            const postBand = az > GOAL_HW - POST_R - PUCK_R && az < GOAL_HW + POST_R + PUCK_R && cy < GOAL_H;
            const barBand = az < GOAL_HW && cy > GOAL_H - POST_R - PUCK_R && cy < GOAL_H + POST_R + PUCK_R;
            if (postBand || barBand) {
              pk.x = gl - sg * 0.04; pk.z = cz; pk.y = Math.max(0, cy);
              const spd = hyp(pk.vx, pk.vz);
              pk.vx = -pk.vx * 0.55; pk.vz += (postBand ? Math.sign(cz) * spd * 0.25 : 0) + rnd(-1, 1);
              if (barBand) pk.vy = -Math.abs(pk.vy) * 0.4 - 1;
              S.stats.posts++;
              const sh = pk.shot;
              ev('post', { team: sh ? sh.team : pk.lastTeam, pids: sh ? [sh.pid] : [], text: `${postBand ? 'Off the post!' : 'Off the crossbar!'}${sh ? ' ' + P(sh.pid).last + ' rings iron.' : ''}`, big: true, bar: barBand });
              if (sh) sh.blocked = true;
              continue;
            }
            if (az < GOAL_HW - POST_R && cy < GOAL_H - POST_R) { pk.inNet = sg; }
          }
          if (!goingIn && pk.inNet === sg) { pk.x = gl + sg * 0.05; pk.vx = -pk.vx * 0.1; }  // can't come back out
        }
        if (pk.inNet === sg) {
          const ax = Math.abs(pk.x);
          if (ax > GOAL_X + PUCK_R && S.mode === 'live') scoreGoal(sg);
          if (ax > GOAL_X + NET_D - PUCK_R) { pk.x = sg * (GOAL_X + NET_D - PUCK_R); pk.vx *= -0.08; pk.vz *= 0.4; }
          if (Math.abs(pk.z) > GOAL_HW - PUCK_R) { pk.z = Math.sign(pk.z) * (GOAL_HW - PUCK_R); pk.vz *= -0.1; pk.vx *= 0.5; }
          if (pk.y > GOAL_H - PUCK_R) { pk.y = GOAL_H - PUCK_R; pk.vy = -Math.abs(pk.vy) * 0.1; }
          pk.vx *= 0.995; pk.vz *= 0.995;
        } else {
          // exterior of the net cage
          const ax = Math.abs(pk.x);
          if (ax > GOAL_X + 0.01 && ax < GOAL_X + NET_D + PUCK_R && Math.abs(pk.z) < GOAL_HW + PUCK_R && pk.y < GOAL_H + PUCK_R) {
            const pens = [[GOAL_X + NET_D + PUCK_R - ax, sg, 0, 0], [GOAL_HW + PUCK_R - Math.abs(pk.z), 0, Math.sign(pk.z) || 1, 0], [GOAL_H + PUCK_R - pk.y, 0, 0, 1]];
            pens.sort((a, b) => a[0] - b[0]);
            const [pen, nx, nz, ny] = pens[0];
            pk.x += nx * pen; pk.z += nz * pen; pk.y += ny * pen;
            const vn = pk.vx * nx + pk.vz * nz + pk.vy * ny;
            if (vn < 0) { pk.vx -= 1.25 * vn * nx; pk.vz -= 1.25 * vn * nz; pk.vy -= 1.25 * vn * ny; pk.vx *= 0.6; pk.vz *= 0.6; }
          }
        }
      }
      // --- boards & glass
      const b = boundary(pk.x, pk.z, PUCK_R);
      if (b) {
        if (pk.y > GLASS_H - 0.05 && S.mode === 'live') { whistle('out'); return; }
        pk.x = b.x; pk.z = b.z;
        const vn = pk.vx * b.nx + pk.vz * b.nz;
        if (vn < 0) {
          const e = pk.y > BOARD_H ? 0.35 : 0.5;
          const tx = pk.vx - vn * b.nx, tz = pk.vz - vn * b.nz;
          pk.vx = tx * 0.9 - e * vn * b.nx; pk.vz = tz * 0.9 - e * vn * b.nz;
          if (pk.y > 0.05) pk.vy *= 0.6;
          if (-vn > 4 && opts.onSound) opts.onSound(pk.y > BOARD_H ? 'glass' : 'boards', -vn);
          if (pk.shot && !pk.shot.saved) { pk.shot.missed = true; }
        }
      }
      // --- goalie & skaters bodies
      for (const s of S.skaters) {
        if (s.boxed) continue;
        if (s.goalie) { if (goalieContact(s, h)) break; continue; }
        if (pk.owner) break;
        if (pk.y > 1.7) continue;
        if (pk.shot && pk.shot.by === s && S.t - pk.shot.t < 0.3) continue;
        if (pk.pass && pk.pass.from === s && S.t - pk.pass.t < 0.25) continue;
        const dx = pk.x - s.x, dz = pk.z - s.z, dd = hyp(dx, dz);
        if (dd < 0.36 && dd > 1e-4) {
          const nx = dx / dd, nz = dz / dd;
          const vn = pk.vx * nx + pk.vz * nz;
          if (vn < 0) {
            const sp = hyp(pk.vx, pk.vz);
            pk.vx -= 1.3 * vn * nx; pk.vz -= 1.3 * vn * nz; pk.vx *= 0.35; pk.vz *= 0.35; pk.vy = pk.y > 0.1 ? 0 : pk.vy;
            pk.x = s.x + nx * 0.37; pk.z = s.z + nz * 0.37;
            if (pk.shot && !pk.shot.saved && !pk.shot.blocked && sp > 10) {
              pk.shot.blocked = true;
              if (s.team !== pk.shot.team) { S.stats.blocks++; P(s.pid).game.blk++; ev('block', { team: s.team, pids: [s.pid, pk.shot.pid], text: `Blocked by ${P(s.pid).last}!`, big: false }); }
              else ev('deflect', { team: s.team, pids: [s.pid], text: `Off ${P(s.pid).last} in front.` });
            }
            touchLoose(s);
          }
        }
      }
    }
    // --- icing check
    if (pk.iceT != null && S.mode === 'live' && !pk.inNet) {
      const d = dirOf(pk.iceT);
      if (pk.x * d > GOAL_X + 0.2 && Math.abs(pk.z) > GOAL_HW + 0.1) whistle('icing', { team: pk.iceT });
      else if (pk.x * d > GOAL_X + 0.2 && Math.abs(pk.z) <= GOAL_HW + 0.1 && pk.y > GOAL_H) whistle('icing', { team: pk.iceT });
    }
  }
  function touchLoose(s) {
    const pk = S.puck;
    pk.lastTouch = s.pid; pk.lastTeam = s.team;
    if (pk.iceT != null) pk.iceT = null;
    if (S.delayed && S.delayed.team === s.team) whistle('penalty');
  }

  /* ---------------- possession acquisition ---------------- */
  function tryPickup(dt) {
    const pk = S.puck;
    if (pk.owner || S.mode !== 'live' || pk.y > 0.9) return;
    if (pk.inNet && Math.abs(pk.x) > GOAL_X + 0.005) return;
    if (S.faceoffDrop && !S.faceoffDrop.done) return;
    let best = null, bd = 1e9;
    for (const s of S.skaters) {
      if (s.boxed || s.fall > 0 || s.cool > 0) continue;
      const db = hyp(pk.x - s.blade.x, pk.z - s.blade.z);
      const reach = s.goalie ? 0.5 : (pk.pass && pk.pass.to === s ? 0.95 : s.chase ? 0.78 : 0.6);
      if (db < reach && db < bd) { bd = db; best = s; }
    }
    if (!best) return;
    const s = best;
    if (s.goalie) {
      const sp = hyp(pk.vx, pk.vz);
      if (sp < 9 && pk.y < 0.6) {
        const nx = ownNetX(s.team);
        if (Math.abs(pk.x - nx) < 3 && Math.abs(pk.z) < 3) { pk.vx = pk.vz = 0; setOwner(s); s.holdT = 0; s.holdFreeze = nearestOpp(s).d < 3.5 || rng() < 0.4; }
      }
      return;
    }
    const rel = hyp(pk.vx - s.vx, pk.vz - s.vz);
    const pl = P(s.pid);
    const intended = pk.pass && pk.pass.to === s;
    let pOk = intended ? (rel < 12 ? 0.97 : rel < 20 ? 0.9 : rel < 28 ? 0.7 : 0.4)
                       : (rel < 6 ? 0.95 : rel < 12 ? 0.75 : rel < 20 ? 0.4 : 0.12);
    pOk *= 0.86 + pl.r.hands / 700;
    if (!intended && pk.shot) pOk *= 0.35;   // knocking down a shot is hard
    if (pk.y > 0.2) pOk *= 0.4;
    // tip in front of the net
    if (pk.shot && pk.shot.team === s.team && !pk.shot.saved && hyp(pk.vx, pk.vz) > 12) {
      const d = dirOf(s.team);
      if ((oppNetX(s.team) - s.x) * d < 4 && Math.abs(s.z) < 2.5 && rng() < 0.12) {
        const sh = pk.shot;
        setOwner(s); takeShot(s, 'tip'); S.puck.shot.tipFrom = sh.pid;
        return;
      }
    }
    if (rng() < pOk) {
      pk.vx = s.vx; pk.vz = s.vz; pk.vy = 0; pk.y = 0;
      const was = pk.shot;
      setOwner(s);
      if (was && was.team !== s.team && !was.saved) { /* knocked down a shot */ }
    } else {
      // bobbled: puck keeps going, slowed
      pk.vx *= 0.55; pk.vz *= 0.55; pk.vx += rnd(-1.5, 1.5); pk.vz += rnd(-1.5, 1.5);
      touchLoose(s);
      s.cool = 0.25;
    }
  }

  /* ---------------- contact: checks, pokes, collisions ---------------- */
  function contacts(dt) {
    const pk = S.puck;
    const list = active();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz);
      const minD = (a.goalie || b.goalie) ? 0.7 : 0.74;
      if (d >= minD || d < 1e-5) continue;
      const nx = dx / d, nz = dz / d;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      // body check
      if (S.mode === 'live' && a.team !== b.team && !a.goalie && !b.goalie && rv < -3.0) {
        const carrier = pk.owner === a ? a : pk.owner === b ? b : null;
        const hitter = carrier === a ? b : carrier === b ? a : null;
        if (carrier && hitter && hitter.hitCool <= 0 && hitter.press) {
          const hp = P(hitter.pid), cp = P(carrier.pid);
          hitter.hitCool = 1.5;
          const power = -rv * (0.6 + hp.r.chk / 120);
          if (rng() > 0.2 + hp.r.chk / 320) { hitter.hitCool = 0.8; continue; }   // just a shove
          const falls = power > 3.6 && rng() < 0.45 + (hp.r.chk - cp.r.spd) / 150;
          pk.owner = null; pk.vx = carrier.vx * 0.5 + rnd(-3, 3); pk.vz = carrier.vz * 0.5 + rnd(-3, 3);
          pk.x = carrier.blade.x; pk.z = carrier.blade.z;
          carrier.cool = 0.6;
          if (falls) carrier.fall = rnd(0.9, 1.6);
          carrier.vx += nx * (a === carrier ? -1 : 1) * power * 0.4; carrier.vz += nz * (a === carrier ? -1 : 1) * power * 0.4;
          hp.game.hits++; S.hitsT[hitter.team]++; S.stats.hits++;
          const nearBoards = !inside(carrier.x, carrier.z, 1.4);
          ev('hit', { team: hitter.team, pids: [hitter.pid, carrier.pid], text: `${hp.last} ${nearBoards ? 'rubs out ' + cp.last + ' along the boards' : power > 5 ? 'lays a big hit on ' + cp.last : 'finishes his check on ' + cp.last}`, big: power > 5.5 || falls, power });
          if (opts.onSound) opts.onSound(nearBoards ? 'boardhit' : 'hit', power);
          if (rng() < (nearBoards && power > 5 ? 0.06 : 0.012)) callPenalty(hitter, carrier, nearBoards ? 'boarding' : (power > 6 ? 'charging' : 'roughing'));
        }
      }
      // separate & exchange momentum
      const pen = (minD - d) / 2;
      a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
      if (rv < 0) {
        const ma = a.goalie ? 3 : 1, mb = b.goalie ? 3 : 1;
        const jimp = -(1.25) * rv / (1 / ma + 1 / mb);
        a.vx -= jimp / ma * nx; a.vz -= jimp / ma * nz; b.vx += jimp / mb * nx; b.vz += jimp / mb * nz;
      }
    }
    // poke checks
    const c = pk.owner;
    if (c && !c.goalie && S.mode === 'live') {
      for (const o of list) {
        if (o.team === c.team || o.goalie || o.fall > 0) continue;
        const d = hyp(o.blade.x - pk.x, o.blade.z - pk.z);
        if (d < 0.85 && o.pokeT <= 0) {
          o.pokeT = rnd(0.35, 0.7);
          const op = P(o.pid), cp = P(c.pid);
          const pSucc = 0.085 + (op.r.def - cp.r.hands) / 260 + (c.ownT < 0.4 ? 0.04 : 0);
          if (rng() < pSucc) {
            pk.owner = null; c.cool = 0.5;
            const a = Math.atan2(pk.z - o.z, pk.x - o.x) + rnd(-1, 1);
            const v = rnd(2, 6); pk.vx = Math.cos(a) * v + c.vx * 0.4; pk.vz = Math.sin(a) * v + c.vz * 0.4;
            S.stats.takeaways++; op.game.tk++; cp.game.gv++;
            touchLoose(o);
            ev('poke', { team: o.team, pids: [o.pid, c.pid], text: `${op.last} pokes it away from ${cp.last}`, quiet: true });
          } else if (rng() < 0.0045) {
            const calls = ['tripping', 'hooking', 'slashing', 'holding', 'interference'];
            const call = calls[(rng() * calls.length) | 0];
            if (call === 'tripping' || rng() < 0.5) { c.fall = rnd(0.8, 1.3); pk.owner = null; pk.vx = c.vx * 0.7; pk.vz = c.vz * 0.7; c.cool = 0.6; }
            callPenalty(o, c, call);
          }
        }
        o.pokeT -= dt;
      }
    }
    for (const o of list) if (o.pokeT > 0 && (!c || o.team === c.team)) o.pokeT -= dt;
  }

  /* ---------------- rules: offside, scrums ---------------- */
  let prevPuckX = 0;
  let scrumT = 0;
  function rules(dt) {
    const pk = S.puck;
    for (let team = 0; team < 2; team++) {
      const d = dirOf(team);
      const prevU = prevPuckX * d, u = pk.x * d;
      if (prevU <= BLUE && u > BLUE && S.mode === 'live') {
        // puck entering team's attacking zone — offside if a teammate is already in
        const attacking = (pk.owner && pk.owner.team === team) || (!pk.owner && pk.lastTeam === team);
        if (attacking) {
          const off = teamSk(team).find(s => !s.goalie && s !== pk.owner && s.x * d > BLUE + 0.45);
          if (off) {
            if (pk.owner) { whistle('offside', { team, who: P(off.pid).last, pids: [off.pid] }); prevPuckX = pk.x; return; }
            // delayed offside: arm up, whistle only if the attacking team plays the puck before tagging up
            S.delayedOff = { team, who: P(off.pid).last, pid: off.pid, t: S.t };
            ev('delayedoff', { team, pids: [off.pid], text: `Delayed offside, the ${TEAMS[team].name} have to tag up.`, quiet: true });
          }
          const carrier = pk.owner;
          S.zoneEntry = { team, t: S.t };
          ev('entry', { team, pids: carrier ? [carrier.pid] : [], text: carrier ? `${P(carrier.pid).last} carries it into the zone` : `${TEAMS[team].name} into the zone`, quiet: true });
          // breakaway / odd man rush detection
          if (carrier) {
            const dOpp = teamSk(1 - team).filter(o => !o.goalie && o.x * d > u - 0.5).length;
            const att = teamSk(team).filter(s => !s.goalie && s.x * d > u - 4).length;
            if (dOpp === 0) ev('breakaway', { team, pids: [carrier.pid], text: `${P(carrier.pid).last} is in alone! Breakaway!`, big: true });
            else if (att > dOpp) ev('oddman', { team, pids: [carrier.pid], text: `${att}-on-${dOpp} rush for the ${TEAMS[team].name}!`, big: true });
          }
        }
      }
    }
    prevPuckX = pk.x;
    if (S.delayedOff) {
      const dOff = S.delayedOff, d = dirOf(dOff.team);
      const still = teamSk(dOff.team).some(s => !s.goalie && s.x * d > BLUE + 0.1);
      if (!still || pk.x * d < BLUE) S.delayedOff = null;
      else if (pk.owner && pk.owner.team === dOff.team) { const w = dOff.who, pid = dOff.pid; S.delayedOff = null; whistle('offside', { team: dOff.team, who: w, pids: [pid] }); return; }
    }
    // icing waved off when a defender could have played the puck
    if (pk.iceT != null) {
      for (const o of teamSk(1 - pk.iceT)) { if (o.goalie) continue; if (hyp(o.blade.x - pk.x, o.blade.z - pk.z) < 0.75) { pk.iceT = null; break; } }
    }
    // puck pinned along the boards in a scrum
    const sp = hyp(pk.vx, pk.vz);
    const near = active().filter(s => !s.goalie && hyp(s.x - pk.x, s.z - pk.z) < 1.3);
    const teams = new Set(near.map(s => s.team));
    if (!inside(pk.x, pk.z, 1.0) && near.length >= 3 && teams.size === 2 && sp < 2.5) scrumT += dt; else scrumT = Math.max(0, scrumT - dt * 2);
    if (scrumT > 4) { scrumT = 0; whistle('scrum'); return; }
    // referee loses sight of a dead puck (failsafe)
    if (!pk.owner && sp < 0.15) { S.deadT = (S.deadT || 0) + dt; if (S.deadT > 5) { S.deadT = 0; whistle(Math.abs(pk.x) > GOAL_X - 3 && Math.abs(pk.z) < 3 ? 'freeze' : 'scrum'); } } else S.deadT = 0;
  }

  /* ---------------- goals ---------------- */
  function scoreGoal(sg) {
    // net at end sg; the team that defends it is the one with ownNetX === sg*GOAL_X
    const defTeam = ownNetX(0) * sg > 0 ? 0 : 1;
    const team = 1 - defTeam;
    const pk = S.puck;
    let scorerT = S.touches.filter(t => t.team === team);
    let scorer = scorerT.length ? scorerT[scorerT.length - 1].pid : null;
    let own = false;
    if (scorer == null || (pk.lastTeam === defTeam && S.touches.length && S.touches[S.touches.length - 1].team === defTeam && !scorerT.length)) {
      own = true;
      const any = teamSk(team).filter(s => !s.goalie).sort((a, b) => hyp(a.x - pk.x, a.z - pk.z) - hyp(b.x - pk.x, b.z - pk.z))[0];
      scorer = any.pid;
    }
    const assists = [];
    for (let i = scorerT.length - 2; i >= 0 && assists.length < 2; i--) { const pid = scorerT[i].pid; if (pid !== scorer && !assists.includes(pid) && S.t - scorerT[i].t < 25) assists.push(pid); }
    S.score[team]++;
    const sh = pk.shot;
    if (sh && !sh.saved) { S.shots[team]++; S.shotsByPeriod[team][Math.min(S.period, 4) - 1]++; P(sh.pid).game.sog++; sh.saved = true; }
    else { S.shots[team]++; S.shotsByPeriod[team][Math.min(S.period, 4) - 1]++; P(scorer).game.sog++; }
    const g = goalieOf(defTeam); P(g.pid).game.sa++; P(g.pid).game.ga++;
    P(scorer).game.g++; assists.forEach(a => P(a).game.a++);
    const pp = strength(team) > strength(defTeam);
    const sh2 = strength(team) < strength(defTeam);
    if (pp) {
      S.ppGoals[team]++;
      const pen = S.penalties.filter(p => p.team === defTeam).sort((a, b) => a.left - b.left)[0];
      if (pen) endPenalty(pen, 'pp goal');
    }
    const goalNo = S.events.filter(e => e.type === 'goal' && e.pids[0] === scorer).length + 1;
    const kind = sh ? sh.kind : 'scramble';
    { const gg = goalieOf(defTeam); S.lastGoalDbg = { dist: sh ? sh.dist : -1, since: sh ? S.t - sh.t : -1, k: gg.saveK, bf: gg.butter, z: pk.z, y: pk.y, gz: gg.z, gx: gg.x, kind: sh ? sh.kind : 'none', react: gg.react - (sh ? sh.t : 0), saved: sh ? sh.saved : null, reb: S.events.slice(-6).some(e => e.type === 'save') }; }
    S.goalInfo = { team, scorer, assists, kind, pp, sh: sh2, own, clock: S.clock, period: S.period, goalNo: P(scorer).game.g, t: S.t };
    ev('goal', { team, pids: [scorer, ...assists], text: `GOAL! ${P(scorer).first} ${P(scorer).last} scores${pp ? ' on the power play' : sh2 ? ' shorthanded' : ''}! ${assists.length ? 'Assists to ' + assists.map(a => P(a).last).join(' and ') + '.' : 'Unassisted.'}`, big: true, kind, pp, own });
    S.mode = 'goal'; S.modeT = 0;
    pk.owner = null; pk.shot = null; pk.pass = null; pk.iceT = null;
    S.faceoff = { x: 0, z: 0, t: 0, ready: false };
    S.delayed = null;
    for (const s of teamSk(team)) if (!s.goalie) s.celebrate = 1;
    if (S.ot || (S.period >= 4)) { S.winner = team; }
  }
  function endPenalty(pen, why) {
    S.penalties.splice(S.penalties.indexOf(pen), 1);
    const s = S.skaters.find(s => s.pid === pen.pid && s.boxed) || S.skaters.find(s => s.team === pen.team && s.slot === pen.slot && s.boxed);
    if (s) {
      s.boxed = false;
      // leave the box onto the ice (penalty boxes are at z = -HW)
      s.x = (pen.team === 0 ? -2.6 : 2.6); s.z = -HW + 0.8; s.vx = 0; s.vz = 2;
    }
    ev('penaltyend', { team: pen.team, pids: [pen.pid], text: why === 'pp goal' ? `${P(pen.pid).last} is released from the box.` : `${P(pen.pid).last} back on the ice. ${TEAMS[pen.team].name} are back to full strength.`, quiet: why !== 'expired' });
  }

  /* ---------------- refs ---------------- */
  function moveRefs(dt) {
    const pk = S.puck;
    S.refs.forEach((r, i) => {
      let tx, tz;
      if (S.mode === 'live' || S.mode === 'stoppage') {
        if (r.kind === 'ref') { const side = i === 0 ? 1 : -1; tx = clamp(pk.x + side * 7, -GOAL_X - 0.5, GOAL_X + 0.5); tz = side * (HW - 1.2); if (Math.abs(tx) > GOAL_X - 3) tz = side * (HW - 2.2); }
        else { const side = i === 2 ? -1 : 1; tx = clamp(pk.x * 0.5, -BLUE - 1.5, BLUE + 1.5); tx = side < 0 ? Math.min(tx, -BLUE + 1) : Math.max(tx, BLUE - 1); tz = side * (HW - 1.1); }
      }
      if ((S.mode === 'faceoff' || S.mode === 'stoppage' || S.mode === 'goal') && S.faceoff) {
        const fo = S.faceoff;
        if (i === 2 && S.mode !== 'goal') { tx = fo.x + 0.0; tz = fo.z - 1.0; }
        else if (r.kind === 'ref') { const side = i === 0 ? 1 : -1; tx = fo.x + side * 6; tz = side * (HW - 1.5); }
        else { tx = fo.x - 5; tz = HW - 1.2; }
      }
      if (S.mode === 'intermission' || S.mode === 'pregame' || S.mode === 'final') { tx = -3 + i * 2; tz = -HW + 1.5; }
      const dx = tx - r.x, dz = tz - r.z, dist = hyp(dx, dz);
      const want = Math.min(6, dist * 1.5);
      const dvx = (dist > 1e-3 ? dx / dist * want : 0) - r.vx, dvz = (dist > 1e-3 ? dz / dist * want : 0) - r.vz;
      const dvm = hyp(dvx, dvz), a = Math.min(dvm, 5 * dt);
      if (dvm > 1e-6) { r.vx += dvx / dvm * a; r.vz += dvz / dvm * a; }
      r.x += r.vx * dt; r.z += r.vz * dt;
      clampIn(r, 0.4);
      const sp = hyp(r.vx, r.vz); r.stride += sp * dt * 0.95;
      const fw = sp > 1 ? Math.atan2(r.vz, r.vx) : Math.atan2(pk.z - r.z, pk.x - r.x);
      r.face += clamp(angDiff(r.face, fw), -5 * dt, 5 * dt);
    });
  }

  /* ---------------- mode flow ---------------- */
  function setFaceoffTargets() {
    const fo = S.faceoff; if (!fo) return;
    const spots = faceoffSpots(fo.x, fo.z);
    for (const [s, p] of spots) { s.tx = p.x; s.tz = p.z; s.tspeed = 4.6; s.chase = false; }
  }
  function startFaceoff() {
    S.mode = 'faceoff'; S.modeT = 0;
    const pk = S.puck; pk.owner = null; pk.vx = pk.vz = pk.vy = 0; pk.x = S.faceoff.x; pk.z = S.faceoff.z; pk.y = 1.1; pk.inNet = 0; pk.shot = null; pk.pass = null; pk.iceT = null;
    S.touches = [];
    for (const s of S.skaters) s.celebrate = 0;
    setFaceoffTargets();
  }
  function dropPuck() {
    S.mode = 'live'; S.modeT = 0;
    const pk = S.puck; pk.x = S.faceoff.x; pk.z = S.faceoff.z; pk.y = 0; pk.vx = pk.vz = 0;
    const c0 = taker(0), c1 = taker(1);
    S.faceoffDrop = { t: S.t, done: false };
    // resolve after a short battle
    const fo0 = P(c0.pid).r.fo, fo1 = P(c1.pid).r.fo;
    const pHome = clamp(0.5 + (fo0 - fo1) / 160, 0.2, 0.8);
    S.faceoffDrop.winner = rng() < pHome ? 0 : 1;
    S.faceoffDrop.at = S.t + rnd(0.25, 0.6);
    prevPuckX = pk.x;
  }
  function resolveFaceoff() {
    const fd = S.faceoffDrop; if (!fd || fd.done || S.t < fd.at) return;
    fd.done = true;
    const w = fd.winner, wc = taker(w), lc = taker(1 - w);
    const pk = S.puck;
    const d = dirOf(w);
    if (rng() < 0.12) {   // tied up, puck squirts loose
      const a = rng() * Math.PI * 2; pk.vx = Math.cos(a) * 2.5; pk.vz = Math.sin(a) * 2.5;
      ev('faceoff', { team: null, pids: [wc.pid, lc.pid], text: `Faceoff tied up, puck loose`, quiet: true });
      return;
    }
    // draw it back toward a defenceman or winger
    const mates = teamSk(w).filter(s => !s.goalie && s !== wc);
    mates.sort((a, b) => (a.x * d) - (b.x * d));
    const r = mates[rng() < 0.75 ? 0 : 1] || mates[0];
    const dx = r.x - pk.x, dz = r.z - pk.z, L = hyp(dx, dz) || 1;
    const v = clamp(L * 0.9, 4, 9);
    pk.vx = dx / L * v; pk.vz = dz / L * v;
    pk.lastTouch = wc.pid; pk.lastTeam = w;
    S.touches = [{ pid: wc.pid, team: w, t: S.t }];
    S.pass0 = r;
    pk.pass = { from: wc, to: r, t: S.t, kind: 'draw' };
    wc.cool = 0.4; lc.cool = 0.5; lc.blade.x = lc.x; lc.blade.z = lc.z;
    S.fow[w]++; P(wc.pid).game.fow++; P(lc.pid).game.fol++;
    S.lastPossTeam = w;
    ev('faceoff', { team: w, pids: [wc.pid, r.pid, lc.pid], text: `${P(wc.pid).last} wins the draw back to ${P(r.pid).last}`, quiet: false });
  }

  function update(dt) {
    S.t += dt; S.modeT += dt;
    const pk = S.puck;
    if (S.mode === 'pregame' || S.mode === 'intermission' || S.mode === 'final') {
      // warm-up laps in each team's own half (pregame); glide to a stop otherwise
      for (const s of S.skaters) {
        if (s.boxed) continue;
        s.chase = false;
        if (S.mode === 'pregame' && !s.goalie) {
          const d = dirOf(s.team), k = S.skaters.indexOf(s);
          const a = S.t * 0.32 + k * 1.25;
          s.tx = -d * (14 + Math.cos(a) * 8); s.tz = Math.sin(a) * 7.5; s.tspeed = 4.2;
        } else if (!s.goalie) { s.tx = s.x + s.vx * 0.4; s.tz = s.z + s.vz * 0.4; s.tspeed = 0.8; }
        if (s.goalie) moveGoalie(s, dt); else moveSkater(s, dt);
      }
      if (S.mode !== 'final') { contacts(dt); }
      moveRefs(dt);
      return;
    }
    if (S.mode === 'periodEnd') {
      for (const s of S.skaters) { if (s.boxed) continue; s.chase = false; if (!s.goalie) { s.tx = s.x + s.vx * 0.4; s.tz = s.z + s.vz * 0.4; s.tspeed = 0.8; moveSkater(s, dt); } else moveGoalie(s, dt); }
      stepPuck(dt); moveRefs(dt);
      return;
    }
    if (S.mode === 'live') {
      S.clock -= dt;
      S.possT += dt;
      for (let team = 0; team < 2; team++) { S.lineT[team].F += dt; S.lineT[team].D += dt; }
      for (const s of S.skaters) if (!s.boxed && s.pid >= 0 && !s.goalie) P(s.pid).game.toi += dt;
      for (const pen of S.penalties.slice()) { pen.left -= dt; if (pen.left <= 0) endPenalty(pen, 'expired'); }
      if (S.clock <= 0) { S.clock = 0; endPeriod(); return; }
      resolveFaceoff();
      // AI
      for (let team = 0; team < 2; team++) planTeam(team);
      if (pk.owner && !pk.owner.goalie) decideCarrier(pk.owner, dt);
    } else if (S.mode === 'stoppage' || S.mode === 'goal') {
      // glide to a stop, then head toward the faceoff
      const wait = S.mode === 'goal' ? 6.5 : 2.6;
      for (const s of S.skaters) {
        if (s.boxed) continue;
        s.chase = false;
        if (S.mode === 'goal' && s.celebrate && S.goalInfo) {
          // celebrate: teammates converge on the scorer, then skate along the boards
          const sc = S.skaters.find(q => q.pid === S.goalInfo.scorer) || s;
          if (s === sc) { const side = s.z >= 0 ? 1 : -1; s.tx = clamp(s.x + dirOf(s.team) * -1, -HL + 3, HL - 3); s.tz = side * (HW - 1.3); s.tspeed = 5; }
          else { s.tx = sc.x - Math.cos(sc.face) * 1.0 + (s.slot.length - 2) * 0.3; s.tz = sc.z - Math.sin(sc.face) * 1.0; s.tspeed = 6; s.chase = true; }
        } else if (S.modeT < wait) { s.tx = s.x + s.vx * 0.5; s.tz = s.z + s.vz * 0.5; s.tspeed = 1.2; }
      }
      if (S.modeT > wait) { if (S.winner != null) { S.mode = 'final'; S.modeT = 0; ev('final', { text: 'Final.', big: true }); return; } startFaceoff(); }
      // puck slides then stops; goalie holds it
      if (pk.owner) { const o = pk.owner; pk.x = o.blade.x; pk.z = o.blade.z; }
    } else if (S.mode === 'faceoff') {
      setFaceoffTargets();
      let maxd = 0;
      for (const s of S.skaters) if (!s.boxed) maxd = Math.max(maxd, hyp(s.x - s.tx, s.z - s.tz));
      if ((maxd < 0.35 && S.modeT > 2.2) || S.modeT > 7) {
        if (!S.faceoff.ready) { S.faceoff.ready = true; S.faceoff.readyT = S.t; }
        if (S.t - S.faceoff.readyT > 0.9 && !S.hold) dropPuck();
      }
      if (S.modeT > 7.5) for (const s of S.skaters) if (!s.boxed) { s.x = lerp(s.x, s.tx, 0.2); s.z = lerp(s.z, s.tz, 0.2); }
      // puck in linesman's hand
      const L = S.refs[2]; pk.x = S.faceoff.x; pk.z = S.faceoff.z; pk.y = S.faceoff.ready ? 1.0 : 1.1;
    }
    for (const s of S.skaters) { if (s.goalie) moveGoalie(s, dt); else moveSkater(s, dt); }
    contacts(dt);
    if (S.mode !== 'faceoff') stepPuck(dt);
    if (S.mode === 'live') { tryPickup(dt); rules(dt); }
    moveRefs(dt);
  }
  function endPeriod() {
    const pk = S.puck;
    S.mode = 'periodEnd'; S.modeT = 0;
    pk.owner = null; pk.shot = null; pk.pass = null;
    const tied = S.score[0] === S.score[1];
    ev('periodEnd', { text: `End of the ${ordinal(S.period)} period. ${TEAMS[0].name} ${S.score[0]}, ${TEAMS[1].name} ${S.score[1]}.`, big: true, period: S.period });
    if (S.period >= 3 && !tied) { S.winner = S.score[0] > S.score[1] ? 0 : 1; S.mode = 'final'; ev('final', { text: `That's the game! Final score: ${TEAMS[0].name} ${S.score[0]}, ${TEAMS[1].name} ${S.score[1]}.`, big: true }); }
  }
  function ordinal(p) { return p === 1 ? '1st' : p === 2 ? '2nd' : p === 3 ? '3rd' : p === 4 ? 'overtime' : (p - 3) + 'OT'; }
  function startPeriod(n) {
    S.period = n; S.clock = n >= 4 ? Math.min(S.periodLen, 300) : S.periodLen;
    if (n >= 4) S.ot = true;
    S.mode = 'stoppage'; S.modeT = 2.6;
    S.faceoff = { x: 0, z: 0, t: 0, ready: false };
    // line 1 starts each period
    S.lineOn = [{ F: 1, D: 1 }, { F: 1, D: 1 }]; S.lineT = [{ F: 0, D: 0 }, { F: 0, D: 0 }];
    assignLines();
    // place players near benches then let them skate out
    for (const s of S.skaters) {
      if (s.boxed) { continue; }
      const benchX = s.team === 0 ? -6 : 6;
      s.x = benchX + rnd(-3, 3); s.z = HW - 1.4 - rnd(0, 1.5); s.vx = s.vz = 0;
      if (s.goalie) { s.x = ownNetX(s.team) * 0.7; s.z = 3; }
    }
    S.puck.x = 0; S.puck.z = 0; S.puck.y = 0; S.puck.inNet = 0;
    ev('periodStart', { text: n >= 4 ? 'Overtime! Next goal wins.' : `Start of the ${ordinal(n)} period.`, big: true, period: n });
    startFaceoff();
  }
  // pregame warm-up placement
  function placePregame() {
    for (const s of S.skaters) {
      const d = dirOf(s.team);
      s.x = -d * rnd(8, 22); s.z = rnd(-9, 9);
      if (s.goalie) { s.x = ownNetX(s.team) + d * 0.6; s.z = 0; }
      s.face = Math.atan2(-s.z, -s.x);
      s.tx = s.x; s.tz = s.z;
      s.blade.x = s.x; s.blade.z = s.z;
    }
  }
  placePregame();

  let acc = 0;
  function step(realDt) {
    acc += Math.min(realDt, 0.1);
    let n = 0;
    while (acc >= STEP && n < 8) { update(STEP); acc -= STEP; n++; }
  }

  // public snapshot for rendering and replays
  function snapshot() {
    const pk = S.puck;
    return {
      t: S.t, mode: S.mode,
      puck: [pk.x, pk.y, pk.z, pk.spin, pk.owner ? 1 : 0],
      sk: S.skaters.map(s => [s.x, s.z, s.face, s.vx, s.vz, s.stride, s.fall, s.blade.x, s.blade.z, s.shootAnim, s.butter, s.boxed ? 1 : 0, s.back ? 1 : 0, s.celebrate, s.pid, s.saveK || 0, (pk.owner === s) ? 1 : 0]),
      refs: S.refs.map(r => [r.x, r.z, r.face, r.vx, r.vz, r.stride]),
    };
  }

  // headless helper: who is near the puck (for announcer verification)
  function involved(windowS = 6) {
    const ids = new Set();
    for (const p of S.poss) if (S.t - p.t < windowS) ids.add(p.pid);
    for (const e of S.events) if (S.t - e.t < windowS) (e.pids || []).forEach(id => id >= 0 && ids.add(id));
    if (S.puck.owner) ids.add(S.puck.owner.pid);
    for (const s of active()) if (hyp(s.x - S.puck.x, s.z - S.puck.z) < 5) ids.add(s.pid);
    return ids;
  }

  return {
    S, players, P, step, update, snapshot, involved, startPeriod, ordinal, fmtClock, dirOf, strength, rng,
    begin() { startPeriod(1); },
    nextPeriod() { startPeriod(S.period + 1); },
    get onIce() { return active(); },
  };
}

const API = { create, C, TEAMS, boundary, inside, mulberry32 };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.HockeySim = API;
})(typeof window !== 'undefined' ? window : globalThis);
