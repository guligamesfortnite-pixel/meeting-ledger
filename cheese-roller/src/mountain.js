// Draws the two mountain worlds: the winding road, the slopes around it, everything that stands or moves there, and the cave.
import * as THREE from 'three';
import { matOf } from './beasts.js';
import { eagle, penguinShape, sheepShape, yeti } from './wildlife.js';
import { arcOf, ball, box, build, cone, curve, fade, flat, join, place, rock, shard, torus, tube } from './parts.js';
import { LANDS } from './lands.js';
import { EDGE, KICK, KICK_UP, LANE } from './road.js';

// mid and low are balls with fewer corners, for small things and for things that stand here in great numbers.
const PI = Math.PI, { sin, cos, abs, max, min, floor } = Math, smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[floor(Math.random() * a.length)], mid = new THREE.SphereGeometry(1, 16, 10), low = new THREE.SphereGeometry(1, 9, 6), dome = new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, 0, PI / 2);
const hash = (x, z) => { const s = sin(x * 127.1 + z * 311.7) * 43758.5453; return s - floor(s); };
const noise = (x, z) => { const i = floor(x), j = floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const rough = (x, z) => noise(x, z) * 0.62 + noise(x * 2.3 + 9, z * 2.3) * 0.27 + noise(x * 5.1, z * 5.1 + 4) * 0.11;
const COLS = [0, 1.4, 2.8, EDGE - 0.15, EDGE + 0.35, 6, 8, 10.5, 14, 19, 26, 35, 47, 63, 85, 118], OFFS = [...COLS.slice(1).reverse().map((v) => -v), ...COLS];
const MW = 5.5, MH = 6.3;   // half the width and the height of the cave

// How high the land lies this far to the side of the road.
function land(r, x, off) {
  const y = r.height(x), a = abs(off), d = a - EDGE - 0.4; if (d <= 0) return y; const side = off * r.wall > 0, n = rough(x * 0.045 + (side ? 0 : 40), off * 0.05 + r.x0), fine = (rough(x * 0.21, off * 0.23) - 0.5) * min(d, 7);
  if (r.down) return y + d * 0.14 + fine * 0.35 + (side ? 30 : 15) * smooth(d, 5, 62) * (0.35 + n * 1.2) - (side ? 0 : 10 * smooth(d, 60, 110));
  return side ? y + d * 0.3 + fine * 0.6 + 40 * smooth(d, 3, 62) * (0.3 + n * 1.3) : y - d * 0.16 + fine * 0.35 - 42 * smooth(d, 2.5, 60) * (0.7 + n * 0.6) + 52 * smooth(d, 72, 113) * n;
}
const C = (h) => new THREE.Color(h), INK = { grass: [C('#5fa83f'), C('#93cf57')], rock: [C('#8d7b6d'), C('#b9a48c')], snow: [C('#cfdff6'), C('#ffffff')], peak: [C('#8fa6d2'), C('#c3d2ee')], dirt: [C('#d3a566'), C('#e9c88d')], ice: [C('#b9cef0'), C('#f6faff')], cliff: [C('#6d7598'), C('#8f99bb')], deep: C('#20243a') };
const mix = (c, [a, b], n) => c.copy(a).lerp(b, n), two = new THREE.Color();
function paint(c, r, x, off, y) {
  const u = (x - r.x0) / (r.mouth - r.x0), n = rough(x * 0.13, off * 0.13 + 7), road = abs(off) < EDGE, steep = smooth(abs(land(r, x, off + 0.8) - land(r, x, off - 0.8)), 1.1, 2.1);
  if (r.down) { if (road) return mix(c, INK.ice, 0.55 + n * 0.45); mix(c, INK.snow, clamp(n * 1.5 - 0.1, 0, 1)); return c.lerp(mix(two, INK.cliff, n), steep * 0.75); }
  const snow = smooth(u + (n - 0.5) * 0.35 + max(0, y - r.height(x)) * 0.006, 0.6, 0.82), stone = max(steep, smooth(u + (n - 0.5) * 0.5, 0.4, 0.68)); if (road) { mix(c, INK.dirt, n); return c.lerp(mix(two, INK.rock, 0.6 + n * 0.4), stone * 0.6).lerp(mix(two, INK.peak, 0.7 + n * 0.3), snow * 0.8); }
  mix(c, INK.grass, clamp(n * 1.7 - 0.35, 0, 1)); return c.lerp(mix(two, INK.rock, n), stone).lerp(mix(two, INK.peak, 0.3 + n * 0.7), snow);
}

const fir = (snow) => [[tube, '#7a5236', [0, 0.4, 0], [0.16, 0.9, 0.16]], ...[0, 1, 2, 3].flatMap((k) => [[cone, snow ? ['#2c6f66', '#33796c', '#3b8474', '#448f7c'][k] : ['#2f7a3f', '#378a47', '#419a50', '#4caa5a'][k], [0, 1.25 + k * 0.78, 0], [1.25 - k * 0.27, 1.45, 1.25 - k * 0.27]], ...(snow ? [[cone, '#ffffff', [0, 1.56 + k * 0.78, 0], [0.86 - k * 0.19, 0.86, 0.86 - k * 0.19]]] : [])])];
const man = [[ball, '#ffffff', [0, 0.62, 0], 0.72], [ball, '#ffffff', [0, 1.5, 0], 0.5], [ball, '#ffffff', [0, 2.12, 0], 0.37], [cone, '#ff8a2a', [0, 2.1, 0.5], [0.08, 0.45, 0.08], [PI / 2, 0, 0]], [torus(0.4, 0.12, 28), '#e5473f', [0, 1.84, 0], 1, [PI / 2, 0, 0]], [tube, '#2c2a36', [0, 2.44, 0], [0.45, 0.06, 0.45]], [tube, '#2c2a36', [0, 2.68, 0], [0.3, 0.45, 0.3]], ...[[-0.13, 2.22], [0.13, 2.22]].map(([x, y]) => [ball, '#241d2c', [x, y, 0.33], 0.055]), ...[1.7, 1.48, 1.26].map((y) => [ball, '#241d2c', [0, y, 0.49], 0.06]), ...[-1, 1].map((s) => [curve([[s * 0.4, 1.6, 0], [s * 0.8, 1.85, 0.05], [s * 1.05, 2.2, 0.1]], 0.045), '#6b4a34'])];
const penguin = (scarf) => ({ geo: penguinShape(scarf) });

// What stands in the way. Everything faces +z here and is turned towards the mouse later.
const THINGS = {
  rock: (d) => ({ toy: [[rock, d ? '#8089ad' : '#8f7f72', [0, 0.8, 0], [1.05, 1.1, 0.95]], [rock, d ? '#99a3c6' : '#a8968a', [0.55, 0.35, 0.45], 0.5], [rock, d ? '#737ca0' : '#7d6e63', [-0.6, 0.35, 0.3], 0.45], [ball, d ? '#ffffff' : '#7cbf4c', [0, 1.65, -0.05], [0.72, 0.28, 0.62]]] }),
  boulder: () => ({ toy: [[rock, '#a48c78', [0, 0, 0], 1.02], ...[0, 2.1, 4.2].flatMap((a) => [-1, 1].flatMap((s) => [[ball, '#ffffff', [sin(a + s * 0.34) * 0.9, cos(a + s * 0.34) * 0.9 * 0 + 0.22 * cos(a), cos(a + s * 0.34) * 0.9], 0.2]])).slice(0, 2), [ball, '#22161e', [0.36, 0.24, 1], 0.1], [ball, '#22161e', [-0.36, 0.24, 1], 0.1], [curve([[-0.35, -0.3, 0.9], [0, -0.18, 1.02], [0.35, -0.3, 0.9]], 0.06), '#22161e'], ...[-1, 1].map((s) => [box, '#5c4a3e', [s * 0.33, 0.5, 0.93], [0.42, 0.11, 0.12], [0, 0, s * 0.45]])] }),
  snowman: () => ({ toy: man, size: 1.05 }), tree: () => ({ toy: fir(true), size: 1.25 }), walker: () => penguin(pick(['#ee4b4b', '#ffca45', '#3f9fe8'])),
  log: () => ({ toy: [[tube, '#8a5f3c', [0, 0.27, 0], [0.27, 8.7, 0.27], [0, 0, PI / 2]], ...[-1, 1].flatMap((s) => [[tube, '#e2bd8c', [s * 4.36, 0.27, 0], [0.22, 0.04, 0.22], [0, 0, PI / 2]], [torus(0.12, 0.02, 20), '#b98a5a', [s * 4.39, 0.27, 0], 1, [0, PI / 2, 0]]]), ...[-3.2, -1.1, 0.8, 2.7].map((x) => [ball, '#7cbf4c', [x, 0.48, 0], [0.55, 0.1, 0.2]]), [curve([[1.8, 0.4, 0], [1.9, 0.75, 0.1], [2.15, 0.95, 0.1]], 0.07), '#8a5f3c'], [ball, '#5fae4a', [2.2, 1, 0.1], [0.2, 0.08, 0.12]]] }),
  fence: () => ({ toy: [...arcOf(10, (a, i) => [box, i % 2 ? '#ffffff' : '#ee4b4b', [-3.9 + i * 0.868, 0.38, 0], [0.86, 0.26, 0.12]]), ...[-4.3, -2.15, 0, 2.15, 4.3].map((x) => [box, '#8a5f3c', [x, 0.28, -0.08], [0.16, 0.62, 0.16]])] }),
};

// The great things beside the road. off: metres from the middle, on the wall side when positive. at: how far along, 0 to 1.
const SIGHTS = {
  false: () => {
    const st = '#b5aa98', sd = '#988c7b', gold = '#ffca45', balloon = (a, b, hole) => ({ toy: [[ball, a, [0, 0, 0], [3, 3.3, 3]], ...arcOf(9, (q, i) => [ball, b, [cos(q) * 2.75 * cos(0.5 * sin(i * 2)), sin(i * 2) * 1.5, sin(q) * 2.75 * cos(0.5 * sin(i * 2))], 0.62]), [cone, a, [0, -3, 0], [1.5, 1.6, 1.5], [PI, 0, 0]], [box, '#a8703c', [0, -5, 0], [1.3, 1, 1.3]], [torus(0.72, 0.1, 24), hole, [0, -4.45, 0], [1, 1, 1], [PI / 2, 0, 0]], ...[-1, 1].flatMap((s) => [-1, 1].map((k) => [tube, '#6b4a34', [s * 0.5, -4, k * 0.5], [0.035, 1.4, 0.035]])), [mid, '#cbbfc4', [0, -4.05, 0], 0.42], ...[-1, 1].map((s) => [ball, '#ffb3bf', [0, -3.68, s * 0.32], [0.09, 0.24, 0.24]])], neon: [[cone, '#ffb03a', [0, -3.35, 0], [0.18, 0.6, 0.18]]] });
    const king = { toy: [[rock, sd, [0, 0.4, 0], [4.6, 1.9, 4]], [box, st, [0, 2.3, 0], [5, 1.2, 4]], [ball, st, [0, 5.2, 0], [2.3, 3, 2]], [ball, '#c9bfae', [0, 4.9, 0.7], [1.5, 2.1, 1.5]], [curve([[-1.9, 6.2, 0.4], [-2.6, 4.7, 1.1], [-1.4, 4.2, 2]], 0.6), st], [curve([[1.9, 6.2, 0.4], [2.8, 5.4, 1.2], [3, 6.4, 1.7]], 0.6), st], ...[-1, 1].map((s) => [ball, sd, [s * 1.2, 2.95, 1.6], [0.9, 0.5, 1.2]])], metal: [[tube, gold, [3.1, 6, 1.8], [0.17, 9, 0.17]], [flat([[-1.5, -0.9], [1.6, -0.9], [-1.5, 1.2]], 0.8, 0.12), gold, [3.1, 11.4, 1.8]]], ray: [[ball, '#4a3408', [3.1, 11.3, 1.8], 2.6]],
      kids: [{ toy: [[ball, st, [0, 0, 0], [1.9, 1.75, 1.7]], [ball, sd, [0, -0.35, 1.5], [0.8, 0.6, 0.7]], [ball, '#6f6458', [0, -0.15, 2.15], 0.27], ...[-1, 1].flatMap((s) => [[tube, st, [s * 1.75, 1.6, -0.2], [1.15, 0.45, 1.15], [PI / 2, 0, 0]], [tube, sd, [s * 1.75, 1.6, 0.05], [0.8, 0.1, 0.8], [PI / 2, 0, 0]], [box, sd, [s * 0.75, 0.75, 1.4], [0.9, 0.2, 0.3], [0, 0, s * -0.2]]])], metal: [[torus(1.1, 0.24, 40), gold, [0, 1.6, 0], 1, [PI / 2, 0, 0]], ...arcOf(7, (a) => [cone, gold, [cos(a) * 1.1, 2.2, sin(a) * 1.1], [0.3, 1.2, 0.3]])], neon: [...[-1, 1].map((s) => [ball, '#ffd23f', [s * 0.72, 0.3, 1.5], [0.28, 0.32, 0.18]]), ...arcOf(7, (a, i) => [ball, ['#ff5f7d', '#5fe0ff'][i % 2], [cos(a) * 1.1, 2.85, sin(a) * 1.1], 0.17])], at: [0, 9, 0.2], move: (o, t) => { o.rotation.y = sin(t * 0.5) * 0.35; o.rotation.z = sin(t * 0.8) * 0.04; } }] };
    const fall = { toy: [[rock, '#8d7b6d', [-3.2, 4, -1], [3, 6.5, 2.6]], [rock, '#9c8a7a', [3.3, 3.4, -1], [2.8, 5.8, 2.4]], [rock, '#7f6f62', [0, 8, -2.2], [4.5, 3, 2]], [ball, '#6fb64a', [-3.1, 10, -1], [2.2, 0.8, 1.8]], [ball, '#7cc552', [3.2, 8.7, -1], [2, 0.7, 1.7]], [ball, '#6fb64a', [0, 10.6, -2.2], [3.2, 0.8, 1.6]]], shine: [[box, '#6fd0f0', [0, 5, -0.6], [2.7, 11, 0.4]], [ball, '#5fc4ea', [0, 0.1, 0.8], [3.4, 0.35, 2.2]]], kids: [...arcOf(14, (a, i) => ({ neon: [[box, '#d8f6ff', [0, 0, 0], [0.13, 1.6, 0.08]]], move: (o, t) => { const u = (t * (0.7 + (i % 3) * 0.12) + i * 0.37) % 1; o.position.set(-1.15 + (i * 0.618 % 1) * 2.3, 10.2 - u * u * 10, -0.32); } })), ...arcOf(9, (a, i) => ({ toy: [[ball, '#f4fcff', [0, 0, 0], 0.75]], move: (o, t) => { const u = (t * 0.7 + i / 9) % 1; o.position.set(cos(i * 2.4) * (0.7 + u * 1.6), u * 1.6, 0.4 + abs(sin(i * 2.4)) * (0.5 + u)); o.scale.setScalar(max(0.001, sin(u * PI)) * (0.7 + u * 0.7)); } }))] };
    const car = { toy: [[box, '#ee4b4b', [0, -2.6, 0], [2.4, 1.7, 1.7]], [box, '#ffffff', [0, -1.72, 0], [2.6, 0.22, 1.9]], [box, '#ffffff', [0, -3.4, 0], [2.5, 0.2, 1.8]], [tube, '#4a4450', [0, -0.85, 0], [0.07, 1.7, 0.07]], [ball, '#cbbfc4', [0.2, -2.4, 0], 0.5]], shine: [-1, 1].map((s) => [box, '#ffe7a8', [0, -2.4, s * 0.86], [1.7, 0.75, 0.05]]) };
    return [{ rig: fall, at: 0.16, off: 13, size: 1.05 }, { rig: king, at: 0.5, off: 15, size: 1.15 }, ...[[0.12, -20, 6, 0], [0.34, -30, 10, 2], [0.52, -19, 5, 4], [0.74, -27, 11, 1]].map(([at, off, up, k], i) => ({ rig: balloon(...[['#ffca45', '#e89a24', '#ee4b4b'], ['#ff8a5a', '#e0603a', '#ffd23f'], ['#ffe07a', '#f0b63a', '#3f9fe8'], ['#8fd0ff', '#5fa8e8', '#ffffff']][i]), at, off, up, face: 0, tick: (o, t) => { o.position.y += sin(t * 0.7 + k) * 1.1; o.rotation.set(sin(t * 0.6 + k) * 0.05, t * 0.15 + k, 0); } })),
      { rig: { beast: eagle }, size: 1.5, fly: (o, t, r, px) => { const a = t * 0.55, x = px + 30 + cos(a) * 13; o.position.set(x, r.height(px + 24) + 9.5 + sin(t * 0.8) * 1.2, r.centre(px + 26) + sin(a) * 13); o.rotation.set(0.35, a * -1 - PI / 2, 0, 'YXZ'); } },
      ...[0, 1, 2, 3].map((k) => ({ rig: car, fly: (o, t, r) => { const L = r.mouth - r.x0 - 20, x = r.mouth - 14 - (t * 4 + k * L / 4) % L; o.position.set(x, r.height(x) + 10.5, r.centre(x) - r.wall * 12); o.rotation.set(sin(t * 1.4 + k) * 0.07, 0, 0); } }))];
  },
  true: () => {
    const ice = '#a8dcff', tower = (x, z, r, h) => [[tube, ice, [x, h / 2, z], [r, h, r]], [tube, '#d8f0ff', [x, h, z], [r * 1.2, 0.5, r * 1.2]], [cone, '#5fa0ee', [x, h + r * 1.6, z], [r * 1.35, r * 3.2, r * 1.35]]], win = (x, y, z) => [[box, '#ffd27a', [x, y, z], [0.6, 1.1, 0.12]], [ball, '#ffd27a', [x, y + 0.55, z], [0.3, 0.32, 0.07]]];
    const castle = { shine: [[box, '#8fc8f4', [0, 3, 0], [11, 7, 5]], ...tower(-5.6, 1.6, 1.5, 11), ...tower(5.6, 1.6, 1.5, 12.5), ...tower(0, -0.5, 2.3, 17), ...tower(-2.9, 0.4, 1, 13), ...tower(3, 0.4, 1, 14.5)].map(([g, c, ...q]) => [g, two.set(c).multiplyScalar(0.62).getStyle(), ...q]), toy: [[ball, '#ffffff', [0, -0.6, 0], [10, 1.6, 6]], ...[-4, -2, 2, 4].map((x) => [box, '#ffffff', [x, 6.8, 2.2], [1.1, 0.9, 0.8]]), [box, '#3a4a80', [0, 1.7, 2.55], [2.4, 3.4, 0.12]], [ball, '#3a4a80', [0, 3.4, 2.55], [1.2, 1.1, 0.07]]], neon: [...win(-5.6, 5, 3.1), ...win(-5.6, 8.5, 3.1), ...win(5.6, 6, 3.1), ...win(5.6, 9.5, 3.1), ...win(0, 11, 1.85), ...win(0, 14, 1.85), ...win(-3.2, 4.4, 2.55), ...win(3.2, 4.4, 2.55)], ray: [[ball, '#123258', [0, 8, 0], [11, 12, 6]]], kids: [{ neon: [[crystalStar(), '#c8f0ff', [0, 0, 0], 1.3]], at: [0, 25.5, -0.5], move: (o, t) => { o.rotation.y = t; o.position.y = 25.5 + sin(t * 1.2) * 0.5; } }] };
    const chair = { toy: [[tube, '#4a4450', [0, -1.2, 0], [0.06, 2.4, 0.06]], [box, '#ffca45', [0, -2.5, 0], [0.9, 0.16, 2]], [box, '#ffca45', [-0.42, -2.05, 0], [0.12, 0.8, 2]], ...[-0.5, 0.5].flatMap((z, i) => [[mid, ['#ee4b4b', '#3f9fe8'][i], [0, -2.1, z], [0.36, 0.42, 0.36]], [mid, '#cbbfc4', [0.03, -1.55, z], 0.32], ...[-1, 1].map((s) => [mid, '#ffb3bf', [-0.02, -1.25, z + s * 0.25], [0.07, 0.18, 0.18]])])] };
    return [{ rig: castle, at: 0.55, off: -31, size: 1.25, up: 1 }, { rig: { beast: yeti }, size: 0.95, fly: (o, t, r, px) => { const u = (px - r.x0) / (r.mouth - r.x0), away = 26 * smooth(u, 0.62, 0.72) + 26 * (1 - smooth(u, 0.12, 0.22)), x = px + 15 + sin(t * 0.7) * 3, off = r.wall * (9.2 + sin(t * 0.45) * 1 + away); o.visible = away < 25.5; o.position.set(x, land(r, x, off) + abs(sin(t * 7)) * 0.4, r.centre(x) + off); o.rotation.set(0.1, PI / 2 - r.turn(x) + r.wall * 0.45, 0); } },
      ...[0, 1, 2, 3, 4, 5, 6].map((k) => ({ rig: chair, fly: (o, t, r) => { const L = r.mouth - r.x0 - 20, x = r.x0 + 8 + (t * 3 + k * L / 7) % L; o.position.set(x, r.height(x) + 9.5, r.centre(x) - r.wall * 11); o.rotation.set(sin(t * 1.5 + k) * 0.08, PI, 0); } }))];
  },
};
function crystalStar() { return flat(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2 + PI / 2, q = i % 2 ? 0.4 : 1.2; return [cos(a) * q, sin(a) * q]; }), 0.3, 0.08); }

const igloo = [[dome, '#eaf3ff', [0, 0, 0], [1.7, 1.45, 1.7]], ...[0.35, 0.75, 1.1].map((y) => [torus(1.7 * Math.sqrt(1 - (y / 1.45) ** 2) + 0.01, 0.035, 40), '#b4cbee', [0, y, 0], 1, [PI / 2, 0, 0]]), [tube, '#eaf3ff', [0, 0.35, 1.7], [0.8, 0.9, 0.75], [PI / 2, 0, 0]]];

export class Mountain {
  constructor(scene, mats, world) {
    this.scene = scene; this.m = mats; this.world = world; this.lands = mats.lands; this.on = false; this.dark = 0; this.road = null; this.todo = []; this.sights = {}; this.props = {};
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root);
    // The ground gets fine grain from its place in the world, so it never looks like plain plastic.
    const grain = (o, k) => { const s = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, ...o }); s.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; float hh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1., 0.)), f.x), mix(hh(i + vec2(0., 1.)), hh(i + 1.), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n vec2 g = vAt.xz${k ? ' + vAt.y' : ''}; float grit = nn(g * 1.3) * .5 + nn(g * 4.1) * .3 + nn(g * 11.) * .2; diffuseColor.rgb *= .8 + .4 * grit;`); }; return s; };
    this.soil = grain({}, 0); this.stone = grain({ flatShading: true, side: THREE.DoubleSide }, 1);
    this.end = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, col: { value: new THREE.Color() } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float t; uniform vec3 col; varying vec2 v; void main(){ float r = length(v), a = atan(v.y, v.x), s = .5 + .5 * sin(a * 9. + sin(a * 4. + t) * 2.); gl_FragColor = vec4(mix(col * 1.2, vec3(2.2), smoothstep(.75, .1, r)) + s * .2, smoothstep(1., .55, r + s * .12)); }' });
    // Snow that blows past, and far mountains that never come closer.
    const N = 420, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: N * 3 }, Math.random), 3)); this.flakeU = { t: { value: 0 }, cam: { value: new THREE.Vector3() }, px: { value: 1 }, much: { value: 0 } };
    this.flakes = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.flakeU, vertexShader: 'uniform float t, px, much; uniform vec3 cam; varying float a; void main(){ vec3 b = vec3(44., 20., 40.), p = position * b; float k = position.x * 40.; p += vec3(-t * 2., -t * (1.6 + position.z), sin(t + k) * .8); p = mod(p - cam, b) - b * .5 + cam; vec4 m = viewMatrix * vec4(p, 1.); a = step(position.y * .97, much) * smoothstep(.8, 3., -m.z) * .9; gl_Position = projectionMatrix * m; gl_PointSize = px * (.07 + .09 * position.x) / -m.z; }', fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(1.05, 1.08, 1.15, a * smoothstep(.5, .2, r)); }' }));
    this.flakes.frustumCulled = false; this.flakes.renderOrder = 56; this.root.add(this.flakes);
    this.far = { false: this.range(['#6f93b8', '#ffffff', '#8fb0cc']), true: this.range(['#3f4684', '#a9b4ea', '#565ea0']) }; for (const o of Object.values(this.far)) this.root.add(o);
  }
  range([low, snow, mid]) {
    const g = new THREE.Group(), geo = [0, 1, 2].map((k) => { const q = new THREE.ConeGeometry(1, 1, 22, 9).translate(0, 0.5, 0).toNonIndexed(), P = q.attributes.position, col = [], A = C(low), B = C(snow), M = C(mid), c = new THREE.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise(x * 3.1 + k * 9 + 20, y * 4 + z * 3.1 + 20) - 0.5; if (y < 0.99) P.setXYZ(i, x * (1 + n * 0.7), y + n * 0.13, z * (1 + n * 0.7)); }
      for (let i = 0; i < P.count; i += 3) { const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, n = noise(x * 5 + 30, z * 5 + 30) * 0.3, lit = z > 0 ? 1 : 0.8; c.copy(A).lerp(M, y * 2).lerp(B, smooth(y + n, 0.55, 0.68)).multiplyScalar(lit * (0.92 + hash(i, k) * 0.12)); for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b); }
      q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return q; });
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); for (let i = 0; i < 17; i++) { const o = new THREE.Mesh(geo[i % 3], m), a = -1.5 + i / 16 * 3 + rand(-0.06, 0.06), h = 62 + hash(i, 3) * 70, w = 58 + hash(i, 8) * 45; o.position.set(cos(a) * 325, -34, sin(a) * 325); o.scale.set(w, h, w); o.rotation.y = i * 2; o.renderOrder = -60; g.add(o); } g.visible = false; return g;
  }

  // Everything that stays the same on every road is made once.
  sight(down) {
    if (this.sights[down]) return this.sights[down]; const g = new THREE.Group(); g.visible = false; this.root.add(g);
    const list = SIGHTS[down]().map((s) => { const moves = [], o = build(s.rig, this.lands, moves); if (s.size) o.scale.setScalar(s.size); g.add(o); return { ...s, o, moves }; }); return this.sights[down] = { g, list };
  }
  prop(k, parts) { return this.props[k] ??= join(parts); }
  thing(kind, down) { const k = kind + down; this.kinds ??= {}; const d = this.kinds[k] ??= THINGS[kind](down); return build(d, this.lands); }

  clear() { if (!this.body) return; this.body.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep && o.userData.mine) o.geometry.dispose(); }); this.body.removeFromParent(); this.body = null; this.road = null; }
  mesh(pos, idx, col, mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const o = new THREE.Mesh(g, mat); o.userData.mine = true; o.receiveShadow = true; o.frustumCulled = false; this.body.add(o); return o; }

  // Builds one road with everything along it.
  prepare(r) { while (this.work(r)); this.road = r; }
  // The same road can come from the course itself or from the copy that runs ahead.
  same(r) { return !!this.road && this.road.x0 === r.x0 && this.road.down === r.down && this.road.items.length === r.items.length; }
  ready(r) { return this.same(r) && !this.todo.length; }
  // One piece at a time, so the game never has to wait. True while there is more to do.
  work(r) {
    if (!this.same(r)) { this.clear(); this.road = r; const c = new THREE.Color(); this.body = new THREE.Group(); this.root.add(this.body); this.todo = [() => this.sight(r.down), () => this.ground(r, c), () => this.cave(r, c), () => this.dress(r, r.mouth - r.x0, this.lands), () => this.obstacles(r)]; }
    this.todo.shift()?.(); return this.todo.length > 0;
  }
  ground(r, c) {
    const down = r.down, along = r.mouth - r.x0;
    const xs = []; for (let x = r.x0 - 34; x < r.mouth; x += 2) if (!r.gaps.some((g) => x > g.x0 - 0.3 && x < g.x1 + 0.3)) xs.push([x, 0]); xs.push([r.mouth, 0], [r.mouth + 1.5, 0]); for (const g of r.gaps) xs.push([g.x0, 0], [g.x0 + 0.02, 1], [g.x1 - 0.02, 1], [g.x1, 0]); xs.sort((p, q) => p[0] - q[0]);
    const pos = [], col = [], idx = [], W = OFFS.length;
    xs.forEach(([x, deep], i) => OFFS.forEach((off, j) => { let y = land(r, x, off); paint(c, r, x, off, y); if (deep) { const k = 1 - smooth(abs(off), 11, 24); y -= 11 * k; c.lerp(INK.deep, k * 0.9); } pos.push(x, y, r.centre(x) + off); col.push(c.r, c.g, c.b); if (i && j) { const o = i * W + j; idx.push(o - W - 1, o - W, o, o - W - 1, o, o - 1); } }));
    this.mesh(pos, idx, col, this.soil);
    for (const s of this.sights[down].list) if (s.at !== undefined) { const x = r.x0 + along * s.at, off = s.off * r.wall; s.home = [x, land(r, x, clamp(off, -16, 40)) + (s.up ?? 0) - (s.off > 0 ? 0.6 : 0), r.centre(x) + off]; s.o.position.set(...s.home); if (s.face === undefined) s.o.rotation.y = off < 0 ? -0.95 : -2.2; }
  }

  // The mountain face with the cave in it, shaped like a giant mouse, and the tunnel behind.
  cave(r, c) {
    const H = r.height(r.mouth), xm = r.mouth, n = 40, rings = [1, 1.13, 1.45, 2, 2.9, 4.2, 6, 8.5, 12, 16], down = r.down, pos = [], col = [], idx = [];
    rings.forEach((f, k) => { for (let j = 0; j <= n; j++) { const a = -0.22 + j / n * (PI + 0.44), q = noise(j * 0.45 + 3, k * 0.8 + r.x0) - 0.5, pk = smooth(k, 3, 7), z = cos(a) * MW * f * (1 + (k > 1 ? q * 0.22 : 0)), y = lerp(sin(a), max(-0.25, 1.18 - abs(cos(a)) * 1.3 + (a < 0 || a > PI ? -0.2 : 0)), pk) * MH * f * (1 + (k > 1 ? q * 0.24 : 0)) * (down ? 1 - 0.32 * pk : 1); pos.push(xm + (f - 1) * 2.1 + (k > 0 ? q * min(9, f * 1.6) : 0), H + y, z);
      const snow = smooth(y + q * 26, down ? 9 : 26, down ? 26 : 46); mix(c, down ? INK.cliff : INK.rock, 0.5 + q).lerp(INK[down ? 'snow' : 'peak'][1], snow); if (!k) c.multiplyScalar(0.45); col.push(c.r, c.g, c.b); if (k && j) { const o = k * (n + 1) + j; idx.push(o - n - 2, o - n - 1, o, o - n - 2, o, o - 1); } } });
    this.mesh(pos, idx, col, this.stone);
    const tp = [], tc = [], ti = [], steps = 26, long = r.x1 + 12 - xm; for (let i = 0; i <= steps; i++) for (let j = 0; j <= 20; j++) { const x = xm + long * i / steps, a = -0.22 + j / 20 * (PI + 0.44), q = noise(i * 0.8, j * 0.7 + 5) - 0.5, k = i ? 1 + q * 0.34 : 1; tp.push(x, H + sin(a) * MH * k, cos(a) * MW * k); c.set('#4a3f78').lerp(C('#7a5fae'), q + 0.5); tc.push(c.r, c.g, c.b); if (i && j) { const o = i * 21 + j; ti.push(o - 22, o - 21, o, o - 22, o, o - 1); } }
    this.mesh(tp, ti, tc, this.stone);
    const fp = [], fc = [], fi = []; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 6; j++) { const x = xm + 1 + (long - 1) * i / 14; fp.push(x, H, (j / 3 - 1) * 6); c.set('#6a5a9a').lerp(C('#8f7cc4'), hash(i, j)); fc.push(c.r, c.g, c.b); if (i && j) { const o = i * 7 + j; fi.push(o - 8, o - 7, o, o - 8, o, o - 1); } } this.mesh(fp, fi, fc, this.soil);
    // Glowing crystals in the colour of the world that waits outside.
    const glow = LANDS[r.to].glow, tones = [glow, '#7fe6ff', '#c08aff', glow], list = []; for (let i = 0; i < 54; i++) { const s = i % 2 ? 1 : -1, x = xm + 3 + i * (long - 8) / 54 + rand(-0.4, 0.4), k = rand(0.5, 1.2), top = i % 5 === 0, ink = '#' + C(pick(tones)).multiplyScalar(0.72).getHexString(); list.push(top ? [[x, H + 6, s * rand(0.5, 2.4)], [k * 0.4, k, k * 0.4], [PI + rand(-0.3, 0.3), 0, 0], ink] : [[x, H - 0.1, s * rand(4.4, 5)], [k * 0.45, k * 1.3, k * 0.45], [s * -rand(0.1, 0.5), rand(0, 3), rand(-0.3, 0.3)], ink]); }
    this.lands.many(this.body, this.prop('shard', shard('#ffffff', [0, 0, 0])), this.lands.shine, list);
    this.end.uniforms.col.value.set(glow); const e = new THREE.Mesh(new THREE.CircleGeometry(1, 48), this.end); e.userData.mine = true; e.scale.setScalar(7.5); e.position.set(r.x1 + 3, H + 2.6, 0); e.rotation.y = -PI / 2; e.renderOrder = 37; this.body.add(e);
    const st = down ? '#9aa4cc' : '#b5a48e', sd = down ? '#7680aa' : '#94836f', face = build({ toy: [...[-1, 1].flatMap((s) => [[tube, st, [s * 5.6, 11.4, 0.6], [2.7, 1.2, 2.7], [PI / 2, 0, 0]], [tube, sd, [s * 5.6, 11.4, 1.25], [1.9, 0.2, 1.9], [PI / 2, 0, 0]], [box, sd, [s * 2.5, 10.2, 1.5], [2.2, 0.5, 0.8], [0, 0, s * -0.25]]]), [ball, sd, [0, 7.6, 1.6], [0.95, 0.65, 0.7]], ...arcOf(13, (a, i) => { const q = i / 12 * PI; return [rock, i % 2 ? st : sd, [cos(q) * (MW + 0.5), sin(q) * (MH + 0.4), 0.4], [1.05, 0.95, 1.1]]; }), ...[-0.75, 0.75].map((x) => [box, '#fff6e0', [x, 5.75, 1.1], [1.25, 1.5, 0.4]])], neon: [...[-1, 1].map((s) => [ball, '#ffd23f', [s * 2.5, 9, 1.45], [0.72, 0.8, 0.4]]), ...[-1, 1].map((s) => [cone, '#ff9a2e', [s * 7.1, 3.5, 1.8], [0.4, 1.3, 0.4]])], kids: [{ toy: [-1, 1].map((s) => [tube, '#6b4a34', [s * 7.1, 1.4, 1.8], [0.2, 3.2, 0.2]]) }] }, this.lands); face.position.set(xm + 0.4, H, 0); face.rotation.y = -PI / 2; this.body.add(face);
  }

  dress(r, along, L) {
    const down = r.down, b = this.body, spots = (n, f) => { const out = []; for (let i = 0; i < n * 3 && out.length < n; i++) { const x = r.x0 + rand(-10, along - 4), u = (x - r.x0) / along, o = f(x, u); if (o) out.push(o); } return out; };
    const stand = (x, off, s, c, sink = 0.15, turn = rand(0, 6)) => [[x, land(r, x, off) - sink * s, r.centre(x) + off], s, [0, turn, 0], c], either = (a, z) => (Math.random() < 0.5 ? -1 : 1) * rand(a, z), clear = (x, off) => !r.gaps.some((g) => x > g.x0 - 1.5 && x < g.x1 + 1.5 && abs(off) < 22);
    const tones = ['#ffffff', '#e4ffe0', '#d8ecd8', '#fff8dc'], tree = (near, far, need) => (x, u) => { const off = either(near, far); return need(u, off) && clear(x, off) ? stand(x, off, rand(1, 1.9), pick(tones)) : null; };
    if (!down) {
      L.many(b, this.prop('fir', fir(false)), L.toy, spots(150, tree(7.5, 42, (u, off) => Math.random() > u * 1.5 && (off * r.wall > 0 || abs(off) < 17))), true); L.many(b, this.prop('firw', fir(true)), L.toy, spots(70, tree(7.5, 36, (u, off) => u > 0.5 && (off * r.wall > 0 || abs(off) < 14))), true);
      L.many(b, this.prop('bush', [[mid, '#5fae45', [0, 0.35, 0], [0.7, 0.55, 0.6]], [mid, '#74c152', [0.45, 0.25, 0.2], [0.45, 0.4, 0.4]], [mid, '#4f9a3c', [-0.45, 0.25, 0.1], [0.45, 0.38, 0.4]]]), L.toy, spots(70, (x, u) => { const off = either(5.4, 16); return u < 0.6 && clear(x, off) && stand(x, off, rand(0.6, 1.3), '#ffffff'); }));
      L.many(b, this.prop('bloom', [[tube, '#4f9a3c', [0, 0.18, 0], [0.025, 0.36, 0.025]], ...arcOf(5, (a) => [low, '#ffffff', [cos(a) * 0.12, 0.38, sin(a) * 0.12], [0.1, 0.04, 0.1]]), [low, '#ffca45', [0, 0.4, 0], 0.07]]), L.toy, spots(230, (x, u) => { const off = either(4.7, 11); return u < 0.55 && clear(x, off) && stand(x, off, rand(0.8, 1.6), pick(['#ff7fae', '#ffffff', '#ffd23f', '#b79bff', '#ff8a5a']), 0); }));
      const flock = spots(11, (x, u) => { const off = r.wall * rand(7, 13); return u < 0.5 && clear(x, off) && stand(x, off, rand(0.9, 1.25), '#ffffff', 0.05); }); this.flock = flock.length ? Object.entries(sheepShape()).map(([k, g]) => { const o = new THREE.InstancedMesh(g, matOf(L, k), flock.length); o.frustumCulled = false; o.castShadow = k === 'suede'; b.add(o); return [o, flock]; }) : [];
    } else {
      L.many(b, this.prop('firw', fir(true)), L.toy, spots(230, tree(7.4, 46, () => true)), true);
      const homes = [0.1, 0.3, 0.46, 0.78].map((u, i) => [r.x0 + along * u, (i % 2 ? 1 : -1) * r.wall * 9.5]).filter(([x, off]) => clear(x, off)), toRoad = (off) => (off < 0 ? -0.5 : PI + 0.5);
      L.many(b, this.prop('igloo', igloo), L.toy, homes.map(([x, off]) => stand(x, off, 1.25, '#ffffff', 0.2, toRoad(off))), true); L.many(b, this.prop('door', [[tube, '#ffffff', [0, 0.35, 2.09], [0.52, 0.04, 0.5], [PI / 2, 0, 0]]]), L.bulbGlow ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.15, 0.4) }), homes.map(([x, off]) => stand(x, off, 1.25, '#ffffff', 0.2, toRoad(off))));
      // Penguins that jump for joy when the mouse comes past.
      const fans = homes.flatMap(([x, off]) => [-3.4, -2.2, 2.3, 3.5].map((k) => { const X = x + k, o = off < 0 ? -rand(5.6, 6.6) : rand(5.6, 6.6); return clear(X, o) ? [X, land(r, X, o), r.centre(X) + o, o < 0 ? -0.6 : PI + 0.6] : null; })).filter(Boolean); this.fans = []; ['#ee4b4b', '#ffca45', '#3f9fe8'].forEach((q, i) => { const list = fans.filter((_, k) => k % 3 === i); if (!list.length) return; for (const [k, g] of Object.entries(penguinShape(q))) { const o = new THREE.InstancedMesh(g, matOf(L, k), list.length); o.frustumCulled = false; o.castShadow = k === 'suede'; b.add(o); this.fans.push([o, list]); } });
    }
    L.many(b, this.prop(`stone${down}`, [[rock, down ? '#8089ad' : '#96867a', [0, 0.3, 0], [1, 0.8, 0.9]], [mid, down ? '#ffffff' : '#8fc25a', [0, 0.95, 0], [0.55, 0.2, 0.5]]]), L.toy, spots(60, (x) => { const off = either(5.6, 30); return clear(x, off) && stand(x, off, rand(0.4, 1.8), '#ffffff', 0.3); }), true);
    // Posts along the road, every third one with a light.
    const posts = [], lights = [], flags = []; for (let x = r.x0 - 6, i = 0; x < r.mouth - 3; x += down ? 7 : 4, i++) for (const s of [-1, 1]) { const off = s * (EDGE + 0.55); if (!clear(x, off)) continue; const at = [x, land(r, x, off), r.centre(x) + off], turn = [0, -r.turn(x), 0]; posts.push([at, 1, turn]); if (down) flags.push([at, 1, turn, (i + (s > 0)) % 2 ? '#ee4b4b' : '#3f9fe8']); if (i % 3 === 0) lights.push([[at[0], at[1] + (down ? 2.5 : 1.28), at[2]], down ? 0.2 : 0.16, null]); }
    L.many(b, this.prop(`post${down}`, down ? [[tube, '#ffffff', [0, 1.2, 0], [0.05, 2.4, 0.05]]] : [[box, '#9a6b42', [0, 0.45, 0], [0.2, 1.4, 0.2]]]), L.toy, posts, true); if (down) L.many(b, this.prop('gate', [[box, '#ffffff', [0, 1.9, 0], [0.06, 0.75, 0.9]]]), L.toy, flags); L.many(b, this.prop('lamp', [[mid, '#ffffff', [0, 0, 0], 1]]), L.bulbGlow ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.15, 0.4) }), lights);
    if (!down) {
      // Rope from post to post, strings of prayer flags over the road, a cable for the cars, and clouds far below.
      const rope = []; posts.forEach(([p], i) => { const q = posts[i + 2]?.[0]; if (!q || q[0] - p[0] > 5) return; rope.push([[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.95, (p[2] + q[2]) / 2], [Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), 1, 1], [0, -Math.atan2(q[2] - p[2], q[0] - p[0]), Math.atan2(q[1] - p[1], q[0] - p[0]), 'YXZ']]); }); this.stick(b, this.prop('rope', [[tube, '#e8d0a0', [0, 0, 0], [0.04, 1, 0.04], [0, 0, PI / 2]]]), rope);
      for (const u of [0.24, 0.43, 0.62, 0.84]) { const x = r.x0 + along * u; if (!clear(x, 0)) continue; const f = build({ toy: [...[-1, 1].map((s) => [tube, '#9a6b42', [s * 5.4, 4.8, 0], [0.15, 10.8, 0.15]]), [curve([[-5.4, 10, 0], [0, 9, 0], [5.4, 10, 0]], 0.035), '#ffffff'], ...arcOf(15, (a, i) => { const q = -4.9 + i * 0.7; return [box, ['#3f9fe8', '#ffffff', '#ee4b4b', '#5fc060', '#ffd23f'][i % 5], [q, 9 + (q / 5.4) ** 2 - 0.38, 0], [0.55, 0.68, 0.03]]; })] }, L); f.position.set(...r.spot(x)); f.rotation.y = -PI / 2 - r.turn(x); b.add(f); }
      const line = []; for (let x = r.x0 - 20; x < r.mouth - 6; x += 9) line.push([x, r.height(x) + 10.5, r.centre(x) - r.wall * 12]); const wire = new THREE.Mesh(curve(line, 0.05, line.length * 2, 5), L.of[0].rope); wire.userData.mine = true; b.add(wire);
      L.many(b, this.prop('puff', [[mid, '#ffffff', [0, 0, 0], [3, 1.4, 2.2]], [mid, '#ffffff', [2.2, -0.2, 0.4], [2, 1, 1.7]], [mid, '#ffffff', [-2.2, -0.3, 0], [2, 0.9, 1.6]], [mid, '#ffffff', [0.6, 0.8, 0], [1.7, 1.1, 1.5]]]), L.toy, spots(46, (x) => { const off = -r.wall * rand(24, 76); return [[x, r.height(x) - rand(13, 24), r.centre(x) + off], rand(0.9, 2.4), [0, rand(0, 6), 0]]; }));
    }
  }
  stick(g, geo, list) { if (!list.length) return; const o = new THREE.InstancedMesh(geo, this.lands.toy, list.length), e = new THREE.Euler(), q = new THREE.Quaternion(), m = new THREE.Matrix4(); list.forEach(([p, s, r], i) => { o.setMatrixAt(i, m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...s))); }); g.add(o); }

  obstacles(r) {
    this.items = r.items.map((d) => { const g = new THREE.Group(); let o;
      if (d.kind === 'crate') { o = this.world.crate({ x0: -0.85, x1: 0.85, bottom: 0, size: 1.7 }); } else if (d.kind === 'trap') { o = this.world.trap({ x: 0, top: 0, w: 1.25 }); o.scale.z = 1.25; }
      else { o = this.thing(d.kind, r.down); o.rotation.y = d.kind === 'walker' ? PI / 2 : -PI / 2; if (d.kind === 'boulder') { const spin = new THREE.Group(); spin.add(o); o = spin; o.position.y = 1; } }
      o.traverse((q) => { q.castShadow = true; q.receiveShadow = true; }); g.add(o); g.rotation.order = 'YXZ'; this.body.add(g); this.put(g, r, d.x, d.wide ? 0 : d.side); return { d, g, o }; });
    for (const k of r.kicks) { const s = new THREE.Shape(); s.moveTo(-KICK, 0); s.lineTo(0, KICK_UP); s.lineTo(0, -0.4); s.lineTo(-KICK, -0.4); const g = new THREE.Group(), body = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 8.2, bevelEnabled: false }).translate(0, 0, -4.1), this.lands.of[r.down ? 5 : 6].body); body.userData.mine = true; body.castShadow = body.receiveShadow = true; g.add(body); g.rotation.order = 'YXZ'; this.put(g, r, k.x, 0);
      const a = Math.atan(KICK_UP / KICK), arrow = this.arrow ??= flat([[-0.45, -0.9], [0.15, -0.9], [0.75, 0], [0.15, 0.9], [-0.45, 0.9], [0.15, 0]], 0.04, 0); arrow.userData.keep = true; for (const z of [-LANE, 0, LANE]) for (const i of [0, 1, 2]) { const m = new THREE.Mesh(arrow, this.chevrons?.[i] ?? (this.chevrons ??= [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: '#fff' })))[i]), x = -3.2 + i * 1.1; m.rotation.set(-PI / 2, 0, 0); const h = new THREE.Group(); h.rotation.z = a; h.position.set(x, KICK_UP * (x + KICK) / KICK + 0.05, z); h.add(m); g.add(h); }
      this.body.add(g); }
  }
  put(g, r, x, side) { g.position.set(...r.spot(x, side)); g.rotation.y = -r.turn(x); g.rotation.z = r.slope(x); }

  show(r) { this.prepare(r); this.on = true; this.root.visible = true; for (const d of [true, false]) { this.far[d].visible = d === r.down; if (this.sights[d]) this.sights[d].g.visible = d === r.down; } }
  hide() { this.on = false; this.root.visible = false; this.dark = 0; }
  update(t, p, cam, px) {
    if (!this.on) return; const r = this.road, x = p.x; this.dark = smooth(cam.position.x, r.mouth - 9, r.mouth + 9); this.end.uniforms.t.value = t;
    this.flakeU.t.value = t; this.flakeU.cam.value.copy(cam.position); this.flakeU.px.value = px; this.flakeU.much.value = (r.down ? 1 : smooth(x, r.x0 + this.span(r) * 0.6, r.x0 + this.span(r) * 0.85)) * (1 - this.dark);
    const far = this.far[r.down]; far.position.copy(cam.position); far.position.y += r.down ? 14 - 16 * clamp((x - r.x0) / this.span(r), 0, 1) * -1 : -12 * clamp((x - r.x0) / this.span(r), 0, 1); this.chevrons?.forEach((m, i) => m.color.set('#ffd23f').multiplyScalar(0.5 + 1.6 * max(0, sin(t * 8 - i * 1.3))));
    for (const { d, g, o } of this.items) {
      const ahead = d.x - x; g.visible = ahead < 120 && ahead > -5; if (!g.visible) continue; g.scale.setScalar(max(0.01, smooth(ahead, -5, -2)));   // what lies behind shrinks away, so it never hides the mouse
      if (d.kind === 'boulder') { const at = r.where(d, x); this.put(g, r, at, d.side); o.rotation.z = (at - d.x) * -1 + (ahead > 12 ? sin(t * 5 + d.x) * 0.1 : 0); }
      else if (d.kind === 'walker') { this.put(g, r, r.where(d, x), d.side); o.rotation.x = sin(t * 9 + d.x) * 0.16; g.position.y += abs(sin(t * 9 + d.x)) * 0.08; }
      else if (d.kind === 'snowman') o.rotation.x = sin(t * 2 + d.x) * 0.06;
      if (o.userData.arm) o.userData.arm.rotation.z = p.alive || abs(ahead) > 2 ? 0.42 + sin(t * 3 + d.x) * 0.05 : min(PI * 0.96, o.userData.arm.rotation.z + 0.5);
    }
    // Sheep sway while they graze, and every now and then one bounces for joy.
    if (!r.down) for (const [o, list] of this.flock) { list.forEach(([[x, y, z], s, [, turn]], i) => { const u = (t * 0.3 + i * 0.37) % 1, hop = u < 0.34 ? abs(sin(u / 0.34 * PI * 2)) : 0, w = sin(t * 1.3 + i * 2); o.setMatrixAt(i, place([x, y + hop * 0.75 * s, z], [s * (1 - hop * 0.05), s * (1 + hop * 0.08), s], [w * 0.03, turn + sin(t * 0.4 + i) * 0.25, hop ? cos(u / 0.34 * PI * 4) * 0.22 : -0.05 + w * 0.03])); }); o.instanceMatrix.needsUpdate = true; }
    if (r.down) for (const [o, list] of this.fans) { list.forEach(([a, y, z, turn], i) => { const joy = smooth(28 - abs(a - x - 6), 0, 14), k = abs(sin(t * 7 + i * 1.7)) * joy; o.setMatrixAt(i, place([a, y + k * 1.1, z], [1.15, 1.15 * (1 - (1 - k) * joy * 0.14), 1.15], [0, turn, sin(t * 7 + i) * 0.12 * joy])); }); o.instanceMatrix.needsUpdate = true; }
    for (const s of this.sights[r.down].list) { if (s.home) { s.o.visible = s.home[0] - x < 175 && s.home[0] - x > -30; if (!s.o.visible) continue; s.o.position.set(...s.home); s.tick?.(s.o, t); } else s.fly(s.o, t, r, x); if (s.o.visible) for (const [o, f] of s.moves) f(o, t); }
  }
  span(r) { return r.mouth - r.x0; }
}
