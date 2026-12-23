// A robot player that looks ahead and searches for a sequence of jumps that survives.
import { step, jump, canJump } from '../src/logic.js';

export const DT = 1 / 100, TICK = 6, CHARGES = [0, 0.2, 0.4, 0.6, 0.8, 1];
export const HORIZON = 34;   // metres of lookahead
let nodes = 0;

export function advance(lvl, s, action, n = TICK) {
  const p = { ...s.p }; let t = s.t;
  const { cheeses, powers } = lvl; lvl.cheeses = []; lvl.powers = [];
  if (action >= 0) jump(p, action);
  for (let i = 0; i < n && p.alive; i++) {
    lvl.update(t); t += DT; lvl.update(t); step(p, lvl, DT);
    if (p.y < -30) p.alive = false;
  }
  lvl.cheeses = cheeses; lvl.powers = powers;
  for (const tr of lvl.traps) tr.snapped = false;
  return { p, t };
}

function search(lvl, s, goal) {
  if (s.p.x >= goal && s.p.ground) return [];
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
// Returns one entry per tick: -1 to keep rolling, or the charge to jump with. Null if nothing works.
export function plan(lvl, s, goal) { nodes = 0; return search(lvl, s, goal); }
