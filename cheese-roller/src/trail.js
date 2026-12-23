// The smell of each cheese: floating scent ribbons and little pictures tumbling out behind the wheel.
import * as THREE from 'three';
import { R, lerp } from './logic.js';

const CELLS = ['puff', 'dot', 'nut', 'candy', 'mushroom', 'leaf', 'berry', 'snow', 'star', 'sock', 'fly', 'drop', 'curl'];
const rand = (a, b) => a + Math.random() * (b - a);

function sheet() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S * 4; const g = c.getContext('2d');
  const blob = (x, y, rx, ry, col, a = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
  const soft = (r, hard) => { const k = g.createRadialGradient(0, 0, 0, 0, 0, r); k.addColorStop(0, '#fff'); k.addColorStop(hard, 'rgba(255,255,255,.55)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(-64, -64, 128, 128); };
  const path = (d, fill, stroke, w) => { const p = new Path2D(d); if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } if (fill) { g.fillStyle = fill; g.fill(p); } };
  const draw = {
    puff: () => soft(60, 0.5), dot: () => soft(56, 0.3),
    nut: () => { path('M0 -44 C30 -30 38 4 26 26 C14 46 -14 46 -26 26 C-38 4 -30 -30 0 -44 Z', '#a8622a', '#6e3a14', 8); path('M-27 18 C-12 28 12 28 27 18 C18 46 -18 46 -27 18 Z', '#e3bd86'); blob(-10, -10, 6, 14, 'rgba(255,225,180,.6)', 0.4); },
    candy: () => { path('M-30 0 L-54 -20 L-54 20 Z M30 0 L54 -20 L54 20 Z', '#ffe0a3', '#a85a12', 6); path('M-30 -26 H30 V26 H-30 Z', '#e08a24', '#a85a12', 7); blob(-10, -10, 13, 6, 'rgba(255,240,200,.75)', -0.3); },
    mushroom: () => { path('M-13 4 C-10 24 -18 40 -14 46 H14 C18 40 10 24 13 4 Z', '#fbeeda', '#8d5f3c', 6); path('M-48 8 C-46 -56 46 -56 48 8 C30 18 -30 18 -48 8 Z', '#c98a55', '#8d5f3c', 7); blob(-17, -18, 9, 7, '#f6dcb8'); blob(13, -24, 7, 6, '#f6dcb8'); blob(24, -4, 6, 5, '#f6dcb8'); },
    leaf: () => { path('M-48 30 C-42 -30 10 -50 50 -40 C48 10 10 44 -48 30 Z', '#58a83d', '#2f6e2a', 6); path('M-46 28 C-10 14 16 -8 42 -34 M-14 14 L-12 -14 M10 -4 L12 -28 M-10 12 L14 18', null, '#a9dd80', 5); },
    berry: () => { blob(0, 4, 42, 40, '#7d0c22'); blob(0, 4, 36, 34, '#d2203f'); blob(-13, -10, 11, 8, 'rgba(255,205,212,.9)', -0.5); path('M-12 -34 L0 -26 L12 -34 L8 -44 H-8 Z', '#5a7a2c'); },
    snow: () => { g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -52); g.moveTo(-15, -46); g.lineTo(0, -32); g.lineTo(15, -46); g.stroke(); g.restore(); } },
    star: () => { soft(34, 0.25); path('M0 -58 C5 -12 12 -5 58 0 C12 5 5 12 0 58 C-5 12 -12 5 -58 0 C-12 -5 -5 -12 0 -58 Z', '#fff'); },
    sock: () => { path('M-14 -50 H20 V8 C20 18 30 20 42 28 C56 40 44 52 24 50 C2 48 -14 38 -14 18 Z', '#f3efe2', '#6f7a4a', 7); path('M-14 -48 H20 V-34 H-14 Z', '#e0584e'); path('M36 24 C56 34 50 52 28 50 C24 40 28 30 36 24 Z', '#e0584e'); path('M-34 -34 C-26 -24 -42 -16 -34 -4 M-46 -14 C-38 -4 -54 4 -46 16', null, '#9cc22c', 6); },
    fly: () => { blob(-18, -16, 26, 12, 'rgba(225,240,255,.85)', 0.6); blob(18, -16, 26, 12, 'rgba(225,240,255,.85)', -0.6); blob(0, 6, 17, 25, '#26262e'); blob(-8, -16, 8, 8, '#b23030'); blob(8, -16, 8, 8, '#b23030'); },
    drop: () => { path('M0 -46 C10 -20 32 0 32 18 C32 56 -32 56 -32 18 C-32 0 -10 -20 0 -46 Z', '#ffffff', '#c9d8e4', 6); blob(-10, 16, 6, 12, 'rgba(190,215,235,.8)'); },
    curl: () => path('M-44 40 C-10 44 -6 14 -26 6 C-48 -4 -30 -40 2 -34 C36 -26 26 14 4 6 C-8 0 0 -14 10 -10', null, '#fff', 13),
  };
  CELLS.forEach((n, i) => { g.save(); g.translate((i % 4 + 0.5) * S, (Math.floor(i / 4) + 0.5) * S); g.beginPath(); g.rect(-62, -62, 124, 124); g.clip(); draw[n](); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.premultiplyAlpha = false; return t;
}

// Paint and light share one blend: alpha hides what is behind only as much as "glow" allows.
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const N = 300, SEG = 56, BANDS = 3, SPAN = 1.2;

export class Trail {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), A = (geo, n, count, k) => { const a = new THREE.BufferAttribute(new Float32Array(count * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
    this.pos = A(g, 'position', N, 3); this.tint = A(g, 'tint', N, 4); this.info = A(g, 'info', N, 4); this.u = { map: { value: sheet() }, px: { value: 1 }, dim: { value: new THREE.Color(1, 1, 1) } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...BLEND, uniforms: this.u,
      vertexShader: 'attribute vec4 tint, info; uniform float px; varying vec4 c; varying vec3 k; void main(){ c = tint; k = info.yzw; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = info.x * px / -mv.z; }',
      fragmentShader: `uniform sampler2D map; uniform vec3 dim; varying vec4 c; varying vec3 k; void main(){ vec2 p = gl_PointCoord - .5; float s = sin(k.y), o = cos(k.y); p = vec2(p.x * o - p.y * s, p.x * s + p.y * o) * 1.25; if (max(abs(p.x), abs(p.y)) > .49) discard;
        vec4 t = texture2D(map, (vec2(mod(k.x, 4.), floor(k.x / 4.)) + p + .5) / 4.); float a = t.a * c.a; gl_FragColor = vec4(t.rgb * c.rgb * mix(dim, vec3(1.), k.z) * a, a * (1. - k.z)); }` }));
    this.points.frustumCulled = false; this.points.renderOrder = 42; scene.add(this.points);
    this.p = Array.from({ length: N }, () => ({ life: 0 })); this.next = 0;

    const b = new THREE.BufferGeometry(), count = BANDS * (SEG + 1) * 2, idx = []; this.rp = A(b, 'position', count, 3); this.rc = A(b, 'tint', count, 4); this.re = A(b, 'edge', count, 2);
    for (let r = 0; r < BANDS; r++) for (let i = 0; i < SEG; i++) { const o = (r * (SEG + 1) + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    b.setIndex(idx);
    this.ribbon = new THREE.Mesh(b, new THREE.ShaderMaterial({ ...BLEND, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec4 tint; attribute vec2 edge; varying vec4 c; varying vec2 e; void main(){ c = tint; e = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 dim; varying vec4 c; varying vec2 e; void main(){ float d = abs(e.x), a = c.a * smoothstep(1., .55, d); vec3 col = c.rgb * mix(dim, vec3(1.), e.y) * (1. + .35 * smoothstep(.6, 0., abs(e.x - .3))); gl_FragColor = vec4(col * a, a * (1. - e.y)); }' }));
    this.ribbon.frustumCulled = false; this.ribbon.renderOrder = 41; scene.add(this.ribbon);
    this.path = []; this.t = 0; this.power = 0;
  }

  setSkin(skin) { this.spec = skin.trail; this.due = skin.trail.bits.map(() => 0); }
  clear() { this.path.length = 0; this.power = 0; for (const p of this.p) p.life = 0; }
  shift(dx) { for (const q of this.path) q.x += dx; for (const p of this.p) p.x += dx; }

  // on: 0 to 1, how strongly the cheese smells right now.
  update(dt, x, y, speed, on, px, light) {
    this.t += dt; const t = this.t; this.u.px.value = px; this.u.dim.value.copy(light); this.power += (on - this.power) * (1 - Math.exp(-dt * 7));
    this.path.unshift({ x, y, t }); while (this.path.length > 2 && t - this.path.at(-1).t > SPAN + 0.1) this.path.pop();
    const { bits, ribbons } = this.spec, moving = Math.min(1, speed / 3);

    bits.forEach((b, i) => {
      this.due[i] += dt * b.rate * on * (moving > 0.5 ? 0.75 + speed / 14 : 0.3);
      for (; this.due[i] > 1; this.due[i]--) {
        const a = rand(2.3, 4.3), r = R * rand(0.55, 1); const p = this.p[this.next]; this.next = (this.next + 1) % N;
        Object.assign(p, { b, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r + 0.15, z: rand(-0.6, 0.75), vx: speed * rand(0.12, 0.4), vy: (b.up ?? 1) * rand(0.5, 1.15), g: b.g ?? 0, life: (b.life ?? 1.15) * rand(0.8, 1.25), size: b.size * rand(0.8, 1.2), rot: rand(-0.6, 0.6), spin: rand(-1, 1) * (b.spin ?? (b.g ? 5 : 0.6)), k: rand(0, 6) }); p.max = p.life;
      }
    });
    for (let i = 0; i < N; i++) {
      const p = this.p[i]; if (p.life <= 0) { this.info.array[i * 4] = 0; continue; }
      const b = p.b, c = b.c ?? [1, 1, 1]; p.life -= dt; p.vy -= p.g * dt; p.vx *= Math.exp(-dt * 1.5); p.rot += p.spin * dt;
      p.x += (p.vx + (b.wiggle ? Math.sin(t * 7 + p.k) * b.wiggle * 0.3 : 0)) * dt; p.y += (p.vy + (b.wiggle ? Math.cos(t * 9 + p.k * 2) * b.wiggle * 0.35 : 0)) * dt;
      const f = Math.max(0, p.life / p.max), pop = Math.min(1, (1 - f) * 9 + 0.15);
      this.pos.setXYZ(i, p.x, p.y, p.z); this.tint.setXYZW(i, c[0], c[1], c[2], (b.a ?? 1) * Math.min(1, f * 2.6)); this.info.setXYZW(i, p.life > 0 ? p.size * pop * (1 + (b.grow ?? 0) * (1 - f)) * 1.25 : 0, CELLS.indexOf(b.cell), p.rot, b.glow ?? 0);
    }
    for (const a of [this.pos, this.tint, this.info]) a.needsUpdate = true;

    this.ribbon.visible = moving > 0.3 && this.power > 0.02 && this.path.length > 3; if (!this.ribbon.visible) return;
    let k = 0;
    for (let r = 0; r < BANDS; r++) {
      const q = ribbons[r]; let j = 0;
      for (let i = 0; i <= SEG; i++, k += 2) {
        if (!q) { this.rc.setW(k, 0); this.rc.setW(k + 1, 0); this.rp.setXYZ(k, x, y, 0); this.rp.setXYZ(k + 1, x, y, 0); continue; }
        const f = i / SEG, want = t - f * SPAN; while (j < this.path.length - 2 && this.path[j + 1].t > want) j++;
        const a = this.path[j], b = this.path[j + 1], m = Math.min(1, Math.max(0, (a.t - want) / Math.max(1e-4, a.t - b.t))), ph = r * 2.2, wave = (g) => Math.sin(g * 8.5 - t * 5 + ph);
        const cx = lerp(a.x, b.x, m) - 0.35, off = q.amp * (0.35 + f * 1.1), cy = lerp(a.y, b.y, m) + (r - (ribbons.length - 1) / 2) * 0.42 + wave(f) * off + f * 0.35;
        const w = q.w * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.95)) * 1.25, al = q.a * this.power * (1 - f) ** 0.8 * Math.min(1, f * 7 + 0.1), z = -0.15 + Math.cos(f * 8.5 - t * 5 + ph) * 0.5;
        const slope = Math.cos(f * 8.5 - t * 5 + ph) * off * 8.5 / Math.max(1.5, speed * SPAN), n = 1 / Math.hypot(1, slope);
        this.rp.setXYZ(k, cx + slope * n * w, cy + n * w, z); this.rp.setXYZ(k + 1, cx - slope * n * w, cy - n * w, z);
        for (const s of [0, 1]) { this.rc.setXYZW(k + s, q.c[0], q.c[1], q.c[2], al); this.re.setXY(k + s, s ? -1 : 1, q.glow); }
      }
    }
    for (const a of [this.rp, this.rc, this.re]) a.needsUpdate = true;
  }
}
