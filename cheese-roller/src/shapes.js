// Smooth sculpted shapes: soft blobs that melt together, and tubes that taper.
import * as THREE from 'three';

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Distance to an egg shape, and a soft union of two shapes.
export const egg = (x, y, z, c, r) => { const X = x - c[0], Y = y - c[1], Z = z - c[2], a = Math.hypot(X / r[0], Y / r[1], Z / r[2]), b = Math.hypot(X / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2); return b < 1e-6 ? -Math.min(...r) : a * (a - 1) / b; };
export const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };

// Turns a distance function into one seamless skin. paint(x, y, z, colour) tints every point.
export function sculpt(sdf, centre, paint, w = 112, h = 80) {
  const geo = new THREE.SphereGeometry(1, w, h), p = geo.attributes.position, n = geo.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(), e = 0.004;
  for (let i = 0; i < p.count; i++) {
    const d = [p.getX(i), p.getY(i), p.getZ(i)]; let lo = 0, hi = 1.2;
    for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (sdf(centre[0] + d[0] * m, centre[1] + d[1] * m, centre[2] + d[2] * m) < 0) lo = m; else hi = m; }
    const [x, y, z] = d.map((v, k) => centre[k] + v * lo), g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)], l = Math.hypot(...g) || 1;
    p.setXYZ(i, x, y, z); n.setXYZ(i, g[0] / l, g[1] / l, g[2] / l); paint(x, y, z, c); c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}

// A round tube along a curve whose thickness follows radius(0..1).
export function taper(points, radius, along = 40, around = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), geo = new THREE.TubeGeometry(curve, along, 1, around), p = geo.attributes.position, n = geo.attributes.normal, c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const f = Math.floor(i / (around + 1)) / along, r = radius(f); curve.getPointAt(f, c); p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r); }
  return geo;
}
