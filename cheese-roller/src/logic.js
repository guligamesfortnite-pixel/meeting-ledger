// Game rules only: physics, collisions and the endless course. Nothing here draws anything,
// so tools/fairness-test.mjs can play thousands of metres without a browser.

import { BAD, GOOD } from './powers.js';
import { KICK, KICK_UP, KICK_VY, LANE, Road } from './road.js';
import { Den } from './den.js';

export const G = 30;
export const R = 0.9;              // cheese wheel radius
export const VY_MIN = 7.2;
export const VY_MAX = 15.2;
export const CHARGE_TIME = 0.62;   // seconds of holding for a full jump
export const AIR_BOOST = 1.5;      // a charged jump also carries a little farther
export const HEAD_Y = R + 0.72;    // mouse head above the wheel centre
export const HEAD_R = 0.5;
export const FORK_LEN = 6.2;
const EDGE = 0.32 * R;             // how far past an edge the wheel still balances

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

// The longer the run, the faster the cheese: gentle for the first 20 seconds, then it keeps building.
export const START_SPEED = 5.6;
export function speedAt(x) { x = Math.max(0, x); return START_SPEED + 7.6 * (1 - Math.exp(-((x / 900) ** 1.15))); }
// Charging speeds up a little too, so a full jump never eats the whole platform.
export function chargeTime(x) { return CHARGE_TIME * Math.sqrt(START_SPEED / speedAt(x)); }
export function jumpVy(c) { return lerp(VY_MIN, VY_MAX, c); }

// Horizontal distance covered by a jump with charge c when it comes down at height dh.
export function reach(x, c, dh = 0) {
  const vy = jumpVy(c), disc = vy * vy - 2 * G * dh;
  if (disc < 0) return -1;
  return (speedAt(x) + AIR_BOOST * c) * (vy + Math.sqrt(disc)) / G;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Faster stretches of the course get longer platforms, so there is always time to react.
const stretch = (x) => Math.max(1, speedAt(x) / 7.4);

// Milestones. At each one a ramp or a swing throws the mouse through a portal into the next world.
export const LAND_COUNT = 15;
// Two more worlds are mountains, and those are played from behind the mouse: 15 goes up, 16 goes down (see road.js).
export const CLIMB = 15;
// The Cats' Kingdom is not on the way anywhere: a paw takes the mouse there from a plate of bait (see den.js).
export const KINGDOM = 17;
export const gateAt = (i) => [250, 550, 900, 1300][i] ?? 1300 + 450 * (i - 3);
export const RAMP_LEN = 9, RAMP_UP = 5, SWING_LEN = 6.2;
const FLY_TIME = 2.7, FLY_VX = 14, RELEASE = 0.84;   // seconds, metres per second, and the angle the swing lets go at
export const rampY = (g, x) => g.top + RAMP_UP * clamp((x - g.x0) / RAMP_LEN, 0, 1) ** 2;
const rampTurn = (g, x) => Math.atan(2 * RAMP_UP / RAMP_LEN * clamp((x - g.x0) / RAMP_LEN, 0, 1));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// The swing: a little forward, a big pull back, then one full loop and away.
const SWAY = 0.45, WIND = 1.05, LOOP = 1.7;
function swingAngle(t) {
  if (t < 0.45) return 0.4 * ease(t / 0.45);
  if (t < WIND) return lerp(0.4, -0.73, ease((t - 0.45) / (WIND - 0.45)));
  const u = Math.min(1, (t - WIND) / LOOP); return -0.73 + (0.73 + Math.PI * 2 + RELEASE) * (2.25 * u * u - 1.25 * u ** 3);
}
export function flyPoint(g, u) { const d = g.ey - g.sy; return [lerp(g.sx, g.ex, u), g.sy + d * u + (g.vy * FLY_TIME - d) * u * (1 - u)]; }

// The bait: the mouse rolls up to the plate, the paw closes, and up they go.
export const PAW = { reach: 0.38, hold: 0.66, end: 1.4, plate: 1.4 };
export function pawPoint(g, t) { const x = g.x0 - PAW.plate, u = clamp((t - PAW.hold) / (PAW.end - PAW.hold), 0, 1) ** 2; return [x - 1.6 * (1 - ease(t / PAW.reach)) + 6 * u, g.top + R + 13 * u]; }

// Races end at the first safe spot after this many metres.
export const FINISH = 500;

export class Level {
  // flat: an endless empty boardwalk, used behind the item shop. race: where the finish line should stand, or 0 for an endless course.
  // home: the world it starts in. Only the scenery depends on it, never the course.
  constructor(seed, flat = false, race = 0, home = 0) {
    this.rand = rng(seed); this.flat = flat; this.race = race; this.finishX = Infinity; this.lines = []; this.caves = [];
    this.solids = []; this.traps = []; this.forks = []; this.cheeses = []; this.powers = [];
    // Powers have their own dice, so they never change the course itself.
    this.luck = rng(seed ^ 0x5bd1e995); this.nextPower = 42; this.given = 0; this.lastPower = '';
    this.id = 1; this.time = 0;
    this.land = 0; this.w = home; this.bag = Array.from({ length: LAND_COUNT }, (_, i) => i).filter((i) => i !== home); this.gates = []; this.sinceShape = 0; this.fate = rng(seed ^ 0x2f6e2b1);
    // The first mountain waits behind the first or the second milestone, the other one two milestones later.
    this.peaks = rng(seed ^ 0x71c3a5e7); this.peakAt = race || flat ? Infinity : this.peaks() < 0.5 ? 0 : 1; this.down = this.peaks() < 0.5; this.shift = 0; this.count = 1;
    // ask: stop at every swing until choose() says where it goes. picks: answers that are known already. picked: the answers so far.
    // fight: the bait leads to the Cats' Kingdom. Without it the paw drops the mouse straight into the next world. cheeseOn: the skin that melts there.
    this.fight = false; this.cheeseOn = 'swiss'; this.lure = rng(seed ^ 0x3c6ef372); this.dens = 0;
    this.ask = false; this.picks = []; this.picked = []; this.pending = null;
    this.sinceMover = 0; this.sinceFork = 0; this.lastKind = '';
    this.plat(-22, 24, 0);
    this.x = 24; this.top = 0;
    if (!flat) this.row(9, 0, 4);
    this.generate(90);
  }
  // The next world: every world comes up once, in a random order, before any of them returns.
  nextWorld() {
    if (!this.bag.length) this.bag = Array.from({ length: LAND_COUNT }, (_, i) => i).filter((i) => i !== this.w);
    return this.bag.splice(Math.floor(this.fate() * this.bag.length), 1)[0];
  }
  between(a, b) { return a + (b - a) * this.rand(); }

  plat(x0, x1, top) {
    const s = { id: this.id++, type: 'plat', x0, x1, top, bottom: top - 0.9, dx: 0, prevTop: top, w: this.w };
    this.solids.push(s); return s;
  }
  crate(x, top, size) {
    this.solids.push({ id: this.id++, type: 'crate', x0: x - size / 2, x1: x + size / 2, top: top + size, bottom: top, size, dx: 0, prevTop: top + size });
  }
  cheese(x, y) { this.cheeses.push({ id: this.id++, x, y, taken: false }); }
  row(x, top, n) { for (let i = 0; i < n; i++) this.cheese(x + i * 1.35, top + 1.15); }
  // Cheese drawn along the path of a jump, so the pieces show the player the way.
  arc(x, top, c, n, maxX) {
    const v = speedAt(x) + AIR_BOOST * c, vy = jumpVy(c), T = 2 * vy / G;
    for (let i = 1; i <= n; i++) {
      const t = T * i / (n + 1), px = x + v * t;
      if (px < maxX) this.cheese(px, top + R + 0.35 + vy * t - G * t * t / 2);
    }
  }

  generate(untilX) { while (this.x < untilX && !this.pending) this.segment(); }

  segment() {
    if (this.flat) { this.plat(this.x, this.x + 21, this.top); this.x += 21; return; }
    if (this.race && this.x >= this.race) { this.goal(); return; }
    if (this.x >= gateAt(this.land) + this.shift) { this.gate(); return; }
    const x = this.x, d = clamp((x - 115) / 1100, 0, 1), easy = x < 118;
    this.sinceMover++; this.sinceFork++; this.sinceShape++;
    if (x > 150 && this.sinceShape > 2 && this.rand() < 0.42) { this.sinceShape = 0; this.shape(); return; }

    let dh = 0;
    if (!easy) dh = this.between(-1.6, 1.3) * (0.45 + 0.55 * d);
    if (this.top + dh > 5 || this.top + dh < -4) dh = -dh;

    // The widest gap allowed is always well inside what a not-quite-full jump can clear.
    const safe = (rise, extra = 0) => 0.7 * reach(x, 0.8, Math.max(rise, 0)) - extra;

    if (x > 330 && this.sinceMover > 3 && this.rand() < 0.4) {
      this.sinceMover = 0;
      const axis = this.rand() < 0.6 ? 'y' : 'x';
      const amp = axis === 'y' ? this.between(0.5, 0.75 + 0.45 * d) : this.between(0.6, 1 + 0.6 * d);
      const len = (this.between(6.2, 7.6) - 1.2 * d) * stretch(x);
      const slack = axis === 'x' ? amp : 0, rise = axis === 'y' ? amp : 0;
      const g1 = this.between(1.7 + slack, Math.max(1.9 + slack, safe(rise, slack) * (0.65 + 0.2 * d)));
      const x0 = x + g1;
      this.solids.push({
        id: this.id++, type: 'mover', axis, amp, period: this.between(3.4, 4.4), phase: this.rand() * 6.28,
        bx0: x0, bx1: x0 + len, btop: this.top, x0, x1: x0 + len, top: this.top, bottom: this.top - 0.6, dx: 0, prevTop: this.top, w: this.w,
      });
      this.row(x0 + len / 2 - 1.35, this.top + rise * 0.3, 3);
      const g2 = this.between(1.7 + slack, Math.max(1.9 + slack, safe(rise + Math.max(dh, 0), slack) * (0.62 + 0.2 * d)));
      this.finish(x0 + len + g2, this.top + dh * 0.5, d, false);
      return;
    }
    const gap = easy ? this.between(1.5, 2.1 + 0.4 * clamp(x / 115, 0, 1))
      : this.between(2, Math.max(2.4, safe(dh) * (0.55 + 0.42 * d)));
    // the smallest charge that clears this gap, for the guiding cheese arc
    let c = 0; while (c < 1 && reach(x, c, dh) < gap + 1.1) c += 0.05;
    if (this.rand() < 0.75) this.arc(x - 0.5, this.top, Math.min(1, c + 0.1), 3, x + gap + 0.4);
    this.finish(x + gap, this.top + dh, d, easy);
  }

  // A stretch with a shape of its own: stairs up, stairs down, or stepping stones.
  // Every step leaves time to think, and a tap or a short hold always reaches the next one.
  shape() {
    const r = this.rand(), n = 3 + Math.floor(this.rand() * 4); let kind = r < 0.36 ? 'up' : r < 0.7 ? 'down' : 'stones';
    if (kind === 'up' && this.top + n * 0.8 > 5) kind = 'down'; else if (kind === 'down' && this.top - n * 0.9 < -4.5) kind = 'up';
    for (let i = 0; i < n; i++) {
      const v = speedAt(this.x), dh = kind === 'up' ? this.between(0.45, 0.8) : kind === 'down' ? -this.between(0.5, 0.95) : this.between(-0.5, 0.5), last = i === n - 1;
      const gap = Math.max(1.5, v * this.between(0.2, 0.3)), top = clamp(this.top + dh, -4.8, 5.4), s = this.plat(this.x + gap, this.x + gap + v * (last ? 1.5 : this.between(0.95, 1.3)), top);
      s.shape = kind; if (this.rand() < 0.7) this.row((s.x0 + s.x1) / 2 - 0.67, top, 2); this.x = s.x1; this.top = top;
    }
  }

  // The end of a race: one easy hop, the finish line, then an empty boardwalk to roll out on.
  goal() {
    const s = this.plat(this.x + 1.8, this.x + 32, this.top); this.finishX = s.x0 + 8; this.lines.push({ id: this.id++, x: this.finishX, top: this.top, w: this.w }); this.x = s.x1; this.flat = true;
  }

  // An empty run-up, then the ramp or the swing, and a long empty landing in the next world.
  gate() {
    const n = this.land, k = stretch(this.x), swing = n === 1 || (n > 1 && this.fate() < 0.4), top = this.top;
    const s = this.plat(this.x + 2.2, this.x + 2.2 + (swing ? 17 : 13) * k, top), g = { id: this.id++, kind: swing ? 'swing' : 'ramp', top, x0: s.x1, x1: s.x1 + RAMP_LEN, land: ++this.count, w: this.w, to: 0, k }, peak = n === this.peakAt, trap = !swing && !this.race && (n ? this.dens ? this.lure() < 0.4 : true : this.lure() < 0.45); g.to = peak ? CLIMB + (this.down ? 1 : 0) : this.nextWorld();
    if (trap) { g.kind = 'bait'; g.den = this.dens++; }
    if (swing) {
      g.hx = s.x1 + 3.2; g.hy = top + 1.6 + R; g.x1 = g.hx; g.py = g.hy + SWING_LEN;
      g.sx = g.hx + SWING_LEN * Math.sin(RELEASE); g.sy = g.py - SWING_LEN * Math.cos(RELEASE); g.vy = 15.7; g.turn = RELEASE;
      this.row(s.x0 + 4, top, 3); for (let i = 0; i < 3; i++) this.cheese(s.x1 - 1.6 + i * 1.4, top + 2.1 + i * 0.45);
    } else {
      const a = g.turn = rampTurn(g, g.x1); g.sx = g.x1 - Math.sin(a) * R; g.sy = top + RAMP_UP + Math.cos(a) * R; g.vy = 15.6;
      this.row(s.x1 - (trap ? 9.4 : 5.4), top, 4); if (!trap) for (let i = 0; i < 4; i++) this.cheese(s.x1 + 2 + i * 1.7, rampY(g, s.x1 + 2 + i * 1.7) + 1.3);
    }
    g.ex = g.sx + FLY_VX * FLY_TIME; g.ey = R; this.gates.push(g);
    if (swing && (this.ask || this.picks.length)) { this.pending = g; if (this.picks.length) this.choose(this.picks.shift()); else g.open = true; } else this.cross(g);
  }

  // Where the waiting swing goes. The world it would have picked by itself goes back into the bag.
  choose(to) {
    const g = this.pending; this.pending = null; this.picked.push(to);
    if (to !== g.to) {
      if (g.to < CLIMB) this.bag.push(g.to); else if (to < CLIMB) this.peakAt = this.land + 2;
      if (to < CLIMB) this.bag = this.bag.filter((w) => w !== to); else this.down = to > CLIMB;
      g.to = to;
    }
    this.cross(g);
  }

  // The flight through the portal, and what is on the other side.
  cross(g) {
    const peak = g.to >= CLIMB, k = g.k;
    for (const u of [0.12, 0.18, 0.24, 0.3, 0.7, 0.76, 0.82, 0.88]) { if (g.kind === 'bait' && u < 0.5) continue; this.cheese(...flyPoint(g, u)); if (peak && u > 0.5) this.cheeses.at(-1).hill = true; }
    if (peak) { this.mountain(g, k); return; }
    this.land++; this.w = g.to; const e = g.landing = this.plat(g.ex - 7, g.ex + 17 * k, 0);
    this.x = e.x1; this.top = 0; this.sinceMover = this.sinceFork = 0;
  }

  // The portal opens onto a mountain road. Its cave comes out on a long empty boardwalk in the next world.
  mountain(g, k) {
    const r = g.road = new Road(g.ex - 12, 27, speedAt, this.down, this.peaks, () => this.id++, clamp((g.ex - 250) / 1300, 0, 1)); g.landing = r.pad; r.w = r.pad.w = g.to; r.to = this.w = this.nextWorld(); r.land = ++this.count; this.cheeses.push(...r.cheeses);
    this.peakAt = this.land + (this.shift ? 3 : 2); this.down = !this.down; this.land++; const e = r.exit = this.plat(r.x1 - 6, r.x1 + 19 * k, 0); this.shift += e.x1 - g.ex;
    this.caves.push({ id: this.id++, x: r.x1, w: r.to }); this.x = e.x1; this.top = 0; this.sinceMover = this.sinceFork = 0;
  }

  // Adds the next long platform with whatever sits on it.
  finish(x0, top, d, easy) {
    let len, features = []; const k = stretch(x0), pad = 6.5 * k;
    if (easy) len = this.between(14, 19);
    else if (x0 > 440 && this.sinceFork > 4 && this.rand() < 0.45) {
      this.sinceFork = 0; features.push('fork'); len = this.between(17, 20) * k;
    } else {
      const max = x0 < 260 ? 1 : x0 < 700 ? 2 : 3, n = Math.min(max, Math.floor(this.rand() * (max + 0.75)));
      for (let i = 0; i < n; i++) features.push(x0 > 200 && this.rand() < 0.5 ? 'crate' : 'trap');
      const space = (8 + 1.6 * d) * k;
      len = n ? pad * 2 + space * (n - 1) + 1.5 * this.rand() : (this.between(9, 14) - 2 * d) * k;
    }
    const s = this.plat(x0, x0 + len, top);
    if (features[0] === 'fork') {
      const px = x0 + len / 2 + 0.5;
      // The lowest point of the swing passes just above the ears: stay down and you are safe.
      this.forks.push({ id: this.id++, px, py: top + 3.75 + FORK_LEN, amp: this.between(0.45, 0.62), period: this.between(2.8, 3.4), phase: this.rand() * 6.28, angle: 0 });
      this.row(px - 2.7, top, 5);
    } else if (features.length) {
      const span = len - pad * 2;
      features.forEach((f, i) => {
        const fx = x0 + pad + (features.length > 1 ? span * i / (features.length - 1) : span * 0.5);
        if (f === 'trap') {
          this.traps.push({ id: this.id++, x: fx, top, w: 1.25, h: 0.3, snapped: false });
          if (this.rand() < 0.7) this.arc(fx - reach(fx, 0.2) / 2, top, 0.2, 3, 1e9);
        } else {
          const size = 1.15 + (d > 0.3 ? this.rand() * 0.45 : 0);
          this.crate(fx, top, size);
          if (this.rand() < 0.7) this.arc(fx - reach(fx, 0.45) / 2, top, 0.45, 3, 1e9);
        }
      });
    } else if (this.rand() < 0.85) {
      const n = 3 + Math.floor(this.rand() * 3);
      this.row(x0 + len / 2 - n * 0.67, top, n);
    }
    this.x = s.x1; this.top = top; this.power(s);
  }

  // Now and then a power floats over a platform: low ones are rolled into, high ones need a jump.
  power(s) {
    if (s.x1 < this.nextPower) return;
    const roll = (a, b) => a + (b - a) * this.luck();
    for (let i = 0; i < 8; i++) {
      const x = roll(s.x0 + 2.6, s.x1 - 2.6);
      if (this.traps.some((t) => Math.abs(t.x - x) < 3) || this.solids.some((o) => o.type === 'crate' && x > o.x0 - 2.6 && x < o.x1 + 2.6) || this.forks.some((f) => Math.abs(f.px - x) < 7.5)) continue;
      // The first two are always friendly.
      const good = this.given < 2 || this.luck() < 0.5, list = (good ? GOOD : BAD).filter((k) => k !== this.lastPower), kind = list[Math.floor(this.luck() * list.length)];
      this.powers.push({ id: this.id++, kind, x, y: s.top + (this.luck() < (good ? 0.45 : 0.6) ? 1.15 : 4.6), taken: false });
      this.lastPower = kind; this.given++; this.nextPower = x + speedAt(x) * roll(6.5, 10.5); return;
    }
  }

  update(t) {
    this.time = t;
    for (const s of this.solids) {
      if (s.type !== 'mover') continue;
      const o = s.amp * Math.sin(t * 6.2832 / s.period + s.phase);
      s.prevTop = s.top;
      if (s.axis === 'y') { s.top = s.btop + o; s.bottom = s.top - 0.6; }
      else { const nx = s.bx0 + o; s.dx = nx - s.x0; s.x0 = nx; s.x1 = s.bx1 + o; }
    }
    for (const f of this.forks) f.angle = f.amp * Math.sin(t * 6.2832 / f.period + f.phase);
  }

  prune(x) {
    const keep = (a, right) => { while (a.length && right(a[0]) < x) a.shift(); };
    keep(this.solids, (s) => s.x1 + 3); keep(this.traps, (s) => s.x + 2);
    keep(this.forks, (s) => s.px + 8); keep(this.cheeses, (s) => s.x + 2); keep(this.powers, (s) => s.x + 2); keep(this.gates, (s) => s.ex - 8); keep(this.caves, (s) => s.x + 8);
  }
}

export function newPlayer() {
  return { x: 0, y: R, vx: speedAt(0), vy: 0, ground: null, coyote: 0, alive: true, cheese: 0, spin: 0, fx: {}, aired: false, ride: null, far: 0, road: null, den: null, lane: 0, side: 0, up: 0, z: 0 };
}

export function canJump(p) { return p.alive && !p.ride && (p.ground || p.coyote > 0 || (p.fx.double > 0 && !p.aired)); }
export function jump(p, c) {
  if (!p.ground && p.coyote <= 0) p.aired = true;   // the second jump of a double jump
  p.vy = jumpVy(c); p.vx = Math.max(p.road ? p.vx : 0, speedAt(p.x) + AIR_BOOST * c); p.ground = null; p.coyote = 0;
}

function boxDist(px, py, x0, x1, y0, y1) {
  return Math.hypot(px - clamp(px, x0, x1), py - clamp(py, y0, y1));
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
export function forkPoint(f, l) { return [f.px + Math.sin(f.angle) * l, f.py - Math.cos(f.angle) * l]; }

// Is the player on a ramp, or holding a swing? Then the ride begins. Both are generous on purpose.
function board(p, lvl, events) {
  for (const g of lvl.gates) {
    if (p.x < g.x0 - PAW.plate - 1.6) break;
    let phase = null;
    if (g.kind === 'ramp') { if (p.x >= g.x0 && p.x < g.x1 + 3 && p.y - R > g.top - 0.6) { if (p.x >= g.x1) phase = 'fly'; else if (p.y - R <= rampY(g, p.x)) phase = 'ramp'; } }
    else if (g.kind === 'bait') { if (p.y - R > g.top - 0.6 && p.x < g.x1) phase = 'paw'; }
    else if (!p.ground && Math.abs(p.x - g.hx) < 1.5 && p.y > g.hy - 1.4 && p.y < g.hy + 7) phase = 'swing';
    if (!phase) continue;
    const at = phase === 'paw' ? pawPoint(g, 0) : phase === 'ramp' ? [p.x, rampY(g, p.x) + R] : phase === 'swing' ? [g.hx, g.hy] : flyPoint(g, 0);
    p.ride = { gate: g, phase, t: 0, age: 0, c: p.x, v: p.vx, from: p.x, dx: p.x - at[0], dy: p.y - at[1], turn: 0 }; p.ground = null; p.coyote = 0; p.aired = false;
    events.push({ type: phase === 'swing' ? 'grab' : phase === 'paw' ? 'paw' : 'ramp' }); return true;
  }
  return false;
}
// Ramp, swing and flight follow a fixed path, so everyone always lands safely.
function ride(p, lvl, dt, events) {
  const r = p.ride = { ...p.ride, t: p.ride.t + dt, age: p.ride.age + dt }, g = r.gate, x = p.x, y = p.y; let at, done = false;
  if (r.phase === 'den') { p.den.step(p, dt, events); if (p.den.done) emerge(p, r, events); return; }
  if (r.phase === 'paw' && r.t >= PAW.end) {
    if (!lvl.fight) { emerge(p, r, events); return; }
    r.phase = 'den'; r.t = 0; r.turn = 0; p.den = new Den(g.den, lvl.cheeseOn, rng((g.id * 7919) ^ Math.floor(lvl.time * 1000))); p.den.x0 = p.x = g.x0; p.y = R; p.vx = p.vy = 0; p.lane = p.side = p.z = p.up = p.upv = 0; p.ground = YARD; events.push({ type: 'den', what: 'enter' }); return;
  }
  if (r.phase === 'paw') { at = pawPoint(g, r.t); r.turn = r.t > PAW.reach ? Math.sin(r.t * 24) * 0.2 : 0; }
  else if (r.phase === 'ramp') {
    const v = lerp(r.v, FLY_VX, (r.c - r.from) / Math.max(0.1, g.x1 - r.from)); r.c = Math.min(g.x1, r.c + v * dt); r.turn = rampTurn(g, r.c);
    at = [r.c - Math.sin(r.turn) * R, rampY(g, r.c) + Math.cos(r.turn) * R]; done = r.c >= g.x1;
  } else if (r.phase === 'swing') {
    // Until a world is picked the swing just rocks. Then the rocking melts into the wind-up.
    if (g.open && r.t > SWAY) { r.t = SWAY; r.rock ??= 0; }
    r.turn = swingAngle(r.t); if (r.rock !== undefined) { r.rock += dt; r.turn = lerp(0.4 * Math.cos(r.rock * 2.1), r.turn, ease((r.t - SWAY) / (WIND - SWAY))); }
    at = [g.hx + Math.sin(r.turn) * SWING_LEN, g.py - Math.cos(r.turn) * SWING_LEN]; done = r.t >= WIND + LOOP;
  } else {
    const u = Math.min(1, r.t / FLY_TIME); at = flyPoint(g, u); r.turn = g.turn * (1 - ease(u * 1.5)) - Math.PI * 2 * ease((u - 0.12) / 0.76);
    if (u >= 0.5 && !r.through) { r.through = true; events.push({ type: 'world', land: g.land, w: g.to }); }
    if (u >= 1) { p.ride = null; p.x = g.ex; p.y = g.ey; p.vx = FLY_VX; p.vy = 0; p.ground = g.landing; p.road = g.road ?? null; p.lane = p.side = p.up = p.z = 0; events.push({ type: 'land', impact: 14 }, { type: 'arrive' }); return; }
  }
  const k = 1 - ease(r.age / 0.35); p.x = at[0] + r.dx * k; p.y = at[1] + r.dy * k; p.vx = (p.x - x) / dt; p.vy = (p.y - y) / dt; p.spin -= (r.phase === 'swing' || r.phase === 'paw' ? 1 : 9) * dt / R;
  if (done) { r.phase = 'fly'; r.t = 0; p.vx = FLY_VX; events.push({ type: 'launch' }); }
}

const YARD = { type: 'road', top: 0, x0: -1e9, x1: 1e9, dx: 0 };
// Out of the portal in the middle of the sky, the way every other flight ends.
function emerge(p, r, events) {
  const g = r.gate; p.den = null; r.phase = 'fly'; r.t = FLY_TIME * 0.5; r.age = 9; r.through = true; [p.x, p.y] = flyPoint(g, 0.5); p.vx = FLY_VX; p.lane = p.side = p.z = p.up = 0; p.ground = null; events.push({ type: 'world', land: g.land, w: g.to });
}

// One lane to the left (-1) or right (1), only on a mountain road.
export function steer(p, d) { const to = clamp(p.lane + d, -1, 1); if (!(p.road || p.den) || !p.alive || to === p.lane) return false; p.lane = to; return true; }
// Rolling along a mountain road. up is the height above the road, side the distance from its middle.
function climb(p, dt, events) {
  const r = p.road, from = p.x, base = speedAt(p.x) + (r.down ? 1.4 : 0.3); p.vx += (base - p.vx) * Math.min(1, dt * (p.ground ? 5 : 0.5)); p.x += p.vx * dt;
  p.side += clamp((p.lane * LANE - p.side) * 11, -12, 12) * dt;
  for (const k of r.kicks) if (from < k.x && p.x >= k.x) { p.up = Math.max(p.up, KICK_UP); p.vy = KICK_VY; p.ground = null; p.coyote = 0; p.aired = false; events.push({ type: 'kick' }); }
  const floor = r.floor(p.x), hole = r.hole(p.x);
  if (p.ground) { p.up = floor; p.vy = 0; if (hole) { p.ground = null; p.coyote = 0.09; } }
  else {
    p.coyote -= dt; p.vy -= G * dt; p.up += p.vy * dt;
    if (hole) { if (p.up < -0.5) { p.y = r.height(p.x) + R + p.up; p.alive = false; events.push({ type: 'crash', kind: 'fall' }); return; } }
    else if (p.up <= floor && p.vy <= 0) { events.push({ type: 'land', impact: -p.vy }); p.up = floor; p.vy = 0; p.ground = r.pad; p.aired = false; }
  }
  p.y = r.height(p.x) + R + p.up; p.z = r.centre(p.x) + p.side; p.spin -= p.vx * dt / R;
  for (const o of r.items) {
    if (Math.abs(o.x - p.x) > 12) continue;
    // Something the mouse is already rolling past no longer counts, so a quick turn never clips it.
    const ahead = r.where(o, p.x) - p.x; if (ahead < o.len + 0.45 && ahead > -0.35 && Math.abs(o.side - p.side) < o.half + 0.5 && p.up < o.top) { p.alive = false; events.push({ type: 'crash', kind: o.kind }); return; }
  }
  if (p.x >= r.x1) { p.road = null; p.lane = p.side = p.up = p.z = 0; p.y = R; p.vy = 0; p.ground = r.exit; p.coyote = 0; events.push({ type: 'world', land: r.land, w: r.to, cave: true }); }
}

// Where a racer comes back after a fall: the last spot behind them with a clear stretch of boardwalk ahead.
export function comeBack(lvl, x) {
  const room = 0.85 * speedAt(x), free = (s, at) => !lvl.traps.some((t) => t.x > at - 2 && t.x < at + room) && !lvl.solids.some((c) => c.type === 'crate' && c.x1 > at - 2 && c.x0 < at + room) && !lvl.forks.some((f) => Math.abs(f.px - at) < 8);
  const spots = lvl.solids.filter((s) => s.type === 'plat' && s.x0 < x).reverse();
  for (const s of spots) for (let at = Math.min(x - 1.5, s.x1 - room); at >= s.x0 + 0.6; at -= 0.5) if (free(s, at)) return { x: at, ground: s };
  const s = spots.at(-1) ?? lvl.solids[0]; return { x: s.x0 + 1, ground: s };
}

// Advances the player one small step. Returns what happened.
export function step(p, lvl, dt, events = []) {
  if (p.ride || board(p, lvl, events)) { ride(p, lvl, dt, events); return p.den ? events : collect(p, lvl, dt, events); }
  if (p.road) { climb(p, dt, events); return p.alive ? collect(p, lvl, dt, events) : events; }
  const base = speedAt(p.x);
  if (p.ground) {
    p.vx += (base - p.vx) * Math.min(1, dt * 6);
    p.x += p.vx * dt + p.ground.dx;
    const s = p.ground;
    if (p.x >= s.x0 - EDGE && p.x <= s.x1 + EDGE) { p.y = s.top + R; p.vy = 0; }
    else { p.ground = null; p.coyote = 0.09; }
  } else {
    p.coyote -= dt; p.vy -= G * dt; p.x += p.vx * dt;
    const prevBottom = p.y - R; p.y += p.vy * dt;
    for (const s of lvl.solids) {
      if (s.x0 > p.x + 4) break;
      if (p.vy <= 0 && p.x >= s.x0 - EDGE && p.x <= s.x1 + EDGE && prevBottom >= s.prevTop - 0.12 && p.y - R <= s.top) {
        const impact = -p.vy;
        p.y = s.top + R; p.vy = 0; p.ground = s; p.aired = false;
        events.push({ type: 'land', impact });
        break;
      }
    }
  }
  p.spin -= p.vx * dt / R;

  const hy = p.y + HEAD_Y;
  for (const s of lvl.solids) {
    if (s.x0 > p.x + 4) break;
    if (s !== p.ground && boxDist(p.x, p.y, s.x0, s.x1, s.bottom, s.top) < R * 0.86) { p.alive = false; events.push({ type: 'crash', kind: s.type }); return events; }
  }
  for (const t of lvl.traps) {
    if (boxDist(p.x, p.y, t.x - t.w * 0.4, t.x + t.w * 0.4, t.top, t.top + t.h) < R * 0.9) { p.alive = false; t.snapped = true; events.push({ type: 'crash', kind: 'trap' }); return events; }
  }
  for (const f of lvl.forks) {
    if (Math.abs(f.px - p.x) > 9) continue;
    const [tx, ty] = forkPoint(f, FORK_LEN), [bx, by] = forkPoint(f, FORK_LEN - 1.7);
    if (segDist(p.x, hy, tx, ty, bx, by) < HEAD_R * 0.8 + 0.42 || segDist(p.x, hy, bx, by, f.px, f.py) < HEAD_R * 0.8 + 0.15
      || segDist(p.x, p.y, tx, ty, f.px, f.py) < R * 0.9 + 0.2) { p.alive = false; events.push({ type: 'crash', kind: 'fork' }); return events; }
  }
  return collect(p, lvl, dt, events);
}

function collect(p, lvl, dt, events) {
  const hy = p.y + HEAD_Y; p.far = Math.max(p.far, p.x);
  for (const o of lvl.powers) {
    if (!o.taken && Math.abs(o.x - p.x) < 3 && (Math.hypot(o.x - p.x, o.y - p.y) < R + 0.5 || Math.hypot(o.x - p.x, o.y - hy) < 1.15)) { o.taken = true; events.push({ type: 'power', kind: o.kind, x: o.x, y: o.y }); }
  }
  if (p.fx.vanish > 0) return events;
  for (const c of lvl.cheeses) {
    if (p.fx.magnet > 0 && !c.taken && c.x < p.x + 11 && c.x > p.x - 5) {
      // Pulled in faster and faster.
      c.pull = Math.min(34, (c.pull ?? 4) + 46 * dt); const dx = p.x - c.x, dy = p.y + 0.6 - c.y, dz = p.z - (c.z ?? 0), l = Math.hypot(dx, dy, dz) || 1, m = Math.min(l, (c.pull + p.vx) * dt); c.x += dx / l * m; c.y += dy / l * m; if (c.z !== undefined) c.z += dz / l * m;
    }
    if (c.x > p.x + 3 || Math.abs((c.z ?? 0) - p.z) > 1.35) continue;
    if (!c.taken && (Math.hypot(c.x - p.x, c.y - p.y) < R + 0.38 || Math.hypot(c.x - p.x, c.y - hy) < 0.95)) { c.taken = true; p.cheese++; events.push({ type: 'collect', x: c.x, y: c.y, z: c.z ?? 0 }); }
  }
  return events;
}
