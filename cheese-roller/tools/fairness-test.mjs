// Proves every course can be finished: a robot player looks ahead and searches for jumps.
// It also checks that the first 20 seconds can be cleared with nothing but quick taps.
import { CLIMB, LAND_COUNT, rng, Level, newPlayer, step, jump, speedAt, reach, R } from '../src/logic.js';
import { challenge } from '../src/daily.js';
import { DT, HORIZON, advance, plan } from './robot.mjs';

const seeds = Number(process.argv[2] ?? 25), metres = Number(process.argv[3]) || 1600;
const days = Number(process.argv[4] ?? 30), skip = Number(process.argv[5]) || 0;
// Random courses, then the daily challenges from today on.
const courses = [...Array.from({ length: seeds }, (_, i) => [`seed ${i + 1}`, (i + 1) * 7919]), ...Array.from({ length: days }, (_, i) => { const c = challenge(new Date(Date.now() + (i + skip) * 864e5)); return [c.day, c.seed]; })];
let failed = 0; const powers = {}; let blocked = 0; const shapes = { up: 0, down: 0, stones: 0 }, orders = new Set(); let tight = 0;
const gates = { ramp: 0, swing: 0, bait: 0 }, roads = { up: 0, down: 0 }, rows = {};
const seen = { crate: 0, mover: 0, plat: 0, trap: 0, fork: 0 };
for (const [name, seed] of courses) {
  // On every second course the swings go to worlds picked by hand, mountains included.
  const lvl = new Level(seed); if (courses.findIndex((c) => c[1] === seed) % 2) { const roll = rng(seed ^ 0x51a7); lvl.picks = Array.from({ length: 60 }, () => (roll() < 0.35 ? CLIMB + Math.floor(roll() * 2) : Math.floor(roll() * LAND_COUNT))); }
  let s = { p: newPlayer(), t: 0 }; s.p.ground = lvl.solids[0];
  const counted = new Set(), route = [];
  while (s.p.x < metres) {
    lvl.generate(s.p.x + 90); lvl.prune(s.p.x - 30);
    for (const o of lvl.solids) if (!counted.has(o.id)) { counted.add(o.id); seen[o.type]++;
      if (!o.shape) continue; shapes[o.shape]++;
      // People need time: on every step there must be room to land, think and make a short jump to the next one.
      const from = lvl.solids.slice(0, lvl.solids.indexOf(o)).findLast((q) => q.type !== 'crate'); if (from && (reach(from.x1, 0.35, Math.max(0, o.top - from.top)) < o.x0 - from.x1 + 0.4 || (o.x1 - o.x0) / speedAt(o.x0) < 0.9)) tight++;
    }
    for (const o of lvl.traps) if (!counted.has(o.id)) { counted.add(o.id); seen.trap++; }
    for (const o of lvl.forks) if (!counted.has(o.id)) { counted.add(o.id); seen.fork++; }
    for (const o of lvl.gates) if (!counted.has(o.id)) { counted.add(o.id); gates[o.kind]++; route.push(o.to); if (o.road) { roads[o.road.down ? 'down' : 'up']++; for (const r of o.road.rows) rows[r.kind] = (rows[r.kind] ?? 0) + 1; } }
    for (const o of lvl.powers) if (!counted.has(o.id)) {
      counted.add(o.id); powers[o.kind] = (powers[o.kind] ?? 0) + 1;
      if (!lvl.solids.some((s) => s.type === 'plat' && o.x > s.x0 + 2 && o.x < s.x1 - 2 && o.y > s.top) || lvl.solids.some((s) => s.type === 'crate' && o.x > s.x0 - 1.5 && o.x < s.x1 + 1.5)) blocked++;
    }
    const path = plan(lvl, s, s.p.x + HORIZON);
    if (!path) { console.log(`${name}: stuck near ${s.p.x.toFixed(0)} m`); failed++; break; }
    for (const a of path.slice(0, 12)) s = advance(lvl, s, a);
  }
  orders.add(route.slice(0, 4).join());
}

// Quick taps only, for the first 20 seconds.
let easyFails = 0;
for (let seed = 1; seed <= 200; seed++) {
  const lvl = new Level(seed * 104729); const p = newPlayer(); p.ground = lvl.solids[0];
  for (let t = 0; t < 20 && p.alive; t += DT) {
    lvl.generate(p.x + 90); lvl.update(t);
    if (p.ground && p.x > p.ground.x1 - 0.35) jump(p, 0);
    step(p, lvl, DT);
    if (p.y < -10) p.alive = false;
  }
  if (!p.alive) easyFails++;
}
// Every jump off the end of a run-up must catch the swing, and every way of meeting a ramp must launch.
// For each one: any strength of jump, let go anywhere in the last few metres, with and without a second jump.
let caught = 0, missed = 0, rolled = 0;
for (let seed = 1; seed <= 12; seed++) {
  const lvl = new Level(seed * 31337); lvl.generate(3400);
  for (const g of lvl.gates) for (const back of [0, 0.5, 1, 1.5, 2]) for (const c of [-1, 0, 0.25, 0.5, 0.75, 1]) for (const twice of [false, true]) {
    const s = lvl.solids.find((o) => o.type === 'plat' && Math.abs(o.x1 - g.x0) < 0.01), p = newPlayer(); p.x = g.x0 - 3; p.y = s.top + R; p.ground = s; p.vx = speedAt(p.x);
    let jumped = false, second = false; if (twice) p.fx.double = 9;
    for (let t = 0; t < 9 && p.alive && p.y > -15 && !(p.ground === g.landing); t += DT) {
      if (c >= 0 && !jumped && p.ground && p.x >= g.x0 - back) { jump(p, c); jumped = true; } else if (twice && jumped && !second && !p.ride && p.vy < 1 && !p.ground) { jump(p, c); second = true; }
      step(p, lvl, DT);
    }
    const ok = p.ground === g.landing; if (g.kind === 'swing' && c < 0) rolled += ok; else if (ok) caught++; else missed++;
  }
}
console.log(`milestones met: ${gates.ramp} ramps, ${gates.swing} swings, ${gates.bait} plates of bait. Jumps that reached the next world: ${caught}/${caught + missed}; swings caught without jumping: ${rolled}`);
console.log(`courses finished: ${courses.length - failed}/${courses.length} (${metres} m each, ${days} of them daily challenges)`);
console.log('terrain shapes:', shapes, `too tight: ${tight}; different world orders: ${orders.size}`);
console.log(`obstacles met:`, seen, 'mountain roads:', roads, 'rows on them:', rows);
console.log('powers placed:', powers, `in a bad spot: ${blocked}`);
console.log(`first 20 s cleared with quick taps: ${200 - easyFails}/200`);
console.log(`speed: start ${speedAt(0).toFixed(1)}, at ${metres} m ${speedAt(metres).toFixed(1)}`);
process.exit(failed || blocked || missed || rolled || tight || easyFails ? 1 : 0);
