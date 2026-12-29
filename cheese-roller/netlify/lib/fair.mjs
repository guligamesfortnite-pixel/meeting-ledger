// Could this score really have happened? The server knows the course and how long the run lasted.
import { denCheese } from '../../src/den.js';
import { CLIMB, Level, gateAt, speedAt } from '../../src/logic.js';

const FAST = 1.4;   // the speed bubble
// The farthest anyone could be after this many seconds, with a speed bubble the whole way.
export function farthest(seconds) {
  let x = 0, i = 0; const dt = 0.05;
  for (let t = 0; t < seconds && x < 60000; t += dt) { while (x > gateAt(i) + 110) i++; x += (x > gateAt(i) - 3 ? Math.max(15, speedAt(x) + 1.5) : speedAt(x) + 1.5) * FAST * dt; }
  return x;
}
let quickest = {};
export function shortestTime(x) { if (quickest[x]) return quickest[x]; let t = 0; while (farthest(t) < x) t += 0.5; return quickest[x] = t; }
// All the cheese that exists on a course up to x, plus what a magnet can reach and what the cats lose in their kingdom. picks: the worlds chosen on the swings.
export function cheeseUpTo(seed, x, picks) { const lvl = new Level(seed); if (Array.isArray(picks)) lvl.picks = picks.slice(0, 200).filter((w) => Number.isInteger(w) && w >= 0 && w <= CLIMB + 1); lvl.generate(x + 90); return lvl.cheeses.filter((c) => c.x < x + 14).length + lvl.gates.reduce((s, g) => s + (g.kind === 'bait' && g.x0 < x + 14 ? denCheese(g.den) : 0), 0); }
