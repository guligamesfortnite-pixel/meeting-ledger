// Building blocks for scenery: simple coloured shapes that are joined into one, and rigs whose parts move.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { matOf } from './beasts.js';
import { taper } from './shapes.js';

// Joins coloured parts into one shape, so a whole snowman costs no more to draw than a ball.
const m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
export const place = (p, s, r) => m4.compose(a3.set(...p), q.setFromEuler(e.set(...(r ?? [0, 0, 0]))), typeof s === 'number' ? b3.setScalar(s) : b3.set(...(s ?? [1, 1, 1])));
export function join(parts) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [geo, color, p, s, r] of parts) {
    place(p ?? [0, 0, 0], s, r); n3.getNormalMatrix(m4); const paint = typeof color === 'function' ? color : null; if (!paint) c.set(color); const P = geo.attributes.position, N = geo.attributes.normal, o = pos.length / 3;
    for (let i = 0; i < P.count; i++) { a3.fromBufferAttribute(P, i); if (paint) paint(a3, c); a3.applyMatrix4(m4); pos.push(a3.x, a3.y, a3.z); a3.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(a3.x, a3.y, a3.z); col.push(c.r, c.g, c.b); }
    if (geo.index) for (const i of geo.index.array) idx.push(o + i); else for (let i = 0; i < P.count; i++) idx.push(o + i);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.userData.keep = true; return g;
}

export const faceted = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
export const ball = new THREE.SphereGeometry(1, 24, 16), cone = new THREE.ConeGeometry(1, 1, 24), tube = new THREE.CylinderGeometry(1, 1, 1, 20); for (const g of [ball, cone, tube]) g.userData.keep = true;
export const box = new RoundedBoxGeometry(1, 1, 1, 3, 0.08);
export const crystal = faceted(new THREE.CylinderGeometry(0.55, 0.8, 1, 6).translate(0, 0.5, 0)), tip = faceted(new THREE.ConeGeometry(0.55, 0.55, 6).translate(0, 1.275, 0)), rock = faceted(new THREE.IcosahedronGeometry(1, 1));

export const shard = (color, p, s, r) => [[crystal, color, p, s, r], [tip, color, p, s, r]];
export const stripes = (points, r, a, b, n = 14) => { const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))); return Array.from({ length: n }, (_, i) => { const at = [i, i + 0.5, i + 1].map((k) => curve.getPointAt(Math.min(1, k / n)).toArray()); return [taper(at, () => r, 4, 14), i % 2 ? a : b]; }); };
export const isle = (topC, under, w = 1.9) => [[ball, topC, [0, -0.3, 0], [w, 0.5, w * 0.8]], [cone, under, [0, -1.6, 0], [w * 0.88, 2.5, w * 0.68], [Math.PI, 0, 0]], [cone, under, [w * 0.4, -1.1, 0.1], [w * 0.4, 1.8, w * 0.36], [Math.PI, 0, 0]]];

// A gear with a rim, spokes and teeth, standing upright.
export function gear(r, teeth, depth = 0.3, spokes = 5) {
  const s = new THREE.Shape(), n = teeth * 4; for (let i = 0; i <= n; i++) { const a = (i + 0.5) / n * Math.PI * 2, q = i % 4 < 2 ? r : r * (1 - 2.4 / teeth); s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const mid = r * 0.52, wide = r * (1 - 2.4 / teeth) * 0.24; if (spokes) for (let i = 0; i < spokes; i++) { const a = i / spokes * Math.PI * 2, h = new THREE.Path(); h.absarc(Math.cos(a) * mid, Math.sin(a) * mid, Math.min(wide, mid * Math.sin(Math.PI / spokes) * 0.8), 0, 7, true); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: r * 0.025, bevelThickness: r * 0.025, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -depth / 2);
}
export const flat = (pts, depth = 0.06, bevel = 0.02) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -depth / 2);
export const torus = (r, w, around = 48, arc = Math.PI * 2) => new THREE.TorusGeometry(r, w, 10, around, arc);
// Fades from one colour to another between two heights.
export const fade = (a, b, y0, y1) => { const A = new THREE.Color(a), B = new THREE.Color(b); return (p, c) => c.copy(A).lerp(B, Math.min(1, Math.max(0, (p.y - y0) / (y1 - y0)))); };

// A rig is { toy, metal, shine, neon, ray, holo: lists of parts; at, rot, size; kids: more rigs; move(o, t): how it moves }.
// beast: an animal from creatures.js or wildlife.js; geo: shapes that are finished already.
// Glowing boxes and tiny balls are seen small or flat, so they get simpler shapes.
const plain = new THREE.BoxGeometry(1, 1, 1), dot = new THREE.SphereGeometry(1, 10, 7), small = (s) => (typeof s === 'number' ? s : Math.max(...(s ?? [1]))) < 0.16;
const lean = (k) => ([g, ...rest]) => [g === box && k !== 'toy' && k !== 'metal' ? plain : g === ball && small(rest[2]) ? dot : g, ...rest];
const KINDS = ['toy', 'metal', 'shine', 'neon', 'ray', 'holo'];
export function build(def, mats, movers = []) {
  const o = new THREE.Group(); def.geo ??= Object.fromEntries(KINDS.filter((k) => def[k]?.length).map((k) => [k, join(def[k].map(lean(k)))]));
  for (const [k, g] of Object.entries(def.geo)) { const m = new THREE.Mesh(g, KINDS.includes(k) ? mats[k] : matOf(mats, k)); if (k === 'ray' || k === 'holo') m.renderOrder = 30; o.add(m); }
  if (def.beast) { const b = def.beast(mats); o.add(b.obj); movers.push([b.obj, (_, t) => b.tick(t)]); }
  if (def.at) o.position.set(...def.at); if (def.rot) o.rotation.set(...def.rot); if (def.size) o.scale.setScalar(def.size);
  for (const kid of def.kids ?? []) o.add(build(kid, mats, movers)); if (def.move) movers.push([o, def.move]); return o;
}

// Bent tubes, things in a ring, and a gentle sway.
export const curve = (pts, r, n = 14, around = 10) => taper(pts, typeof r === 'function' ? r : () => r, n, around);
export const arcOf = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
export const sway = (amp, speed, off = 0) => (o, t) => { o.rotation.z = Math.sin(t * speed + off) * amp; o.rotation.x = Math.cos(t * speed * 0.7 + off) * amp * 0.5; };
