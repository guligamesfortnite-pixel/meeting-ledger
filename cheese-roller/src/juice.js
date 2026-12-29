// The party on top of the game: comic words, confetti, stars, shock rings, speed streaks, fireworks and the rainbow of a cheese fever.
// Nothing in here changes the rules, it only makes things that happen look and feel good.
import * as THREE from 'three';

const rand = (a, b) => a + Math.random() * (b - a), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const CONFETTI = 240, STARS = 80, STREAKS = 30, SEG = 44, SPAN = 0.62, RAINBOW = ['#ff4d5e', '#ff9a3c', '#ffe14a', '#5fe07a', '#4fb8ff', '#b07bff'], PARTY = ['#ff5f7a', '#ffd23f', '#4fd0ff', '#7de36a', '#c78bff', '#ff9a3c', '#fff6ea'];
const pages = new Map();
function word(text, color) {
  const key = text + color; if (pages.has(key)) return pages.get(key); const c = document.createElement('canvas'), W = c.width = 640, H = c.height = 224, g = c.getContext('2d');
  let size = 150; const font = () => { g.font = `italic 900 ${size}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`; }; font(); while (g.measureText(text).width > W - 90) { size -= 6; font(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 44; g.strokeStyle = '#4a2412'; g.strokeText(text, W / 2, H / 2 + 10); g.lineWidth = 20; g.strokeStyle = '#fff6ea'; g.strokeText(text, W / 2, H / 2);
  const f = g.createLinearGradient(0, H / 2 - size / 2, 0, H / 2 + size / 2); f.addColorStop(0, '#fff3b0'); f.addColorStop(0.45, color); f.addColorStop(1, color); g.fillStyle = f; g.fillText(text, W / 2, H / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; pages.set(key, t); return t;
}
const starShape = () => { const s = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.46 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 2 }); };

export class Juice {
  constructor(scene, dust) {
    this.dust = dust; this.root = new THREE.Group(); scene.add(this.root); this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color(); this.later = []; this.t = 0; this.fever = 0; this.wind = 0;
    this.words = Array.from({ length: 9 }, () => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, color: '#d8d8d8' })); o.visible = false; o.renderOrder = 60; this.root.add(o); return o; }); this.wi = 0;
    const ring = new THREE.RingGeometry(0.8, 1, 56); this.rings = Array.from({ length: 12 }, () => { const o = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); o.visible = false; o.renderOrder = 39; this.root.add(o); return o; }); this.ri = 0;
    const many = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; this.m4.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { o.setMatrixAt(i, this.m4); o.setColorAt(i, this.c.set('#fff')); } this.root.add(o); return o; };
    this.paper = many(new THREE.PlaneGeometry(1, 0.6), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), CONFETTI); this.bits = Array.from({ length: CONFETTI }, () => ({ life: 0 })); this.bi = 0;
    this.stars = many(starShape(), new THREE.MeshBasicMaterial({ fog: false }), STARS); this.sky = Array.from({ length: STARS }, () => ({ life: 0 })); this.si = 0;
    this.lines = many(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), STREAKS); this.gusts = Array.from({ length: STREAKS }, () => ({ u: Math.random(), a: Math.random(), b: Math.random(), l: rand(1.6, 4.5), v: rand(0.7, 1.4) }));
    // The rainbow: six stripes along the last half second of the way.
    const g = this.bowGeo = new THREE.BufferGeometry(), n = RAINBOW.length * (SEG + 1) * 2, idx = []; for (const [k, w] of [['position', 3], ['color', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * w), w).setUsage(THREE.DynamicDrawUsage));
    RAINBOW.forEach((_, r) => { for (let i = 0; i < SEG; i++) { const a = (r * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); g.setIndex(idx); this.bow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.bow.frustumCulled = false; this.bow.visible = false; this.bow.renderOrder = 30; this.root.add(this.bow); this.path = []; this.hues = RAINBOW.map((c) => new THREE.Color(c));
  }
  // A comic word that jumps out, hangs for a moment and floats away.
  say(text, x, y, z = 0, { color = '#ffb52e', size = 1, life = 0.85 } = {}) { for (const q of this.words) if (q.visible && Math.abs(q.userData.y - y) < 1.2 && Math.abs(q.userData.x - x) < 5 && Math.abs(q.userData.z - z) < 2) q.userData.y += 1.05; const o = this.words[this.wi]; this.wi = (this.wi + 1) % this.words.length; o.material.map = word(text, color); o.material.needsUpdate = true; o.userData = { life, max: life, size: size * 3.4, x, y, z, rot: rand(-0.2, 0.2) }; o.visible = true; }
  // flat: lies on the ground. Otherwise it faces the camera.
  ring(x, y, z, { color = '#ffe9a8', size = 2.4, life = 0.42, flat = false } = {}) { const o = this.rings[this.ri]; this.ri = (this.ri + 1) % this.rings.length; o.position.set(x, y, z); o.material.color.set(color); o.userData = { life, max: life, size, flat }; o.visible = true; }
  confetti(x, y, z, n, k = 1, side = 1) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1.5, 7) * k; Object.assign(this.bits[this.bi], { life: rand(1.3, 2.6), x, y, z, vx: Math.cos(a) * v + 1.5, vy: rand(4, 11) * k, vz: Math.sin(a) * v * side, r: rand(0, 6), s: rand(3, 11), w: rand(0.16, 0.3), k: rand(0, 6) }); this.paper.setColorAt(this.bi, this.c.set(PARTY[i % PARTY.length])); this.bi = (this.bi + 1) % CONFETTI; } this.paper.instanceColor.needsUpdate = true; }
  burst(x, y, z, n, { color = null, k = 1, vx = 0 } = {}) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rand(-0.2, 0.2), v = rand(3, 7) * k; Object.assign(this.sky[this.si], { life: rand(0.5, 0.95), x, y, z, vx: Math.cos(a) * v + vx, vy: Math.sin(a) * v + 1.5, vz: rand(-1.5, 2.5), r: rand(0, 6), s: rand(-9, 9), w: rand(0.12, 0.24) * Math.sqrt(k) }); this.sky[this.si].max = this.sky[this.si].life; this.stars.setColorAt(this.si, this.c.set(color ?? PARTY[i % 6]).multiplyScalar(1.35)); this.si = (this.si + 1) % STARS; } this.stars.instanceColor.needsUpdate = true; }
  firework(x, y, z, color) { this.c.set(color); const c = [this.c.r * 1.9, this.c.g * 1.9, this.c.b * 1.9], old = this.dust.z; this.dust.z = 0; for (let i = 0; i < 30; i++) { const a = i / 30 * 6.28, v = rand(5.2, 7) * (i % 2 ? 1 : 0.62); this.dust.add('glow', { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rand(-1, 1), g: 3, drag: 1.6, size: rand(0.28, 0.5), life: rand(0.7, 1.15), c, a: 1 }); } this.dust.add('glow', { x, y, z, size: 3, grow: 1.4, life: 0.25, c, a: 0.55 }); this.dust.z = old; }
  // at() is asked at the moment itself, because the mouse has rolled on by then.
  show(n, at, sound) { for (let i = 0; i < n; i++) this.later.push({ t: 0.15 + i * 0.22, run: () => { const [x, y, z] = at(i); this.firework(x, y, z, PARTY[(i * 2) % 6]); sound?.(i); } }); }
  cut() { this.path.length = 0; }
  clear() { this.path.length = 0; this.later.length = 0; }

  // o: { x, y, z, speed, gust (0 to 1), wide (seen from behind), low }
  update(dt, camera, o) {
    this.t += dt; const { m4, q, e, p, s } = this, put = (mesh, i, x, y, z, sx, sy, sz) => mesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q, s.set(sx, sy, sz)));
    for (const l of this.later) if ((l.t -= dt) <= 0) l.run(); this.later = this.later.filter((l) => l.t > 0);
    for (const w of this.words) { const u = w.userData; if (!w.visible) continue; u.life -= dt; if (u.life <= 0) { w.visible = false; continue; } const a = u.max - u.life, pop = a < 0.12 ? a / 0.12 * 1.25 : 1 + 0.25 * Math.exp(-(a - 0.12) * 16) * Math.cos((a - 0.12) * 30); w.position.set(u.x + (o.wide ? 0 : a * o.speed * 0.55), u.y + a * 1.1, u.z); w.scale.set(u.size * pop, u.size * 0.35 * pop, 1); w.material.rotation = u.rot * pop; w.material.opacity = Math.min(1, u.life * 5); }
    for (const r of this.rings) { const u = r.userData; if (!r.visible) continue; u.life -= dt; if (u.life <= 0) { r.visible = false; continue; } const f = u.life / u.max, k = u.size * (1 - f ** 2.4); if (u.flat) r.rotation.set(-Math.PI / 2, 0, 0); else r.quaternion.copy(camera.quaternion); r.scale.setScalar(Math.max(0.01, k)); r.material.opacity = f * 0.75; }
    for (let i = 0; i < CONFETTI; i++) { const b = this.bits[i]; if (b.life <= 0) { if (b.on) { b.on = false; this.paper.setMatrixAt(i, m4.makeScale(0, 0, 0)); } continue; } b.on = true; b.life -= dt; const d = Math.exp(-dt * 1.9); b.vx *= d; b.vz *= d; b.vy = Math.max(-2.6, b.vy - 13 * dt); b.x += (b.vx + Math.sin(this.t * 4 + b.k) * 0.7) * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.s * dt; const w = b.w * Math.min(1, b.life * 3); q.setFromEuler(e.set(b.r, b.k + b.r * 0.6, b.k)); put(this.paper, i, b.x, b.y, b.z, w, w, w); } this.paper.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < STARS; i++) { const b = this.sky[i]; if (b.life <= 0) { if (b.on) { b.on = false; this.stars.setMatrixAt(i, m4.makeScale(0, 0, 0)); } continue; } b.on = true; b.life -= dt; const d = Math.exp(-dt * 2.4); b.vx *= d; b.vz *= d; b.vy = b.vy * d - 5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.s * dt; const w = b.w * Math.min(1, b.life / b.max * 2.2); q.copy(camera.quaternion).multiply(this.q2 ??= new THREE.Quaternion()); q.multiply(this.q2.setFromAxisAngle(this.up ??= new THREE.Vector3(0, 0, 1), b.r)); this.q2.identity(); put(this.stars, i, b.x, b.y, b.z, w, w, w); } this.stars.instanceMatrix.needsUpdate = true;

    // Wind that streaks past, stronger the faster the cheese rolls.
    this.wind += ((calm.matches ? o.gust * 0.3 : o.gust) - this.wind) * (1 - Math.exp(-dt * 4)); this.lines.visible = this.wind > 0.02; this.lines.material.opacity = this.wind * 0.3;
    if (this.lines.visible) { q.identity(); this.gusts.forEach((g, i) => { g.u -= dt * g.v * (0.45 + o.speed * 0.05); if (g.u < 0) { g.u += 1; g.a = Math.random(); g.b = Math.random(); } const fade = Math.sin(g.u * Math.PI), l = g.l * (0.6 + this.wind);
      if (o.wide) { const side = g.a < 0.5 ? -1 : 1; put(this.lines, i, o.x - 6 + g.u * 44, o.low + 0.8 + g.b * 6, o.z + side * (3.4 + (g.a * 2 % 1) * 7), l * 1.5, 0.035 * fade, 0.035 * fade); }
      else put(this.lines, i, camera.position.x - 19 + g.u * 38, o.low - 1.5 + g.b * 9, g.a < 0.75 ? -1.6 - g.a * 5 : 2.6 + (g.a - 0.75) * 6, l, 0.045 * fade, 0.045 * fade); }); this.lines.instanceMatrix.needsUpdate = true; }

    this.path.unshift({ x: o.x, y: o.y, z: o.z, t: this.t, a: o.wide ? Math.max(0, 1 - (o.up ?? 0) * 0.7) : 1 }); while (this.path.length > 2 && this.t - this.path.at(-1).t > SPAN + 0.1) this.path.pop();
    this.glow = (this.glow ?? 0) + (this.fever - (this.glow ?? 0)) * (1 - Math.exp(-dt * 6)); this.bow.visible = this.glow > 0.02 && this.path.length > 3; if (!this.bow.visible) return;
    const P = this.bowGeo.attributes.position, C = this.bowGeo.attributes.color, H = o.wide ? 0.3 : 0.24; let j = 0;
    for (let i = 0; i <= SEG; i++) { const f = i / SEG, want = this.t - f * SPAN; while (j < this.path.length - 2 && this.path[j + 1].t > want) j++; const a = this.path[j], b = this.path[j + 1], m = clamp((a.t - want) / Math.max(1e-4, a.t - b.t), 0, 1), x = lerp(a.x, b.x, m) - 0.3, y = lerp(a.y, b.y, m), z = lerp(a.z, b.z, m), wave = Math.sin(f * 9 - this.t * 11) * 0.22 * f, w = H * (1 - f * 0.35);
      for (let r = 0; r < 6; r++) { const k = (r * (SEG + 1) + i) * 2, c = this.hues[r], al = this.glow * 0.88 * Math.min(1, f * 12) * (1 - f) ** 0.7 * lerp(a.a, b.a, m); for (const n of [0, 1]) { const off = (2.5 - r + 0.5 - n) * w; if (o.wide) P.setXYZ(k + n, x, y - 0.72, z + off + wave); else P.setXYZ(k + n, x, y + off + wave + 0.25, -0.75); C.setXYZW(k + n, c.r, c.g, c.b, al); } } }
    P.needsUpdate = C.needsUpdate = true;
  }
}
