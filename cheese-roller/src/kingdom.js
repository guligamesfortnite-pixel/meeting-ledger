// Draws the Cats' Kingdom: the courtyard under a cat-eye moon, the cats, the melted cheese and the Cat King.
// Everything here is measured from the spot where the mouse stands: x runs towards the castle, z to the right.
import * as THREE from 'three';
import { arcOf, ball, box, build, cone, curve, fade, flat, join, place, torus, tube } from './parts.js';
import { egg, melt, sculpt } from './shapes.js';
import { LANE } from './road.js';
import { EXIT, POSTS, THRONE } from './den.js';

const PI = Math.PI, { sin, cos, abs, max, min, floor } = Math, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const rand = (a, b) => a + Math.random() * (b - a), mid = new THREE.SphereGeometry(1, 18, 12), low = new THREE.SphereGeometry(1, 10, 7), pot = new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, 0, PI / 2); for (const g of [mid, low, pot]) g.userData.keep = true;
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const print = (g, x, y, s) => { const dot = (a, b, r, q = r) => { g.beginPath(); g.ellipse(x + a * s, y + b * s, r * s, q * s, 0, 0, 7); g.fill(); }; dot(0, 0.32, 0.46, 0.36); dot(-0.52, -0.12, 0.17, 0.23); dot(-0.19, -0.42, 0.18, 0.25); dot(0.19, -0.42, 0.18, 0.25); dot(0.52, -0.12, 0.17, 0.23); };

/* ---------- The cats ----------
   Everything faces +z here and is turned towards the mouse later. */
export const COATS = { orange: ['#f59440', '#c9601c', '#ffe3c2'], grey: ['#9aa0b8', '#676d88', '#e8ebf6'], black: ['#4a4260', '#2f2942', '#b9aed8'], cream: ['#f7e3c0', '#a87850', '#fff6e4'], blue: ['#7f9ccb', '#55719f', '#e2edff'] };
const COAT = Object.keys(COATS);
function headRig([fur, dark, pale], { king = false } = {}) {
  const eye = king ? '#ffdf3a' : '#a6ff4a';
  return { toy: [
    [ball, fur, [0, 0, 0], [0.62, 0.52, 0.5]], [mid, pale, [-0.16, -0.17, 0.4], [0.2, 0.16, 0.16]], [mid, pale, [0.16, -0.17, 0.4], [0.2, 0.16, 0.16]], [mid, pale, [0, -0.3, 0.35], [0.17, 0.12, 0.14]], [low, '#ff7f9c', [0, -0.06, 0.54], [0.075, 0.05, 0.05]],
    ...[-1, 1].flatMap((s) => [[cone, fur, [s * 0.38, 0.5, -0.02], [0.24, 0.52, 0.15], [0, 0, s * -0.3]], [cone, '#ff9fb4', [s * 0.375, 0.47, 0.08], [0.14, 0.34, 0.08], [0, 0, s * -0.3]], [mid, fur, [s * 0.44, -0.12, 0.12], [0.26, 0.24, 0.26]],
      [box, dark, [s * 0.25, 0.27, 0.44], [0.3, 0.075, 0.1], [0, s * 0.35, s * 0.42]], [low, '#1a1020', [s * 0.24, 0.07, 0.515], [0.045, 0.125, 0.04]], [low, '#ffffff', [s * 0.24 + 0.05, 0.13, 0.545], 0.03],
      ...[-0.08, 0, 0.08].map((y) => [tube, '#ffffff', [s * 0.55, -0.16 + y, 0.4], [0.011, 0.5, 0.011], [0, s * -0.35, PI / 2 + y * 2 * s]])]),
    ...[-0.17, 0, 0.17].map((x) => [box, dark, [x, 0.43 - abs(x) * 0.3, 0.29], [0.07, 0.22, 0.12], [-0.75, 0, 0]]), [cone, '#ffffff', [-0.09, -0.31, 0.5], [0.032, 0.11, 0.032], [PI, 0, 0]], [cone, '#ffffff', [0.09, -0.31, 0.5], [0.032, 0.11, 0.032], [PI, 0, 0]],
  ], shine: [-1, 1].map((s) => [mid, eye, [s * 0.24, 0.08, 0.43], [0.145, 0.15, 0.1]]) };
}
const bodyRig = ([fur, dark, pale]) => ({ toy: [[ball, fur, [0, 0.52, 0], [0.42, 0.5, 0.38]], [ball, pale, [0, 0.5, 0.14], [0.29, 0.39, 0.28]], ...[-1, 1].flatMap((s) => [[mid, fur, [s * 0.24, 0.13, 0.12], [0.19, 0.14, 0.27]], [mid, pale, [s * 0.24, 0.11, 0.33], [0.14, 0.1, 0.1]]]), ...[0.35, 0.58, 0.8].map((y) => [torus(0.4 - abs(y - 0.55) * 0.3, 0.035, 22, PI), dark, [0, y, -0.02], [1, 1, 1], [PI / 2, 0, PI]])] });
const armRig = ([fur, , pale]) => ({ toy: [[curve([[0, 0, 0], [0, -0.2, 0.1], [0, -0.36, 0.26]], (f) => 0.13 - f * 0.02, 8), fur], [mid, pale, [0, -0.38, 0.3], 0.145]] });
const tailRig = ([fur, dark]) => ({ toy: [[curve([[0, 0, 0], [0.1, 0.1, -0.35], [0.05, 0.5, -0.55], [-0.1, 0.95, -0.4]], (f) => 0.1 - f * 0.015, 16), fur], [mid, dark, [-0.1, 0.97, -0.4], [0.11, 0.14, 0.11]]] });
const HATS = {
  guard: { metal: [[pot, '#c3cbd9', [0, 0.3, -0.03], [0.5, 0.36, 0.44]], [torus(0.5, 0.045, 32), '#97a1b5', [0, 0.3, -0.03], [1, 0.88, 1], [PI / 2, 0, 0]], [tube, '#97a1b5', [0, 0.42, -0.72], [0.05, 0.6, 0.05], [PI / 2 - 0.15, 0, 0]]] },
  thrower: { toy: [[box, '#e5473f', [0, 0.36, 0.3], [0.86, 0.13, 0.22], [-0.3, 0, 0]], [torus(0.5, 0.07, 32), '#e5473f', [0, 0.32, -0.02], [1.08, 0.9, 1], [PI / 2 + 0.1, 0, 0]], [cone, '#e5473f', [0.35, 0.28, -0.55], [0.12, 0.4, 0.05], [PI / 2, 0, 0.5]]] },
  knight: { metal: [[pot, '#8e98b0', [0, 0.22, -0.03], [0.58, 0.5, 0.52]], [torus(0.58, 0.06, 32), '#ffca45', [0, 0.23, -0.03], [1, 0.9, 1], [PI / 2, 0, 0]], [box, '#ffca45', [0, 0.55, 0.05], [0.09, 0.4, 0.9]]], toy: [[curve([[0, 0.72, -0.1], [0, 1.1, -0.2], [0, 1, -0.65]], (f) => 0.13 - f * 0.08, 10), '#e5473f']] },
  king: { metal: [[torus(0.42, 0.075, 36), '#ffc93a', [0, 0.47, -0.05], [1, 1, 1.3], [PI / 2, 0, 0]], ...arcOf(7, (a) => [cone, '#ffc93a', [cos(a) * 0.42, 0.66, -0.05 + sin(a) * 0.42], [0.11, 0.36, 0.11]])], shine: arcOf(7, (a, i) => [low, ['#ff4f6a', '#4fd0ff', '#8dff6a'][i % 3], [cos(a) * 0.42, 0.87, -0.05 + sin(a) * 0.42], 0.065]) },
};
const FORK = { toy: [[tube, '#9a6b42', [0, 0.1, 0], [0.035, 1.3, 0.035]]], metal: [[box, '#d5dcea', [0, 0.78, 0], [0.3, 0.06, 0.05]], ...[-0.12, 0, 0.12].map((x) => [box, '#d5dcea', [x, 0.95, 0], [0.045, 0.34, 0.045]])] };
const LID = { metal: [[mid, '#b9c2d4', [0, 0, 0], [0.72, 0.72, 0.14]], [torus(0.7, 0.06, 40), '#8a94aa', [0, 0, 0]], [torus(0.42, 0.03, 32), '#8a94aa', [0, 0, 0.1]]], toy: [[mid, '#2f2942', [0, 0, 0.2], [0.13, 0.13, 0.12]]] };
const CAPE = { toy: [[ball, '#c0243a', [0, 0.5, -0.24], [0.62, 0.66, 0.3]], ...arcOf(15, (a) => [low, '#fff6ea', [cos(a) * 0.4, 0.98, 0.02 + sin(a) * 0.34], [0.14, 0.12, 0.14]]), ...arcOf(5, (a, i) => [low, '#2f2942', [cos(i) * 0.41, 1, 0.1 + sin(i * 1.3) * 0.3], 0.045])], metal: [[mid, '#ffc93a', [0, 0.86, 0.38], 0.1]] };
const rigs = new Map(), rig = (key, make) => { if (!rigs.has(key)) rigs.set(key, make()); return rigs.get(key); };
const YARN = () => ({ toy: [[ball, '#ff5f8f', [0, 0, 0], 0.55], ...arcOf(9, (a, i) => [torus(0.535, 0.035, 36), ['#ff8fb2', '#e03f72'][i % 2], [0, 0, 0], 1, [a, a * 1.7, i]]), [curve([[0.4, 0.3, 0.3], [0.7, 0.1, 0.4], [0.75, -0.3, 0.2], [1, -0.45, 0.4]], 0.035), '#ff8fb2']] });
export const PAWRIG = ([fur, dark, pale]) => ({ toy: [[curve([[0, 0.5, 0], [0.5, 4, 0], [2.4, 9, 0], [5, 14, 0]], (f) => 0.95 + f * 0.25, 20, 18), fur], ...[2.6, 4.2, 5.8].map((y, i) => [torus(0.95 + i * 0.03, 0.09, 30), dark, [0.24 + i * 0.36, y, 0], [1, 1, 2.6], [PI / 2, 0.22, 0]]), [ball, fur, [0, 0.62, 0], [1.25, 0.72, 1.2]], ...[-0.82, -0.28, 0.28, 0.82].map((z) => [ball, pale, [-0.95 + abs(z) * 0.25, 0.42, z], [0.42, 0.4, 0.31]])], metal: [-0.82, -0.28, 0.28, 0.82].map((z) => [cone, '#ffffff', [-1.33 + abs(z) * 0.25, 0.24, z], [0.09, 0.34, 0.09], [0, 0, PI / 2 + 0.5]]) });

// The paw that takes the bait: the arm stays behind, and two toes on each side close round the cheese.
export const GRAB = ([fur, dark, pale]) => ({ toy: [[curve([[0, 0.1, -1.5], [0.4, 3, -1.7], [1.6, 8, -1.9], [3.6, 15, -2]], (f) => 0.85 + f * 0.35, 22, 20), fur], ...[2.6, 4.2, 5.8, 7.4].map((y, i) => [torus(0.88 + i * 0.05, 0.09, 30), dark, [0.33 + i * 0.33, y, -1.67 - i * 0.05], [1, 1, 2.6], [PI / 2, 0.2, 0]]), [ball, fur, [0, 0, -1.25], [1.45, 1.2, 0.62]]],
  kids: [-1, 1].map((s) => ({ toy: [0.42, -0.42].flatMap((y) => [[curve([[s * 0.9, y, -1.1], [s * 1.42, y * 1.05, -0.4], [s * 1.3, y, 0.45], [s * 0.78, y * 0.9, 0.95]], (f) => 0.34 - f * 0.05, 14, 14), pale], [ball, pale, [s * 0.76, y * 0.9, 0.95], 0.31]]), metal: [0.42, -0.42].map((y) => [cone, '#ffffff', [s * 0.44, y * 0.8, 1.06], [0.08, 0.32, 0.08], [0, 0, s * PI / 2]]) })) });

export class Kingdom {
  constructor(scene, mats, world, trail, dust) {
    this.lands = mats.lands; this.world = world; this.trail = trail; this.dust = dust; this.on = false; this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root); this.views = new Map(); this.spare = {}; this.todo = [() => this.ground(), () => this.castle(), () => this.walls(), () => this.toys(), () => this.crew(), ...[0, 1, 2, 3].map((i) => () => this.stock('guard', i)), () => { this.stock('thrower', 0); this.stock('thrower', 1); }, () => this.stock('knight', 0), () => this.stock('knight', 1), () => this.stock('king', 0)];
    this.v = new THREE.Vector3(); this.w = new THREE.Vector3(); this.ray = new THREE.Raycaster(); this.floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); this.ox = 0;
  }
  // Built in pieces before it is needed. True while there is more to do.
  work() { this.todo.shift()?.(); return this.todo.length > 0; }
  add(o, shadow = true) { o.traverse((q) => { if (q.isMesh) { q.castShadow = shadow; q.receiveShadow = true; } }); this.root.add(o); return o; }

  ground() {
    const S = THREE.MeshStandardMaterial, stone = canvas(1024, 1024, (g, W) => { const h = W / 2; for (let i = 0; i < 4; i++) { const x = i % 2 * h, y = floor(i / 2) * h, on = (i % 2) ^ floor(i / 2); g.fillStyle = on ? '#6a4fa3' : '#46337a'; g.fillRect(x, y, h, h); for (let k = 0; k < 160; k++) { g.fillStyle = `rgba(${k % 2 ? '255,235,255' : '20,8,40'},.035)`; g.beginPath(); g.ellipse(x + rand(20, h - 20), y + rand(20, h - 20), rand(8, 60), rand(5, 30), rand(0, 3), 0, 7); g.fill(); } if (on) { g.fillStyle = 'rgba(180,150,240,.32)'; print(g, x + h / 2, y + h / 2, 120); } g.strokeStyle = 'rgba(20,8,44,.75)'; g.lineWidth = 12; g.strokeRect(x, y, h, h); g.strokeStyle = 'rgba(214,190,255,.28)'; g.lineWidth = 5; g.strokeRect(x + 14, y + 14, h - 28, h - 28); } });
    stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.repeat.set(16, 12); const yard = new THREE.Mesh(new THREE.PlaneGeometry(80, 60).rotateX(-PI / 2), new S({ map: stone, roughness: 0.42 })); yard.position.set(16, 0, 0); this.add(yard, false);
    const rug = canvas(1024, 512, (g, W, H) => { g.fillStyle = '#b3203c'; g.fillRect(0, 0, W, H); const m = 40, w = (W - m * 2) / 3; for (let i = 0; i < 3; i++) { g.fillStyle = i === 1 ? '#cf2c48' : '#c1263f'; g.fillRect(m + i * w + 6, 0, w - 12, H); g.fillStyle = 'rgba(255,205,110,.36)'; print(g, m + (i + 0.5) * w, H * 0.3, 74); g.save(); g.translate(m + (i + 0.5) * w, H * 0.8); g.rotate(PI / 4); g.strokeStyle = 'rgba(255,205,110,.42)'; g.lineWidth = 9; g.strokeRect(-32, -32, 64, 64); g.restore(); }
      g.fillStyle = '#ffce5a'; g.fillRect(0, 0, 16, H); g.fillRect(W - 16, 0, 16, H); g.fillRect(26, 0, 6, H); g.fillRect(W - 32, 0, 6, H); for (const i of [1, 2]) for (let y = 0; y < H; y += 64) g.fillRect(m + i * w - 5, y + 8, 10, 40); });
    rug.wrapT = THREE.RepeatWrapping; rug.repeat.set(1, 11); const carpet = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + 0.9, 42), new S({ map: rug, roughness: 0.95 })); carpet.rotation.set(-PI / 2, 0, -PI / 2); carpet.position.set(5, 0.025, 0); this.add(carpet, false);
    // A moon that stands still and looks like an eye.
    const eye = canvas(1024, 1024, (g, W) => { const c = W / 2, k = g.createRadialGradient(c, c, 0, c, c, c); k.addColorStop(0, '#fffbd0'); k.addColorStop(0.62, '#ffe98a'); k.addColorStop(0.69, '#e9d25e'); k.addColorStop(0.7, 'rgba(240,255,140,.4)'); k.addColorStop(1, 'rgba(190,255,120,0)'); g.fillStyle = k; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(196,160,60,.25)'; for (const [x, y, r] of [[300, 380, 50], [700, 330, 36], [690, 650, 62], [330, 660, 34], [270, 520, 22]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#2a1650'; g.beginPath(); g.ellipse(c, c, 58, 290, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(c + 60, c - 130, 22, 40, 0.3, 0, 7); g.fill(); });
    const moon = this.moon = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ map: eye, transparent: true, depthWrite: false, fog: false })); moon.rotation.y = -PI / 2; moon.position.set(230, 78, 34); moon.renderOrder = -58; this.root.add(moon);
  }

  castle() {
    const L = this.lands, st = '#6d55a8', sd = '#54408a', hi = '#8b71c8', gold = '#ffca45', wall = fade('#453277', '#8a72c6', -0.9, 0.9);
    // The keep is a cat's head, and its mouth is the gate.
    const keep = { toy: [[ball, wall, [0, 6, 0], [11, 8.6, 5]], [ball, hi, [-2.9, 3.4, 3.6], [3.6, 2.8, 2.4]], [ball, hi, [2.9, 3.4, 3.6], [3.6, 2.8, 2.4]], [mid, '#ff8fb0', [0, 5.5, 6], [1, 0.62, 0.6]],
      ...[-1, 1].flatMap((s) => [[tube, st, [s * 7.6, 11, -0.5], [2.7, 5, 2.7]], [torus(2.75, 0.3, 40), gold, [s * 7.6, 13.4, -0.5], 1, [PI / 2, 0, 0]], [cone, '#c0243a', [s * 7.6, 17.2, -0.5], [3.3, 7.6, 3.3]], [ball, gold, [s * 7.6, 21, -0.5], 0.42], [box, sd, [s * 3.9, 9.6, 4.3], [3.8, 0.75, 1.2], [0, s * 0.25, s * 0.34]],
        ...[0, 1, 2].map((i) => [box, i % 2 ? st : hi, [s * (12.2 + i * 0.1), 3.2 + i * 1.15, 4.2], [7.5, 0.16, 0.16], [0, s * -0.2, s * (i - 1) * 0.16]])]),
      ...[-3, -1, 1, 3].map((x) => [box, st, [x, 14.4 - abs(x) * 0.12, 0], [1.2, 1.3, 1.6]]), [ball, '#170b2c', [0, 1.2, 4.75], [2.75, 3.3, 1.9]], ...[-1.7, -0.6, 0.6, 1.7].map((x) => [cone, '#fff6ea', [x, 3.9 - x * x * 0.22, 6.35 - abs(x) * 0.12], [0.34, 1.1, 0.3], [PI, 0, 0]])],
    shine: [...[-1, 1].map((s) => [ball, '#8dff4a', [s * 3.9, 7.8, 4.25], [1.75, 1.35, 0.8], [0, s * 0.25, s * 0.16]]), ...arcOf(10, (a, i) => [box, '#ffc860', [cos(a) * 9.2, 9.8 + sin(i * 2) * 1.2, -1 + sin(a) * 3], [0.5, 0.9, 0.5]])] };
    const k = build(keep, L), slits = [-1, 1].map((s) => { const o = build({ toy: [[ball, '#140a22', [0, 0, 0], [0.3, 1.16, 0.3]]] }, L); o.position.set(s * 3.9, 7.8, 4.86); k.add(o); return o; }); this.slits = slits;
    k.position.set(29, 0, 0); k.scale.set(0.95, 0.76, 0.9); k.rotation.y = -PI / 2; this.add(k, false);
    // The cushion the king jumps onto.
    const seat = build({ toy: [[tube, '#54408a', [0, 0.12, 0], [3.1, 0.24, 3.1]], [ball, '#e5405a', [0, 0.42, 0], [2.7, 0.42, 2.7]], [torus(2.55, 0.12, 48), gold, [0, 0.42, 0], 1, [PI / 2, 0, 0]], ...arcOf(8, (a) => [mid, gold, [cos(a) * 2.72, 0.36, sin(a) * 2.72], 0.2])] }, L); seat.position.set(THRONE, 0, 0); this.add(seat);
  }

  walls() {
    const L = this.lands, st = '#5c4794', hi = '#7a62b4', gold = '#ffca45', parts = [], lit = [];
    for (const s of [-1, 1]) {
      parts.push([box, st, [12, 1.7, s * 12.5], [44, 3.6, 2]], [box, hi, [12, 3.6, s * 12.3], [44, 0.4, 2.4]]); for (let x = -9; x < 34; x += 2.6) parts.push([box, hi, [x, 4.3, s * 11.5], [1.3, 1.1, 0.7]]);
      for (let x = -4, i = 0; x < 32; x += 6, i++) parts.push([box, ['#c0243a', '#2f7fd0', '#e8a02a'][i % 3], [x, 2.1, s * 11.4], [1.7, 2.5, 0.08]], [cone, ['#c0243a', '#2f7fd0', '#e8a02a'][i % 3], [x, 0.6, s * 11.4], [0.85, 0.8, 0.05], [PI, PI / 4, 0]], [ball, '#fff6ea', [x - 0.1, 2.2, s * 11.33], [0.5, 0.26, 0.06]], [cone, '#fff6ea', [x + 0.52, 2.2, s * 11.33], [0.26, 0.36, 0.05], [0, 0, PI / 2]]), lit.push([ball, '#ffb84a', [x + 3, 2.7, s * 11.1], [0.3, 0.42, 0.3]]), parts.push([tube, gold, [x + 3, 3.16, s * 11.1], [0.3, 0.08, 0.3]], [tube, gold, [x + 3, 2.24, s * 11.1], [0.24, 0.08, 0.24]], [box, gold, [x + 3, 3.3, s * 11.3], [0.08, 0.08, 0.6]]);
    }
    this.add(build({ toy: parts, shine: lit }, L));
    // Everybody has come to watch.
    const seats = []; for (const s of [-1, 1]) for (let x = -5; x < 30; x += 1.45) if (Math.random() < 0.85) seats.push([x + rand(-0.3, 0.3), 3.75, s * (12.6 + rand(-0.2, 0.5)), rand(0.75, 1.15), s, rand(0, 6)]); this.seats = seats;
    const c = join([[mid, '#ffffff', [0, 0.4, 0], [0.42, 0.55, 0.4]], [mid, '#ffffff', [0, 1.1, 0.05], [0.46, 0.4, 0.4]], ...[-1, 1].map((s) => [cone, '#ffffff', [s * 0.27, 1.52, 0], [0.17, 0.36, 0.12], [0, 0, s * -0.25]])]), e = join([-1, 1].flatMap((s) => [[low, '#ffffff', [s * 0.18, 1.14, 0.4], [0.1, 0.12, 0.06]]]));
    this.crowd = new THREE.InstancedMesh(c, L.toy, seats.length); this.glint = new THREE.InstancedMesh(e, new THREE.MeshBasicMaterial({ color: new THREE.Color('#b6ff5a').multiplyScalar(1.5) }), seats.length); const col = new THREE.Color(); seats.forEach((q, i) => this.crowd.setColorAt(i, col.set(['#5c4a86', '#7a4a6e', '#3f4a86', '#86603f', '#6a6a8c'][i % 5]))); for (const o of [this.crowd, this.glint]) { o.frustumCulled = false; this.root.add(o); }
  }

  toys() {
    const L = this.lands, moves = this.moves = [];
    for (const [x, z, h] of POSTS) this.add(((o) => { o.position.set(x, 0, z); return o; })(build({ toy: [[tube, '#8a5fc0', [0, 0.12, 0], [1.35, 0.24, 1.35]], [tube, '#e2c08c', [0, h / 2, 0], [0.42, h, 0.42]], ...Array.from({ length: floor(h / 0.24) }, (_, i) => [torus(0.43, 0.06, 20), i % 2 ? '#c89a5e' : '#f0d6a6', [0, 0.35 + i * 0.24, 0], 1, [PI / 2, 0, 0]]), [tube, '#ff6f9e', [0, h - 0.14, 0], [1.15, 0.28, 1.15]], ...arcOf(14, (a) => [mid, '#ffd3e2', [cos(a) * 1.12, h - 0.14, sin(a) * 1.12], 0.24])], kids: [{ toy: [[tube, '#fff6ea', [0, -0.5, 0], [0.02, 1, 0.02]], [mid, '#ffd23f', [0, -1.1, 0], 0.2], [cone, '#4fd0ff', [0.2, -1.1, 0], [0.14, 0.4, 0.05], [0, 0, 1.2]]], at: [-0.7, h - 0.25, z > 0 ? -0.95 : 0.95], move: (o, t) => { o.rotation.x = sin(t * 2 + x) * 0.3; } }] }, L, moves)));
    const yarn = (x, z, r, c, d) => { const o = build({ toy: [[ball, c, [0, 0, 0], 1], ...arcOf(10, (a, i) => [torus(0.985, 0.045, 48), i % 2 ? c : d, [0, 0, 0], 1, [a, a * 1.7, i]]), [curve([[0.8, -0.5, 0.3], [1.4, -0.93, 0.6], [2, -0.95, 0.1], [2.5, -0.95, 0.8]], 0.05), d]] }, L); o.position.set(x, r * 0.98, z); o.scale.setScalar(r); o.rotation.y = x; this.add(o); };
    yarn(7, -8.8, 1.5, '#3fb8d8', '#8fe4f4'); yarn(9.4, -9.6, 0.95, '#ffb52e', '#ffe08a'); yarn(8.2, 9.2, 1.7, '#8d6be0', '#c5b0ff'); yarn(21.5, 9.4, 2, '#ff6f61', '#ffb3a8'); yarn(3.4, 8.8, 0.8, '#5fc97a', '#b5f0c0');
    // A fountain of milk, and what is left of the fish.
    const milk = build({ toy: [[tube, '#7a62b4', [0, 0.45, 0], [2.4, 0.9, 2.4]], [torus(2.4, 0.22, 48), '#ffca45', [0, 0.9, 0], 1, [PI / 2, 0, 0]], [tube, '#fffdf6', [0, 0.86, 0], [2.3, 0.12, 2.3]], [tube, '#7a62b4', [0, 1.6, 0], [0.3, 1.6, 0.3]], [ball, '#7a62b4', [0, 2.4, 0], [1.1, 0.3, 1.1]], [ball, '#fffdf6', [0, 2.52, 0], [1, 0.24, 1]], ...arcOf(9, (a) => [curve([[cos(a) * 0.9, 2.5, sin(a) * 0.9], [cos(a) * 1.35, 2.2, sin(a) * 1.35], [cos(a) * 1.6, 0.9, sin(a) * 1.6]], 0.1, 8, 7), '#fffdf6'])] }, L); milk.position.set(20.5, 0, -9.2); this.add(milk);
    const bone = { toy: [[curve([[-1, 0, 0], [0, 0.12, 0], [1, 0, 0]], 0.07), '#fff6ea'], [mid, '#fff6ea', [-1.25, 0, 0], [0.42, 0.34, 0.16]], [low, '#2f2942', [-1.36, 0.06, 0.14], 0.07], [cone, '#fff6ea', [1.2, 0, 0], [0.4, 0.5, 0.08], [0, 0, PI / 2]], ...[-0.6, -0.2, 0.2, 0.6].map((x) => [box, '#fff6ea', [x, 0.08, 0], [0.07, 0.95 - abs(x) * 0.4, 0.07], [0, 0, 0.2]])] };
    for (const [x, z, r] of [[4.6, -6.4, 0.6], [15, 9.6, 2], [11, -9.4, 4], [1.5, 6.6, 3]]) { const o = build(bone, L); o.position.set(x, 0.17, z); o.rotation.set(-PI / 2, 0, r); this.add(o); }
    const lamp = { shine: [[ball, '#ffb84a', [0, 0, 0], [0.62, 0.78, 0.62]]], toy: [[tube, '#c0243a', [0, 0.76, 0], [0.34, 0.12, 0.34]], [tube, '#c0243a', [0, -0.76, 0], [0.34, 0.12, 0.34]], [cone, '#ffca45', [0, -1.1, 0], [0.12, 0.6, 0.12], [PI, 0, 0]]] };
    this.lamps = Array.from({ length: 14 }, (_, i) => { const o = build(lamp, L); o.userData.home = [8 + i * 3.1, 8.5 + (i * 7 % 5) * 1.5, (i % 2 ? 1 : -1) * (7.5 + (i * 5 % 4) * 2.4)]; this.root.add(o); return o; });
  }

  // The things that come and go: shots, splashes, yarn, big paws and the portal.
  crew() {
    const L = this.lands, P = THREE.MeshPhysicalMaterial, goo = () => new P({ color: '#ffc52e', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#ffc52e', emissiveIntensity: 0.1 }); this.goo = [goo(), goo()];
    this.blob = sculpt((x, y, z) => { let d = egg(x, y, z, [0, 0.55, 0], [0.6, 0.62, 0.56]); d = melt(d, egg(x, y, z, [0, 0.13, 0], [0.82, 0.2, 0.78]), 0.3); for (const [a, r] of [[0.3, 0.2], [1.9, 0.16], [3.3, 0.22], [4.8, 0.15]]) d = melt(d, egg(x, y, z, [cos(a) * 0.74, 0.1, sin(a) * 0.7], [r, r * 0.55, r]), 0.14); return d; }, [0, 0.4, 0], () => {}, 64, 44); this.blob.userData.keep = true;
    // Splashes that stick to a cat. Each hit adds one more.
    const drop = (list) => join(list.flatMap(([x, y, z, r, d]) => [[mid, '#ffffff', [x, y, z], [r, r * 0.8, r * 0.72]], [mid, '#ffffff', [x * 1.02, y - r * 0.9, z * 1.04], [r * 0.28, d, r * 0.26]], [low, '#ffffff', [x * 1.03 + r * 0.45, y - r * 0.6, z], [r * 0.24, d * 0.7, r * 0.22]]]));
    this.splats = [drop([[0.16, 1.66, 0.12, 0.34, 0.26]]), drop([[-0.26, 0.86, 0.26, 0.26, 0.24]]), drop([[0.34, 1.05, 0.2, 0.24, 0.24]]), drop([[-0.34, 1.62, 0.1, 0.28, 0.3]]), drop([[0.1, 0.5, 0.36, 0.26, 0.2]]), drop([[0, 1.84, -0.04, 0.42, 0.3], [0.3, 0.42, 0.24, 0.2, 0.18]])];
    this.shots = Array.from({ length: 14 }, () => { const o = new THREE.Group(), a = new THREE.Mesh(mid, this.goo[0]), b = new THREE.Mesh(low, this.goo[1]), c = new THREE.Mesh(low, this.goo[0]), d = new THREE.Mesh(low, this.goo[1]); a.scale.set(0.46, 0.35, 0.35); b.scale.set(0.26, 0.19, 0.19); b.position.set(0.14, 0.22, 0.08); c.scale.setScalar(0.19); c.position.set(-0.52, 0.02, 0.03); d.scale.setScalar(0.09); d.position.set(-0.78, -0.02, -0.04); o.add(a, b, c, d); a.castShadow = true; o.visible = false; this.root.add(o); return o; });
    const N = 150; this.bits = this.goo.map((m) => { const o = new THREE.InstancedMesh(low, m, N); o.frustumCulled = false; this.root.add(o); return o; }); this.bit = Array.from({ length: N * 2 }, () => ({ life: 0 })); this.bi = 0;
    const s = new THREE.Shape(), n = 40; for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, r = 0.78 + 0.2 * sin(a * 5 + 1) + 0.09 * sin(a * 9); s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r); } const pool = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.04, bevelSegments: 3 }).rotateX(-PI / 2);
    this.pools = Array.from({ length: 22 }, (_, i) => { const o = new THREE.Mesh(pool, this.goo[i % 4 ? 0 : 1]); o.visible = false; o.receiveShadow = true; o.userData.life = 0; this.root.add(o); return o; }); this.pi = 0;
    this.balls = Array.from({ length: 8 }, () => { const o = build(rig('yarn', YARN), L); o.visible = false; return this.add(o); });
    const soft = this.soft = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 0, 64, 64, 64); k.addColorStop(0, 'rgba(16,4,36,.62)'); k.addColorStop(0.6, 'rgba(16,4,36,.4)'); k.addColorStop(1, 'rgba(16,4,36,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }) }); this.shade = new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2); this.shade.userData.keep = true;
    const under = (o) => { const m = new THREE.Mesh(this.shade, soft); m.renderOrder = 2; m.visible = false; this.root.add(m); return m; }; this.ballShade = this.balls.map(under);
    const warn = canvas(256, 256, (g) => { g.fillStyle = '#ff2f3c'; g.globalAlpha = 0.45; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fill(); g.globalAlpha = 1; g.lineWidth = 12; g.strokeStyle = '#ffe14a'; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.stroke(); g.fillStyle = '#ffe14a'; print(g, 128, 128, 110); });
    this.paws = [0, 1, 2].map(() => { const o = this.add(build(rig('paw', () => PAWRIG(COATS.blue)), L)), m = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: warn, transparent: true, depthWrite: false, fog: false })); m.rotation.y = -PI / 2; m.renderOrder = 3; o.visible = m.visible = false; this.root.add(m); return { o, m }; });
    this.gate = this.world.portal('#7dff6a'); this.gate.root.position.set(EXIT + 1.4, 2.9, 0); this.gate.root.rotation.y = -PI / 2; this.gate.root.visible = false; this.root.add(this.gate.root);
    const ring = new THREE.RingGeometry(0.86, 1, 14, 1, 0.25, PI / 2 - 0.5), mark = this.mark = new THREE.Group(), glow = this.markGlow = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(ring, glow); m.rotation.z = i * PI / 2; m.renderOrder = 45; mark.add(m); } this.root.add(mark);
  }

  // x: where the mouse stands. shot: how its cheese melts.
  show(x, shot, glow) {
    while (this.todo.length) this.work(); this.on = true; this.root.visible = true; this.ox = x; this.root.position.x = x; this.shot = shot; for (const o of [...this.shots, ...this.pools, ...this.balls, ...this.ballShade, ...this.paws.flatMap((p) => [p.o, p.m])]) o.visible = false; for (const b of this.bit) b.life = 0;
    this.goo.forEach((m, i) => { const c = i ? shot.b : shot.a; m.color.set(c); m.emissive.set(c); m.emissiveIntensity = 0.1 + (shot.glow ?? 0); }); this.gate.set(glow); this.open = 0; this.joy = 0;
  }
  hide() { if (!this.on) return; this.on = false; this.root.visible = false; for (const v of this.views.values()) this.keep(v); this.views.clear(); }

  // Cats are made beforehand and used again, so nobody has to wait for one in the middle of a fight.
  stock(kind, i) { this.keep(this.make(kind, kind === 'king' ? 'blue' : COAT[i % 4])); }
  keep(v) { v.root.visible = false; (this.spare[v.kind] ??= []).push(v); }
  cat(c) {
    const l = this.spare[c.kind], v = (l?.length ? l.splice(floor(Math.random() * l.length), 1)[0] : null) ?? this.make(c.kind, c.kind === 'king' ? 'blue' : COAT[(c.id * 7 + 3) % 4]);
    Object.assign(v, { pop: 0, a: 0, done: false, lost: undefined }); v.root.visible = v.hop.visible = v.shade.visible = true; v.shell.visible = false; v.hop.scale.set(1, 1, 1); for (const m of v.splats) m.visible = false; if (v.ball) v.ball.visible = true; if (v.shield) { v.shield.visible = true; v.shield.position.set(-0.12, 0.72, 0.62); v.shield.rotation.set(0, 0, 0); } return v;
  }
  // One cat, put together from a head, a body, two arms and a tail, so each part can move.
  make(kind, look) {
    const c = { kind }, L = this.lands, king = kind === 'king', fur = COATS[look], part = (k, f) => build(rig(`${k}.${look}`, () => f(fur, { king })), L), v = { kind, root: new THREE.Group(), hop: new THREE.Group(), splats: [], pop: 0 };
    v.body = part('body', bodyRig); v.head = part(king ? 'kinghead' : 'head', headRig); v.head.position.y = 1.32; v.tail = part('tail', tailRig); v.tail.position.set(0, 0.35, -0.3); v.head.add(build(HATS[c.kind], L)); v.arms = [-1, 1].map((s) => { const a = part('arm', armRig); a.position.set(s * 0.38, 0.82, 0.08); return a; }); v.hop.add(v.body, v.head, v.tail, ...v.arms);
    if (c.kind === 'guard') { const f = build(FORK, L); f.position.set(0, -0.36, 0.34); v.arms[1].add(f); }
    if (c.kind === 'knight') { v.shield = build(LID, L); v.shield.position.set(-0.12, 0.72, 0.62); v.hop.add(v.shield); }
    if (c.kind === 'thrower') { v.ball = build(rig('yarn', YARN), L); v.ball.scale.setScalar(0.5); v.ball.position.set(0, -0.45, 0.45); v.arms[1].add(v.ball); }
    if (king) { v.hop.add(build(CAPE, L)); v.body.scale.set(1.25, 1, 1.2); }
    v.splats = this.splats.map((g, i) => { const m = new THREE.Mesh(g, this.goo[i % 3 === 2 ? 1 : 0]); m.visible = false; v.hop.add(m); return m; }); v.shell = new THREE.Mesh(this.blob, this.goo[0]); v.shell.visible = false; v.hop.traverse((o) => { if (o.isMesh) o.castShadow = true; }); v.shell.castShadow = true;
    v.shade = new THREE.Mesh(this.shade, this.soft); v.shade.position.y = 0.045; v.shade.scale.setScalar(0.85); v.shade.renderOrder = 2; v.root.add(v.hop, v.shell, v.shade); v.root.scale.setScalar(king ? 3 : c.kind === 'knight' ? 1.85 : 1.5); this.root.add(v.root); return v;
  }

  spray(d, y, z, n, k = 1) { for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1.5, 5.5) * k; Object.assign(this.bit[this.bi], { life: rand(0.5, 1.1), x: d, y, z, vx: cos(a) * v * 0.8 - 1.4, vy: rand(1.5, 7) * k, vz: sin(a) * v, r: rand(0.06, 0.17) * k }); this.bi = (this.bi + 1) % this.bit.length; } }
  puddle(d, z, size) { const o = this.pools[this.pi]; this.pi = (this.pi + 1) % this.pools.length; o.visible = true; o.position.set(d, 0.03 + (this.pi % 11) * 0.002, z); o.rotation.y = rand(0, 6); o.userData.size = size; o.userData.life = 5; }
  // Things that just happened in the fight.
  hear(e) {
    const X = this.ox, c = e.cat;
    if (e.what === 'splat') { this.spray(e.d, e.up, e.side, c ? 9 : 7); if (!e.up || e.up < 0.4) this.puddle(e.d, e.side, 0.9); this.trail.burst(X + e.d - 0.5, e.up + 0.3, e.side, c ? 5 : 3); if (this.shot.area) this.trail.burst(X + e.d - 0.6, e.up + 0.2, e.side, 6, this.shot.area * 0.9); if (this.shot.glow) for (let i = 0; i < 8; i++) this.sparkle(X + e.d, e.up, e.side, this.shot.b); const v = c && this.views.get(c.id); if (v) v.pop = 1; }
    if (e.what === 'jump') for (let i = 0; i <= 14; i++) { const u = i / 14, k = sin(u * PI); this.sparkle(X + lerp(e.from.d, e.to.d, u) + rand(-0.15, 0.15), lerp(e.from.up + 1, e.to.up + 1, u) + k * 0.8 + rand(-0.2, 0.2), lerp(e.from.side, e.to.side, u), this.shot.b, 0.4); }
    if (e.what === 'shield') { const v = this.views.get(c.id); if (v?.shield) { v.shield.userData.vy = 6; v.lost = 0; } }
  }
  sparkle(x, y, z, color, still = 1) { const c = this.tint ??= new THREE.Color(); c.set(color); const z0 = this.dust.z; this.dust.z = 0; this.dust.add('glow', { x, y, z, vx: rand(-3, 1) * still, vy: rand(-1, 4) * still, vz: rand(-3, 3) * still, drag: 2, size: rand(0.25, 0.7), life: rand(0.25, 0.5), c: [c.r * 1.6, c.g * 1.6, c.b * 1.6], a: 1 }); this.dust.z = z0; }

  // The cat under a finger or the mouse pointer, or else the spot on the floor there.
  pick(px, py, camera, den) {
    const W = innerWidth, H = innerHeight; let best = null, near = 1; for (const c of den.alive) { const y = c.up + c.tall * 0.95; this.v.set(this.ox + c.d, y, c.side).project(camera); this.w.set(this.ox + c.d, y + c.size * 1.15, c.side).project(camera); const r = max(W < 700 ? 44 : 34, abs(this.w.y - this.v.y) * H * 0.5), q = Math.hypot((this.v.x * 0.5 + 0.5) * W - px, (0.5 - this.v.y * 0.5) * H - py) / (r * 1.25); if (q < near) { near = q; best = c; } }
    if (best) return { cat: best }; this.ray.setFromCamera(this.w.set(px / W * 2 - 1, 1 - py / H * 2, 0), camera); const hit = this.ray.ray.intersectPlane(this.floor, this.v), d = hit ? hit.x - this.ox : 22; return hit && d > 2 && d < 24 ? { d, side: clamp(hit.z, -9, 9) } : { d: 23, side: clamp(this.ray.ray.at(26, this.v).z, -9, 9), up: 2 };
  }

  update(dt, t, p, camera) {
    if (!this.on) return; const den = p.den, over = !p.alive, m4 = this.m4 ??= new THREE.Matrix4(); if (over) this.joy = min(1, this.joy + dt * 2);
    for (const [o, f] of this.moves) f(o, t); this.slits.forEach((o) => { o.position.x += (Math.sign(o.position.x) * 3.9 + clamp((p.z ?? 0) * 0.16, -0.6, 0.6) - o.position.x) * min(1, dt * 4); });
    const wild = this.joy + (den?.stage === 'intro' ? 0.5 : 0); this.seats.forEach(([x, y, z, s, side, k], i) => { const up = max(0, sin(t * (2.2 + wild * 6) + k)) * (0.1 + 0.5 * wild), blink = sin(t * 0.7 + k * 3) > 0.985 ? 0.05 : 1; m4.copy(place([x, y + up, z], [s, s, s], [0, side > 0 ? PI + 0.35 : -0.35, sin(t * 1.3 + k) * 0.08])); this.crowd.setMatrixAt(i, m4); this.glint.setMatrixAt(i, place([x, y + up + (1 - blink) * 1.1 * s, z], [s, s * blink, s], [0, side > 0 ? PI + 0.35 : -0.35, 0])); }); this.crowd.instanceMatrix.needsUpdate = this.glint.instanceMatrix.needsUpdate = true;
    this.lamps.forEach((o, i) => { const [x, y, z] = o.userData.home; o.position.set(x + sin(t * 0.4 + i) * 0.6, y + sin(t * 0.7 + i * 2) * 0.5, z); o.rotation.z = sin(t * 0.9 + i) * 0.08; });

    const seen = new Set(); for (const c of den?.cats ?? []) { seen.add(c.id); let v = this.views.get(c.id); if (!v) this.views.set(c.id, v = this.cat(c)); this.pose(v, c, t, dt, p, den); }
    for (const [id, v] of this.views) if (!seen.has(id)) { this.keep(v); this.views.delete(id); }

    this.shots.forEach((o, i) => { const g = den?.globs[i]; o.visible = !!g?.at; if (!o.visible) return; const [x, y, z] = g.at, dx = x - (o.userData.id === g.id ? o.position.x : g.from[0]), dy = y - (o.userData.id === g.id ? o.position.y : g.from[1]), dz = z - (o.userData.id === g.id ? o.position.z : g.from[2]); if (abs(dx) + abs(dy) + abs(dz) > 1e-4) { o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YZX'); } o.position.set(x, y, z); o.userData.id = g.id; o.scale.set(1.15 + sin(t * 40) * 0.1, 1 - sin(t * 40) * 0.1, 1); if (this.shot.glow && Math.random() < dt * 60) this.sparkle(this.ox + x, y, z, this.shot.b, 0.2); });
    this.balls.forEach((o, i) => { const y = den?.yarn[i], s = this.ballShade[i]; o.visible = s.visible = !!y; if (!y) return; const k = y.big ? 1.45 : 1.15; o.position.set(y.at[0], y.at[1] * k, y.at[2]); o.scale.setScalar(k); o.rotation.set(0, 0, t * 9); s.position.set(y.t < 1 ? 8.5 - 0 : y.at[0], 0.05, y.t < 1 ? y.lane * LANE : y.at[2]); s.scale.setScalar(k * 0.8); });
    let n = 0; for (const s of den?.slams ?? []) for (const l of s.lanes) { const q = this.paws[n++]; if (!q) break; const f = clamp(s.t / s.wait, 0, 1), fall = smooth(s.t, s.wait - 0.16, s.wait), lift = smooth(s.t, s.wait + 0.3, s.wait + 0.75); q.m.visible = f < 1; q.m.position.set(0, 0.06, l * LANE); q.m.scale.setScalar(0.75 + 0.35 * f + 0.06 * sin(t * 22)); q.m.material.opacity = 0.55 + 0.45 * sin(t * 18); q.o.visible = f > 0.3; q.o.position.set(0.1 + (1 - fall) * 1.6 + lift * 2, (1 - fall) * (5.2 - f) + lift * 9, l * LANE); q.o.rotation.z = (1 - fall) * -0.18; q.o.scale.setScalar(0.95); }
    for (let i = n; i < 3; i++) this.paws[i].o.visible = this.paws[i].m.visible = false;

    this.bit.forEach((b, i) => { const o = this.bits[i % 2], j = floor(i / 2); if (b.life > 0) { b.life -= dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.05) { b.y = 0.05; b.vx = b.vz = b.vy = 0; } } const r = b.life > 0 ? b.r * min(1, b.life * 5) : 0; o.setMatrixAt(j, r ? place([b.x, b.y, b.z], [r, r * (b.vy ? 1.25 : 0.4), r]) : m4.makeScale(0, 0, 0)); }); for (const o of this.bits) o.instanceMatrix.needsUpdate = true;
    for (const o of this.pools) { const u = o.userData; if (!o.visible) continue; u.life -= dt; const k = min(1, (5 - u.life) * 6) * min(1, u.life); o.scale.set(u.size * k, 1, u.size * k); if (u.life <= 0) o.visible = false; }

    const aim = den?.stage === 'fight' && !over ? den.target() : null, mark = this.mark; mark.visible = !!aim; if (aim) { const cat = !!aim.kind; this.v.set(aim.d, (aim.up ?? 0) + (cat ? aim.tall * 0.95 : 0.3), aim.side); if (this.last !== aim.id) { this.last = aim.id; mark.userData.k = 1.7; } mark.position.lerp(this.v, 1 - Math.exp(-dt * 26)); mark.quaternion.copy(camera.quaternion); mark.rotateZ(t * 1.4); mark.userData.k = lerp(mark.userData.k ?? 1, 1, min(1, dt * 12)); mark.scale.setScalar((cat ? aim.size * 1.15 : 0.5) * mark.userData.k); this.markGlow.color.set(cat ? '#fff27a' : '#ffffff'); }
    if (den?.stage === 'won') this.open = min(1, this.open + dt * 1.1); const g = this.gate; g.root.visible = this.open > 0; g.root.scale.setScalar(max(0.01, smooth(this.open, 0, 1) * (1 + 0.12 * sin(this.open * PI)))); g.swirl.material.uniforms.t.value = t * 1.6;
  }

  pose(v, c, t, dt, p, den) {
    const king = c.kind === 'king', k = c.id * 1.7, frozen = c.stop > 0 || c.dead !== undefined, a = v.a = (v.a ?? 0) + (frozen ? 0 : dt * c.slowBy), run = c.pace && !frozen ? 1 : 0, joy = this.joy, big = v.root.scale.y;
    v.pop = max(0, v.pop - dt * 5); const beat = a * (c.kind === 'knight' ? 6 : 9), walk = king && c.age < 1.6 ? 1 : 0;
    const enter = c.kind === 'thrower' ? smooth(c.age, 0, 0.35) : 1, leap = joy * abs(sin(t * 6 + k)) * 0.5; v.root.position.set(c.d, c.up - (1 - enter) * 1.6, c.side); v.root.rotation.y = c.back ? PI / 2 : -PI / 2 - Math.atan2(p.z - c.side, max(2, c.d)) * -1;
    const near = run && c.d > 1.4 && c.d < 7.4 ? sin((c.d - 1.4) / 6 * PI) : 0, hop = near ? 0.15 + near * 1.05 : run || walk ? abs(sin(beat)) * (c.kind === 'knight' ? 0.12 : 0.34) : abs(sin(a * 2.6 + k)) * 0.03; v.hop.position.y = hop + leap; const sq = v.pop * 0.22 * sin(v.pop * 9) + (run ? cos(beat * 2) * 0.05 : sin(a * 2.6 + k) * 0.02); v.hop.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6); v.hop.rotation.x = -v.pop * 0.3 + run * 0.12 + near * 0.35; v.hop.rotation.z = run ? sin(beat) * 0.09 : sin(a * 1.7 + k) * 0.03;
    v.head.rotation.set(sin(a * 2 + k) * 0.05 - v.pop * 0.4, 0, sin(a * 1.4 + k) * 0.08); v.tail.rotation.set(0, sin(a * 4 + k) * 0.5, sin(a * 3 + k) * 0.35);
    const act = c.act > 0 ? smooth(c.act, 0, 0.4) : 0, up = king ? -2.6 * act : c.kind === 'thrower' ? -2.4 * act - 0.5 : c.back ? -1.8 * act : -0.6; v.arms.forEach((o, i) => { o.rotation.x = joy ? -2.6 + sin(t * 8 + i) * 0.4 : up + (run ? sin(beat + i * PI) * 0.4 : sin(a * 2 + i) * 0.1); o.rotation.z = (i ? -1 : 1) * (0.1 + 0.25 * act); }); if (v.ball) v.ball.visible = !(c.act > 0.05 && c.act < 0.35);
    if (v.shield && v.lost !== undefined) { v.lost += dt; const s = v.shield; s.userData.vy -= 18 * dt; s.position.y += s.userData.vy * dt; s.position.z += 2 * dt; s.position.x -= 2.4 * dt; s.rotation.x += 9 * dt; s.visible = v.lost < 0.9; }
    // The cheese on the fur: more with every hit, and in the end a whole shell of it.
    const wet = c.dead !== undefined ? 6 : Math.ceil((1 - max(0, c.hp) / c.full) * 6); v.splats.forEach((m, i) => { const on = i < wet; if (on && !m.visible) { m.visible = true; m.userData.k = 0; } if (on) { m.userData.k = min(1, m.userData.k + dt * 7); const q = m.userData.k, s = q * (1 + 0.4 * sin(q * PI)); m.scale.set(max(0.01, s), max(0.01, s * (1 + sin(t * 3 + i) * 0.03)), max(0.01, s)); } });
    v.shell.visible = false; if (c.dead === undefined) { v.hop.visible = true; v.shade.visible = true; return; }
    const pop = king ? 1.35 : 0.62, q = c.dead; if (q >= pop) { if (!v.done) { v.done = true; const y = c.up + 0.9 * big; this.spray(c.d, y, c.side, king ? 80 : 26, king ? 1.7 : 1.15); this.puddle(c.d, c.side, king ? 3.2 : 1.4); if (king) for (let i = 0; i < 6; i++) this.puddle(c.d + rand(-3, 2), c.side + rand(-4, 4), rand(0.8, 1.6)); this.trail.burst(this.ox + c.d - 0.6, y, c.side, king ? 26 : 9, king ? 3 : 1.2); this.burst?.(c, y); } v.hop.visible = v.shade.visible = false; return; }
    const grow = smooth(q, 0, 0.24), wob = sin(q * 26) * 0.09 * (1 - q / pop) + (king ? sin(q * 40) * 0.05 * q : 0), swell = 1 + 0.18 * smooth(q, pop - 0.16, pop); v.shell.visible = true; v.shell.scale.set(1.32 * grow * swell * (1 + wob), 1.72 * grow * swell * (1 - wob), 1.32 * grow * swell * (1 + wob)); v.hop.visible = q < 0.22; v.hop.scale.setScalar(max(0.05, 1 - grow * 0.25));
  }
}
