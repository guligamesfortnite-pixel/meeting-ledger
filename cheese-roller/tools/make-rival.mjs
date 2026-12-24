// Plays race courses with the robot and saves its jumps, so Grandma Brie can race when nobody else is online.
// Run this again whenever the course rules change: node tools/make-rival.mjs
import { writeFileSync } from 'node:fs';
import { FINISH, Level, newPlayer } from '../src/logic.js';
import { DT, HORIZON, TICK, advance, plan } from './robot.mjs';

const runs = [];
for (let seed = 9001; runs.length < 14; seed += 97) {
  const lvl = new Level(seed, false, FINISH); let s = { p: newPlayer(), t: 0 }, n = 0; const jumps = []; s.p.ground = lvl.solids[0];
  while (s.p.x < lvl.finishX) {
    lvl.generate(s.p.x + 90); lvl.prune(s.p.x - 30); const path = plan(lvl, s, s.p.x + HORIZON); if (!path) break;
    for (const a of path.slice(0, 12)) { if (s.p.x >= lvl.finishX) break; if (a >= 0) jumps.push(n, a); s = advance(lvl, s, a); n++; }
  }
  if (s.p.x < lvl.finishX) continue;
  // She is a careful old mouse, but she stops now and then to pick up her glasses.
  const stops = runs.length % 3, rests = Array.from({ length: stops }, (_, i) => Math.round(n * (0.3 + 0.38 * i + (seed % 7) / 60)));
  runs.push({ seed, jumps, rests, time: Number((n * TICK * DT).toFixed(1)) });
}
writeFileSync(new URL('../src/brie.js', import.meta.url), `// Made by tools/make-rival.mjs. Each run: the course, [moment, strength] of every jump, and when she rests.\nexport const RUNS = [\n${runs.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n`);
console.log(runs.map((r) => `${r.seed}: ${r.time}s rests ${r.rests.length}`).join('\n'));
