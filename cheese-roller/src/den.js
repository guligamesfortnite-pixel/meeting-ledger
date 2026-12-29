// The Cats' Kingdom: a mini game inside the run. A giant paw carries the mouse off to the cats' courtyard,
// and only melted cheese gets it out again. Rules only, nothing is drawn here.
// d is how far in front of the mouse something is, side how far to the right, up how high.
import { LANE } from './road.js';

export const HEARTS = 3, EXIT = 13, THRONE = 15.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Every cheese melts in its own way.
// dmg: strength of one shot. wait: seconds between shots. slow: [pace, seconds]. stop: seconds asleep or frozen.
// burn: damage per second for two seconds. area: how far the splash reaches. chain: cats hit after the first. push: metres knocked back.
export const SHOTS = {
  swiss: { say: 'Stretchy shots!', a: '#ffc52e', b: '#fff0a0', dmg: 1, wait: 0.3, slow: [0.7, 0.8] },
  gouda: { say: 'Sticky caramel shots!', a: '#ff9a1f', b: '#d3261f', dmg: 1, wait: 0.3, slow: [0.4, 2.2] },
  feta: { say: 'Shots like sea waves!', a: '#f4fbff', b: '#3fb4f0', dmg: 1.05, wait: 0.3, push: 1.5 },
  camembert: { say: 'Big creamy splashes!', a: '#fff2d6', b: '#d9b27c', dmg: 1.05, wait: 0.32, area: 2.6 },
  parmesan: { say: 'Heavy golden lumps!', a: '#ffd766', b: '#c98f3c', dmg: 2.1, wait: 0.5, push: 0.7 },
  tzfatit: { say: 'Quick minty shots!', a: '#fffef2', b: '#6cc95a', dmg: 0.75, wait: 0.18 },
  pesto: { say: 'Bouncing garlic shots!', a: '#a6d455', b: '#2e7a34', dmg: 1.1, wait: 0.3, chain: 1 },
  smoked: { say: 'Smoking hot shots!', a: '#ff8a1f', b: '#7a3413', dmg: 1, wait: 0.3, burn: 0.7, glow: 0.35 },
  lavender: { say: 'Sleepy shots!', a: '#e4d2ff', b: '#8a5be0', dmg: 1.1, wait: 0.3, stop: 0.9 },
  cranberry: { say: 'Ice cold berry shots!', a: '#ffd9e2', b: '#d21f45', dmg: 1.15, wait: 0.3, stop: 0.7, slow: [0.5, 2] },
  pepperjack: { say: 'Burning chili shots!', a: '#ff7a2a', b: '#ffe14a', dmg: 1.15, wait: 0.3, burn: 1.1, area: 1.6, glow: 0.8 },
  munster: { say: 'Farmyard stink bombs!', a: '#f2a03c', b: '#8a8f2a', dmg: 1.2, wait: 0.32, area: 2.4, slow: [0.6, 1.6] },
  blue: { say: 'Lightning shots!', a: '#8fd8ff', b: '#2f6cff', dmg: 1.25, wait: 0.28, chain: 2, glow: 0.7 },
  truffle: { say: 'Treasure shots!', a: '#6a4a36', b: '#ffcf5a', dmg: 2.4, wait: 0.44, area: 1.6, glow: 0.25 },
  limburger: { say: 'Terrible stink clouds!', a: '#c9d23a', b: '#5d9a14', dmg: 1.35, wait: 0.3, area: 3.2, slow: [0.45, 2] },
  bishop: { say: 'The stinkiest shots of all!', a: '#d7c33a', b: '#a04cc0', dmg: 1.5, wait: 0.28, area: 3.2, burn: 0.8, slow: [0.5, 2] },
};

// The cats. hp: strength. pace: metres per second. size: for aiming. prize: cheese for beating it.
export const CATS = {
  guard: { hp: 2, pace: 3.3, size: 1.3, tall: 1.35, prize: 1 },
  thrower: { hp: 3, pace: 0, size: 1.3, tall: 1.35, prize: 2 },
  knight: { hp: 6, pace: 1.9, size: 1.6, tall: 1.65, prize: 2 },
  king: { hp: 46, pace: 0, size: 2.8, tall: 3, prize: 10 },
};
// Where the yarn throwers stand: on tall scratching posts, left and right.
export const POSTS = [[12, -5.7, 2.9], [12, 5.7, 2.9], [17, -7.2, 4], [17, 7.2, 4]];

// Who comes in which wave. n counts the visits in this run, and every visit is a little harder.
export function plan(n) {
  const m = Math.min(n, 3); return [{ guard: 4 + m }, { guard: 3 + m, thrower: n > 1 ? 3 : 2, knight: n > 0 ? 2 : 1 }, { king: 1 }];
}
// All the cheese one visit can give. The server counts with it too.
export const denCheese = (n) => plan(n).reduce((s, w) => s + Object.entries(w).reduce((q, [k, c]) => q + CATS[k].prize * c, 0), 0);

const HOP = 9.4, FALL = 25;   // about three quarters of a second in the air
export class Den {
  constructor(n, cheese, rand) {
    this.n = n; this.hard = clamp(n / 8, 0, 1); this.shot = SHOTS[cheese] ?? SHOTS.swiss; this.rand = rand; this.waves = plan(n);
    this.hearts = HEARTS; this.safe = 0; this.cats = []; this.globs = []; this.yarn = []; this.slams = []; this.due = [];
    this.stage = 'intro'; this.wave = -1; this.t = 0; this.cool = 0; this.id = 1; this.holding = false; this.aim = null; this.want = 0; this.x0 = 0; this.done = false; this.king = null; this.owe = 0;
  }
  pick(a) { return a[Math.floor(this.rand() * a.length)]; }
  between(a, b) { return a + (b - a) * this.rand(); }
  get alive() { return this.cats.filter((c) => c.dead === undefined); }

  // One shot now, at aim if there is one: { cat } or { d, side }. Without an aim the nearest cat is the target.
  fire(aim) { this.aim = aim ?? null; this.want = 0.22; }

  // Hop over yarn and claws.
  leap(p) { if (p.up > 0 || this.stage === 'won' || !p.alive) return false; p.upv = HOP; p.up = 0.01; return true; }

  next(events) {
    this.wave++; this.t = 0; const w = this.waves[this.wave]; if (!w) return; let at = 0.3, last = 0; const queue = [];
    for (let i = 0; i < (w.guard ?? 0); i++) { let lane = this.pick([-1, 0, 1]); if (lane === last) lane = this.pick([-1, 0, 1]); last = lane; queue.push({ at, kind: 'guard', lane }); at += this.between(1.15, 1.5) - 0.35 * this.hard; }
    for (let i = 0; i < (w.thrower ?? 0); i++) queue.push({ at: 0.6 + i * 1.9, kind: 'thrower', post: (i + (this.n % 2)) % 4 });
    for (let i = 0; i < (w.knight ?? 0); i++) queue.push({ at: 3 + i * 3.4, kind: 'knight', lane: i ? -1 : 1 });
    if (w.king) queue.push({ at: 0.2, kind: 'king', lane: 0 });
    this.due = queue.sort((a, b) => a.at - b.at); events.push({ type: 'den', what: w.king ? 'king' : 'wave', n: this.wave });
  }
  add(q) {
    const k = CATS[q.kind], hp = q.kind === 'king' ? k.hp + 7 * Math.min(this.n, 4) : k.hp, post = POSTS[q.post], c = { id: this.id++, kind: q.kind, ...k, hp, full: hp, d: post ? post[0] : 23, side: post ? post[1] : (q.lane ?? 0) * LANE, up: post ? post[2] : 0, age: 0, hits: 0, stop: 0, slow: 0, slowBy: 1, burn: 0, act: 0, called: !!q.called, shield: q.kind === 'knight', timer: q.kind === 'king' ? 3.2 : q.kind === 'thrower' ? 1.3 : 0, turn: 0 };
    this.cats.push(c); if (q.kind === 'king') this.king = c; return c;
  }

  step(p, dt, events) {
    const say = (what, more) => events.push({ type: 'den', what, ...more }); this.t += dt; this.safe = Math.max(0, this.safe - dt); p.vx = 0; p.vy = 0;
    p.side += clamp((p.lane * LANE - p.side) * 12, -13, 13) * dt; p.z = p.side;
    if (p.up > 0) { p.upv -= FALL * dt; p.up += p.upv * dt; if (p.up <= 0) { p.up = p.upv = 0; say('down'); } p.y = 0.9 + p.up; }
    if (this.stage === 'intro' && this.t > 1.5) { this.stage = 'fight'; this.next(events); }
    if (this.stage === 'fight') {
      while (this.due.length && this.due[0].at < this.t) this.add(this.due.shift());
      if (!this.due.length && !this.alive.length) { if (this.wave + 1 < this.waves.length) { if (this.hearts < HEARTS) { this.hearts++; say('heal'); } this.next(events); } else { this.stage = 'won'; this.t = 0; this.yarn = []; this.slams = []; say('won'); } }
    }
    if (this.stage === 'won') {
      // The portal opens, and the mouse rolls into it.
      p.lane = 0; if (this.t > 1.5) { p.vx = Math.min(17, (this.t - 1.5) * 20); p.x += p.vx * dt; p.spin -= p.vx * dt / 0.9; } if (p.x > this.x0 + EXIT) this.done = true;
    }
    this.shoot(p, dt, say); this.fly(p, dt, say);
    for (const c of this.cats) if (c.dead === undefined) this.move(c, p, dt, say); else c.dead += dt;
    this.cats = this.cats.filter((c) => !(c.dead > 1.6));
    this.dodge(p, dt, say);
    p.cheese += this.owe; this.owe = 0;
    if (this.hearts <= 0 && p.alive) { p.alive = false; events.push({ type: 'crash', kind: this.why }); }
  }

  // The cat to shoot at when nobody aims: whoever is closest to doing harm.
  nearest() { let best = null, far = 1e9; for (const c of this.alive) { if (c.age < 0.25) continue; const w = c.kind === 'king' ? 40 : c.kind === 'thrower' ? c.d + 4 : c.d; if (w < far) { far = w; best = c; } } return best; }
  target() { const c = this.aim?.cat && this.alive.includes(this.aim.cat) ? this.aim.cat : null; return c ?? (this.aim && this.aim.d !== undefined ? this.aim : this.nearest()); }
  shoot(p, dt, say) {
    this.cool = Math.max(0, this.cool - dt); this.want = Math.max(0, this.want - dt); if (!this.holding && !this.want || this.cool > 0 || this.stage !== 'fight') return;
    const to = this.target() ?? { d: 16, side: p.side, up: 0 }, dist = Math.hypot(to.d, to.side - p.side); this.cool = this.shot.wait; this.want = 0;
    this.globs.push({ id: this.id++, cat: to.kind ? to : null, from: [0.9, 1.9, p.side], to: [to.d, (to.up ?? 0) + (to.kind ? to.tall * 0.95 : 0), to.side], t: 0, time: 0.13 + dist / 42, arc: 0.35 + dist * 0.055 }); say('shoot');
  }
  fly(p, dt, say) {
    for (const g of this.globs) {
      g.t += dt; if (g.cat && g.cat.dead === undefined) g.to = [g.cat.d, g.cat.up + g.cat.tall * 0.95, g.cat.side]; const u = Math.min(1, g.t / g.time);
      g.at = [g.from[0] + (g.to[0] - g.from[0]) * u, g.from[1] + (g.to[1] - g.from[1]) * u + g.arc * 4 * u * (1 - u), g.from[2] + (g.to[2] - g.from[2]) * u];
      if (u < 1) continue; g.gone = true; const [d, up, side] = g.to, live = this.alive, hit = g.cat && live.includes(g.cat) ? g.cat : live.find((c) => Math.hypot(c.d - d, c.side - side) < 0.95 * c.size && c.up < 1) ?? null; say('splat', { d, up, side, cat: hit });
      const s = this.shot; if (hit) this.hurt(hit, s.dmg, say, true);
      if (s.area) for (const c of live) if (c !== hit && c.dead === undefined && Math.hypot(c.d - d, c.side - side, c.up - (hit ? hit.up : 0)) < s.area) this.hurt(c, s.dmg * 0.5, say, true);
      if (s.chain && hit) { let from = hit; const seen = new Set([hit]); for (let i = 0; i < s.chain; i++) { let best = null, far = 9; for (const c of live) { const q = Math.hypot(c.d - from.d, c.side - from.side); if (!seen.has(c) && c.dead === undefined && q < far) { far = q; best = c; } } if (!best) break; say('jump', { from, to: best }); this.hurt(best, s.dmg * 0.6, say, true); seen.add(best); from = best; } }
    }
    this.globs = this.globs.filter((g) => !g.gone);
  }
  hurt(c, dmg, say, wet) {
    if (c.dead !== undefined) return; const s = this.shot, big = c.kind === 'king' ? 0.25 : 1;
    if (c.shield) { dmg *= 0.6; if (c.hp - dmg < c.full / 2) { c.shield = false; say('shield', { cat: c }); } }
    c.hp -= dmg; if (wet) { c.hits++; c.flash = 1; if (s.slow) { c.slow = s.slow[1]; c.slowBy = 1 - (1 - s.slow[0]) * (big < 1 ? 0.4 : 1); } if (s.stop) c.stop = Math.max(c.stop, s.stop * big); if (s.burn) c.burn = 2; if (s.push && c.pace) c.d = Math.min(23, c.d + s.push); }
    if (c.hp > 0) return; c.dead = 0; this.owe += c.called ? 0 : c.prize; say('beaten', { cat: c });
    // Without their king the others give up.
    if (c.kind === 'king') { this.due = []; for (const o of this.alive) { o.dead = 0; say('beaten', { cat: o }); } }
  }

  move(c, p, dt, say) {
    c.age += dt; c.flash = Math.max(0, (c.flash ?? 0) - dt * 5); c.slow = Math.max(0, c.slow - dt); if (!c.slow) c.slowBy = 1; if (c.burn > 0) { c.burn -= dt; this.hurt(c, (this.shot.burn ?? 0) * dt, say, false); if (c.dead !== undefined) return; }
    if (c.stop > 0) { c.stop -= dt; return; } const t = dt * c.slowBy; c.act = Math.max(0, c.act - dt);
    if (this.stage !== 'fight') return;
    if (c.pace) {
      // Close to the mouse they turn towards it. Whoever misses goes back to try again.
      const quick = 0.88 + 0.42 * this.hard; if (c.back) { c.d += 9 * dt; if (c.d >= c.back) c.back = 0; return; }
      c.d -= c.pace * quick * t; if (c.d < 8 && c.d > 1.6) c.side += clamp(p.side - c.side, -1.7 * t, 1.7 * t);
      if (c.d < 1.15) { if (Math.abs(c.side - p.side) < 1.25) { if (p.up > 0.9) say('over', { cat: c }); else this.ouch('scratch', say, { cat: c }); } c.act = 0.5; c.back = c.kind === 'knight' ? 13 : 21; }
    } else if (c.kind === 'thrower') {
      if ((c.timer -= t) < 0) { c.timer = this.between(3, 3.8) - 1.2 * this.hard; c.act = 0.5; this.throw(c, p.lane, say); }
    } else {
      c.d = Math.max(THRONE, 23 - c.age * 5); if ((c.timer -= t) > 0) return; const r = this.rand(), weak = c.hp < c.full * 0.5; c.turn++; c.act = 1;
      if (c.turn % 3 === 0 && this.alive.length < 3) { c.timer = 2.6; say('call'); for (const lane of this.rand() < 0.5 ? [-1, 1] : [0, this.pick([-1, 1])]) this.add({ kind: 'guard', lane, called: true }); }
      else if (r < 0.62) { const free = [-1, 0, 1].filter((l) => l !== p.lane), lanes = [p.lane]; if (weak || this.hard > 0.4) lanes.push(this.pick(free)); this.slams.push({ id: this.id++, lanes, t: 0, wait: 1.6 - 0.6 * this.hard }); c.timer = 3.3 - 0.9 * this.hard; say('warn', { lanes }); }
      else { c.timer = 3.3 - 0.9 * this.hard; this.throw(c, p.lane, say); if (weak) this.throw(c, this.pick([-1, 0, 1].filter((l) => l !== p.lane)), say); }
    }
  }
  throw(c, lane, say) { this.yarn.push({ id: this.id++, lane, from: [c.d - 0.6, c.up + c.tall, c.side], t: 0, at: [c.d, c.up + 1, c.side], big: c.kind === 'king' }); say('throw'); }

  // Yarn balls fly into a lane and roll down it. A slam hits whole lanes after a warning.
  dodge(p, dt, say) {
    for (const y of this.yarn) {
      y.t += dt; const air = 1 - 0.25 * this.hard, u = Math.min(1, y.t / air), v = 7.5 + 4 * this.hard, z = y.lane * LANE; if (u < 1) { y.at = [y.from[0] + (8.5 - y.from[0]) * u, y.from[1] + (0.6 - y.from[1]) * u + 4 * u * (1 - u) * 1.4, y.from[2] + (z - y.from[2]) * u]; continue; }
      const was = y.at[0]; y.at = [8.5 - v * (y.t - air), 0.6 + Math.abs(Math.sin(y.t * 7)) * 0.35, z]; if (was > 0.8 && y.at[0] <= 0.8 && Math.abs(z - p.side) < 1.2) { if (p.up > 0.6) say('over', { yarn: y }); else { y.gone = true; this.ouch('yarn', say, {}); } } if (y.at[0] < -7) y.gone = true;
    }
    this.yarn = this.yarn.filter((y) => !y.gone);
    for (const s of this.slams) { s.t += dt; if (!s.hit && s.t >= s.wait) { s.hit = true; say('slam', { lanes: s.lanes }); if (s.lanes.some((l) => Math.abs(l * LANE - p.side) < 1.15)) this.ouch('slam', say, {}); } }
    this.slams = this.slams.filter((s) => s.t < s.wait + 0.75);
  }
  ouch(why, say, more) { if (this.safe > 0 || this.stage !== 'fight') return; this.hearts--; this.safe = 1.6; this.why = why; say('hurt', { why, ...more }); }
}
