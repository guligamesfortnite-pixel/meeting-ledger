// The two mountain worlds. Here the course leaves the flat picture: a wide road winds up or down a mountain,
// the mouse can steer between three lanes, and a cave at the end leads back to the boardwalks.
// Rules only, nothing is drawn here. x still counts the metres, so speed, score and jumps work as everywhere else.
export const LANE = 2.3, EDGE = 4.2, CAVE = 44, KICK = 4, KICK_UP = 1.3, KICK_VY = 17;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// How big each obstacle is: half its width, half its length, and how high to jump to clear it.
export const SIZE = { rock: [0.95, 0.8, 1.7], boulder: [0.95, 0.85, 1.7], crate: [0.9, 0.85, 1.6], tree: [0.8, 0.7, 99], snowman: [0.8, 0.7, 1.8], walker: [0.6, 0.5, 1.1], trap: [0.75, 0.55, 0.3], log: [0.95, 0.3, 0.5], fence: [0.95, 0.2, 0.5] };

export class Road {
  // down: false for the climb, true for the descent. rand: its own dice. id: gives every object a number.
  constructor(x0, seconds, speed, down, rand, id, hard) {
    const between = (a, b) => a + (b - a) * rand();
    this.x0 = x0; this.down = down; this.x1 = x0 + Math.round(seconds * speed(x0 + 60)) + CAVE; this.mouth = this.x1 - CAVE; this.wall = rand() < 0.5 ? -1 : 1;
    const len = this.len = this.x1 - x0, steep = down ? -0.36 : 0.36, waves = [[between(5, 8), between(75, 100), between(0, 6)], [between(2, 3.5), between(38, 52), between(0, 6)], [between(0.5, 0.9), between(30, 42), between(0, 6)]];
    this.waves = waves; this.tall = [0]; for (let i = 0; i <= len + 40; i++) { const s = i + 0.5; this.tall.push(this.tall[i] + steep * smooth(16, 34, s) * (1 - smooth(len - CAVE - 14, len - CAVE - 2, s))); }
    this.pad = { type: 'road', top: 0, x0, x1: this.x1, dx: 0 };
    this.items = []; this.gaps = []; this.kicks = []; this.rows = []; this.cheeses = [];
    this.fill(speed, between, rand, id, hard);
  }
  height(x) {
    const s = clamp(x - this.x0, 0, this.len + 39), i = Math.floor(s), [a, w, p] = this.waves[2], env = smooth(20, 50, s) * (1 - smooth(this.len - CAVE - 30, this.len - CAVE - 8, s));
    return this.tall[i] + (this.tall[i + 1] - this.tall[i]) * (s - i) + a * Math.sin(s / w * 6.2832 + p) * env;
  }
  // Where the middle of the road lies, to the side of the flat course.
  centre(x) {
    const s = x - this.x0, env = smooth(14, 60, s) * (1 - smooth(this.len - CAVE - 60, this.len - CAVE - 6, s)); let z = 0;
    for (const [a, w, p] of this.waves.slice(0, 2)) z += a * Math.sin(s / w * 6.2832 + p); return z * env;
  }
  turn(x) { return Math.atan(this.centre(x + 0.5) - this.centre(x - 0.5)); }
  slope(x) { return Math.atan(this.height(x + 0.5) - this.height(x - 0.5)); }
  spot(x, side = 0, up = 0) { return [x, this.height(x) + up, this.centre(x) + side]; }
  // Jump pads are the only thing that lifts the ground.
  floor(x) { for (const k of this.kicks) if (x > k.x - KICK && x <= k.x) return KICK_UP * (x - k.x + KICK) / KICK; return 0; }
  hole(x) { return this.gaps.some((g) => x > g.x0 && x < g.x1); }
  // Boulders wait, then roll towards the player. Walkers waddle ahead. Both meet the player exactly at their own row.
  where(o, px) { const d = o.x - px; return o.kind === 'boulder' ? o.x + clamp(d * 0.75, -40, 9) : o.kind === 'walker' ? o.x - clamp(d * 0.3, -9, 9) : o.x; }

  fill(speed, between, rand, id, hard) {
    const { down } = this, tall = down ? ['snowman', 'tree', 'walker', 'rock'] : ['rock', 'boulder', 'crate', 'boulder'], low = down ? 'fence' : 'log', pick = (a) => a[Math.floor(rand() * a.length)];
    const put = (kind, x, lane, wide = false) => this.items.push({ id: id(), kind, x, lane, side: lane * LANE, wide, half: wide ? 9 : SIZE[kind][0], len: SIZE[kind][1], top: SIZE[kind][2] });
    const treat = (x, lane, up) => { const [cx, y, z] = this.spot(x, lane * LANE, up); this.cheeses.push({ id: id(), x: cx, y, z, hill: true, taken: false }); };
    let x = this.x0 + speed(this.x0) * 3.6, lane = 0, last = '', count = 0;
    const end = this.mouth - speed(this.mouth) * 1.6;
    while (x < end) {
      const v = speed(x), r = rand(); let kind = count < 2 ? 'dodge' : r < 0.42 ? 'dodge' : r < 0.6 ? 'low' : r < 0.75 ? 'gap' : r < 0.87 ? 'kick' : 'mixed', extra = 0; if (kind === last && kind !== 'dodge') kind = 'dodge';
      const free = [-1, 0, 1]; let leap = 0;
      if (kind === 'dodge') {
        const n = count < 2 || rand() > 0.35 + hard * 0.45 ? 1 : 2; for (let i = 0; i < n; i++) { const l = i || count === 0 ? free[Math.floor(rand() * free.length)] : lane; free.splice(free.indexOf(l), 1); put(pick(tall), x, l); }
      } else if (kind === 'mixed') {
        const open = pick([-1, 0, 1]); free.splice(0, 3, open); for (const l of [-1, 0, 1]) put(l === open ? 'trap' : pick(tall.filter((k) => k !== 'walker')), x, l); leap = 1; extra = 0.3;
      } else if (kind === 'low') { put(low, x, 0, true); leap = 1; extra = 0.3; }
      else if (kind === 'gap') { this.gaps.push({ x0: x, x1: x + v * between(0.24, 0.3) }); leap = 2; extra = 0.45; }
      else { this.kicks.push({ id: id(), x }); this.gaps.push({ x0: x + 0.4, x1: x + v * between(0.6, 0.74) }); extra = 1.05; }
      const next = free.includes(lane) && rand() < 0.5 ? lane : pick(free);
      this.rows.push({ x, free, leap, kind });
      // Cheese shows the way: along the open lane, in an arc over whatever must be jumped, or high above a chasm.
      if (kind === 'kick') for (let i = 1; i < 6; i++) { const t = i * 0.19; treat(x + v * t, next, KICK_UP + KICK_VY * t - 15 * t * t + 1.1); }
      else if (leap) for (const t of [-0.17, 0, 0.17]) treat(x + (leap === 2 ? v * 0.14 : 0) + v * t, next, 1.95 - 14 * t * t);
      else if (rand() < 0.85) for (let i = -1; i < 3; i++) treat(x + i * 1.5, next, 1.15);
      lane = next; last = kind; count++; x += v * (between(1.3, 1.5) - 0.28 * hard + extra);
    }
    for (let i = 0; i < 9; i++) treat(this.mouth + 9 + i * 2.6, [0, 0, 0, 1, 1, 0, -1, -1, 0][i], 1.15);
    this.cheeses.sort((a, b) => a.x - b.x);
  }
}
