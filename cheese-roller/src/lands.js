// The five worlds: their names, colours and light, and the scenery that dresses each boardwalk.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { taper } from './shapes.js';
import * as tex from './textures.js';

const DEPTH = 3.3, rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
// look.tint: colour and how strongly it replaces the live sky's own. fixed worlds ignore the sun and weather outside.
export const LANDS = [
  { name: 'The Boardwalk', glow: '#ffd98a', key: 0, look: {} },
  { name: 'Snowy Peaks', glow: '#bfe8ff', key: 5, hills: 'snow', look: {
    force: { rain: 0, storm: 0 }, flakes: [260, '#ffffff'],
    tint: { near: ['#a9cdee', 0.92], far: ['#7fa8d6', 0.88], haze: ['#a8cbea', 0.75], low: ['#cfe5f7', 0.5], hg: ['#9dbfe6', 0.8], cl: ['#ffffff', 0.4] } } },
  { name: 'Candy Land', glow: '#ff9ed2', key: 3, hills: 'candy', look: {
    force: { rain: 0, storm: 0 }, flakes: [90, null],
    tint: { near: ['#ff86bd', 0.85], far: ['#a4e0d0', 0.85], haze: ['#ffcfe6', 0.65], low: ['#fff0c4', 0.6], mid: ['#ffb9de', 0.55], top: ['#8f86f2', 0.45], hg: ['#ffb6d8', 0.7], cl: ['#ffd3ea', 0.75], cs: ['#ef8fc6', 0.7] } } },
  { name: 'Crystal Cave', glow: '#9f7bff', key: -4, hills: 'crystal', hillGlow: [0.6, 1.9, 2.4], look: {
    fixed: true, force: { alt: -11, rain: 0, storm: 0, fog: 0, overcast: 0, cloud: 0.25, wind: 4 }, moon: 0, stars: 0, sunI: 1.9, hI: 1.25,
    tint: { top: ['#0c0524'], mid: ['#2b1058'], low: ['#6a3099'], haze: ['#41206e'], near: ['#2a1658'], far: ['#5b338f'], sun: ['#c9b6ff'], hs: ['#a690ff'], hg: ['#d65fc0'], cl: ['#8a63d0'], cs: ['#371c6c'] } } },
  { name: 'Cheese Moon', glow: '#ffe27a', key: 7, hills: 'moon', look: {
    fixed: true, force: { alt: -11, rain: 0, storm: 0, fog: 0, overcast: 0, cloud: 0, wind: 2 }, moon: 0, stars: 1.25, planet: true, sea: 0.8, sunI: 2.7, hI: 0.95,
    tint: { top: ['#02030d'], mid: ['#0b0f2e'], low: ['#292a5e'], haze: ['#23244f'], near: ['#7a72ad'], far: ['#4f4a8a'], sun: ['#fff1d2'], hs: ['#b9c6ff'], hg: ['#ffcb66'], cl: ['#a99a86'], cs: ['#4d4668'] } } },
];

// Joins coloured parts into one shape, so a whole snowman costs no more to draw than a ball.
const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
const place = (p, s, r) => m4.compose(a3.set(...p), q.setFromEuler(e.set(...(r ?? [0, 0, 0]))), typeof s === 'number' ? b3.setScalar(s) : b3.set(...(s ?? [1, 1, 1])));
function join(parts) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [geo, color, p, s, r] of parts) {
    place(p ?? [0, 0, 0], s, r); n3.getNormalMatrix(m4); c.set(color); const P = geo.attributes.position, N = geo.attributes.normal, o = pos.length / 3;
    for (let i = 0; i < P.count; i++) { a3.fromBufferAttribute(P, i).applyMatrix4(m4); pos.push(a3.x, a3.y, a3.z); a3.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(a3.x, a3.y, a3.z); col.push(c.r, c.g, c.b); }
    if (geo.index) for (const i of geo.index.array) idx.push(o + i); else for (let i = 0; i < P.count; i++) idx.push(o + i);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.userData.keep = true; return g;
}

const faceted = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const ball = new THREE.SphereGeometry(1, 24, 16), cone = new THREE.ConeGeometry(1, 1, 24), tube = new THREE.CylinderGeometry(1, 1, 1, 20); for (const g of [ball, cone, tube]) g.userData.keep = true;
const box = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
const crystal = faceted(new THREE.CylinderGeometry(0.55, 0.8, 1, 6).translate(0, 0.5, 0)), tip = faceted(new THREE.ConeGeometry(0.55, 0.55, 6).translate(0, 1.275, 0)), rock = faceted(new THREE.IcosahedronGeometry(1, 1));

const shard = (color, p, s, r) => [[crystal, color, p, s, r], [tip, color, p, s, r]];
const stripes = (points, r, a, b, n = 14) => { const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))); return Array.from({ length: n }, (_, i) => { const at = [i, i + 0.5, i + 1].map((k) => curve.getPointAt(Math.min(1, k / n)).toArray()); return [taper(at, () => r, 4, 14), i % 2 ? a : b]; }); };
const isle = (topC, under, w = 1.9) => [[ball, topC, [0, -0.3, 0], [w, 0.5, w * 0.8]], [cone, under, [0, -1.6, 0], [w * 0.88, 2.5, w * 0.68], [Math.PI, 0, 0]], [cone, under, [w * 0.4, -1.1, 0.1], [w * 0.4, 1.8, w * 0.36], [Math.PI, 0, 0]]];

// Floating islands behind the boardwalk. Each is [solid shape, glowing shape].
const ISLES = {
  1: () => {
    const fir = (x, z, s) => [[tube, '#7a5236', [x, 0.25 * s, z], [0.13 * s, 0.6 * s, 0.13 * s]], ...[0, 1, 2].flatMap((k) => [[cone, ['#2f7a5a', '#37886a', '#41967a'][k], [x, (0.95 + k * 0.62) * s, z], [(0.86 - k * 0.2) * s, 1.05 * s, (0.86 - k * 0.2) * s]], [cone, '#ffffff', [x, (1.16 + k * 0.62) * s, z], [(0.6 - k * 0.15) * s, 0.66 * s, (0.6 - k * 0.15) * s]]])];
    const base = isle('#e4edf8', '#7088ab');
    const man = [[ball, '#ffffff', [0, 0.6, 0.4], 0.62], [ball, '#ffffff', [0, 1.45, 0.4], 0.44], [ball, '#ffffff', [0, 2.06, 0.4], 0.32], [cone, '#ff8a2a', [0.06, 2.06, 0.82], [0.07, 0.36, 0.07], [Math.PI / 2, 0, 0]], [tube, '#2c2a36', [0, 2.36, 0.4], [0.4, 0.05, 0.4]], [tube, '#2c2a36', [0, 2.56, 0.4], [0.27, 0.4, 0.27]], [tube, '#e5473f', [0, 2.42, 0.4], [0.28, 0.09, 0.28]], [new THREE.TorusGeometry(0.36, 0.1, 12, 28), '#e5473f', [0, 1.8, 0.4], 1, [Math.PI / 2, 0, 0]], ...[[-0.11, 2.14], [0.11, 2.14], [0, 1.6], [0, 1.4], [0, 1.2]].map(([x, y]) => [ball, '#241d2c', [x, y, y > 2 ? 0.69 : 0.83], 0.05])];
    const hut = [[box, '#9a6540', [0, 0.65, 0], [1.7, 1.3, 1.3]], [cone, '#ffffff', [0, 1.75, 0], [1.5, 1.05, 1.3], [0, Math.PI / 4, 0]], [box, '#6d4229', [0.02, 0.45, 0.66], [0.42, 0.85, 0.08]], [box, '#8a5a3a', [0.55, 2, -0.2], [0.26, 0.8, 0.26]]];
    return [[[...base, ...fir(-0.9, 0, 1.1), ...fir(0.25, -0.4, 1.5), ...fir(1.15, 0.2, 0.85)]], [[...base, ...man, ...fir(-1.2, -0.3, 0.95), ...fir(1.25, -0.3, 1.15)]], [[...base, ...hut, ...fir(-1.35, 0.1, 0.9)], [[box, '#ffc04a', [-0.52, 0.72, 0.65], [0.34, 0.34, 0.06]], [box, '#ffc04a', [0.56, 0.72, 0.65], [0.34, 0.34, 0.06]]]]];
  },
  2: () => {
    const lolly = (x, z, h, r, a, b) => [[tube, '#fffaf0', [x, h / 2, z], [0.07, h, 0.07]], [ball, a, [x, h + r * 0.8, z], [r, r, r * 0.3]], ...[0.78, 0.5, 0.22].map((k, i) => [new THREE.TorusGeometry(r * k, r * 0.09, 10, 36), i % 2 ? a : b, [x, h + r * 0.8, z + r * (0.31 - k * 0.14)]])];
    const base = isle('#ff9fd0', '#c98a4e'), gum = (x, z, s, c) => [ball, c, [x, 0.15 * s, z], [0.5 * s, 0.62 * s, 0.5 * s]];
    const cane = (x, z, s) => stripes([[x, 0, z], [x, 1.2 * s, z], [x, 2 * s, z], [x + 0.35 * s, 2.45 * s, z], [x + 0.75 * s, 2.1 * s, z]], 0.14 * s, '#ffffff', '#ee3b55');
    const cake = [[new THREE.CylinderGeometry(1, 0.72, 1, 24), '#d9924f', [0, 0.55, 0], [1, 1.1, 1]], ...[[1.12, 1.25], [0.88, 1.65], [0.58, 2.02], [0.28, 2.32]].map(([r, y], i) => [ball, i % 2 ? '#fff3fa' : '#ffd6ec', [0, y, 0], [r, 0.36, r]]), [ball, '#e0203f', [0, 2.68, 0], 0.22], ...Array.from({ length: 14 }, (_, i) => [ball, ['#ffd23f', '#5cc9f5', '#7ed957', '#ff5f8f'][i % 4], [Math.cos(i * 2.4) * (0.95 - i * 0.045), 1.38 + i * 0.075, Math.sin(i * 2.4) * (0.95 - i * 0.045)], 0.065])];
    return [[[...base, ...lolly(-0.8, 0, 1.5, 0.75, '#ff5f9e', '#ffffff'), ...lolly(0.55, -0.3, 2.3, 0.85, '#ffd23f', '#ff8a3c'), ...lolly(1.25, 0.3, 0.9, 0.5, '#5cc9f5', '#ffffff')]], [[...base, ...cane(-0.7, 0, 1.15), gum(0.3, 0.5, 1, '#7ed957'), gum(0.95, 0, 1.3, '#ffb52e'), gum(-1.25, 0.4, 0.8, '#b48cff'), gum(0.35, -0.5, 1.2, '#ff5f7d')]], [[...base, ...cake]]];
  },
  3: () => {
    const base = isle('#4b3a7c', '#33265c', 1.7), glow = ['#3fd9ff', '#ff5fd2', '#a678ff', '#5bffc2'];
    const cap = (x, z, h, r, c) => [[tube, '#cdbcf0', [x, h / 2, z], [0.11 * r * 1.6, h, 0.11 * r * 1.6]], [ball, c, [x, h, z], [r, r * 0.62, r]]];
    const bunch = (c, d) => [...shard(c, [0, 0, 0], [0.55, 2, 0.55], [0.05, 0, -0.1]), ...shard(d, [-0.65, 0, 0.1], [0.42, 1.25, 0.42], [0.1, 0.4, 0.42]), ...shard(c, [0.65, 0, 0.2], [0.38, 1.4, 0.38], [0.15, 0.9, -0.4]), ...shard(d, [0.2, 0, 0.6], [0.28, 0.75, 0.28], [0.5, 0, -0.1]), ...shard(d, [1.1, -0.1, -0.1], [0.24, 0.7, 0.24], [0, 0.2, -0.7])];
    const caps = [cap(-0.7, 0.1, 1.2, 0.7, glow[3]), cap(0.4, -0.1, 1.9, 0.9, glow[0]), cap(1.1, 0.4, 0.7, 0.45, glow[1])];
    return [[base, bunch(glow[0], glow[2])], [[...base, ...caps.map((c) => c[0])], caps.map((c) => c[1])], [base, bunch(glow[1], glow[2])]];
  },
  4: () => {
    const crater = (x, y, z, r) => [[ball, '#c98a1e', [x, y, z], [r, r * 0.85, r * 0.3]], [new THREE.TorusGeometry(r, r * 0.16, 10, 28), '#ffe08a', [x, y, z + r * 0.12], [1, 0.85, 1]]];
    const lump = [[ball, '#f4bf45', [0, -0.7, 0], [1.8, 1.05, 1.35]], [ball, '#eab03a', [-0.95, -0.95, 0], [0.95, 0.75, 0.95]], [ball, '#ffcd58', [0.95, -0.55, 0.1], [0.95, 0.7, 0.95]], ...crater(-0.3, -0.75, 1.24, 0.3), ...crater(0.65, -0.95, 1.08, 0.2), ...crater(-1.05, -0.65, 0.86, 0.2)];
    const rocket = [[new THREE.LatheGeometry([[0.0, 2.9], [0.26, 2.45], [0.48, 1.7], [0.5, 1.0], [0.34, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 28), '#f4f1fa', [0, 0.1, 0]], [cone, '#ee4b4b', [0, 2.85, 0], [0.3, 0.75, 0.3]], ...[0, 2.1, 4.2].map((a) => [box, '#ee4b4b', [Math.cos(a) * 0.5, 0.55, Math.sin(a) * 0.5], [0.5, 0.75, 0.09], [0, -a, 0.35]]), [new THREE.TorusGeometry(0.21, 0.055, 12, 28), '#ee4b4b', [0, 1.85, 0.47]]];
    const flag = [[tube, '#e8e6f2', [0.2, 1.05, 0], [0.045, 2.1, 0.045]], [box, '#ff6f61', [0.75, 1.75, 0], [1.05, 0.62, 0.06]], [box, '#ffffff', [0.75, 1.75, 0.01], [1.05, 0.16, 0.07]]];
    const ringed = [[ball, '#7fb7ff', [0, 0.4, 0], 1.05], [ball, '#a8d0ff', [0, 0.62, 0], [1, 0.62, 1]], [new THREE.TorusGeometry(1.7, 0.16, 10, 64), '#ffd98a', [0, 0.4, 0], [1, 1, 0.25], [1.2, 0.25, 0]], [new THREE.TorusGeometry(2.05, 0.08, 10, 64), '#ff9ec4', [0, 0.4, 0], [1, 1, 0.25], [1.2, 0.25, 0]]];
    return [[[...lump, ...rocket], [[ball, '#6fe0ff', [0, 1.85, 0.42], [0.18, 0.18, 0.09]], [cone, '#ff9a2e', [0, 0.25, 0], [0.24, 0.6, 0.24], [Math.PI, 0, 0]]]], [[...lump, ...flag, [rock, '#d8a13a', [-0.9, 0.05, 0.1], 0.4]]], [ringed]];
  },
};

export class Lands {
  constructor(m) {
    const S = THREE.MeshStandardMaterial, P = THREE.MeshPhysicalMaterial, stilt = (color, map) => { const s = m.stilt.clone(); s.color.set(color); if (map) s.map = map; return s; };
    this.toy = new P({ vertexColors: true, roughness: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.35 });
    // Shapes that shine with their own colour but still keep their shading.
    this.shine = new S({ vertexColors: true, roughness: 0.25 }); this.shine.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .85;'); };
    const holes = tex.cheese(); holes.repeat.set(0.35, 0.35); const cane = tex.stripes('#ffffff', '#ee3b55'); cane.repeat.set(1, 9);
    const bulb = (c) => new S({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 }), cloth = (c) => new S({ color: c, roughness: 0.9, side: THREE.DoubleSide });
    this.white = new P({ color: '#dfe9f6', roughness: 0.9, sheen: 0.3, sheenColor: new THREE.Color('#cfe6ff') }); this.ice = new P({ color: '#c8ecff', roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 });
    this.icing = new P({ color: '#ff9fd0', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2 }); this.spark = new S({ color: '#ffffff', roughness: 0.4 });
    this.crater = new S({ color: '#c88a1c', roughness: 0.7 }); this.rim = new S({ color: '#ffe08a', roughness: 0.55 });
    const wood = (c) => { const w = m.plank.clone(); w.color.set(c); w.onBeforeCompile = m.plank.onBeforeCompile; return w; };
    const stone = new S({ color: '#8576b8', bumpMap: m.plank.bumpMap, bumpScale: 1.4, roughness: 0.55 }), slab = new P({ color: '#ffd154', map: holes, roughness: 0.5, clearcoat: 0.3 });
    this.of = [
      { plank: m.plank, beam: m.beam, stilt: m.stilt, post: m.beam, flags: m.flags, lamp: m.lamp, rope: m.rope, body: new P({ color: '#e2574a', roughness: 0.45, clearcoat: 0.5 }) },
      { plank: wood('#d9b48e'), beam: wood('#8d6448'), stilt: stilt('#8a6a56'), post: wood('#8d6448'), flags: ['#ff4d4d', '#ffd24a', '#4fd06a', '#4aa8ff'].map(bulb), bulbs: true, lamp: m.lamp, rope: new S({ color: '#3f7a56', roughness: 0.9 }), body: new P({ color: '#7ecbf2', roughness: 0.2, clearcoat: 1 }) },
      { plank: wood('#ffc27a'), beam: new P({ color: '#6b3a22', roughness: 0.35, clearcoat: 0.6 }), stilt: stilt('#ffffff', cane), post: new P({ map: cane, roughness: 0.3, clearcoat: 0.8 }), flags: ['#ff6fae', '#8fe3cf', '#ffe07a', '#b79bff'].map(cloth), lamp: bulb('#ff86bd'), rope: new S({ color: '#fff3fa', roughness: 0.8 }), body: this.icing },
      { plank: stone, beam: new S({ color: '#4b3c7e', roughness: 0.8 }), stilt: stilt('#57478f', null), post: new S({ color: '#5b4a94', roughness: 0.7 }), flags: ['#3fd9ff', '#ff5fd2', '#a678ff', '#5bffc2'].map(bulb), bulbs: true, lamp: bulb('#7fe6ff'), rope: new S({ color: '#8f80c4', roughness: 0.9 }), body: new P({ color: '#6a4bc0', roughness: 0.25, clearcoat: 0.8 }) },
      { plank: slab, beam: new S({ color: '#e0a332', roughness: 0.75 }), stilt: null, post: new S({ color: '#dcdcf0', roughness: 0.3, metalness: 0.6 }), flags: ['#ffe27a', '#8fd0ff', '#ffe27a', '#ff9ec4'].map(bulb), bulbs: true, lamp: bulb('#fff0b0'), rope: new S({ color: '#b9bde0', roughness: 0.6 }), body: slab },
    ];
    this.of[3].stilt.map = null;
    this.woods = [this.of[1].plank, this.of[1].beam, this.of[1].post, this.of[2].plank]; this.isles = {};
  }
  // Built a little at a time while nobody is waiting, then reused.
  scenery(w) {
    return this.isles[w] ??= ISLES[w] ? ISLES[w]().map(([solid, glow]) => ({ solid: join(solid), glow: glow && join(glow) })) : [];
  }

  many(g, geo, mat, list, cast = false) {
    if (!list.length) return; const o = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color();
    list.forEach(([p, s, r, color], i) => { o.setMatrixAt(i, place(p, s, r)); if (color) o.setColorAt(i, c.set(color)); }); o.castShadow = cast; o.receiveShadow = true; g.add(o);
  }
  along(len, gap, f) { const n = Math.max(1, Math.round((len - 0.3) / gap)); return Array.from({ length: n }, (_, i) => f(0.15 + (len - 0.3) * (i + 0.5) / n, i)); }

  // What lies on a platform, hangs from its edge and floats behind it. Nothing here can be hit.
  dress(g, len, w, moving) {
    const front = DEPTH / 2;
    const layer = (mat, y, h) => { const o = new THREE.Mesh(new RoundedBoxGeometry(len + 0.06, h, DEPTH + 0.1, 3, Math.min(0.05, h / 2.2)), mat); o.position.set(len / 2, y, 0); o.receiveShadow = true; g.add(o); };
    if (w === 1) {
      layer(this.white, -0.045, 0.13); this.many(g, ball, this.white, this.along(len, 0.42, (x) => [[x, -0.07, front], [rand(0.24, 0.42), rand(0.1, 0.17), 0.13]]));
      this.many(g, cone, this.ice, this.along(len, 0.5, (x) => { const h = rand(0.18, 0.62); return [[x + rand(-0.15, 0.15), -0.28 - h / 2, front - 0.06], [0.055, h, 0.055], [Math.PI, 0, 0]]; }));
    } else if (w === 2) {
      layer(this.icing, -0.045, 0.13); this.many(g, ball, this.icing, this.along(len, 0.4, (x) => { const h = rand(0.12, 0.42); return [[x, -0.08 - h * 0.35, front + 0.01], [0.21, h, 0.09]]; }));
      this.many(g, tube, this.spark, this.along(len, 0.2, (x) => [[x, 0.022, rand(-1.4, 1.5)], [0.028, 0.15, 0.028], [Math.PI / 2, 0, rand(0, 3.1)], pick(['#ffffff', '#ffd23f', '#5cc9f5', '#7ed957', '#b48cff', '#ff4f7d'])]));
    } else if (w === 3) {
      const list = this.along(len, 0.85, (x) => [[x + rand(-0.2, 0.2), -0.3, front - 0.1], [0.13, rand(0.25, 0.55), 0.13], [Math.PI - 0.5, rand(0, 3), rand(-0.5, 0.5)], pick(['#3fd9ff', '#ff5fd2', '#a678ff'])]);
      this.shardGeo ??= (() => { const j = join(shard('#ffffff', [0, 0, 0])); return j; })(); this.many(g, this.shardGeo, this.shine, list);
    } else if (w === 4) {
      const spots = this.along(len, 1.5, (x) => [x + rand(-0.4, 0.4), rand(0.11, 0.24)]);
      this.many(g, ball, this.beamOf(4), this.along(len, 1.05, (x, i) => [[x, -0.62, (i % 2 - 0.5) * 1.3], [rand(0.75, 1), rand(0.38, 0.62), 0.95]]));
      this.many(g, ball, this.crater, spots.map(([x, r]) => [[x, 0.004, rand(-0.9, 1)], [r * 1.5, 0.012, r * 1.1]]));
    }
    if (w && !moving) for (let x = rand(1, 5); x < len; x += rand(7, 12)) this.isle(g, x, w);
  }
  beamOf(w) { return this.of[w].beam; }
  isle(g, x, w) {
    const { solid, glow } = pick(this.scenery(w)), o = new THREE.Group(), far = rand(0, 1), hang = w === 3 && Math.random() < 0.4;
    o.add(new THREE.Mesh(solid, this.toy)); if (glow) o.add(new THREE.Mesh(glow, this.shine));
    o.position.set(x, hang ? rand(8.5, 10) : rand(-1.6, 0.6) + far * 1.6, -4.6 - far * 5); o.scale.setScalar(rand(0.85, 1.15) * (1 + far * 0.25)); if (hang) o.rotation.z = Math.PI; o.rotation.y = rand(-0.4, 0.4);
    o.userData.bob = o.position.y; g.add(o);
  }
}
