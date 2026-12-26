// Pooled dust, sparkles, crumbs, water drops and rain rings.
import * as THREE from 'three';
import { dot } from './textures.js';

const rand = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(scene) {
    this.crumbs = [1, 0.62, 0.1]; this.z = 0;   // z: how far to the side the mouse is, on a mountain road
    const map = dot();
    this.pools = { soft: this.pool(scene, 260, THREE.NormalBlending, map), glow: this.pool(scene, 260, THREE.AdditiveBlending, map) };
    const N = this.R = 70;
    this.rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.75, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), N);
    this.rings.frustumCulled = false; this.ring = Array.from({ length: N }, () => ({ life: 0 })); this.ri = 0; this.m4 = new THREE.Matrix4(); this.col = new THREE.Color();
    this.m4.makeScale(0, 0, 0); for (let i = 0; i < N; i++) { this.rings.setMatrixAt(i, this.m4); this.rings.setColorAt(i, this.col.set(0)); }
    scene.add(this.rings); this.scaleU = [this.pools.soft.u, this.pools.glow.u];
  }
  pool(scene, N, blending, map) {
    const g = new THREE.BufferGeometry(), A = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    const pos = A('position', 3), col = A('tint', 4), size = A('size', 1), u = { map: { value: map }, px: { value: 1 } };
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: u,
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float px; varying vec4 c; void main(){ c = tint; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * px / -mv.z; c.a *= smoothstep(2., 6.5, -mv.z); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 c; void main(){ gl_FragColor = vec4(c.rgb, c.a * texture2D(map, gl_PointCoord).a); }' }));
    pts.frustumCulled = false; pts.renderOrder = 40; scene.add(pts);
    return { N, pos, col, size, u, i: 0, p: Array.from({ length: N }, () => ({ life: 0 })) };
  }
  add(kind, o) { const k = this.pools[kind], p = k.p[k.i]; k.i = (k.i + 1) % k.N; Object.assign(p, { vx: 0, vy: 0, vz: 0, g: 0, drag: 0, grow: 0, a: 1, z: 0 }, o); p.z += this.z; p.max = p.life; }

  dust(x, y, power, wet, tint) {
    const n = Math.round(6 + power * 14);
    for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; this.add('soft', { x: x + rand(-0.3, 0.3), y: y + 0.08, z: rand(-0.5, 0.9), vx: s * rand(0.8, 4) * (0.5 + power), vy: rand(0.3, 1.9) * (0.5 + power), vz: rand(-0.6, 1), drag: 3.4, grow: 1.6, size: rand(0.28, 0.6), life: rand(0.35, 0.75), c: tint, a: 0.6 }); }
    if (wet > 0.3) for (let i = 0; i < 18; i++) this.drop(x + rand(-0.4, 0.4), y + 0.05, 1.8);
    for (let i = 0; i < 5 * power; i++) this.crumb(x, y + 0.15, 1);
  }
  crumb(x, y, k) { this.add('soft', { x, y, z: rand(0, 0.8), vx: rand(-3, 3) * k, vy: rand(2, 5.5) * k, vz: rand(0, 2), g: 16, size: rand(0.1, 0.2), life: rand(0.4, 0.8), c: this.crumbs, a: 1 }); }
  collect(x, y) {
    for (let i = 0; i < 15; i++) { const a = i / 15 * 6.28 + rand(-0.2, 0.2), v = rand(1.6, 4.2); this.add('glow', { x, y, z: 0.4, vx: Math.cos(a) * v + 3, vy: Math.sin(a) * v, vz: rand(0, 1.5), drag: 3, size: rand(0.16, 0.42), life: rand(0.35, 0.75), c: [1.6, 1.05, 0.35], a: 1 }); }
    this.add('glow', { x, y, z: 0.5, vx: 3, size: 1.3, grow: 1.2, life: 0.2, c: [0.8, 0.5, 0.15], a: 0.45 });
  }
  power(x, y, good) {
    const c = good ? [0.4, 1.7, 1.3] : [1.3, 0.45, 1.9];
    for (let i = 0; i < 34; i++) { const a = i / 34 * 6.28, v = rand(3, 8); this.add('glow', { x, y, z: 0.5, vx: Math.cos(a) * v + 4, vy: Math.sin(a) * v, vz: rand(0, 2), drag: 3, size: rand(0.2, 0.5), life: rand(0.45, 0.9), c, a: 1 }); }
    this.add('glow', { x, y, z: 0.5, vx: 4, size: 2.4, grow: 1.4, life: 0.28, c, a: 0.5 });
  }
  burst(x, y) { for (let i = 0; i < 26; i++) this.crumb(x, y, 1.5); this.dust(x, y, 1, 0, [1, 0.93, 0.8]); }
  drop(x, y, k = 1) { this.add('soft', { x, y, z: rand(-1.4, 1.5), vx: rand(-1.3, 1.3) * k, vy: rand(1.2, 2.8) * k, g: 14, size: rand(0.07, 0.14), life: rand(0.2, 0.34), c: [0.8, 0.9, 1], a: 0.85 }); }
  spray(x, y) { this.add('soft', { x, y, z: rand(-0.4, 0.8), vx: rand(-3.4, -0.8), vy: rand(1, 3), g: 12, size: rand(0.08, 0.17), life: rand(0.25, 0.4), c: [0.82, 0.91, 1], a: 0.8 }); }
  splash(x, y) {
    const z = rand(-1.5, 1.6); Object.assign(this.ring[this.ri], { x, y: y + 0.02, z, life: 0.45 }); this.ri = (this.ri + 1) % this.R;
    for (let i = 0; i < 3; i++) this.add('soft', { x, y: y + 0.04, z, vx: rand(-0.9, 0.9), vy: rand(1.3, 2.6), g: 14, size: rand(0.06, 0.12), life: rand(0.18, 0.3), c: [0.8, 0.9, 1], a: 0.8 });
  }
  update(dt, px) {
    for (const k of Object.values(this.pools)) {
      k.u.px.value = px;
      for (let i = 0; i < k.N; i++) {
        const p = k.p[i]; if (p.life <= 0) { if (k.size.array[i]) k.size.array[i] = 0; continue; }
        p.life -= dt; p.vy -= p.g * dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const f = Math.max(0, p.life / p.max); k.pos.setXYZ(i, p.x, p.y, p.z); k.col.setXYZW(i, ...p.c, p.a * f); k.size.array[i] = p.life > 0 ? p.size * (1 + p.grow * (1 - f)) : 0;
      }
      k.pos.needsUpdate = k.col.needsUpdate = k.size.needsUpdate = true;
    }
    this.ring.forEach((r, i) => {
      if (r.life <= 0 && !r.on) return; r.life -= dt; r.on = r.life > 0; const f = Math.max(0, r.life / 0.45), s = r.on ? 0.04 + (1 - f) * 0.24 : 0;
      this.m4.makeScale(s, 1, s).setPosition(r.x, r.y, r.z); this.rings.setMatrixAt(i, this.m4); this.rings.setColorAt(i, this.col.setRGB(0.5 * f, 0.58 * f, 0.66 * f));
    });
    this.rings.instanceMatrix.needsUpdate = this.rings.instanceColor.needsUpdate = true;
  }
}
