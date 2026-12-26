// A robot player that looks ahead and searches for a sequence of jumps that survives.
import { step, jump, canJump, steer } from '../src/logic.js';

export const DT = 1 / 100, TICK = 6, CHARGES = [0, 0.2, 0.4, 0.6, 0.8, 1];
export const HORIZON = 34;   // metres of lookahead
let nodes = 0;

export function advance(lvl, s, action, n = TICK) {
  const p = { ...s.p }; let t = s.t;
  const { cheeses, powers } = lvl; lvl.cheeses = []; lvl.powers = [];
  if (action >= 0) jump(p, action); else if (action < -1) steer(p, action + 3);
  for (let i = 0; i < n && p.alive; i++) {
    lvl.update(t); t += DT; lvl.update(t); step(p, lvl, DT);
    if (!p.road && p.y < -30) p.alive = false;
  }
  lvl.cheeses = cheeses; lvl.powers = powers;
  for (const tr of lvl.traps) tr.snapped = false;
  return { p, t };
}

function search(lvl, s, goal) {
  if ((s.p.x >= goal && s.p.ground) || s.p.road) return [];
  if (++nodes > 60000) return null;
  const tries = canJump(s.p) ? [-1, ...CHARGES] : [-1];
  for (const a of tries) {
    const n = advance(lvl, s, a);
    if (!n.p.alive || n.p.y < (lvl.solids[0]?.top ?? 0) - 25) continue;
    const rest = search(lvl, n, goal);
    if (rest) return [a, ...rest];
  }
  return null;
}
// On a mountain road the robot plays like a person: look at the next row, steer to an open lane, tap to hop.
const LEFT = -4, RIGHT = -2;
function climb(lvl, s, goal) {
  const path = [];
  while (s.p.road && s.p.x < goal) {
    const p = s.p, v = p.vx, n = p.road.rows.find((r) => r.x > p.x - 0.9), d = n ? n.x - p.x : 99; let a = -1;
    if (d < v * 1.1 && !n.free.includes(p.lane)) a = n.free.reduce((m, l) => (Math.abs(l - p.lane) < Math.abs(m - p.lane) ? l : m)) < p.lane ? LEFT : RIGHT;
    else if (n?.leap && p.ground && d > 0 && d < v * (n.leap === 2 ? 0.12 : 0.26)) a = 0.1;
    s = advance(lvl, s, a); path.push(a); if (!s.p.alive) return null;
  }
  return path;
}
// Returns one entry per tick: -1 to keep rolling, or the charge to jump with. -4 and -2 steer left and right. Null if nothing works.
export function plan(lvl, s, goal) { if (s.p.road) return climb(lvl, s, goal); nodes = 0; return search(lvl, s, goal); }
