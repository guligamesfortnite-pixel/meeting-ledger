// Racing: the live connection, the rival you see on the boardwalk, and Grandma Brie for when nobody else is online.
import { FINISH, Level, R, jump, newPlayer, step } from './logic.js';
import { RUNS } from './brie.js';
import { Character } from './character.js';
import { CHEESES } from './skins.js';
import { SWEATERS } from './sweaters.js';

export const LEAD = 3600, BRIE = { name: 'Grandma Brie', look: { cheese: 'camembert', sweater: 'fairisle' } };
const DT = 1 / 100, TICK = 6, REST = 2.6, LAG = 0.15;

export class Line {
  // hooks: one function per message from the server, plus lost().
  constructor(hello, hooks) {
    this.open = true; const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live`);
    const late = setTimeout(() => ws.close(), 25000);
    ws.onopen = () => { clearTimeout(late); this.send({ t: 'hello', ...hello }); };
    ws.onmessage = (e) => { if (!this.open) return; let m; try { m = JSON.parse(e.data); } catch { return; } hooks[m.t]?.(m); };
    ws.onclose = () => { clearTimeout(late); if (this.open) { this.open = false; hooks.lost(); } };
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.open = false; this.ws.close(); }
}

// Grandma Brie really plays: her own copy of the course, with jumps worked out beforehand.
export class Brie {
  constructor(run) { this.run = run; this.level = new Level(run.seed, false, FINISH); this.level.cheeses = []; this.level.powers = []; this.p = newPlayer(); this.p.ground = this.level.solids[0]; this.n = 0; this.j = 0; this.t = 0; this.clock = 0; this.rest = 0; this.time = null; }
  advance(seconds) {
    const { run, level: l } = this; let left = seconds - this.clock;
    while (left >= TICK * DT) {
      left -= TICK * DT; this.clock += TICK * DT;
      if (this.rest > 0) { this.rest -= TICK * DT; continue; }
      if (run.rests.includes(this.n) && this.rested !== this.n && this.p.ground) { this.rested = this.n; this.rest = REST; continue; }
      l.generate(this.p.x + 90); l.prune(this.p.x - 30); l.cheeses.length = l.powers.length = 0;
      if (run.jumps[this.j] === this.n) { jump(this.p, run.jumps[this.j + 1]); this.j += 2; }
      for (let i = 0; i < TICK; i++) { l.update(this.t); this.t += DT; l.update(this.t); step(this.p, l, DT); }
      this.n++; if (this.time === null && this.p.x >= l.finishX) this.time = this.clock;
    }
    return { x: this.p.x, y: this.p.y, r: this.p.ride?.turn ?? 0, g: this.p.ground ? 1 : 0, d: this.rest > 0 ? 1 : 0 };
  }
}
export function pickRun(last) { const list = RUNS.filter((r) => r.seed !== last); return list[Math.floor(Math.random() * list.length)]; }

// The rival's mouse, drawn a blink behind the newest news so it always moves smoothly.
export class Rival {
  constructor(scene, mats) { this.hero = new Character(mats); this.root = this.hero.root; this.root.visible = false; scene.add(this.root); this.news = []; }
  meet(look) {
    this.hero.setCheese(CHEESES.find((c) => c.id === look?.cheese) ?? CHEESES[0]); this.hero.setSweater(SWEATERS.find((s) => s.id === look?.sweater) ?? SWEATERS[0]);
    this.hero.reset(); this.news = [{ at: -1, x: 0, y: R, r: 0, g: 1, d: 0 }]; this.x = 0; this.y = R; this.down = 0; this.root.visible = true;
  }
  hear(m, now) { this.news.push({ ...m, at: now }); if (this.news.length > 40) this.news.shift(); }
  leave() { this.root.visible = false; this.news = []; }
  get ahead() { return this.news.at(-1)?.x ?? 0; }
  update(dt, now, time, near) {
    if (!this.news.length) return; const at = now - LAG, list = this.news; let i = list.length - 1; while (i > 0 && list[i].at > at) i--;
    const a = list[i], b = list[i + 1], f = b ? Math.min(1, Math.max(0, (at - a.at) / Math.max(0.001, b.at - a.at))) : 0, far = b && Math.abs(b.x - a.x) > 6, to = b && !far && a.d === b.d ? b : a;
    const x = a.x + (to.x - a.x) * f, y = a.y + (to.y - a.y) * f, vx = Math.min(16, Math.max(0, (x - this.x) / Math.max(0.001, dt))), vy = (y - this.y) / Math.max(0.001, dt); this.x = x; this.y = y;
    if (a.d && !this.down) { if (a.d === 1) this.hero.startTumble(); this.down = 1; } else if (!a.d && this.down) { this.down = 0; this.hero.reset(); this.hero.impulse(5); }
    this.root.visible = Math.abs(x - near) < 34; if (!this.root.visible) return;
    this.root.position.set(x, y, -1.05); this.root.rotation.z = a.r + (to.r - a.r) * f; if (!this.hero.tumble) this.hero.wheel.rotation.z -= vx * dt / R;
    this.hero.update(dt, time, { speed: vx, vy: a.g ? 0 : vy, grounded: !!a.g, charge: 0, idle: vx < 0.5, dead: !!a.d });
  }
}
