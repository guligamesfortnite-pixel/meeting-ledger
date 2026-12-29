// The smell of each cheese: floating scent ribbons and little pictures tumbling out behind the wheel.
import * as THREE from 'three';
import { R, lerp } from './logic.js';

const CELLS = ['puff', 'dot', 'nut', 'candy', 'mushroom', 'leaf', 'berry', 'snow', 'star', 'sock', 'fly', 'drop', 'curl',
  'bubble', 'shell', 'pineapple', 'garlic', 'lavender', 'petal', 'chili', 'flame', 'straw', 'truffle', 'pear', 'daisy'], GRID = 5;
const rand = (a, b) => a + Math.random() * (b - a);

function sheet() {
  const S = 128, K = 1.5, c = document.createElement('canvas'); c.width = c.height = S * GRID * K; const g = c.getContext('2d'); g.scale(K, K);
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
    bubble: () => { g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.fillStyle = 'rgba(200,238,255,.35)'; g.beginPath(); g.arc(0, 0, 42, 0, 7); g.fill(); g.stroke(); blob(-15, -16, 9, 6, '#ffffff', -0.7); },
    shell: () => { path('M0 46 C-22 44 -52 10 -44 -14 C-36 -44 36 -44 44 -14 C52 10 22 44 0 46 Z', '#ffc9a8', '#c9744f', 6); path('M0 42 L-28 -26 M0 42 L-10 -34 M0 42 L10 -34 M0 42 L28 -26', null, '#e59a78', 5); },
    pineapple: () => { path('M0 -14 C-10 -30 -30 -34 -36 -48 C-20 -48 -14 -42 -9 -36 C-12 -50 -6 -58 0 -60 C6 -58 12 -50 9 -36 C14 -42 20 -48 36 -48 C30 -34 10 -30 0 -14 Z', '#4fa844', '#2f6e2a', 5); path('M0 -20 C32 -20 34 8 30 26 C24 54 -24 54 -30 26 C-34 8 -32 -20 0 -20 Z', '#ffc62e', '#b9730f', 6); path('M-26 -4 L20 40 M-6 -16 L30 18 M26 -4 L-20 40 M6 -16 L-30 18', null, '#d98f16', 4); },
    garlic: () => { path('M0 -50 C4 -26 44 -14 40 18 C36 46 -36 46 -40 18 C-44 -14 -4 -26 0 -50 Z', '#fffaf2', '#b79aa8', 6); path('M0 -30 C-20 -6 -20 20 -10 36 M0 -30 C20 -6 20 20 10 36', null, '#dcc4d0', 5); },
    lavender: () => { path('M0 56 Q6 20 0 -20', null, '#6c9a5a', 6); for (let k = 0; k < 7; k++) for (const s of [-1, 1]) blob(s * (13 - k * 1.3), 14 - k * 11, 13 - k, 8, k % 2 ? '#8a5fd0' : '#b08cf0', s * -0.6); blob(0, -58 + 4, 6, 8, '#b08cf0'); },
    petal: () => path('M0 -46 C34 -20 30 30 0 46 C-30 30 -34 -20 0 -46 Z', '#ffffff'),
    chili: () => { path('M-32 -24 C-34 10 -8 44 46 40 C20 30 8 6 2 -26 Z', '#e8281c', '#8e130d', 6); path('M-34 -26 Q-16 -40 4 -28 M-16 -34 Q-18 -50 -6 -56', null, '#3f8b34', 9); path('M-20 -10 Q-14 12 4 26', null, '#ff9a86', 5); },
    flame: () => { path('M4 -56 C12 -30 40 -16 36 18 C32 50 -32 50 -36 18 C-38 -2 -22 -10 -18 -30 C-8 -24 -4 -20 -4 -12 C6 -24 6 -42 4 -56 Z', '#ff6a1c'); path('M2 -14 C8 2 22 8 19 24 C15 42 -17 42 -19 24 C-20 10 -4 4 2 -14 Z', '#ffd24a'); },
    straw: () => path('M-48 22 L46 -24 M-34 -8 L34 30', null, '#f2cc58', 9),
    truffle: () => { path('M-38 8 C-46 -20 -18 -44 4 -38 C34 -44 50 -12 40 10 C38 38 8 46 -10 40 C-28 42 -40 26 -38 8 Z', '#47342b', '#241915', 6); for (const [x, y] of [[-18, -10], [8, -20], [22, 4], [-6, 14], [-22, 16], [12, 24]]) blob(x, y, 5, 4, '#7a5d4c'); },
    pear: () => { path('M0 -34 C16 -34 16 -10 28 6 C46 34 24 52 0 50 C-24 52 -46 34 -28 6 C-16 -10 -16 -34 0 -34 Z', '#c6d63c', '#6d7d1a', 6); path('M0 -34 Q2 -48 10 -54', null, '#7a5230', 7); blob(-12, 16, 7, 13, 'rgba(250,255,190,.8)', 0.3); path('M8 -44 Q30 -58 40 -40 Q22 -34 8 -44 Z', '#5aa83c'); },
    daisy: () => { for (let k = 0; k < 9; k++) { g.save(); g.rotate(k * 0.698); blob(0, -32, 10, 21, '#ffffff'); g.restore(); } blob(0, 0, 16, 16, '#ffc531'); },
    curl: () => path('M-44 40 C-10 44 -6 14 -26 6 C-48 -4 -30 -40 2 -34 C36 -26 26 14 4 6 C-8 0 0 -14 10 -10', null, '#fff', 13),
  };
  CELLS.forEach((n, i) => { g.save(); g.translate((i % GRID + 0.5) * S, (Math.floor(i / GRID) + 0.5) * S); g.beginPath(); g.rect(-62, -62, 124, 124); g.clip(); draw[n](); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.premultiplyAlpha = false; return t;
}

// Paint and light share one blend: alpha hides what is behind only as much as "glow" allows.
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const N = 300, SEG = 56, BANDS = 3, SPAN = 1.2;

export class Trail {
  constructor(scene) {
    const g = new THREE.BufferGeometry(), A = (geo, n, count, k) => { const a = new THREE.BufferAttribute(new Float32Array(count * k), k); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
    this.pos = A(g, 'position', N, 3); this.tint = A(g, 'tint', N, 4); this.info = A(g, 'info', N, 4); this.u = { map: { value: sheet() }, px: { value: 1 }, dim: { value: new THREE.Color(1, 1, 1) }, behind: { value: 0 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...BLEND, uniforms: this.u,
      vertexShader: 'attribute vec4 tint, info; uniform float px, behind; varying vec4 c; varying vec3 k; void main(){ c = tint; k = info.yzw; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = info.x * px / -mv.z * mix(1., .72, behind); c.a *= mix(1., .8 * smoothstep(1.8, 5.5, -mv.z), behind); }',
      fragmentShader: `uniform sampler2D map; uniform vec3 dim; varying vec4 c; varying vec3 k; void main(){ vec2 p = gl_PointCoord - .5; float s = sin(k.y), o = cos(k.y); p = vec2(p.x * o - p.y * s, p.x * s + p.y * o) * 1.25; if (max(abs(p.x), abs(p.y)) > .49) discard;
        vec4 t = texture2D(map, (vec2(mod(k.x, ${GRID}.), floor((k.x + .5) / ${GRID}.)) + p + .5) / ${GRID}.); float a = t.a * c.a; gl_FragColor = vec4(t.rgb * c.rgb * mix(dim, vec3(1.), k.z) * a, a * (1. - k.z)); }` }));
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
  // Throws a handful of the cheese's own bits about, where melted cheese lands.
  burst(x, y, z, n, wide = 1) {
    const { bits } = this.spec; for (let i = 0; i < n; i++) { const b = bits[i % bits.length], a = rand(0, 6.28), v = rand(0.8, 3.2) * wide, p = this.p[this.next]; this.next = (this.next + 1) % N;
      Object.assign(p, { b, x: x + rand(-0.2, 0.2), y: y + rand(-0.2, 0.3), z: z + Math.cos(a) * 0.3 * wide, vx: -rand(0, 2), vy: rand(0.8, 3.4), vz: Math.cos(a) * v, g: Math.max(b.g ?? 0, 1.5), life: rand(0.6, 1.1), size: b.size * rand(1, 1.5), rot: rand(-0.6, 0.6), spin: rand(-1, 1) * 5, k: rand(0, 6) }); p.max = p.life; }
  }
  cut() { this.path.length = 0; }
  clear() { this.path.length = 0; this.power = 0; for (const p of this.p) p.life = 0; }
  shift(dx) { for (const q of this.path) q.x += dx; for (const p of this.p) p.x += dx; }

  // on: 0 to 1, how strongly the cheese smells right now.
  // z and wide are used on the mountain roads: there the ribbons lie flat, because the camera looks along them.
  update(dt, x, y, speed, on, px, light, z0 = 0, wide = false, up = 0) {
    this.t += dt; const t = this.t; this.u.px.value = px; this.u.dim.value.copy(light); this.power += (on - this.power) * (1 - Math.exp(-dt * 7));
    this.path.unshift({ x, y, z: z0, t, a: wide ? Math.max(0, 1 - up * 2) : 1 }); while (this.path.length > 2 && t - this.path.at(-1).t > SPAN + 0.1) this.path.pop();
    this.u.behind.value = wide ? 1 : 0; const { bits, ribbons } = this.spec, moving = Math.min(1, speed / 3);

    bits.forEach((b, i) => {
      this.due[i] += dt * b.rate * on * (moving > 0.5 ? 0.75 + speed / 14 : 0.3);
      for (; this.due[i] > 1; this.due[i]--) {
        const a = rand(2.3, 4.3), r = R * rand(0.55, 1); const p = this.p[this.next]; this.next = (this.next + 1) % N;
        // Seen from behind, the smell stays low and to both sides, so the mouse is never hidden.
        Object.assign(p, { b, x: x + Math.cos(a) * r - (wide ? 0.7 : 0), y: wide ? y - rand(0.2, 0.75) : y + Math.sin(a) * r + 0.15, z: z0 + (wide ? (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 1.15) : rand(-0.6, 0.75)), vz: 0, vx: speed * rand(0.12, 0.4), vy: (b.up ?? 1) * rand(0.5, 1.15) * (wide ? 0.45 : 1), g: b.g ?? 0, life: (b.life ?? 1.15) * rand(0.8, 1.25), size: b.size * rand(0.8, 1.2), rot: rand(-0.6, 0.6), spin: rand(-1, 1) * (b.spin ?? (b.g ? 5 : 0.6)), k: rand(0, 6) }); p.max = p.life;
      }
    });
    for (let i = 0; i < N; i++) {
      const p = this.p[i]; if (p.life <= 0) { this.info.array[i * 4] = 0; continue; }
      const b = p.b, c = b.c ?? [1, 1, 1]; p.life -= dt; p.vy -= p.g * dt; p.vx *= Math.exp(-dt * 1.5); if (p.vz) p.z += p.vz * dt; p.rot += p.spin * dt;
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
        const w = q.w * Math.sin(Math.PI * Math.min(1, 0.12 + f * 0.95)) * 1.25, al = q.a * this.power * (1 - f) ** 0.8 * Math.min(1, f * 7 + 0.1) * lerp(a.a, b.a, m), z = -0.15 + Math.cos(f * 8.5 - t * 5 + ph) * 0.5;
        const slope = Math.cos(f * 8.5 - t * 5 + ph) * off * 8.5 / Math.max(1.5, speed * SPAN), n = 1 / Math.hypot(1, slope);
        this.rp.setXYZ(k, cx + slope * n * w, cy + n * w, z); this.rp.setXYZ(k + 1, cx - slope * n * w, cy - n * w, z);
        if (wide) { const cz = lerp(a.z, b.z, m) + (r - (ribbons.length - 1) / 2) * 0.5 + wave(f) * off, gy = lerp(a.y, b.y, m) - 0.55 + r * 0.04; this.rp.setXYZ(k, cx, gy, cz - w); this.rp.setXYZ(k + 1, cx, gy, cz + w); }
        for (const s of [0, 1]) { this.rc.setXYZW(k + s, q.c[0], q.c[1], q.c[2], al); this.re.setXY(k + s, s ? -1 : 1, q.glow); }
      }
    }
    for (const a of [this.rp, this.rc, this.re]) a.needsUpdate = true;
  }
}
