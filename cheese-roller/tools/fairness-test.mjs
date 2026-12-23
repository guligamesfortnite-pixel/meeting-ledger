// Proves every course can be finished: a robot player looks ahead and searches for jumps.
// It also checks that the first 20 seconds can be cleared with nothing but quick taps.
import { Level, newPlayer, step, jump, speedAt } from '../src/logic.js';
import { challenge } from '../src/daily.js';
import { DT, HORIZON, advance, plan } from './robot.mjs';

const seeds = Number(process.argv[2] ?? 25), metres = Number(process.argv[3]) || 1600;
const days = Number(process.argv[4] ?? 30), skip = Number(process.argv[5]) || 0;
// Random courses, then the daily challenges from today on.
const courses = [...Array.from({ length: seeds }, (_, i) => [`seed ${i + 1}`, (i + 1) * 7919]), ...Array.from({ length: days }, (_, i) => { const c = challenge(new Date(Date.now() + (i + skip) * 864e5)); return [c.day, c.seed]; })];
let failed = 0; const powers = {}; let blocked = 0;
const seen = { crate: 0, mover: 0, plat: 0, trap: 0, fork: 0 };
for (const [name, seed] of courses) {
  const lvl = new Level(seed);
  let s = { p: newPlayer(), t: 0 }; s.p.ground = lvl.solids[0];
  const counted = new Set();
  while (s.p.x < metres) {
    lvl.generate(s.p.x + 90); lvl.prune(s.p.x - 30);
    for (const o of lvl.solids) if (!counted.has(o.id)) { counted.add(o.id); seen[o.type]++; }
    for (const o of lvl.traps) if (!counted.has(o.id)) { counted.add(o.id); seen.trap++; }
    for (const o of lvl.forks) if (!counted.has(o.id)) { counted.add(o.id); seen.fork++; }
    for (const o of lvl.powers) if (!counted.has(o.id)) {
      counted.add(o.id); powers[o.kind] = (powers[o.kind] ?? 0) + 1;
      if (!lvl.solids.some((s) => s.type === 'plat' && o.x > s.x0 + 2 && o.x < s.x1 - 2 && o.y > s.top) || lvl.solids.some((s) => s.type === 'crate' && o.x > s.x0 - 1.5 && o.x < s.x1 + 1.5)) blocked++;
    }
    const path = plan(lvl, s, s.p.x + HORIZON);
    if (!path) { console.log(`${name}: stuck near ${s.p.x.toFixed(0)} m`); failed++; break; }
    for (const a of path.slice(0, 12)) s = advance(lvl, s, a);
  }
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
console.log(`courses finished: ${courses.length - failed}/${courses.length} (${metres} m each, ${days} of them daily challenges)`);
console.log(`obstacles met:`, seen);
console.log('powers placed:', powers, `in a bad spot: ${blocked}`);
console.log(`first 20 s cleared with quick taps: ${200 - easyFails}/200`);
console.log(`speed: start ${speedAt(0).toFixed(1)}, at ${metres} m ${speedAt(metres).toFixed(1)}`);
process.exit(failed || blocked || easyFails ? 1 : 0);
