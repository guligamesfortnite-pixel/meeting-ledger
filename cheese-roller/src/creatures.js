// Every animal of the worlds. Each is made in beasts.js style: animal(how it is built, how it moves).
import * as THREE from 'three';
import { Beast, PI, abs, animal, ball, bead, blade, both, clamp, cos, eye, floor, horn, hypot, lerp, loft, matOf, max, min, mix, noise, over, pow, quill, row, sheet, sin, smooth, spike, tufts, wave, web, wing } from './beasts.js';


// Rows of points on a body for scutes, spines and tufts.
export const along = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1), i));
export const banded = (n, k = 0.045) => (f, a) => (cos(a) < -0.35 ? 1 + k * abs(sin(f * n * PI)) * smooth(-0.35, -0.7, cos(a)) : 1);
export const pair = (list) => (c) => (p) => (p[0] > c ? list[0](p) : list[1](p));

// ---- Dragonfire Peak: Ember, whose scales have fire between them.
const sz = new THREE.Vector3();
export const dragon = animal(() => {
  const b = new Beast(), R = '#a81420', D = '#3a0a1c', G = '#ffb648', O = '#ff5a1e', B = '#2a1622';
  b.bone('body', null, [0, 0, 0]).bone('n0', 'body', [1.1, 0.35, 0]).bone('n1', 'n0', [1.85, 0.72, 0]).bone('n2', 'n1', [2.5, 1.25, 0]).bone('head', 'n2', [3.05, 1.85, 0]).bone('jaw', 'head', [3.2, 1.72, 0]);
  row('t', 9).forEach((q, i) => b.bone(q, i ? `t${i - 1}` : 'body', [-1.3 - i * 0.78, 0.04, 0]));
  const neck = b.chain(['body', 'n0', 'n1', 'n2', 'head']), tail = b.chain(['body', ...row('t', 9)]), on = pair([neck, tail])(0);
  const trunk = loft([[3.12, 1.95, 0, 0.3, 0.27], [2.72, 1.55, 0, 0.33, 0.3], [2.3, 1.05, 0, 0.37, 0.34], [1.75, 0.6, 0, 0.5, 0.46], [1.05, 0.24, 0, 0.78, 0.7], [0.3, 0.04, 0, 0.94, 0.82], [-0.5, -0.02, 0, 0.82, 0.72], [-1.3, 0.04, 0, 0.58, 0.52], [-2.4, 0.05, 0, 0.42, 0.38], [-3.8, 0.04, 0, 0.3, 0.27], [-5.4, 0.04, 0, 0.18, 0.16], [-7, 0.04, 0, 0.08, 0.07], [-7.9, 0.04, 0, 0.02, 0.02]], { n: 160, m: 26, cells: 28, bump: banded(74, 0.07) });
  const hide = (c, { f, a, x, y, z }) => { const k = cos(a), q = noise(x * 2.2, y * 2.2, z * 2.2); mix(c, R, O, smooth(0.2, -0.6, k) * 0.6 + q * 0.12); over(c, D, smooth(0.1, 0.9, k) * 0.95 + (abs(sin(f * 52)) > 0.82 && k > -0.2 ? 0.35 : 0)); if (k < -0.5) mix(c, G, '#c8641e', abs(cos(f * 74 * PI)) ** 6 * 0.8 + smooth(-0.62, -0.5, k) * 0.6); };
  b.put('dragon', trunk, hide, on);
  // Blades down the back, tall at the shoulders, and two smaller rows beside them.
  along(46, (f) => { const g = trunk.userData.at(0.03 + f * 0.9), h = (0.3 + 0.36 * sin(PI * min(1, f * 1.7 + 0.12))) * (1 - f * 0.55); const r = Math.atan2(g.u[1], g.u[0]) - PI / 2; b.put('horn', spike, (c, { ly }) => mix(c, B, '#ff8a2e', ly * ly), on, g.on(0, 0.9), [h * 0.42, h, 0.055], [0, 0, r + 0.62]); if (f > 0.12 && f < 0.75) for (const s of both) b.put('horn', spike, (c, { ly }) => mix(c, B, '#d8481e', ly), on, g.on(s * 0.62, 0.95), [h * 0.24, h * 0.42, 0.04], [s * 0.55, 0, r + 0.75]); });
  // The tail ends in a burning blade.
  for (const [r, k] of [[0, 1], [PI / 2, 0.72]]) b.put('hotweb', sheet(12, 6, (u, v) => { const w = 0.72 * k * pow(sin(PI * min(1, u * 1.02 + 0.02)), 0.7) * (1 - u * 0.25) * (1 - 0.16 * abs(sin(u * 14))); return [-0.0 - u * 1.75, (v - 0.5) * 2 * w, 0.02 * sin(v * 9)]; }), (c, { u, v }) => mix(c, '#e8381a', '#4a0a18', abs(v - 0.5) * 1.6 + u * 0.2), on, [-6.75, 0.04, 0], 1, [r, 0, 0]);
  // The head: long snout, heavy brows, a crown of horns.
  const face = (c, { a, x, y, z }) => { const k = cos(a); mix(c, R, O, smooth(0.3, -0.6, k) * 0.7 + noise(x * 5, y * 5, z * 5) * 0.2); over(c, D, smooth(0.35, 0.95, k) * 0.85 + smooth(4.55, 4.95, x) * 0.3); };
  const skull = loft([[2.82, 1.98, 0, 0.2, 0.2], [3.02, 2.02, 0, 0.36, 0.36], [3.35, 2.06, 0, 0.42, 0.45], [3.7, 2.05, 0, 0.36, 0.38], [4.0, 1.98, 0, 0.26, 0.27], [4.35, 1.94, 0, 0.23, 0.25], [4.65, 1.94, 0, 0.245, 0.26], [4.88, 1.9, 0, 0.2, 0.21], [5.02, 1.86, 0, 0.06, 0.07]], { n: 52, m: 28, cells: 26, bump: (f, a) => (cos(a) < -0.55 ? 0.72 : 1) }); b.put('dragon', skull, face, 'head');
  b.put('dragon', loft([[3.1, 1.7, 0, 0.16, 0.34], [3.5, 1.62, 0, 0.17, 0.33], [4, 1.62, 0, 0.12, 0.22], [4.5, 1.66, 0, 0.11, 0.2], [4.8, 1.7, 0, 0.09, 0.15], [4.93, 1.72, 0, 0.02, 0.04]], { n: 30, m: 18, cells: 20 }), (c, q) => mix(c, G, R, smooth(-0.6, 0.3, cos(q.a))), 'jaw'); b.put('gloss', ball, '#5a0a14', 'jaw', [3.9, 1.73, 0], [0.75, 0.04, 0.16]); b.put('gloss', ball, '#e8485a', 'jaw', [4.05, 1.78, 0], [0.55, 0.05, 0.09]);
  for (const s of both) {
    along(9, (f) => { const x = 3.85 + f * 1.02, l = f > 0.72 ? 0.22 : 0.12 + 0.05 * sin(f * 20), w = 0.235 - f * 0.05; b.put('gloss', spike, '#fff3d6', 'head', [x, 1.83, s * w], [0.035, l, 0.035], [PI, 0, 0.1]); if (f < 0.95) b.put('gloss', spike, '#fff3d6', 'jaw', [x + 0.05, 1.7, s * (0.2 - f * 0.06)], [0.03, l * 0.8, 0.03]); });
    eye(b, 'head', [3.62, 2.17, s * 0.3], 0.135, s, { iris: '#ffd21e', slit: true, glow: true, white: '#3a0a10', lid: B });
    b.put('horn', horn([[3.35, 2.34, s * 0.2], [2.95, 2.62, s * 0.34], [2.42, 2.78, s * 0.46], [1.95, 2.72, s * 0.5], [1.62, 2.86, s * 0.46]], (f) => 0.15 * (1 - f * 0.95) * (1 + 0.13 * sin(f * 70)), { n: 50, m: 10 }), (c, { f }) => mix(c, B, '#ffcf8a', f * 1.1), 'head');
    for (const [y, z, l, q] of [[2.12, 0.42, 0.72, 0.1], [1.92, 0.42, 0.55, -0.12], [1.76, 0.36, 0.4, -0.3]]) b.put('horn', horn([[3.15, y, s * z], [3.15 - l * 0.6, y + q * 0.4, s * (z + 0.16)], [3.15 - l, y + q, s * (z + 0.16)]], 0.075), (c, { f }) => mix(c, B, '#ffb45a', f), 'head');
    b.put('hotweb', sheet(8, 5, (u, v) => { const a = lerp(-0.5, 0.65, u), l = 0.72 * (1 - 0.22 * abs(sin(u * PI * 3))) * v; return [3.12 - cos(a) * l, 1.95 + sin(a) * l, s * (0.4 + 0.22 * v)]; }), (c, { v }) => mix(c, '#4a0a18', '#ff5a1e', v), 'head');
    b.put('gloss', ball, '#1a0508', 'head', [4.86, 1.99, s * 0.13], [0.055, 0.035, 0.04]); b.put('horn', horn([[4.7, 2.12, s * 0.06], [4.66, 2.3, s * 0.08]], 0.05, { n: 6 }), B, 'head');
    b.put('horn', horn([[3.55, 1.5, s * 0.2], [3.35, 1.25, s * 0.24], [3.15, 1.18, s * 0.24]], 0.055), B, 'jaw');
  }
  // Legs folded under the body, with claws.
  for (const s of both) for (const [name, x, y, k] of [['g', -0.95, -0.28, 1], ['a', 1.0, -0.12, 0.74]]) {
    const q = name + s, z = s * 0.5; b.bone(q, 'body', [x, y, z]).bone(q + 'f', q, [x - 0.85 * k, y - 0.62 * k, z * 1.25]);
    const w = b.chain([q, q + 'f']), paint = (c, { x: X, y: Y, a }) => { mix(c, R, D, 0.25 + noise(X * 4, Y * 4) * 0.7); over(c, O, smooth(0.2, -0.9, cos(a)) * 0.4); };
    b.put('dragon', loft([[x + 0.3 * k, y + 0.22, z * 0.8, 0.3 * k, 0.16 * k], [x, y - 0.02, z * 1.1, 0.46 * k, 0.27 * k], [x - 0.45 * k, y - 0.36 * k, z * 1.25, 0.31 * k, 0.21 * k], [x - 0.85 * k, y - 0.62 * k, z * 1.28, 0.16 * k, 0.14 * k]], { n: 20, m: 16, cells: 16 }), paint, w);
    b.put('dragon', loft([[x - 0.82 * k, y - 0.56 * k, z * 1.28, 0.17 * k, 0.15 * k], [x - 1.15 * k, y - 0.86 * k, z * 1.28, 0.13 * k, 0.12 * k], [x - 1.5 * k, y - 1.02 * k, z * 1.28, 0.1 * k, 0.12 * k], [x - 1.72 * k, y - 1.12 * k, z * 1.28, 0.1 * k, 0.15 * k]], { n: 18, m: 12, cells: 12 }), paint, q + 'f');
    for (const o of [-0.13, 0, 0.13]) { const zz = z * 1.28 + o * k; b.put('dragon', horn([[x - 1.62 * k, y - 1.08 * k, zz], [x - 1.86 * k, y - 1.28 * k, zz * 1.02 + o * 0.5], [x - 2.0 * k, y - 1.42 * k, zz * 1.02 + o * 0.6]], (f) => 0.075 * k * (1 - f * 0.3), { cells: 10 }), R, q + 'f'); b.put('horn', horn([[x - 1.98 * k, y - 1.4 * k, zz * 1.02 + o * 0.6], [x - 2.14 * k, y - 1.5 * k, zz * 1.02 + o * 0.6], [x - 2.18 * k, y - 1.68 * k, zz * 1.02 + o * 0.6]], 0.06 * k), B, q + 'f'); }
  }
  const J = { S: [0.85, 0.52, 0.48], E: [0.15, 0.82, 1.95], W: [1.15, 0.95, 3.55], tips: [[0.25, 0.8, 7.5], [-1.75, 0.7, 6.7], [-2.95, 0.6, 5.1], [-3.0, 0.5, 3.2]], T: [-1.75, 0.22, 0.45] };
  for (const s of both) { b.bone('w' + s, 'body', [0.6, 0.5, s * 0.5]).bone('e' + s, 'w' + s, [0.15, 0.8, s * 1.95]).bone('h' + s, 'e' + s, [1, 0.9, s * 3.55]).bone('p' + s, 'h' + s, [0, 0.8, s * 5.4]);
    web(b, 'hotweb', J, s, b.chain(['body', 'w' + s, 'e' + s, 'h' + s, 'p' + s], (p) => abs(p[2])), { skinPaint: (c, { x, z, v }) => { mix(c, '#ff7a26', '#8a1024', smooth(0.05, 0.95, v)); over(c, '#ffc04a', smooth(2.4, 0.4, abs(z)) * 0.3); over(c, '#3a0818', smooth(0.9, 1, v) * 0.6 + noise(x * 1.5, z * 1.5) * 0.25); }, bone: (c, { z }) => mix(c, D, '#7a1220', noise(z * 5)), boneMat: 'dragon', r: 0.115, claw: 1.1 }); }
  return b;
}, (b, L, obj) => {
  // Fire: bright tongues inside a soft glow.
  const n = 90, glow = 34, M = new THREE.Matrix4(), c = new THREE.Color(), many = (mat, n, cols) => { const o = new THREE.InstancedMesh(bead, mat, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setColorAt(i, c.set(cols[i % cols.length])); b.head.add(o); return o; }, fire = many(L.neon, n, ['#fff0a0', '#ffc83a', '#ff8a1e', '#ff4a0e', '#ff6a14']), halo = many(L.ray, glow, ['#6a2a06', '#7a1c04']); halo.renderOrder = 31; const hot = matOf(L, 'dragon');
  return (t) => {
    const f = t * 2.7, big = 0.42 + 0.24 * sin(t * 0.5), roar = clamp(sin(t * 0.85) * 4 - 1.7);
    for (const s of both) { b['w' + s].rotation.set(-s * (0.24 + sin(f) * big), s * 0.1 * cos(f), 0); b['e' + s].rotation.set(-s * (0.06 + sin(f - 0.7) * big * 0.7), 0, 0); b['h' + s].rotation.set(-s * (-0.12 + sin(f - 1.3) * big * 0.75), s * (0.1 + 0.16 * cos(f)), 0); b['p' + s].rotation.x = -s * (-0.05 + sin(f - 1.9) * big * 0.6); b['g' + s].rotation.z = 0.08 + sin(f - 1) * 0.07; b['a' + s].rotation.z = sin(f - 0.6) * 0.09; }
    b.body.position.y = -sin(f - 0.4) * 0.2; b.body.rotation.z = sin(t * 0.9) * 0.05; wave(b, row('t', 9), (r, i) => r.set(0, cos(t * 1.7 - i * 0.55) * 0.15, sin(t * 2 - i * 0.55) * 0.12)); wave(b, ['n0', 'n1', 'n2'], (r, i) => r.set(0, sin(t * 0.8 - i * 0.5) * 0.1, sin(f - 0.8 - i * 0.4) * 0.045 - roar * 0.05));
    b.head.rotation.set(0, sin(t * 0.8 - 1.4) * 0.16, -0.22 + sin(t * 1.3) * 0.06 + roar * 0.12); b.jaw.rotation.z = -0.07 - roar * 0.52; hot.emissiveIntensity = 0.42 + 0.16 * sin(t * 2.2) + roar * 0.7;
    fire.visible = halo.visible = sin(t * 0.85) > 0.15; for (const [o, m] of [[fire, n], [halo, glow]]) for (let i = 0; i < m; i++) { const soft = o === halo, h = (i * 0.618) % 1, u = (t * 1.35 + h * 3 + i / m) % 1, on = clamp(sin((t - u * 0.5) * 0.85) * 4 - 1.7), a = i * 2.4 + t * 3, w = u * (0.12 + u * 0.75) * (0.35 + h * 0.75), k = on * (0.05 + u * 0.34) * (1 - u ** 4) * (0.45 + h * 0.8) * (soft ? 2.6 : 1); o.setMatrixAt(i, M.makeRotationZ(-0.16 + cos(a) * u * 0.5).scale(sz.set(k * (soft ? 1.3 : 2.5) + 1e-4, k + 1e-4, k + 1e-4)).setPosition(1.75 + u * 5, -0.12 - u * 0.75 + cos(a) * w + u * u * 0.6, sin(a) * w)); } halo.instanceMatrix.needsUpdate = fire.instanceMatrix.needsUpdate = true;
  };
});

// ---- The Sunken City: a whale as old as the ruins, with lights along its sides and a coral garden on its back.
export const whale = animal(() => {
  const b = new Beast(), top = '#1f4f96', deep = '#12305f', pale = '#e6f6f4';
  b.bone('body', null, [0, 0, 0]).bone('head', 'body', [2.2, 0, 0]).bone('jaw', 'head', [2.6, -0.45, 0]); row('t', 5).forEach((q, i) => b.bone(q, i ? `t${i - 1}` : 'body', [-1.3 - i * 0.9, 0.12 + i * 0.05, 0])); const on = pair([b.chain(['body', 'head']), b.chain(['body', ...row('t', 5)])])(0);
  const trunk = loft([[5.0, -0.02, 0, 0.03, 0.05], [4.8, 0.02, 0, 0.42, 0.5], [4.2, 0.06, 0, 0.82, 0.95], [3.2, 0.06, 0, 1.16, 1.22], [1.8, 0, 0, 1.42, 1.4], [0.4, -0.02, 0, 1.42, 1.36], [-1.2, 0.08, 0, 1.08, 1.02], [-2.8, 0.22, 0, 0.66, 0.56], [-4.2, 0.32, 0, 0.36, 0.27], [-5.2, 0.36, 0, 0.22, 0.14], [-5.7, 0.36, 0, 0.06, 0.05]], { n: 130, m: 64, cells: 20, bump: (f, a) => { const k = cos(a); return 1 + (k < -0.1 && f < 0.52 ? 0.035 * sin(a * 24) * smooth(-0.1, -0.35, k) * smooth(0.02, 0.1, f) * smooth(0.52, 0.42, f) : 0) - 0.05 * Math.exp(-((((a > PI ? 2 * PI - a : a) - 1.75 - f * 0.5) / 0.05) ** 2)) * smooth(0.24, 0.2, f); } });
  b.put('sleek', trunk, (c, { f, a, x, y, z }) => { const k = cos(a), q = noise(x * 1.7, y * 1.7, z * 1.7), edge = k + 0.18 * sin(f * 19) + (q - 0.5) * 0.5; mix(c, top, deep, smooth(0.1, 1, k) * 0.8 + (q > 0.62 ? 0.25 : 0)); over(c, pale, smooth(-0.1, -0.42, edge)); if (k < -0.2 && f < 0.5) over(c, '#6fa8c8', smooth(0.4, -1, sin(a * 24)) * 0.65); const d = noise(x * 6, y * 6, z * 6); if (d > 0.8 && k > 0) over(c, '#8fc4e8', 0.6); }, on);
  for (const s of both) {
    // Flippers with a knobbly front edge.
    b.bone('p' + s, 'body', [1.9, -0.75, s * 1.05]).bone('q' + s, 'p' + s, [1.2, -1.1, s * 2.5]); b.put('sleek', blade([[1.95, -0.7, s * 0.8, 0.42], [1.85, -0.85, s * 1.4, 0.5], [1.5, -1.05, s * 2.2, 0.48], [1.0, -1.2, s * 3, 0.36], [0.45, -1.28, s * 3.7, 0.2], [0.15, -1.28, s * 4, 0.02, 0.2]], 0.13, { n: 34, m: 14, bump: (f, a) => 1 + 0.1 * abs(sin(f * 26)) * (s * sin(a) < 0 ? 1 : 0) }), (c, { f, x, z }) => { mix(c, top, deep, noise(x * 3, z * 3)); over(c, pale, smooth(0.55, 0.95, f + noise(x * 5, z * 5) * 0.3) * 0.8); }, b.chain(['p' + s, 'q' + s]));
    // Tail flukes.
    b.put('sleek', sheet(14, 8, (u, v) => { const X = lerp(0.35, -0.95, pow(u, 1.25)) + 0.2 * u, w = 1.15 * (1 - u) ** 0.75 + 0.06, back = 0.22 * sin(u * PI) - (u < 0.12 ? 0.25 * (0.12 - u) / 0.12 * v : 0); return [-5.05 + X - w * v - back * v, 0.36 + 0.1 * sin(PI * v) * (1 - u) + u * u * 0.25, s * u * 2.35]; }), (c, { u, v }) => { mix(c, top, deep, v); over(c, '#8fd8f0', smooth(0.75, 1, v) * 0.5); }, 't4'); b.put('sleek', sheet(14, 8, (u, v) => { const X = lerp(0.35, -0.95, pow(u, 1.25)) + 0.2 * u, w = 1.15 * (1 - u) ** 0.75 + 0.06, back = 0.22 * sin(u * PI); return [-5.05 + X - w * (1 - v) - back * (1 - v), 0.35 - 0.1 * sin(PI * v) * (1 - u) + u * u * 0.25, s * u * 2.35]; }), pale, 't4');
    eye(b, 'head', [3.55, -0.2, s * 1.06], 0.15, s, { white: '#cfe8ee', iris: '#1f6f8a', lid: deep });
    // Lights along the sides, and an old sign of the city that still glows.
    along(15, (f, i) => { const g = trunk.userData.at(0.2 + f * 0.62), p = g.on(s * (1.22 + 0.14 * sin(i * 1.3)), 1.0); b.put('neon', ball, i % 3 ? '#5ff6ff' : '#c8fff2', on, p, [0.11 - f * 0.05, 0.075 - f * 0.03, 0.05]); });
    for (const [r, w] of [[0.44, 0.035], [0.27, 0.03]]) { const g = trunk.userData.at(0.46).on(s * 1.02, 1.005), ring = new THREE.TorusGeometry(r, w, 6, 34, PI * 1.65); b.put('neon', ring, '#4ff0e0', on, [g[0], g[1], g[2]], 1, [-s * 0.48, 0, r * 9]); } { const g = trunk.userData.at(0.46).on(s * 1.02, 1.01); b.put('neon', bead, '#e8fff8', on, g, [0.09, 0.09, 0.05]); }
    along(12, (f, i) => { const g = trunk.userData.at(0.04 + noise(i, s) * 0.16), p = g.on(s * (0.5 + noise(i, 4, s) * 1.6), 0.99); b.put('horn', new THREE.TorusGeometry(1, 0.55, 5, 8), '#e8e4d4', on, p, 0.045 + (i % 3) * 0.02, [0, s > 0 ? 0 : PI, 0]); });
  }
  b.put('sleek', blade([[-1.7, 0.95, 0, 0.5], [-2.05, 1.25, 0, 0.36], [-2.4, 1.5, 0, 0.2], [-2.62, 1.55, 0, 0.02, 0.2]], 0.1, { n: 14 }), deep, on);
  // The garden on its back.
  along(13, (f, i) => { const g = trunk.userData.at(0.34 + f * 0.24), p = g.on((noise(i, 9) - 0.5) * 1.1, 0.97), col = ['#ff7f9f', '#ffb45c', '#c08aff', '#5ff0c0', '#ff6f61'][i % 5], h = 0.28 + noise(i, 3) * 0.4; if (i % 3 === 2) { b.put('fin', loft([[0, 0, 0, 0.05], [0, h * 0.5, 0, 0.1], [0, h * 0.8, 0, 0.24], [0, h * 0.85, 0, 0.16]].map(([x, y, z, r]) => [p[0] + x, p[1] + y, p[2] + z, r]), { n: 12, m: 14, up: [1, 0, 0], bump: (q, a) => 1 + 0.12 * sin(a * 7) }), col, on); return; }
    for (const [a, k] of [[0, 1], [2.1, 0.75], [4.2, 0.8], [1, 0.5]]) { const q = [p[0] + sin(a) * h * 0.55 * k, p[1] + h * k, p[2] + cos(a) * h * 0.55 * k]; b.put('horn', horn([p, [lerp(p[0], q[0], 0.35), lerp(p[1], q[1], 0.6), lerp(p[2], q[2], 0.35)], q], (z) => 0.055 - z * 0.02, { n: 7, m: 6 }), col, on); b.put('neon', bead, '#fff2c8', on, q, 0.045); } });
  return b;
}, (b, L) => {
  const n = 14, drops = new THREE.InstancedMesh(bead, matOf(L, 'glass'), n), M = new THREE.Matrix4(), c = new THREE.Color('#c8fff8'); drops.frustumCulled = false; for (let i = 0; i < n; i++) drops.setColorAt(i, c); drops.renderOrder = 30; b.head.add(drops);
  return (t) => {
    const f = t * 1.35; b.body.rotation.z = sin(f + 0.8) * 0.035; wave(b, row('t', 5), (r, i) => { r.z = sin(f - i * 0.45) * (0.07 + i * 0.022); }); b.head.rotation.z = sin(f + 1.4) * 0.03;
    for (const s of both) { b['p' + s].rotation.set(s * (0.12 + sin(f * 0.8) * 0.3), s * 0.15 * cos(f * 0.8), 0); b['q' + s].rotation.x = s * sin(f * 0.8 - 0.8) * 0.3; }
    for (let i = 0; i < n; i++) { const u = (t * 0.32 + i / n) % 1, k = (0.07 + (i % 4) * 0.045) * (0.5 + u) * (u > 0.93 ? (1 - u) * 14 : 1); drops.setMatrixAt(i, M.makeScale(k, k, k).setPosition(0.8 - u * 1.5 + sin(u * 11 + i * 2) * 0.24, 1.2 + u * 3.1, cos(u * 9 + i) * 0.25)); } drops.instanceMatrix.needsUpdate = true;
  };
});

// Jellyfish: a bell of living glass with frills. It is made of plain shapes; its skin sways by itself.
export const jelly = (c1, c2) => animal(() => {
  const b = new Beast().bone('body', null, [0, 0, 0]).bone('bell', 'body', [0, 0, 0]);
  const bell = (r, h, col, tip) => b.put('glass', sheet(26, 48, (u, v) => { const a = v * PI * 2, k = u * PI * 0.56, frill = u > 0.86 ? (u - 0.86) / 0.14 : 0, R = r * sin(k) * (1 + 0.035 * cos(a * 16) * u + 0.1 * frill * cos(a * 16)); return [cos(a) * R, h * cos(k) + frill * 0.06 * sin(a * 16), sin(a) * R]; }), (q, { u, v }) => { mix(q, tip, col, smooth(0, 0.8, u)); over(q, '#ffffff', smooth(0.94, 1, u) * 0.7 + (abs(cos(v * PI * 16)) > 0.96 && u > 0.25 ? 0.55 : 0)); }, 'bell');
  bell(1, 0.95, c1, c2); bell(0.72, 0.62, c2, '#ffffff');
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; b.put('neon', new THREE.TorusGeometry(0.17, 0.045, 6, 20), c2, 'bell', [cos(a) * 0.27, 0.34, sin(a) * 0.27], [1, 1, 1], [PI / 2, 0, 0]); }
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; b.put('neon', bead, '#ffffff', 'bell', [cos(a) * 1.03, -0.16, sin(a) * 1.03], 0.032); }
  // Frilly arms in the middle and thin threads around them.
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, l = 2.2 + (i % 2) * 0.7; b.put('glass', sheet(44, 4, (u, v) => { const w = (0.3 * (1 - u) ** 0.7 + 0.03) * (v - 0.5) * 2, r = 0.24, q = sin(u * 34 + i) * 0.13 * (1 - u) * abs(v - 0.5) * 2; return [cos(a) * (r + q) - sin(a) * w, -0.05 - u * l, sin(a) * (r + q) + cos(a) * w]; }), (q, { u, v }) => { mix(q, c2, c1, u); over(q, '#ffffff', smooth(0.3, 0.5, abs(v - 0.5)) * 0.6); }, 'body'); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * PI * 2, l = 2.4 + (i * 7 % 5) * 0.4; b.put('glass', horn([0, 0.3, 0.6, 1].map((u) => [cos(a) * (0.96 - u * 0.2), -0.2 - u * l, sin(a) * (0.96 - u * 0.2)]), (f) => 0.028 * (1 - f * 0.7), { n: 22, m: 5, up: [1, 0, 0] }), (q, { f }) => { mix(q, c1, c2, f); over(q, '#ffffff', sin(f * 60) > 0.7 ? 0.8 : 0); }, 'body'); }
  return b;
}, (b) => (t) => { const p = pow(0.5 + 0.5 * sin(t * 2.1), 1.6); b.bell.scale.set(1.08 - p * 0.2, 0.92 + p * 0.22, 1.08 - p * 0.2); });

// A reef fish, for the big schools (white, so that each can get its own colour) and for the islands.
function fishBody(b, on, tail, { base = '#ffffff', stripe = '#28405c', fin = base, belly = '#ffffff', tall = 1 } = {}) {
  const body = loft([[0.46, 0, 0, 0.015, 0.01], [0.42, 0, 0, 0.07, 0.045], [0.28, 0.01, 0, 0.17 * tall, 0.095], [0.06, 0.01, 0, 0.235 * tall, 0.115], [-0.18, 0, 0, 0.17 * tall, 0.075], [-0.36, 0, 0, 0.07, 0.03], [-0.42, 0, 0, 0.05, 0.015]], { n: 22, m: 14, cells: 20 });
  b.put('fish', body, (c, { f, a }) => { mix(c, belly, base, smooth(-1, -0.45, cos(a))); over(c, stripe, (abs(f - 0.34) < 0.045 || abs(f - 0.62) < 0.05 ? 0.85 : 0) + smooth(0.75, 1, cos(a)) * 0.45); }, on);
  const fan = (at, n = 5) => sheet(n, 3, at), ray = (c, { u, v }) => { mix(c, fin, stripe, (sin(u * 26) > 0.4 ? 0.3 : 0) + smooth(0.75, 1, v) * 0.5); };
  b.put('fin', fan((u, v) => [0.2 - u * 0.5 - v * 0.14, 0.2 * tall * (1 - (u - 0.3) ** 2) + v * 0.2 * sin(PI * min(1, u * 0.8 + 0.2)), 0], 7), ray, on); b.put('fin', fan((u, v) => [-0.05 - u * 0.25 - v * 0.12, -0.17 * tall + u * 0.06 - v * 0.15 * sin(PI * min(1, u * 0.7 + 0.25)), 0], 5), ray, on);
  b.put('fin', fan((u, v) => { const y = (u - 0.5) * 2; return [-0.38 - v * (0.2 + 0.2 * y * y), y * (0.05 + v * 0.27), 0]; }, 8), ray, tail);
  for (const s of both) { b.put('fin', fan((u, v) => [0.12 - v * 0.2, -0.04 - u * 0.1 * v - 0.02, s * (0.1 + v * 0.13)], 3), ray, on); b.put('gloss', bead, '#ffffff', on, [0.31, 0.05, s * 0.062], [0.05, 0.05, 0.03]); b.put('gloss', bead, '#10131f', on, [0.318, 0.05, s * 0.082], [0.03, 0.032, 0.02]); }
}
const still = {};
// The same shape without bones, for crowds of many. Gives { material name: shape }.
export const shapes = (name, assemble) => still[name] ??= (() => { const b = new Beast().bone('body', null, [0, 0, 0]); assemble(b); return b.done(false).geos; })();
export const schoolFish = () => shapes('fish', (b) => fishBody(b, 'body', 'body'));
export const reefFish = (base, stripe, fin, tall) => animal(() => { const b = new Beast().bone('body', null, [0, 0, 0]).bone('tail', 'body', [-0.12, 0, 0]); fishBody(b, b.chain(['body', 'tail']), 'tail', { base, stripe, fin, tall }); return b; }, (b) => (t) => { b.tail.rotation.y = sin(t * 11) * 0.42; b.body.rotation.y = sin(t * 11 + 1.2) * 0.1; });

// ---- The Golden Sands: a scarab of jewels that carries the sun, and Apep, the serpent under the dunes.
export const scarab = animal(() => {
  const b = new Beast(), teal = '#0fae9e', blue = '#1a4fc8', gold = '#ffc83a'; b.bone('body', null, [0, 0, 0]).bone('head', 'body', [1.05, 0, 0]);
  const dome = (r, squash) => (f, a) => (cos(a) < 0 ? squash : 1);
  b.put('jewel', loft([[0.75, 0, 0, 0.1, 0.3], [0.6, 0, 0, 0.34, 0.68], [0, 0, 0, 0.42, 0.84], [-0.7, 0, 0, 0.36, 0.7], [-1.2, 0, 0, 0.18, 0.4], [-1.38, 0, 0, 0.02, 0.05]], { n: 34, m: 24, bump: banded(14, 0.09) }), (c, { f, a }) => mix(c, '#163a6a', gold, cos(a) < -0.2 && abs(sin(f * 14 * PI)) < 0.25 ? 0.9 : 0), 'body');
  b.put('jewel', loft([[1.32, 0, 0, 0.12, 0.3], [1.22, 0.02, 0, 0.32, 0.62], [0.95, 0.04, 0, 0.44, 0.8], [0.66, 0.04, 0, 0.42, 0.78], [0.56, 0.03, 0, 0.2, 0.5]], { n: 26, m: 30, bump: dome(1, 0.7) }), (c, { a, f }) => { mix(c, blue, teal, smooth(0.2, 1, cos(a))); over(c, gold, abs(f - 0.9) < 0.05 || abs(f - 0.12) < 0.04 ? 1 : 0); }, 'body');
  b.put('jewel', loft([[1.78, -0.02, 0, 0.03, 0.18], [1.66, -0.01, 0, 0.12, 0.42], [1.45, 0, 0, 0.24, 0.46], [1.22, 0, 0, 0.26, 0.4]], { n: 18, m: 24, bump: (f, a) => 1 + (f < 0.35 ? 0.1 * abs(sin(a * 5)) : 0) }), (c, { f }) => mix(c, gold, blue, smooth(0.2, 0.55, f)), 'head');
  b.put('neon', ball, '#ff5a3a', 'body', [0.95, 0.47, 0], [0.16, 0.06, 0.13]); b.put('gold', new THREE.TorusGeometry(0.2, 0.035, 6, 24), gold, 'body', [0.95, 0.46, 0], 1, [PI / 2, 0, 0]);
  for (const s of both) {
    b.put('neon', bead, '#ff7a3a', 'head', [1.5, 0.12, s * 0.33], 0.08);
    for (const k of [0, 1, 2]) b.put('gold', horn([[1.6, 0.06, s * 0.28], [1.86, 0.2, s * (0.4 + k * 0.05)], [2.04 - k * 0.07, 0.34 + k * 0.06, s * (0.46 + k * 0.1)]], (f) => 0.022 + (f > 0.75 ? 0.03 : 0), { n: 10, m: 6 }), gold, 'head');
    // Hard wing cases, open like a cloak, with gold seams.
    b.bone('c' + s, 'body', [0.5, 0.34, s * 0.12]); b.put('jewel', sheet(20, 14, (u, v) => { const x = 0.55 - u * 2, w = 0.86 * pow(sin(PI * min(1, u * 0.86 + 0.16)), 0.6), a = v * PI * 0.52; return [x, 0.05 + 0.5 * cos(a) * pow(sin(PI * min(1, u * 0.86 + 0.14)), 0.5) + 0.022 * cos(v * 40), s * w * sin(a) + s * 0.015]; }), (c, { u, v }) => { mix(c, teal, blue, v * 0.8 + 0.2 * sin(u * 9)); over(c, '#3fffc8', smooth(0.5, 1, sin(v * 40)) * 0.35); over(c, gold, v < 0.05 || v > 0.94 || u > 0.95 || abs(u - 0.34 - v * 0.12) < 0.02 || abs(u - 0.66 + v * 0.1) < 0.02 ? 1 : 0); }, 'c' + s); b.put('neon', bead, '#ff6a3a', 'c' + s, [-0.55, 0.42, s * 0.5], [0.13, 0.05, 0.1]);
    // Fine glass wings beneath.
    b.bone('w' + s, 'body', [0.35, 0.28, s * 0.2]).bone('v' + s, 'w' + s, [0.1, 0.28, s * 1.6]); b.put('web', sheet(16, 8, (u, v) => { const z = 0.2 + u * 3.1, w = 1.3 * pow(sin(PI * min(1, u * 0.88 + 0.1)), 0.65); return [0.45 - u * 0.35 - v * w, 0.28 + 0.05 * sin(v * 14), s * z]; }), (c, { u, v }) => { mix(c, '#7ff0ff', '#ffd86a', u); over(c, '#ff9a4a', smooth(0.8, 1, v) * 0.8); }, b.chain(['w' + s, 'v' + s], (p) => abs(p[2]))); b.put('gold', horn([[0.45, 0.29, s * 0.2], [0.35, 0.3, s * 1.6], [0.1, 0.29, s * 3.3]], 0.045), gold, b.chain(['w' + s, 'v' + s], (p) => abs(p[2])));
    // Six jointed legs with saw teeth.
    [0.75, 0.05, -0.6].forEach((x, i) => { const n = `l${i}${s}`, d = [0.45, 0.05, -0.4][i]; b.bone(n, 'body', [x, -0.16, s * 0.5]); const P = [[x, -0.16, s * 0.5], [x + d * 0.5, -0.05, s * 1.0], [x + d, -0.55, s * 1.28], [x + d * 1.5, -1.0, s * 1.35]]; b.put('jewel', horn(P.slice(0, 3), (f) => 0.1 - f * 0.03), blue, n); b.put('gold', horn(P.slice(1), (f) => 0.075 - f * 0.05), gold, n); for (const q of [0.35, 0.55, 0.75]) b.put('gold', spike, gold, n, P[2].map((v, k) => lerp(v, P[3][k], q)), [0.03, 0.16, 0.03], [s * 1.2, 0, 0]); });
  }
  return b;
}, (b, L) => {
  const sun = new THREE.Group(), add = (g, m, s, r) => { const o = new THREE.Mesh(g, m); o.scale.setScalar(s); if (r) o.rotation.set(...r); sun.add(o); return o; }, white = (g, h, k = 1) => { const c = new THREE.Color(h).multiplyScalar(k), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); const q = g.clone(); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.userData.keep = true; return q; };
  add(white(ball, '#ffc93c'), L.neon, 0.58); const halo = add(white(ball, '#5a3a08'), L.ray, 1.05), rings = [[0.8, 0.05], [0.98, 0.03]].map(([r, w]) => add(white(new THREE.TorusGeometry(r, w, 8, 56), '#ffca45'), matOf(L, 'gold'), 1)), rays = new THREE.Group(), ray = white(spike, '#ffd86a'); sun.add(rays); for (let i = 0; i < 12; i++) { const o = new THREE.Mesh(ray, matOf(L, 'gold')); o.scale.set(0.06, i % 2 ? 0.26 : 0.4, 0.03); const a = i / 12 * PI * 2; o.position.set(cos(a) * 1.02, sin(a) * 1.02, 0); o.rotation.z = a - PI / 2; rays.add(o); } sun.position.set(2.75, 0.3, 0); b.body.add(sun);
  return (t) => { for (const s of both) { b['c' + s].rotation.set(-s * (0.62 + sin(t * 2.2) * 0.06), -s * 0.5, -0.5); b['w' + s].rotation.x = -s * (0.35 + sin(t * 17) * 0.55); b['v' + s].rotation.x = -s * sin(t * 17 - 0.9) * 0.4; [0, 1, 2].forEach((i) => { b[`l${i}${s}`].rotation.set(s * 0.12 * sin(t * 2.4 + i), 0, 0.12 * sin(t * 3 + i * 1.7 + s)); }); } b.head.rotation.z = sin(t * 1.8) * 0.12; halo.scale.setScalar(1.05 + 0.1 * sin(t * 3)); rings[0].rotation.set(t * 0.9, t * 0.6, 0); rays.rotation.z = t * 0.5; };
});

const APEP = 44, STEP = 0.66;
// The long body leaps from dune to dune: its bones are laid along the path one by one.
export const apep = animal(() => {
  const b = new Beast(), sand = '#e8a23a', teal = '#0f9aa8', red = '#c03a20', dark = '#5a1f1c', gold = '#ffcf4a', cream = '#ffe9b0'; row('s', APEP).forEach((q, i) => b.bone(q, null, [-i * STEP, 0, 0])); b.bone('jaw', 's0', [0.35, -0.3, 0]);
  const on = b.chain(row('s', APEP)), size = (f) => (0.62 + 0.42 * sin(PI * min(1, f * 1.5 + 0.1))) * (1 - 0.94 * pow(f, 2.6)), body = loft(along(30, (f) => [0.1 - f * APEP * STEP, 0, 0, size(f), size(f) * 0.94]), { n: 250, m: 28, cells: 28, bump: banded(110, 0.05) });
  b.put('scales', body, (c, { f, a, x, y, z }) => { const k = cos(a), q = (f * 13) % 1, d = abs(((f * 40) % 1) - 0.5) * 2; mix(c, sand, red, smooth(0.1, 0.9, noise(x * 1.2, y * 2, z * 2)) * 0.45); if (k > -0.3 && d + (1 - k) * 0.55 < 0.75) mix(c, dark, red, d); if (q < 0.17 && k > -0.45) mix(c, teal, '#0a4f78', abs(q - 0.085) * 9); if (k > -0.45 && (abs(q - 0.185) < 0.018 || q > 0.985)) mix(c, gold, gold, 1); if (k < -0.42) mix(c, cream, '#d88a3a', pow(abs(cos(f * 110 * PI)), 6) * 0.7); }, on);
  along(70, (f, i) => { const g = body.userData.at(0.05 + f * 0.86), h = size(0.05 + f * 0.86) * (i % 2 ? 0.55 : 0.85); b.put('horn', spike, (c, { ly }) => mix(c, i % 5 ? red : teal, gold, ly), on, g.on(0, 0.93), [h * 0.45, h, 0.07], [0, 0, 0.75]); });
  // Head with a pharaoh's striped crest.
  const skull = loft([[-0.55, 0.05, 0, 0.55, 0.55], [-0.1, 0.12, 0, 0.72, 0.8], [0.4, 0.14, 0, 0.7, 0.82], [0.95, 0.06, 0, 0.5, 0.6], [1.45, 0.02, 0, 0.38, 0.46], [1.85, -0.02, 0, 0.26, 0.32], [2.02, -0.05, 0, 0.05, 0.08]], { n: 40, m: 28, cells: 24, bump: (f, a) => (cos(a) < -0.45 ? 0.62 : 1) }); b.put('scales', skull, (c, { a, x, z }) => { mix(c, sand, red, smooth(0.3, 1, cos(a)) * 0.8); over(c, teal, smooth(0.16, 0.08, abs(abs(z) - 0.28)) * smooth(0.2, 0.6, cos(a))); over(c, gold, smooth(1.5, 2, x) * 0.4); }, 's0');
  b.put('scales', loft([[-0.1, -0.36, 0, 0.2, 0.6], [0.5, -0.42, 0, 0.22, 0.62], [1.1, -0.38, 0, 0.16, 0.42], [1.65, -0.32, 0, 0.12, 0.26], [1.85, -0.3, 0, 0.02, 0.05]], { n: 22, m: 18, cells: 18 }), (c, { a }) => mix(c, cream, sand, smooth(-0.5, 0.4, cos(a))), 'jaw'); b.put('gloss', ball, '#8a1424', 'jaw', [0.8, -0.24, 0], [0.85, 0.07, 0.34]);
  b.bone('tongue', 'jaw', [1.2, -0.2, 0]); for (const s of both) { b.put('gloss', horn([[1.1, -0.18, 0], [1.9, -0.16, 0], [2.4, -0.2, s * 0.05], [2.75, -0.1, s * 0.22]], 0.055, { n: 16, m: 6 }), '#e8304a', 'tongue');
    b.put('gloss', horn([[1.35, -0.12, s * 0.3], [1.36, -0.45, s * 0.31], [1.2, -0.78, s * 0.3]], 0.085), '#fff6dc', 's0'); along(5, (f) => b.put('gloss', spike, '#fff6dc', 'jaw', [0.6 + f * 0.95, -0.27, s * (0.47 - f * 0.24)], [0.04, 0.18, 0.04])); eye(b, 's0', [0.72, 0.36, s * 0.56], 0.2, s, { iris: '#9dff3a', slit: true, glow: true, white: '#1a2a10', lid: gold }); b.put('gloss', bead, dark, 's0', [1.82, 0.1, s * 0.17], 0.045);
    b.put('horn', horn([[0.45, 0.72, s * 0.32], [0.05, 1.15, s * 0.45], [-0.6, 1.42, s * 0.5], [-1.1, 1.38, s * 0.46]], (f) => 0.13 * (1 - f * 0.95) * (1 + 0.12 * sin(f * 60)), { n: 34 }), (c, { f }) => mix(c, dark, gold, f), 's0'); }
  for (const [R, X, k] of [[1.75, -0.55, 0], [1.3, -0.15, 1]]) b.put('fin', sheet(60, 6, (u, v) => { const a = (u - 0.5) * PI * 1.5, r = lerp(0.55, R * (1 - 0.13 * abs(sin(u * PI * 15))), v); return [X - v * 0.95 - (k ? 0.1 : 0), 0.05 + cos(a) * r, sin(a) * r]; }), (c, { u, v }) => { const q = floor(u * 15) % 2; mix(c, q ? teal : gold, q ? '#0a4f9a' : '#ff9a2e', v); over(c, '#fff0b0', smooth(0.9, 1, v)); }, 's0');
  b.put('neon', ball, '#ff5a2e', 's0', [0.72, 0.78, 0], [0.18, 0.1, 0.13]); b.put('gold', new THREE.TorusGeometry(0.21, 0.05, 8, 24), gold, 's0', [0.72, 0.76, 0], [1, 1, 1], [PI / 2, 0.1, 0]);
  return b;
}, (b, L, obj) => (t, lead = 0) => {
  const W = 25, H = 5.8; let x = lead; for (let i = 0; i < APEP; i++) { const k = x / W * PI * 2, o = b['s' + i], slope = H * PI * 2 / W * cos(k); o.position.set(x, H * sin(k) - 1.6, 1.4 * cos(k * 0.5)); o.rotation.z = Math.atan(slope); x -= STEP / hypot(1, slope); }
  b.jaw.rotation.z = -0.24 - max(0, sin(t * 2.4)) * 0.4; b.tongue.scale.x = max(0.05, sin(t * 3.1)); b.tongue.rotation.z = sin(t * 17) * 0.12;
});
export const cobra = animal(() => {
  const b = new Beast(); row('c', 7).forEach((q, i) => b.bone(q, i ? `c${i - 1}` : null, [0, i * 0.3, 0])); const on = b.chain(row('c', 7)), g1 = '#1f8a58', g2 = '#0c4f3a', y = '#ffe08a';
  const body = loft([[0, -0.4, 0, 0.17, 0.19], [0, 0.4, 0, 0.17, 0.19], [0, 0.85, -0.02, 0.15, 0.24], [0, 1.2, -0.05, 0.11, 0.44], [0, 1.5, -0.05, 0.1, 0.46], [0, 1.72, 0, 0.12, 0.26], [0, 1.84, 0.05, 0.13, 0.17]], { n: 64, m: 26, cells: 22, up: [0, 0, 1], bump: banded(1, 0) }); b.put('scales', body, (c, { f, a, x, y: Y }) => { if (cos(a) > 0.25) mix(c, y, '#d8883a', pow(abs(cos(f * 34 * PI)), 5) * 0.7); else { mix(c, g1, g2, abs(sin(f * 30)) > 0.7 ? 0.9 : 0.1); if (abs(hypot(abs(x) - 0.2, Y - 1.4) - 0.09) < 0.035) mix(c, '#ffd23f', y, 0.5); } if (cos(a) > 0.25 && Y > 1.2 && Y < 1.62 && abs(abs(x) - 0.27) < 0.05) mix(c, '#c8303a', y, 0.1); }, on);
  b.put('scales', loft([[0, 1.86, -0.17, 0.08, 0.12], [0, 1.93, -0.02, 0.15, 0.2], [0, 1.92, 0.18, 0.13, 0.18], [0, 1.87, 0.36, 0.075, 0.1], [0, 1.86, 0.43, 0.01, 0.02]], { n: 20, m: 18, cells: 18 }), (c, { a }) => mix(c, y, g1, smooth(-0.5, 0, cos(a))), 'c6'); for (const s of both) { b.put('neon', bead, '#ffd21e', 'c6', [s * 0.14, 1.97, 0.18], [0.035, 0.045, 0.045]); b.put('gloss', bead, '#0a0a0a', 'c6', [s * 0.165, 1.97, 0.195], [0.02, 0.036, 0.014]); b.put('gloss', horn([[0, 1.84, 0.4], [0, 1.83, 0.56], [s * 0.05, 1.85, 0.66]], 0.014, { n: 6, m: 5 }), '#ff3f4f', 'c6'); }
  b.put('gold', new THREE.TorusGeometry(0.2, 0.04, 6, 24), '#ffca45', 'c2', [0, 0.72, -0.01], [1.05, 0.9, 1], [PI / 2, 0, 0]); return b;
}, (b) => (t) => wave(b, row('c', 7), (r, i) => r.set(cos(t * 1.3 - i * 0.5) * 0.07 + (i === 6 ? 0.15 : 0), 0, sin(t * 1.9 - i * 0.65) * 0.16)));
