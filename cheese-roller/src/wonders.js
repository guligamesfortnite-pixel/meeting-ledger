// The big things behind the newer worlds: one ancient artifact in each, and the creatures and machines that live there.
import * as THREE from 'three';
import { ball, box, build, cone, crystal, fade, flat, gear, join, rock, tip, torus, tube } from './parts.js';
import { matOf } from './beasts.js';
import { apep, cobra, dragon, jelly, scarab, schoolFish, whale } from './creatures.js';
import { MARVELS } from './marvels.js';
import { taper } from './shapes.js';
import { crow, giantBlue, giantRose, hatchling, owl, ptero, rex, snail, stormBird } from './wildlife.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos, V = (p) => p.map((q) => new THREE.Vector2(...q));
const ringOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * PI * 2, i));
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), col = new THREE.Color();
// Many copies of one shape. set(i, [x, y, z], size, [rx, ry, rz]) moves one of them.
export function crowd(geo, mat, n, colors) {
  const o = new THREE.InstancedMesh(geo, mat, n); o.frustumCulled = false; if (colors) for (let i = 0; i < n; i++) o.setColorAt(i, col.set(colors[i % colors.length]));
  o.put = (i, p, s, r) => o.setMatrixAt(i, M.compose(A.set(...p), Q.setFromEuler(r ? E.set(r[0], r[1], r[2], r[3] ?? 'XYZ') : E.set(0, 0, 0, 'XYZ')), typeof s === 'number' ? B.setScalar(s) : B.set(...s))); return o;
}
const lathe = (pts, n = 40) => new THREE.LatheGeometry(V(pts), n);

// Each entry is { rig or make, and then either every/off/y/z (repeated along the way, far enough apart to be moved unseen) for something that stands still, or fly(o, t, cam) for something that travels }.
const CAST = {
  ...MARVELS,
  5: () => {
    const gold = '#ffcb4a', prong = (x) => taper([[x * 0.35, 5.2, 0], [x, 5.7, 0], [x * 1.05, 6.8, 0], [x, 7.9, 0]], (f) => 0.21 * (1 - f * 0.35), 20, 14);
    const trident = { metal: [[tube, gold, [0, 1.6, 0], [0.19, 8, 0.19]], ...[-1.6, -0.4, 0.8, 2, 3.2, 4.4].map((y) => [torus(0.22, 0.07, 28), '#ffe7a0', [0, y, 0], 1, [PI / 2, 0, 0]]), [prong(-1.35), gold], [prong(1.35), gold], [taper([[0, 5, 0], [0, 6.4, 0], [0, 8.6, 0]], (f) => 0.26 * (1 - f * 0.3), 16, 14), gold], ...[[-1.35, 8.15], [1.35, 8.15], [0, 8.95]].flatMap(([x, y]) => [[cone, '#fff0b8', [x, y, 0], [0.34, 1, 0.16]]]), [ball, gold, [0, 5.25, 0], [0.62, 0.5, 0.4]]], shine: [[ball, '#3ff0e0', [0, 5.25, 0.3], [0.32, 0.32, 0.2]]], toy: [[rock, '#7f9aa8', [0, -3, 0], [3, 1.8, 2.2]], [rock, '#6a8798', [1.9, -3.2, 0.7], [1.6, 1.1, 1.3]], [rock, '#93aeb8', [-2, -3.3, 0.4], [1.5, 1, 1.4]]], ray: [[new THREE.CylinderGeometry(2.6, 0.7, 15, 32, 1, true), fade('#0f6a72', '#000000', -7.5, 6), [0, 3.4, 0]]],
      kids: [[2.4, 5.2, 0.9, 0.35], [2.9, 3, -0.7, -0.3], [2.2, 0.8, 1.1, 0.25]].map(([r, y, s, k]) => ({ shine: [[torus(r, 0.07, 70, PI * 1.6), '#7ff6ff'], ...ringOf(5, (a) => [ball, '#ffffff', [cos(a * 0.8) * r, sin(a * 0.8) * r, 0], 0.17])], at: [0, y, 0], move: (o, t) => { o.rotation.set(PI / 2 + k + sin(t * 0.7 + r) * 0.12, 0, t * s); } })) };
    const school = (mats) => { const n = 34, shape = schoolFish(), shoal = (colors) => { const a = Object.entries(shape).map(([k, q]) => crowd(q, matOf(mats, k), n, k === 'gloss' ? null : colors)), o = new THREE.Group(); o.add(...a); o.put = (...p) => { for (const q of a) q.put(...p); }; o.done = () => { for (const q of a) q.instanceMatrix.needsUpdate = true; }; return o; }, g = shoal(['#ffb52e', '#ff8f4f', '#ffd96a']), h = shoal(['#5cc9f5', '#8fe8ff', '#b7a0ff']), o = new THREE.Group(); o.add(g, h);
      return { obj: o, tick: (t) => { for (const [k, s] of [[0, g], [1, h]]) { for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n) * 3.2, w = t * (k ? -1 : 1) * 1.6; s.put(i, [cos(a) * r * 1.5 + sin(t * 0.9 + i) * 0.35, k * 5 - 1 + sin(a) * r * 0.55 + sin(w + i * 0.4) * 0.45, k * -4 + sin(a * 3) * 1.4], 1.15, [0, (k ? PI : 0) + sin(t * 9 + i) * 0.25, cos(w + i * 0.4) * 0.22]); } s.position.x = (k ? -1 : 1) * (((t * 3.2 + k * 26) % 84) - 42); s.done(); } } }; };
    return [
      { rig: trident, every: 96, off: 46, y: 0.2, z: -27, size: 1.12, yaw: -0.15 },
      { make: whale, fly: (o, t, c) => { const u = (t * 2.1 + 20) % 110 - 55; o.position.set(c.x + u, c.y + 3.6 + sin(t * 0.4) * 1.3, -36); o.rotation.set(0, 0.25, cos(t * 0.4) * 0.1); }, size: 1.7 },
      ...[['#ff8fe0', '#ffd0f4', -14, 4.2, -17, 1.05, 0], ['#8fa8ff', '#d6e0ff', 6, 6.4, -23, 1.5, 2], ['#5ff0d0', '#d0fff2', 19, 2.4, -14, 0.8, 4]].map(([c, d, x, y, z, s, k]) => ({ make: jelly(c, d), every: 52, off: x + 26, y, z, size: s, tick: (o, t) => { const p = sin(t * 2.1 + k); o.scale.set(s * (1 + p * 0.09), s * (1 - p * 0.13), s * (1 + p * 0.09)); o.position.y += sin(t * 2.1 + k - 1) * 0.35 + sin(t * 0.3 + k) * 1.6; } })),
      { make: school, fly: (o, t, c) => { o.position.set(c.x, c.y - 0.4, -13); } },
    ];
  },
  6: () => {
    const runes = ['#ffd84a', '#ff9a2e'], sword = { toy: [[rock, '#5a4452', [0, -3.4, 0], [3.4, 2, 2.4]], [rock, '#6f5464', [-2, -3.3, 0.7], [1.6, 1.3, 1.3]], [rock, '#4a3744', [2.1, -3.6, 0.5], [1.7, 1.1, 1.4]], [tube, '#4a2a2a', [0, 6.4, 0], [0.2, 1.8, 0.2]]], metal: [[flat([[-0.62, 5.2], [-0.62, -1.6], [0, -2.6], [0.62, -1.6], [0.62, 5.2]], 0.16, 0.14), '#dfe8f6'], [box, '#ffc845', [0, 5.4, 0], [3.4, 0.42, 0.6]], [ball, '#ffc845', [-1.75, 5.4, 0], 0.36], [ball, '#ffc845', [1.75, 5.4, 0], 0.36], ...[5.9, 6.4, 6.9].map((y) => [torus(0.21, 0.06, 24), '#ffc845', [0, y, 0], 1, [PI / 2, 0, 0]]), [ball, '#ffc845', [0, 7.55, 0], 0.42]], neon: [[ball, '#ff3f2e', [0, 5.4, 0.32], [0.26, 0.26, 0.14]], ...[4.4, 3.5, 2.6, 1.7, 0.8, -0.1].map((y, i) => [[torus(0.17, 0.04, 20), '#ff8a1e', [0, y, 0.24]], [box, '#ff8a1e', [0, y, 0.24], [0.4, 0.07, 0.04], [0, 0, 0.7]], [flat([[0, 0.24], [0.16, 0], [0, -0.24], [-0.16, 0]], 0.03, 0), '#ff8a1e', [0, y, 0.24]]][i % 3])], ray: [[new THREE.CylinderGeometry(2.8, 1, 16, 32, 1, true), fade('#7a2a08', '#000000', -8, 6), [0, 3.4, 0]]],
      kids: [[2.7, 3.2, 0.6, 12, 0.22], [3.5, 1.4, -0.42, 16, -0.18]].map(([r, y, s, n, k]) => ({ neon: [[torus(r, 0.035, 90), '#ff9a2e'], [torus(r + 0.55, 0.02, 90), '#ff6a12'], ...ringOf(n, (a, i) => [[box, runes[i % 2], [cos(a) * (r + 0.28), sin(a) * (r + 0.28), 0], [0.3, 0.09, 0.05], [0, 0, a + i]], [torus(0.12, 0.035, 16), runes[i % 2], [cos(a) * (r + 0.28), sin(a) * (r + 0.28), 0]]][i % 2])], at: [0, y, 0], move: (o, t) => { o.rotation.set(PI / 2 + k + sin(t * 0.5 + r) * 0.1, 0, t * s); } })) };
    const volcano = (mats) => { const o = new THREE.Group(), cone1 = new THREE.Mesh(join([[lathe([[11, -7], [7.4, -2], [4.6, 2.4], [2.9, 6], [2.2, 7.4], [1.8, 7.2], [0, 6.6]], 28), fade('#3a1d28', '#7a3a3a', -6, 7)]]), mats.toy); cone1.material = mats.toy; o.add(cone1);
      const streams = new THREE.Mesh(join([[tube, '#ffb03a', [0, 6.9, 0], [1.85, 0.2, 1.85]], ...[[0.35, 2], [1.35, 1], [2.3, 1.6]].map(([a, k]) => [taper([[cos(a) * 2.1, 7.4, sin(a) * 2.1], [cos(a) * 3.1, 5.8, sin(a) * 3.1], [cos(a + 0.1) * 4.9, 2.2, sin(a + 0.1) * 4.9], [cos(a) * 7.5, -1.8, sin(a) * 7.5]], (f) => 0.32 + f * 0.25 * k, 24, 10), fade('#ff5a12', '#ffc04a', -2, 7)])]), mats.neon); o.add(streams);
      const n = 60, f = crowd(ball, mats.lava ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.2) }), n, ['#ffd84a', '#ff9a2e', '#ff6a12', '#ff4a0e']), s = crowd(ball, mats.smoke ??= new THREE.MeshStandardMaterial({ color: '#5a3440', roughness: 1, transparent: true, opacity: 0.7, depthWrite: false }), 16); o.add(f, s);
      return { obj: o, tick: (t) => { for (let i = 0; i < n; i++) { const h = (i * 0.618) % 1, u = (t * (0.38 + h * 0.12) + h * 7) % 1, a = i * 2.4, v = 1.4 + h * 3.6; f.put(i, [cos(a) * v * u * 1.6, 7.2 + (10 + h * 7) * u - 17 * u * u, sin(a) * v * u * 1.6], (0.22 + h * 0.3) * (1 - u * 0.55)); } for (let i = 0; i < 16; i++) { const u = (t * 0.07 + i / 16) % 1; s.put(i, [u * 9 + sin(i * 2.4) * (0.6 + u * 2), 7.6 + u * 12, cos(i * 2.4) * 1.5 - 2], 0.01 + sin(PI * Math.min(1, u * 1.05)) * (1.4 + u * 2.4)); } f.instanceMatrix.needsUpdate = s.instanceMatrix.needsUpdate = true; } }; };
    return [
      { make: volcano, every: 150, off: 20, y: -1.5, z: -54, size: 1.5 },
      { rig: sword, every: 96, off: 58, y: 0.8, z: -27, size: 1.05, yaw: 0.25 },
      { make: dragon, fly: (o, t, c) => { const u = (t * 5 + 30) % 96 - 48, back = Math.floor((t * 5 + 30) / 96) % 2; o.position.set(c.x + (back ? -u : u), c.y + 3.7 + sin(t * 0.7) * 1.3, back ? -30 : -21); o.rotation.set((back ? -1 : 1) * (0.3 + sin(t * 0.5) * 0.14), back ? PI + 0.35 : -0.3, cos(t * 0.7) * 0.14, 'YXZ'); }, size: 1.25 },
    ];
  },
  7: () => {
    const brass = '#f0b955', copper = '#c8713f', steel = '#cdd6e0', prop = (at) => ({ metal: [[ball, brass, [0, 0, 0], 0.16], ...[0, 1, 2].map((k) => [ball, copper, [0, cos(k * PI / 1.5) * 0.6, sin(k * PI / 1.5) * 0.6], [0.04, 0.55, 0.16], [k * PI / 1.5, 0, 0]])], at, move: (o, t) => { o.rotation.x = t * 13; } });
    const ship = { toy: [[lathe([[0, -4.3], [0.75, -3.8], [1.4, -2.4], [1.7, -0.4], [1.62, 1.4], [1.15, 3], [0.5, 4], [0, 4.25]], 40).rotateZ(-PI / 2), '#f3dcb0', [0, 0, 0]], ...ringOf(6, (a) => [taper([[-3.6, cos(a) * 0.95, sin(a) * 0.95], [-2, cos(a) * 1.57, sin(a) * 1.57], [0, cos(a) * 1.7, sin(a) * 1.7], [2, cos(a) * 1.48, sin(a) * 1.48], [3.7, cos(a) * 0.72, sin(a) * 0.72]], () => 0.09, 24, 8), '#c8483a']), [box, '#8a4f30', [0.2, -2.55, 0], [3, 0.75, 0.95]], [box, '#6a3a24', [0.2, -2.12, 0], [3.3, 0.14, 1.1]], ...[-1.2, 0.2, 1.6].flatMap((x) => [-0.4, 0.4].map((z) => [tube, '#5a3a2a', [x, -1.85, z], [0.035, 0.75, 0.035]])), [flat([[0, 0], [-1.5, 1.3], [-1.9, 1.2], [-1.7, 0]], 0.09), '#c8483a', [-2.7, 0.9, 0]], [flat([[0, 0], [-1.5, -1.1], [-1.9, -1], [-1.7, 0]], 0.09), '#c8483a', [-2.7, -0.9, 0]]], metal: [torus(1.72, 0.07), torus(1.45, 0.07)].map((g, i) => [g, brass, [i ? -2.3 : 0, 0, 0], 1, [0, PI / 2, 0]]), shine: [-0.7, 0.2, 1.1].map((x) => [ball, '#ffd980', [x, -2.5, 0.48], [0.19, 0.19, 0.05]]), kids: [prop([-1.55, -2.55, 0]), prop([-0.6, -1.4, 1.95]), prop([-0.6, -1.4, -1.95])] };
    const ring = (r, w, c, n, move) => ({ metal: [[torus(r, w, 80), c, [0, 0, 0], [1, 1, 1.5]], ...ringOf(n, (a) => [ball, '#fff0c0', [cos(a) * r, sin(a) * r, 0], w * 1.65])], move });
    const sphere = { metal: [[lathe([[1.7, -5.6], [1.75, -5.3], [0.75, -4.9], [0.4, -4], [0.62, -3.6], [0.3, -3.3]], 40), copper], [torus(3.55, 0.17, 90, PI), brass, [0, 0, 0], 1, [0, 0, PI]], ...[-3.55, 3.55].map((x) => [ball, brass, [x, 0, 0], 0.34])], toy: [[tube, '#7a4a36', [0, -5.9, 0], [2.4, 0.6, 2.4]]], ray: [[ball, '#4a3008', [0, 0, 0], 1.75]], neon: [[ball, '#ffc93c', [0, 0, 0], 0.95], ...[[0.4, 0.5, 0.72, 0.2], [-0.45, 0.2, 0.83, 0.25], [0.15, -0.45, 0.83, 0.18], [-0.3, 0.72, 0.55, 0.14], [0.65, -0.15, 0.7, 0.14]].map(([x, y, z, r]) => [ball, '#c97a10', [x, y, z], [r, r, 0.08]])],
      kids: [ring(3.1, 0.11, brass, 12, (o, t) => { o.rotation.set(t * 0.5, t * 0.32, 0); }), ring(2.65, 0.1, copper, 8, (o, t) => { o.rotation.set(0.9, -t * 0.7, t * 0.2); }), ring(2.2, 0.09, steel, 6, (o, t) => { o.rotation.set(-t * 0.85, 0.6, t * 0.4); }),
        ...[[1.65, 0.24, '#7fb7ff', 1.3, 0.4], [2.45, 0.32, '#ff8f6a', 0.8, -0.3], [3.35, 0.27, '#8fe0b0', 0.55, 0.2]].map(([r, s, c, v, k]) => ({ toy: [[ball, c, [0, 0, 0], s]], metal: [[torus(s * 1.6, 0.035, 36), brass, [0, 0, 0], 1, [1.2, 0.3, 0]]], move: (o, t) => { o.position.set(cos(t * v) * r, sin(t * v) * r * k, sin(t * v) * r); } }))] };
    const wall = { metal: [], kids: [[-7, 4.2, 5, 26, 0.16, brass], [1.05, 7.4, 3.6, 19, -0.219, copper], [0.35, -1.15, 4.9, 25, -0.1664, steel], [8.6, 3.9, 4.6, 24, 0.173, brass], [-13, -3, 3.7, 19, -0.219, copper], [14.6, 9.2, 3.2, 17, -0.245, steel]].map(([x, y, r, n, s, c], i) => ({ metal: [[gear(r, n, 0.7, 6), c], [tube, '#7a4a2c', [0, 0, 0], [r * 0.13, 1.3, r * 0.13], [PI / 2, 0, 0]], [torus(r * 0.2, r * 0.03), '#ffe0a0', [0, 0, 0.45]]], at: [x, y, (i % 3) * -0.9], move: (o, t) => { o.rotation.z = t * s; } })) };
    return [
      ...[0, 74].map((off) => ({ rig: wall, every: 148, off, y: -1, z: -47, size: 1.1 })),
      { rig: sphere, every: 96, off: 50, y: 4.6, z: -24, size: 1.1 },
      { rig: ship, fly: (o, t, c) => { const u = (t * 2.4 + 34) % 92 - 46; o.position.set(c.x + u, c.y + 6.2 + sin(t * 0.8) * 0.5, -21); o.rotation.set(sin(t * 0.7) * 0.05, -0.28, sin(t * 0.8 + 1) * 0.04); }, size: 1.1 },
      { rig: ship, fly: (o, t, c) => { const u = (t * 1.5 + 5) % 120 - 60; o.position.set(c.x - u, c.y + 10 + sin(t * 0.6 + 2) * 0.6, -44); o.rotation.set(0, PI + 0.2, 0); }, size: 1.2 },
    ];
  },
  8: () => {
    const pink = '#ff5fd8', cyan = '#4fe6ff', tower = (x, h, w, z, c, k) => [[box, '#1c1450', [x, h / 2 - 9, z], [w, h, w]], [box, '#2a1f70', [x, h - 8.7, z], [w * 0.7, 0.9, w * 0.7]]], lights = (x, h, w, z, c, k) => [...Array.from({ length: Math.floor(h / 0.62) }, (_, i) => [0, 1, 2, 3].filter((j) => (i * 13 + j * 7 + k * 5) % 5 > 1).map((j) => [box, (i * 3 + j + k) % 6 ? c : '#ffe9a0', [x + (j - 1.5) * w * 0.22, i * 0.62 - 8.6, z + w / 2 + 0.02], [w * 0.13, 0.26, 0.04]])).flat(), ...[-1, 1].map((s) => [box, c, [x + s * w / 2, h / 2 - 9, z + w / 2], [0.07, h, 0.07]])];
    const block = [[-19, 20, 4.4, 0, pink, 1], [-13, 14, 4, 2, cyan, 2], [-7.5, 23, 4.6, -2, '#a48bff', 3], [8, 17, 4.4, 1, pink, 4], [13.6, 24, 4.8, -2, cyan, 5], [19.6, 13, 4, 2, '#a48bff', 6]];
    const city = { toy: block.flatMap((b) => tower(...b)), neon: block.flatMap((b) => lights(...b)), kids: block.map(([x, h], i) => ({ neon: [[ball, '#ff4b5c', [0, 0, 0], 0.22]], at: [x, h - 7.7, 0], move: (o, t) => { o.scale.setScalar(0.3 + Math.max(0, sin(t * 3 + i * 1.7))); } })).concat([[-7.5, 14.4, 0], [13.6, 15.4, 2]].map(([x, y, k]) => ({ ray: [[new THREE.CylinderGeometry(2.6, 0.18, 24, 20, 1, true).translate(0, 12, 0), fade('#4a3f9a', '#000000', 0, 22)]], at: [x, y, -2], move: (o, t) => { o.rotation.z = sin(t * 0.6 + k) * 0.75; o.rotation.x = -0.25 + cos(t * 0.5 + k) * 0.2; } }))) };
    // The Holo-Pip: a giant mouse made of light.
    const pip = { toy: [[tube, '#2a1f70', [0, -5.6, 0], [3, 0.8, 3]], [tube, '#1c1450', [0, -7.6, 0], [2, 3.4, 2]]], neon: [[torus(3, 0.09, 80), cyan, [0, -5.2, 0], 1, [PI / 2, 0, 0]], [torus(2.3, 0.06, 80), pink, [0, -5.18, 0], 1, [PI / 2, 0, 0]]], ray: [[new THREE.CylinderGeometry(4.4, 1.9, 7.4, 48, 1, true), fade('#0f6a8a', '#000814', -3.7, 3.7), [0, -1.5, 0]]],
      kids: [{ holo: [[ball, cyan, [0, 0, 0], [2.3, 2.1, 2]], [ball, cyan, [0, -0.62, 1.55], [1.05, 0.75, 0.85]], ...[-1, 1].map((s) => [ball, cyan, [s * 1.9, 2, -0.2], [1.35, 1.35, 0.35]])],
        neon: [[ball, pink, [0, -0.36, 2.42], [0.34, 0.27, 0.22]], ...[-1, 1].flatMap((s) => [[ball, '#c23aa4', [s * 1.9, 2, 0.12], [0.9, 0.9, 0.12]], [ball, '#e8fdff', [s * 0.85, 0.42, 1.8], [0.4, 0.52, 0.16]], [ball, '#0b1140', [s * 0.8, 0.4, 1.95], [0.22, 0.3, 0.1]], ...[-0.16, 0, 0.16].map((k) => [tube, '#a8f2ff', [s * 1.75, -0.6 + k * 2, 1.9], [0.03, 1.7, 0.03], [0, 0, PI / 2 + s * k * 1.6]])]), [box, '#e8fdff', [-0.13, -1.25, 2.12], [0.22, 0.38, 0.1]], [box, '#e8fdff', [0.13, -1.25, 2.12], [0.22, 0.38, 0.1]]], at: [0, 0.6, 0], move: (o, t) => { o.rotation.y = sin(t * 0.55) * 0.75; o.rotation.z = sin(t * 0.9) * 0.06; o.position.y = 0.6 + sin(t * 1.3) * 0.25; const g = (t * 0.7 % 1) > 0.965; o.scale.set(g ? 1.12 : 1, g ? 0.93 : 1, 1); } }, ...[[4.2, 0.8, 0.3, pink], [4.8, -0.55, -0.35, cyan]].map(([r, s, k, c]) => ({ neon: [[torus(r, 0.045, 100, PI * 1.35), c], [ball, '#ffffff', [r, 0, 0], 0.16]], at: [0, 0.6, 0], move: (o, t) => { o.rotation.set(PI / 2 + k, sin(t * 0.4) * 0.15, t * s); } }))] };
    const cars = (mats) => { const n = 40, body = crowd(join([[box, '#ffffff', [0, 0, 0], [1.5, 0.3, 0.7]], [ball, '#17103a', [-0.05, 0.2, 0], [0.45, 0.24, 0.28]], [box, '#ffffff', [-0.6, 0.18, 0], [0.12, 0.2, 0.74]]]), mats.toy, n, ['#ff5fa8', '#3fc6ff', '#ffd23f', '#9a7bff', '#5bffb0', '#ff8a4a']), glow = crowd(join([[box, '#fff6c8', [0.78, 0, 0], [0.09, 0.13, 0.52]], [box, '#ff3f8f', [-0.78, 0, 0], [0.09, 0.13, 0.58]], [box, '#3fe6ff', [0, -0.2, 0], [1.15, 0.05, 0.5]]]), mats.neon, n), trail = crowd(new THREE.PlaneGeometry(1, 1), mats.trail ??= new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), n, ['#6a1450', '#0f4a66']), o = new THREE.Group(); trail.renderOrder = 28; o.add(body, glow, trail);
      return { obj: o, tick: (t) => { for (let i = 0; i < n; i++) { const lane = i % 5, dir = lane % 2 ? -1 : 1, z = [-13, -17, -30, -38, -22][lane], h = [5.2, 7.6, 8.4, 11, 10.4][lane], W = 50 + -z, x = ((((i * 23.7 + t * (9 + lane * 2.3 + (i % 3))) % (2 * W)) + 2 * W) % (2 * W) - W) * dir, y = h + sin(t * 1.3 + i * 2) * 0.35 + (i % 4) * 0.35, len = 4 + (i % 3) * 2; body.put(i, [x, y, z], 1, [0, dir > 0 ? 0 : PI, sin(t * 1.3 + i) * 0.05]); glow.put(i, [x, y, z], 1, [0, dir > 0 ? 0 : PI, 0]); trail.put(i, [x - dir * (len / 2 + 0.8), y, z], [len, 0.16, 1]); } for (const m of [body, glow, trail]) m.instanceMatrix.needsUpdate = true; } }; };
    const coach = (x, first) => [[taper([[x - 2.1, 0, 0], [x, 0, 0], [x + (first ? 2.6 : 2.1), first ? -0.18 : 0, 0]], (f) => (first ? 0.85 - Math.max(0, f - 0.6) * 1.7 : 0.85), 20, 24), '#e9e6ff']], strip = (x) => [[box, cyan, [x, 0.18, 0.82], [3.2, 0.34, 0.1]], [box, pink, [x, -0.4, 0.76], [4, 0.09, 0.08]]];
    const train = { toy: [0, -4.5, -9, -13.5].flatMap((x, i) => coach(x, !i)), neon: [0, -4.5, -9, -13.5].flatMap((x) => strip(x)).concat([[ball, '#fff6c8', [2.5, -0.2, 0.05], [0.2, 0.2, 0.3]]]) };
    const track = { toy: [[box, '#241a5a', [0, 0, 0], [170, 0.35, 0.9]]], neon: [[box, pink, [0, -0.02, 0.47], [170, 0.1, 0.05]], [box, cyan, [0, 0.19, 0], [170, 0.05, 0.2]]] };
    return [
      ...[10, 72].map((off) => ({ rig: city, every: 124, off, y: 0, z: -48, size: 1 })),
      { rig: pip, every: 96, off: 48, y: 4.4, z: -25, size: 1.05 },
      { make: cars, fly: (o, t, c) => { o.position.set(c.x, c.y - 2.5, 0); } },
      { rig: track, fly: (o, t, c) => { o.position.set(c.x, -2.9, -19); } },
      { rig: train, fly: (o, t, c) => { o.position.set(c.x + (t * 26 % 210) - 90, -1.75, -19); } },
    ];
  },
  9: () => {
    const gold = '#ffca45', stone = ['#e8bd74', '#dcae62', '#e8bd74', '#dcae62', '#f0c987'];
    const pyramid = { ray: [[new THREE.CylinderGeometry(1.5, 0.25, 26, 28, 1, true).translate(0, 13, 0), fade('#8a6a1c', '#000000', 0, 24), [0, 5.4, 0]]],
      kids: [...stone.map((c, i) => { const a = 4.7 - i * 0.86, h = 1.25; return { toy: [[new THREE.CylinderGeometry(a - 0.8, a, h, 4), c, [0, 0, 0], 1, [0, PI / 4, 0]]], metal: [[new THREE.CylinderGeometry(a + 0.05, a + 0.05, 0.13, 4), gold, [0, -h / 2, 0], 1, [0, PI / 4, 0]]], neon: [0, 1, 2, 3].flatMap((k) => Array.from({ length: Math.max(1, 4 - i) }, (_, j) => { const w = (j - (Math.max(1, 4 - i) - 1) / 2) * 0.95, d = (a - 0.4) * 0.707 + 0.02, b = k * PI / 2; return [[torus(0.17, 0.045, 18), ball, box][(i + j) % 3], '#5ff0ff', [sin(b) * d + cos(b) * w, 0, cos(b) * d - sin(b) * w], (i + j) % 3 ? [0.22, (i + j) % 3 === 1 ? 0.12 : 0.34, 0.06] : 1, [-0.56 * cos(b), b, 0]]; })), at: [0, -2.4 + i * h, 0], move: (o, t) => { const g = Math.max(0, sin(t * 0.55)) ** 0.7; o.position.y = -2.4 + i * h + g * i * 0.62; o.rotation.y = 0.5 + (i % 2 ? -1 : 1) * g * PI / 2 * (i ? 1 : 0.5); } }; }),
        { metal: [[new THREE.ConeGeometry(0.62, 0.95, 4), '#ffe07a', [0, 0, 0], 1, [0, PI / 4, 0]]], neon: [[ball, '#fff0a0', [0, -0.55, 0], 0.26]], move: (o, t) => { const g = Math.max(0, sin(t * 0.55)) ** 0.7; o.position.y = 3.95 + g * 3.8 + sin(t * 1.4) * 0.08; o.rotation.y = t * 1.1; } },
        ...[0, 1, 2, 3, 4, 5].map((k) => ({ toy: [[rock, '#d9a55a', [0, 0, 0], 0.32 + k % 3 * 0.16]], move: (o, t) => { const a = k * 1.05 + t * 0.35; o.position.set(cos(a) * 5.6, -1 + sin(t * 0.8 + k * 2) * 1.1, sin(a) * 5.6); o.rotation.set(t * 0.6 + k, t * 0.5, 0); } }))] };
    // A serpent as long as a train, leaping from dune to dune.
    const serpent = (mats) => { const snake = apep(mats), sand = crowd(ball, mats.dustM ??= new THREE.MeshStandardMaterial({ color: '#ffdf9a', roughness: 1 }), 44), L = 25, o = new THREE.Group(); o.add(snake.obj, sand);
      return { obj: o, tick: (t) => { const lead = (t * 8.5 + 20) % 128 - 50; snake.tick(t, lead);
        for (let i = 0; i < 44; i++) { const k = Math.round((lead - (i % 4) * 7) / (L / 2)) * L / 2 + (i % 2 ? 0.6 : -0.6), near = lead - k > -1.5 && lead - k < 32, h = (i * 0.618) % 1, u = (t * 1.1 + h * 5) % 1, a = i * 2.4; sand.put(i, [k + cos(a) * u * 2.6, -3.6 + (4 + h * 4) * u - 7 * u * u, sin(a) * u * 1.6 + 0.6], near ? 0.12 + sin(u * PI) * (0.3 + h * 0.3) : 0.0001); } sand.instanceMatrix.needsUpdate = true; } }; };
    return [
      { rig: pyramid, every: 96, off: 50, y: 4.2, z: -29, size: 1.12 },
      { make: scarab, fly: (o, t, c) => { const a = t * 0.42; o.position.set(c.x + 2 + sin(a) * 15, c.y + 5.4 + sin(a * 2.3) * 1.8, -15 + cos(a) * 5); o.rotation.set(0.32, cos(a) > 0 ? 0 : PI, 0); const v = sin(Math.atan2(cos(a) * 6, 1)); o.rotation.y = PI / 2 - v * PI / 2 + (v > 0 ? -0.1 : 0.1); o.rotation.z = cos(a * 2.3) * 0.18; }, size: 0.95 },
      { make: serpent, fly: (o, t, c) => { o.position.set(c.x, -4.2, -22); } },
    ];
  },
};

// The animals that take a moment to put together. Each is made on its own while nobody is waiting.
const HERDS = { 5: [whale], 6: [dragon], 9: [scarab, apep, cobra], 10: [owl, snail], 11: [stormBird], 12: [giantBlue, giantRose, rex, ptero, hatchling], 13: [crow] };
export const herd = (w) => HERDS[w] ?? [];

export class Wonders {
  constructor(scene, mats) { this.scene = scene; this.mats = mats; this.sets = {}; this.land = 0; this.x = 0; }
  // Built while nobody is waiting, then kept.
  prepare(w) {
    if (this.sets[w] || !CAST[w]) return this.sets[w];
    const root = new THREE.Group(), items = CAST[w]().map((c) => {
      const moves = [], made = c.make?.(this.mats), o = made?.obj ?? build(c.rig, this.mats, moves); if (c.size) o.scale.setScalar(c.size); if (c.yaw) o.rotation.y = c.yaw;
      o.traverse((q) => { q.castShadow = false; q.receiveShadow = false; }); root.add(o); return { ...c, o, moves, made };
    });
    root.visible = false; this.scene.add(root); return this.sets[w] = { root, items };
  }
  setLand(w) { if (this.sets[this.land]) this.sets[this.land].root.visible = false; this.land = w; const s = this.prepare(w); if (s) s.root.visible = true; }
  update(t, cam) {
    this.mats.clock.value = t; this.x = cam.position.x; const s = this.sets[this.land]; if (!s) return; const c = { x: cam.position.x, y: (cam.position.y - 3.4) * 0.7 };
    for (const i of s.items) {
      if (i.fly) i.fly(i.o, t, c);
      else { const x = Math.round((c.x - i.off) / i.every) * i.every + i.off; i.o.position.set(x, i.y + c.y * 0.6, i.z); i.o.visible = Math.abs(x - c.x) < 24 - i.z * 1.1; i.tick?.(i.o, t); if (!i.o.visible) continue; }
      i.made?.tick(t); for (const [o, f] of i.moves) f(o, t);
    }
  }
}
