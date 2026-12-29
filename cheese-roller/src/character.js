// The mouse and its cheese wheel, built from simple rounded shapes.
import * as THREE from 'three';
import { R, clamp } from './logic.js';
import { plainWheel } from './skins.js';
import { buildSweater } from './sweaters.js';
import { egg, melt, sculpt, smooth, taper } from './shapes.js';

function wheelHoles() {
  return [[0.34, 0.3, 0.17], [-0.3, 0.42, 0.12], [-0.44, -0.08, 0.16], [0.1, -0.44, 0.15], [0.5, -0.2, 0.1], [-0.04, 0.02, 0.1], [-0.28, -0.52, 0.08], [0.02, 0.63, 0.075], [0.6, 0.12, 0.06]];
}

export function cheeseWheel(mats) {
  const g = new THREE.Group(), W = 1.15, bevel = 0.07;
  const shape = new THREE.Shape(), r = R - bevel;
  // The outline is a circle with a few small bites where holes meet the edge.
  const bites = [[0.95, 0.1], [2.75, 0.13], [4.35, 0.09], [5.5, 0.12]], N = 420;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2; let rr = r;
    for (const [ba, br] of bites) { const d = Math.abs(a - ba) * r; if (d < br) rr -= Math.sqrt(br * br - d * d) * 0.85; }
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  for (const [x, y, hr] of wheelHoles()) { const h = new THREE.Path(); h.absarc(x, y, hr + 0.035, 0, Math.PI * 2, true); shape.holes.push(h); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: W - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 7, curveSegments: 48 });
  geo.translate(0, 0, -(W - bevel * 2) / 2);
  const body = new THREE.Mesh(geo, [mats.cheese, mats.rind]); body.castShadow = body.receiveShadow = true;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, W * 0.68, 96), mats.cheeseCore);
  core.rotation.x = Math.PI / 2; core.receiveShadow = true;
  g.add(body, core);
  return g;
}

export function wedgeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0); s.lineTo(0.24, 0.2); s.quadraticCurveTo(0.33, 0, 0.24, -0.2); s.lineTo(-0.3, 0);
  for (const [x, y, r] of [[0.13, 0.05, 0.05], [0.02, -0.035, 0.036], [0.19, -0.09, 0.03]]) { const h = new THREE.Path(); h.absarc(x, y, r, 0, 7, true); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -0.08);
  return g;
}

class Tail {
  constructor(material) {
    this.N = 44; this.M = 14;
    const geo = this.geo = new THREE.BufferGeometry(), n = (this.N + 1) * this.M, idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < this.N; i++) for (let j = 0; j < this.M; j++) {
      const a = i * this.M + j, b = i * this.M + (j + 1) % this.M, c = a + this.M, d = b + this.M;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, material); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
  }
  update(t, energy, lift) {
    const pos = this.geo.attributes.position, nor = this.geo.attributes.normal;
    let x = -0.27, y = 0.27, z = 0, a = Math.PI + 0.12 - lift * 0.35, k = 0;
    const step = 1.5 / this.N;
    for (let i = 0; i <= this.N; i++) {
      const f = i / this.N, wave = Math.sin(t * (5 + energy * 4) - f * 6.5);
      const r = 0.052 * (1 - f * 0.72);
      const nx = Math.sin(a), ny = -Math.cos(a);
      for (let j = 0; j < this.M; j++, k++) {
        const q = j / this.M * Math.PI * 2, c = Math.cos(q), s = Math.sin(q);
        pos.setXYZ(k, x + nx * c * r, y + ny * c * r, z + s * r); nor.setXYZ(k, nx * c, ny * c, s);
      }
      a += 22 / this.N * (-0.03 - 0.17 * Math.sin(f * Math.PI * 1.15) + wave * 0.075 * (0.35 + f) * (0.7 + energy * 0.5));
      x += Math.cos(a) * step; y += Math.sin(a) * step;
      z += Math.sin(t * 3.1 - f * 5) * 0.035 * f * 22 / this.N;
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
}

// The mouse's own shapes: head, body and ears are each one smooth skin with soft colour edges.
const FUR = new THREE.Color('#b8adb0'), CREAM = new THREE.Color('#fff0df'), BLUSH = new THREE.Color('#ff9fa6'), EAR = new THREE.Color('#ff9fb0');
const headShape = (x, y, z) => { const skull = egg(x, y, z, [0, 0, 0], [0.42, 0.385, 0.41]), snout = egg(x, y, z, [0.255, -0.105, 0], [0.235, 0.15, 0.2]), puff = egg(x, y, Math.abs(z), [0.285, -0.14, 0.085], [0.18, 0.13, 0.14]); return melt(skull, melt(snout, puff, 0.05), 0.11); };
const bodyShape = (x, y, z) => melt(egg(x, y, z, [-0.02, 0.45, 0], [0.31, 0.37, 0.295]), egg(x, y, z, [0.02, 0.36, 0], [0.315, 0.27, 0.3]), 0.12);
let skins;
function mouseSkins() {
  if (skins) return skins;
  const head = sculpt(headShape, [0, 0, 0], (x, y, z, c) => {
    c.copy(FUR).lerp(CREAM, 1 - smooth(-0.012, 0.03, egg(x, y, z, [0.33, -0.17, 0], [0.24, 0.17, 0.29])));
    c.lerp(BLUSH, 0.8 * (1 - smooth(0.035, 0.095, Math.hypot(x - 0.33, (y + 0.085) * 1.25, Math.abs(z) - 0.262))));
  }, 144, 104);
  const body = sculpt(bodyShape, [0, 0.42, 0], (x, y, z, c) => c.copy(FUR).lerp(CREAM, 1 - smooth(-0.012, 0.03, egg(x, y, z, [0.31, 0.4, 0], [0.2, 0.27, 0.225]))));
  // Ears are shallow dishes with a pink middle.
  const ear = new THREE.SphereGeometry(1, 72, 48), p = ear.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z), front = x > 0; p.setXYZ(i, 0.08 * x - (front ? 0.05 * (1 - smooth(0.3, 0.86, r)) : 0), 0.335 * y, 0.325 * z); c.copy(FUR).lerp(EAR, front ? 1 - smooth(0.74, 0.8, r) : 0).toArray(col, i * 3); }
  ear.setAttribute('color', new THREE.BufferAttribute(col, 3)); ear.computeVertexNormals();
  const n = ear.attributes.normal; for (let j = 0; j <= 48; j++) { const a = j * 73, b = a + 72, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const k of [a, b]) n.setXYZ(k, x / l, y / l, z / l); }
  return skins = { head, body, ear };
}
// How far forward the face reaches at a given height and side.
function face(y, z) { let lo = 0, hi = 0.8; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (headShape(m, y, z) < 0) lo = m; else hi = m; } return lo; }

export class Character {
  constructor(mats) {
    this.root = new THREE.Group(); this.mats = mats; this.wheels = { swiss: cheeseWheel(mats) }; this.knits = {}; this.knit = null;
    this.wheel = new THREE.Group(); this.wheel.add(this.wheels.swiss);
    this.mouse = new THREE.Group();      // squash and stretch happen here
    this.lean = new THREE.Group();       // balance and direction
    this.root.add(this.wheel, this.mouse); this.mouse.add(this.lean);
    this.lean.rotation.order = 'YXZ';
    this.squash = 0; this.squashV = 0; this.wheelSquash = 0; this.wheelSquashV = 0;
    this.blinkT = 1.5; this.runT = 0; this.lookY = -0.72;
    this.build(mats);
  }

  build(m) {
    const ball = new THREE.SphereGeometry(1, 48, 36), add = (parent, mat, p, s, rot) => {
      const o = new THREE.Mesh(ball, mat); o.position.set(...p); o.scale.set(...(Array.isArray(s) ? s : [s, s, s]));
      if (rot) o.rotation.set(...rot); o.castShadow = o.receiveShadow = true; parent.add(o); return o;
    };
    const L = this.lean, K = mouseSkins(), skin = (parent, geo) => { const o = new THREE.Mesh(geo, m.coat); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
    this.body = new THREE.Group(); L.add(this.body);
    skin(this.body, K.body);
    this.tail = new Tail(m.pink); this.body.add(this.tail.mesh);

    // A small red scarf with a fluttering end.
    const scarf = this.scarf = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.072, 24, 80), m.scarf);
    scarf.rotation.set(Math.PI / 2, 0.16, 0); scarf.position.set(0.02, 0.715, 0); scarf.castShadow = true; this.body.add(scarf);
    this.flaps = [0.1, -0.06].map((z, i) => {
      const f = new THREE.Group(), s = add(f, m.scarf, [-0.17, 0, 0], [0.2, 0.062, 0.03]); s.receiveShadow = false;
      f.position.set(-0.2, 0.71 - i * 0.03, z + 0.08); this.body.add(f); return f;
    });

    const H = this.head = new THREE.Group(); H.position.set(0.05, 1.03, 0); L.add(H);
    skin(H, K.head);
    this.nose = add(H, m.nose, [face(-0.04, 0) + 0.012, -0.04, 0], [0.05, 0.043, 0.056]);
    // The smile follows the curve of the snout.
    for (const s of [1, -1]) { const pts = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI, y = -0.135 - Math.sin(a) * 0.045, z = s * (0.052 - Math.cos(a) * 0.052); return [face(y, z) + 0.002, y, z]; }); H.add(new THREE.Mesh(taper(pts, (f) => 0.0095 * (0.55 + 0.45 * Math.sin(f * Math.PI)), 32, 12), m.line)); }

    this.ears = [1, -1].map((s) => {
      const e = new THREE.Group(); e.position.set(-0.07, 0.27, 0.27 * s); e.rotation.set(0.46 * s, -0.2 * s, 0.08);
      skin(e, K.ear).position.y = 0.25;
      H.add(e); return e;
    });

    this.eyes = [1, -1].map((s) => {
      const e = new THREE.Group(); e.position.set(face(0.055, 0.175) - 0.012, 0.055, 0.175 * s); e.rotation.y = -0.47 * s;
      add(e, m.eye, [0, 0, 0], [0.058, 0.102, 0.084]);
      add(e, m.shine, [0.048, 0.042, 0.022], [0.016, 0.031, 0.027]).castShadow = false;
      add(e, m.shine, [0.05, -0.04, -0.026], [0.01, 0.014, 0.013]).castShadow = false;
      H.add(e); return e;
    });
    this.lids = [1, -1].map((s) => {
      const l = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.0125, 14, 40, Math.PI), m.line);
      l.position.set(face(0.055, 0.175) + 0.026, 0.03, 0.182 * s); l.rotation.set(0, Math.PI / 2 - 0.47 * s, 0); l.visible = false; H.add(l); return l;
    });

    this.whiskers = [];
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
      const up = (i - 1) * -0.1;
      const w = new THREE.Mesh(taper([[0, 0, 0], [0, up * 0.75, 0.23 * s], [-0.09, up * 1.9 - 0.02, 0.46 * s]], (f) => 0.0095 - f * 0.005, 24, 10), m.whisker);
      w.position.set(0.4, -0.09 + up * 0.35, 0.12 * s); H.add(w); this.whiskers.push(w);
    }

    const limb = new THREE.CapsuleGeometry(0.062, 0.16, 12, 28);
    this.arms = [1, -1].map((s) => {
      const a = new THREE.Group(); a.position.set(0.07, 0.61, 0.24 * s);
      const c = new THREE.Mesh(limb, m.fur); c.position.y = -0.11; c.castShadow = true; a.add(c);
      add(a, m.pink, [0, -0.24, 0], 0.064); this.body.add(a); return a;
    });
    this.feet = [1, -1].map((s) => {
      const f = new THREE.Group(); f.position.set(0, 0.06, 0.15 * s);
      add(f, m.pink, [0.05, 0, 0], [0.145, 0.058, 0.08]); add(f, m.fur, [-0.02, 0.09, 0], [0.09, 0.1, 0.085]); L.add(f); return f;
    });
  }

  setCheese(skin) {
    this.wheels[skin.id] ??= plainWheel(skin, this.mats); this.wheel.clear(); this.wheel.add(this.wheels[skin.id]);
    this.skinMats = this.wheels[skin.id].userData.mats ?? [];
  }
  setSweater(item) {
    if (this.knit) for (const o of [this.knit.body, this.knit.head, ...this.knit.arms]) o.removeFromParent();
    this.knit = item.main ? (this.knits[item.id] ??= buildSweater(item)) : null;
    this.scarf.visible = !this.knit; for (const f of this.flaps) f.visible = !this.knit;
    if (this.knit) { this.body.add(this.knit.body); this.head.add(this.knit.head); this.arms.forEach((a, i) => a.add(this.knit.arms[i])); }
  }

  // A trick: the mouse leaves the cheese for a moment and turns about its own middle.
  doTrick(kind, time = 0.52) { if (this.tumble || this.trick && kind === 'spin') return; this.trick = { kind, t: 0, time, dir: Math.random() < 0.5 ? -1 : 1 }; }
  stopTrick() { if (this.trick) this.trick.rush = 3; }
  turnTrick(dt) {
    const q = this.trick; q.t += dt * (q.rush ?? 1); const u = Math.min(1, q.t / q.time), e = u * u * (3 - 2 * u), hold = Math.min(1, Math.sin(u * Math.PI) * 1.7), full = Math.PI * 2, C = 0.85; let z = 0, y = 0, x = 0, up = Math.sin(u * Math.PI) * (q.kind === 'spin' ? 0.28 : 0.95);
    if (q.kind === 'flip') z = full * e; if (q.kind === 'front') z = -full * e; if (q.kind === 'spin') y = full * e * q.dir; if (q.kind === 'twist') { y = full * 2 * e; z = -0.35 * hold; }
    if (q.kind === 'super') { z = -1.45 * hold; up *= 0.85; } if (q.kind === 'hand') { z = Math.PI * hold; up = 0.35 * hold; y = full * e * 0.5 * 2; } if (q.kind === 'wheel') { x = full * e; z = 0.3 * hold; }
    this.mouse.rotation.set(x, y, z); const cz = Math.cos(z) * Math.cos(x); this.mouse.position.set(Math.sin(z) * C, R + C + up - cz * C, -Math.sin(x) * C);
    if (q.kind === 'super') this.arms.forEach((a, i) => { a.rotation.x = (i ? 1 : -1) * 0.5; a.rotation.z = 2.6; });
    if (u >= 1) { this.trick = null; this.mouse.rotation.set(0, 0, 0); this.mouse.position.set(0, R, 0); }
  }

  impulse(v) { this.squashV += v; this.wheelSquashV += v * 0.4; }

  reset() {
    this.squash = this.squashV = this.wheelSquash = this.wheelSquashV = 0;
    this.mouse.position.set(0, R, 0); this.mouse.rotation.set(0, 0, 0); this.wheel.position.set(0, 0, 0); this.tumble = this.trick = null;
    this.root.visible = true;
  }

  // state: { speed, vy, grounded, charge, idle, dead, night }
  update(dt, t, s) {
    const spring = (x, v, k, d) => { v += (-k * x - d * v) * dt; return [x + v * dt, v]; };
    [this.squash, this.squashV] = spring(this.squash, this.squashV, 210, 13);
    [this.wheelSquash, this.wheelSquashV] = spring(this.wheelSquash, this.wheelSquashV, 300, 16);
    const air = s.grounded ? 0 : clamp(Math.abs(s.vy) * 0.012, 0, 0.16);
    const sq = clamp(this.squash + air - s.charge * 0.27, -0.42, 0.4), ws = clamp(this.wheelSquash * 0.6, -0.12, 0.1);
    this.mouse.scale.set(1 - sq * 0.55, 1 + sq, 1 - sq * 0.55);
    this.root.scale.set(1 - ws * 0.6, 1 + ws, 1);
    this.mouse.position.x += (0 - this.mouse.position.x) * Math.min(1, dt * 10);

    if (!s.dead) this.runT += dt * (s.idle ? 3.2 : s.speed * 2.35) * (s.grounded ? 1 : 0.35);
    const ph = this.runT, run = s.idle ? 0.28 : 1, bob = Math.abs(Math.sin(ph)) * 0.05 * run;
    this.lean.position.y = s.grounded ? bob : 0;
    const wobble = Math.sin(t * 2.1) * 0.05 + Math.sin(t * 3.7) * 0.03;
    const tilt = s.grounded ? -0.06 * run + wobble - s.charge * 0.1 : clamp(s.vy * 0.016, -0.24, 0.24);
    this.lean.rotation.z += (tilt - this.lean.rotation.z) * Math.min(1, dt * 12);
    this.lean.rotation.y += (this.lookY - this.lean.rotation.y) * Math.min(1, dt * 5);
    this.feet.forEach((f, i) => {
      const a = ph + i * Math.PI, g = s.grounded ? 1 : 0;
      const tx = g ? Math.cos(a) * 0.2 * run : 0.1 - i * 0.26, ty = g ? Math.max(0, Math.sin(a)) * 0.15 * run : 0.07;
      f.position.x += (tx - f.position.x) * Math.min(1, dt * 30); f.position.y += (0.045 + ty - 0.12 * f.position.x ** 2 - f.position.y) * Math.min(1, dt * 30);
      f.rotation.z = g ? -Math.cos(a) * 0.35 * run : -0.45;
    });
    this.arms.forEach((a, i) => {
      const side = i ? -1 : 1, swing = Math.sin(ph + i * Math.PI) * 0.75 * run;
      const out = s.grounded ? 0.42 + Math.sin(t * 2.6 + i * 2) * 0.13 : 1.9;
      a.rotation.x += (-side * out - a.rotation.x) * Math.min(1, dt * 11);
      a.rotation.z += ((s.grounded ? swing + 0.3 - s.charge * 0.9 : 0.5) - a.rotation.z) * Math.min(1, dt * 14);
    });
    this.flaps.forEach((f, i) => { f.rotation.z = -0.15 - i * 0.22 + Math.sin(t * 9 + i * 1.7) * (s.idle ? 0.1 : 0.24) + clamp(-s.vy * 0.03, -0.6, 0.6); f.rotation.y = Math.sin(t * 7 + i) * 0.2; });
    this.ears.forEach((e, i) => { e.rotation.z = 0.08 + Math.sin(t * 2.3 + i) * 0.03 + clamp(s.vy * 0.016, -0.22, 0.26) + bob; });
    this.head.rotation.z = Math.sin(ph * 2) * 0.03 * run - (s.grounded ? 0 : clamp(s.vy * 0.008, -0.12, 0.12));
    this.head.rotation.x = Math.sin(t * 1.3) * 0.05;
    this.nose.scale.setScalar(0.05 * (1 + Math.max(0, Math.sin(t * 13)) * (Math.sin(t * 0.9) > 0.3 ? 0.15 : 0)));
    this.whiskers.forEach((w, i) => { w.rotation.x = Math.sin(t * 11 + i) * 0.035; });

    this.knit?.update(t);
    this.blinkT -= dt;
    if (this.blinkT < -0.13) this.blinkT = Math.random() < 0.2 ? 0.12 : 1.4 + Math.random() * 2.8;
    const shut = s.dead || this.blinkT < 0;
    this.eyes.forEach((e) => { e.visible = !shut; }); this.lids.forEach((l) => { l.visible = shut; });
    this.tail.update(t, s.idle ? 0.1 : 0.8, s.grounded ? 0 : clamp(-s.vy * 0.06, -1, 1));

    if (this.trick) this.turnTrick(dt);
    if (this.tumble) {
      const q = this.tumble; q.vy -= 26 * dt; q.wvy -= 26 * dt;
      this.mouse.position.x += q.vx * dt; this.mouse.position.y += q.vy * dt; this.mouse.position.z += q.vz * dt; this.mouse.rotation.z += q.spin * dt;
      this.wheel.position.x += q.wvx * dt; this.wheel.position.y += q.wvy * dt; this.wheel.position.z += q.vz * 0.6 * dt; this.wheel.rotation.z += 3 * dt;
    }
  }

  // Thrown off after hitting something: up, over and out toward the viewer.
  startTumble() { if (this.trick) { this.trick = null; this.mouse.rotation.set(0, 0, 0); this.mouse.position.set(0, R, 0); } this.tumble = { vx: -2.2, vy: 10, vz: 2.6, spin: 7, wvx: -3.4, wvy: 6.5 }; }
}
