// Plays the Cats' Kingdom with robot players of different skill, for every cheese.
// Checks that it can always be won, how long it takes, and that nobody gets more cheese than the server allows.
import { Level, newPlayer, step, steer, rng, R } from '../src/logic.js';
import { LANE } from '../src/road.js';
import { SHOTS, denCheese } from '../src/den.js';

const DT = 0.02, rounds = Number(process.argv[2] ?? 12); let bad = 0;
const pct = (a, f) => a.sort((x, y) => x - y)[Math.floor(a.length * f)] ?? 0;
// late: seconds before the robot notices danger. miss: share of shots that go wide. calm: share of the time it shoots.
const PLAYERS = { expert: { late: 0.25, miss: 0.05, calm: 1 }, player: { late: 0.55, miss: 0.25, calm: 0.75 }, beginner: { late: 0.9, miss: 0.4, calm: 0.55 }, statue: { late: 99, miss: 0, calm: 1 }, asleep: { late: 99, miss: 0, calm: 0 }, hopper: { late: 99, miss: 0.25, calm: 0.75, hops: true } };

let hops = 0, cleared = 0;
function play(cheese, n, who, seed) {
  const rand = rng(seed), lvl = new Level(seed); lvl.fight = true; lvl.cheeseOn = cheese; let g; for (let x = 400; !g; x += 400) { lvl.generate(x); g = lvl.gates.find((o) => o.kind === 'bait'); } g.den = n;
  const p = newPlayer(), s = lvl.solids.find((o) => o.type === 'plat' && Math.abs(o.x1 - g.x0) < 0.01); p.x = g.x0 - 6; p.y = s.top + R; p.ground = s; lvl.cheeses.length = 0;
  let t = 0, busy = 0, on = false, count = 0, out = false; const seen = new Map();
  for (; t < 240 && p.alive && !out; t += DT) {
    const events = []; step(p, lvl, DT, events); for (const e of events) if (e.type === 'world') { out = e.w === g.to; if (!out) bad++; } const d = p.den; if (!d) continue; count = p.cheese;
    if ((busy -= DT) < 0) { busy = 0.4; on = rand() < who.calm; } d.holding = on; if (on && rand() < who.miss * DT / 0.3 * 2) d.aim = { d: 5 + rand() * 12, side: (rand() - 0.5) * 9 }; else if (rand() < 0.1) d.aim = null;
    // Which lanes are about to be hit, among the things noticed long enough ago.
    const old = (o) => { if (!seen.has(o)) seen.set(o, t); return t - seen.get(o) > who.late; }, danger = new Set(); for (const q of d.slams) if (!q.hit && old(q)) for (const l of q.lanes) danger.add(l); for (const y of d.yarn) if (y.at[0] < 9 && y.at[0] > 0 && old(y)) danger.add(y.lane); for (const c of d.alive) if (c.d < 4 && !c.back && old(c)) danger.add(Math.round(c.side / LANE));
    // Never changes lanes, only hops over what comes.
    if (who.hops && (d.yarn.some((y) => y.lane === p.lane && y.at[0] > 0.8 && y.at[0] < 3.4) || d.alive.some((c) => !c.back && c.d > 1 && c.d < 3 && Math.abs(c.side - p.side) < 1.25))) hops += d.leap(p) ? 1 : 0; for (const e of events) if (e.what === 'over') cleared++;
    if (danger.has(p.lane)) { const free = [-1, 0, 1].filter((l) => !danger.has(l)).sort((a, b) => Math.abs(a - p.lane) - Math.abs(b - p.lane)); if (free.length) steer(p, Math.sign(free[0] - p.lane)); }
  }
  if (count > denCheese(n) || out && p.cheese !== denCheese(n)) { bad++; console.log('cheese does not add up', p.cheese, denCheese(n)); }
  return { out, t: t - 1.4, hearts: p.den?.hearts ?? 3 };
}
for (const n of [0, 1, 4]) for (const [name, who] of Object.entries(PLAYERS)) {
  const all = [], won = []; for (const c of Object.keys(SHOTS)) for (let i = 0; i < rounds; i++) { const r = play(c, n, who, 1000 + i * 97 + c.length * 7919); all.push(r); if (r.out) won.push(r.t); }
  const rate = won.length / all.length; console.log(`visit ${n + 1}, ${name}: won ${Math.round(rate * 100)}%, seconds ${pct(won, 0.1).toFixed(0)} to ${pct(won, 0.9).toFixed(0)}`);
  if (name === 'expert' && rate < 0.9 || name === 'asleep' && rate > 0) bad++;
}
const pace = {}; for (const c of Object.keys(SHOTS)) { const w = []; for (let i = 0; i < rounds * 2; i++) { const r = play(c, 0, PLAYERS.player, 5000 + i * 131); w.push(r.out ? r.t : 999); } pace[c] = `${Math.round(w.filter((t) => t < 999).length / w.length * 100)}% ${pct(w, 0.5).toFixed(0)}s`; } console.log('an ordinary player with each cheese:', pace);
console.log(`the hopper hopped ${hops} times and cleared ${cleared} things`); if (!cleared) bad++;
console.log(bad ? `PROBLEMS: ${bad}` : 'all good'); process.exit(bad ? 1 : 0);
