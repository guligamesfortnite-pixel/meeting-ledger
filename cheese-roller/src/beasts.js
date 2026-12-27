// The workshop where every animal is made: smooth bodies, painted hides, feathers, wing skin and skeletons.
// Animals look along +x, y is up, and z is their right side.
import * as THREE from 'three';

export const { PI, sin, cos, abs, min, max, floor, hypot, pow } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const inks = new Map(), ink = (h) => inks.get(h) ?? inks.set(h, new THREE.Color(h)).get(h);
export const mix = (c, a, b, t) => c.copy(ink(a)).lerp(ink(b), clamp(t)), over = (c, b, t) => c.lerp(ink(b), clamp(t));
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
export function noise(x, y = 0, z = 0) {
  const X = floor(x), Y = floor(y), Z = floor(z), f = (v) => v * v * (3 - 2 * v), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const q = (k) => lerp(lerp(hash(X, Y, Z + k), hash(X + 1, Y, Z + k), u), lerp(hash(X, Y + 1, Z + k), hash(X + 1, Y + 1, Z + k), u), v); return lerp(q(0), q(1), w);
}

// ---- Hides. A tile holds the bumps of a skin and its light and shade; the colours come from the animal.
const N = 256;
const TILES = {
  // Overlapping scales, four across. Each lies over the one behind it.
  scales(u, v) { return shingle(u * 4, v * 4, 1.15, 0.5, (t, d) => [t * 0.75 + 0.3 * Math.sqrt(max(0, 1 - (d / 0.56) ** 2)) + 0.16 * Math.exp(-((d / 0.07) ** 2)), 0.42 + 0.58 * smooth(0.36, 0.85, t)]); },
  // Small body feathers with fine barbs.
  down(u, v) { return shingle(u * 4, v * 4, 1.4, 0.5, (t, d) => [t * 0.5 + 0.12 * Math.exp(-((d / 0.035) ** 2)) + 0.05 * sin((t * 1.2 - abs(d) * 1.4) * 62), 0.55 + 0.45 * smooth(0.3, 0.9, t) - 0.06 * sin((t * 1.2 - abs(d) * 1.4) * 62)]); },
  // Pebbled skin: every point belongs to the nearest of many small bumps.
  pebble(u, v) {
    const G = 9, x = u * G, y = v * G; let a = 9, b = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const X = floor(x) + i, Y = floor(y) + j, q = (X + G) % G, w = (Y + G) % G, d = hypot(X + 0.15 + hash(q, w, 1) * 0.7 - x, Y + 0.15 + hash(q, w, 2) * 0.7 - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const k = smooth(0, 0.34, b - a); return [k * 0.8 - a * 0.25, 0.7 + 0.3 * k, 0];
  },
  // Fur: thin strands running back.
  fur(u, v) { let h = 0; for (const [a, b, k] of [[4, 40, 0.6], [8, 80, 0.4]]) { const x = u * a, y = (v + sin(u * PI * 4) * 0.012) * b, X = floor(x), Y = floor(y), f = smooth(0, 1, x - X), q = (i, j) => hash((X + i) % a, ((Y + j) % b + b) % b, a); h += k * lerp(lerp(q(0, 0), q(1, 0), f), lerp(q(0, 1), q(1, 1), f), y - Y); } return [h, 0.66 + h * 0.4, 0]; },
};
function shingle(x, y, L, gap, f) {
  for (let r = floor((x - L) / gap) + 1; r <= floor(x / gap); r++) {
    const t = (x - r * gap) / L, off = ((r % 2) + 2) % 2 * 0.5, d = ((y + off) % 1) - 0.5, w = t < 0.45 ? 0.5 : 0.5 * pow(max(0, 1 - ((t - 0.45) / 0.55) ** 2), 0.62);
    if (t >= 0 && abs(d) <= w) { const [h, tone] = f(t, d), rim = t > 0.45 ? smooth(0, 0.07, w - abs(d)) : 1; return [h - (1 - rim) * 0.12, tone * (0.72 + 0.28 * rim), 1 - smooth(0.42, 0.66, t)]; }
  }
  return [0, 0.4, 1];
}
const made = {};
function hide(kind) {
  if (made[kind]) return made[kind]; const h = new Float32Array(N * N), tone = new Uint8Array(N * N * 4), gap = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, [a, b, g] = TILES[kind](i / N, j / N); h[k] = a; tone.set([b * 255, b * 255, b * 255, 255].map((q) => clamp(q, 0, 255)), k * 4); gap.set([g * 255, g * 255, g * 255, 255], k * 4); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const at = (a, b) => h[((j + b + N) % N) * N + (i + a + N) % N], x = (at(-1, 0) - at(1, 0)) * 9, y = (at(0, -1) - at(0, 1)) * 9, l = hypot(x, y, 1); nor.set([(x / l + 1) * 127.5, (y / l + 1) * 127.5, (1 / l + 1) * 127.5, 255], (j * N + i) * 4); }
  const T = (d, srgb) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return made[kind] = { map: T(tone, true), normalMap: T(nor), gap: T(gap) };
}
function paper(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// A steady dice, so that every visit paints the same picture.
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function veins(g, w, h, line, back) {
  const r = dice(7); g.fillStyle = back; g.fillRect(0, 0, w, h); g.strokeStyle = line; g.lineCap = 'round';
  const grow = (x, y, a, l, k) => { if (k < 0.7 || l < 6) return; const X = x + sin(a) * l, Y = y + cos(a) * l; g.lineWidth = k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + X) / 2 + (r() - 0.5) * l * 0.3, (y + Y) / 2, X, Y); g.stroke(); grow(X, Y, a * 0.8 + (r() - 0.5) * 0.5, l * 0.86, k * 0.82); if (r() < 0.75) grow(X, Y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.4), l * 0.7, k * 0.6); };
  for (let i = 0; i < 5; i++) grow(w * (0.12 + i * 0.19), 0, (i - 2) * 0.05, h * 0.15, 7);
}
const PAPERS = {
  web: () => paper(512, 512, (g, w, h) => { veins(g, w, h, 'rgba(70,34,40,.62)', '#fff'); const q = g.createLinearGradient(0, 0, w, 0); for (const [k, a] of [[0, 0.55], [0.1, 0], [0.9, 0], [1, 0.55]]) q.addColorStop(k, `rgba(40,10,20,${a})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }),
  hot: () => paper(512, 512, (g, w, h) => veins(g, w, h, 'rgba(255,190,110,.9)', '#000')),
  // One feather, tip at the top of the picture.
  feather: () => paper(128, 512, (g, w, h) => {
    const r = dice(11), edge = (v) => 0.47 * pow(sin(PI * clamp(v * 0.93 + 0.045)), 0.42) * (0.55 + 0.45 * smooth(0, 0.35, v)); g.beginPath(); for (let i = 0; i <= 80; i++) g.lineTo(w * (0.5 - edge(i / 80)), h * (1 - i / 80)); for (let i = 80; i >= 0; i--) g.lineTo(w * (0.5 + edge(i / 80) * (i % 27 === 5 ? 0.7 : 1)), h * (1 - i / 80)); g.closePath(); g.save(); g.clip();
    g.fillStyle = '#eee'; g.fillRect(0, 0, w, h); for (let i = -20; i < 170; i++) for (const s of [-1, 1]) { const y = h - i * 3.4; g.strokeStyle = i % 2 ? `rgba(60,60,70,${0.16 + r() * 0.22})` : `rgba(255,255,255,${0.4 + r() * 0.3})`; g.lineWidth = 1.7; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * w * 0.28, y - 16, w / 2 + s * w * 0.5, y - 46); g.stroke(); }
    const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(20,20,30,.4)'); q.addColorStop(0.22, 'rgba(20,20,30,0)'); q.addColorStop(0.78, 'rgba(20,20,30,0)'); q.addColorStop(1, 'rgba(20,20,30,.4)'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2 - 4, h); g.lineTo(w / 2, 14); g.lineTo(w / 2 + 4, h); g.fill();
  }),
};
const sheetOf = (k) => made['p' + k] ??= PAPERS[k]();

// The self-made light of a skin: how much of its own colour it gives off.
const lit = (m, k, extra = '') => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(3)};${extra}`); }; m.customProgramCacheKey = () => 'lit' + k + extra; return m; };
const P = THREE.MeshPhysicalMaterial, S = THREE.MeshStandardMaterial;
const skin = (kind, deep, o) => { const { map, normalMap } = hide(kind); return new P({ vertexColors: true, map, normalMap, normalScale: new THREE.Vector2(deep, deep), ...o }); };
const MATS = {
  dragon: () => lit(skin('scales', 1.1, { roughness: 0.36, metalness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: '#ff5a10', emissiveMap: hide('scales').gap, emissiveIntensity: 0.5 }), 0.1),
  scales: () => lit(skin('scales', 1, { roughness: 0.35, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.3 }), 0.07),
  fish: () => lit(skin('scales', 0.7, { roughness: 0.22, metalness: 0.25, clearcoat: 1, iridescence: 0.35, iridescenceIOR: 1.5 }), 0.2),
  down: () => lit(skin('down', 0.8, { roughness: 0.7, sheen: 0.6, sheenRoughness: 0.4, sheenColor: new THREE.Color('#bcd8ff') }), 0.08),
  hide: () => lit(skin('pebble', 0.75, { roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.5 }), 0.05),
  sleek: () => lit(skin('pebble', 0.07, { map: null, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 }), 0.1),
  fur: () => lit(skin('fur', 1, { roughness: 0.9, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color('#ffffff') }), 0.07),
  // Soft bare skin, wet skin, and smooth shell.
  suede: () => lit(new P({ vertexColors: true, roughness: 0.62, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') }), 0.06),
  slime: () => lit(skin('pebble', 0.5, { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.18 }), 0.08),
  shell: () => lit(new P({ vertexColors: true, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 }), 0.1),
  plumage: () => lit(skin('down', 0.5, { roughness: 0.42, clearcoat: 0.35, iridescence: 0.5, iridescenceIOR: 1.5 }), 0.05),
  horn: () => new P({ vertexColors: true, roughness: 0.35, clearcoat: 0.6 }),
  gloss: () => new P({ vertexColors: true, roughness: 0.06, clearcoat: 1 }),
  jewel: () => lit(new P({ vertexColors: true, roughness: 0.16, metalness: 0.45, clearcoat: 1, iridescence: 0.4, iridescenceIOR: 1.7, envMapIntensity: 1.6 }), 0.22),
  gold: () => lit(new S({ vertexColors: true, roughness: 0.25, metalness: 0.75, envMapIntensity: 1.8 }), 0.12),
  web: () => lit(new P({ vertexColors: true, map: sheetOf('web'), roughness: 0.5, clearcoat: 0.2, side: THREE.DoubleSide }), 0.22),
  hotweb: () => lit(new P({ vertexColors: true, map: sheetOf('web'), emissive: '#ff5a14', emissiveMap: sheetOf('hot'), emissiveIntensity: 0.75, roughness: 0.5, clearcoat: 0.3, side: THREE.DoubleSide }), 0.2),
  fin: () => lit(new P({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide }), 0.16),
  feather: () => lit(new S({ vertexColors: true, map: sheetOf('feather'), alphaTest: 0.45, roughness: 0.65, side: THREE.DoubleSide }), 0.13),
  // Living glass: clear in the middle, bright at the rim, swaying more the further it hangs down.
  glass: (L) => new THREE.ShaderMaterial({ uniforms: { t: L.clock }, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide,
    vertexShader: '#include <common>\n#include <skinning_pars_vertex>\n uniform float t; varying vec3 n, e, c; varying float y; void main(){ c = color; vec3 q = position;\n#ifdef USE_INSTANCING\n q = (instanceMatrix * vec4(q, 1.)).xyz;\n#endif\n float d = max(0., -q.y); vec4 w = modelMatrix * vec4(0., 0., 0., 1.); q.x += sin(t * 1.6 - d * 1.5 + w.x + position.z * 2.) * d * .11; q.z += cos(t * 1.25 - d * 1.2 + position.x * 2.) * d * .09; y = position.y; vec3 transformed = q;\n#include <skinbase_vertex>\n#include <skinning_vertex>\n vec4 p = modelViewMatrix * vec4(transformed, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float t; varying vec3 n, e, c; varying float y; void main(){ float f = pow(clamp(1. - abs(dot(normalize(n), normalize(e))), 0., 1.), 1.5), b = .5 + .5 * sin(y * 5. + t * 2.6); gl_FragColor = vec4(c * (.5 + f * 1.25 + b * .16), .3 + .62 * f); }' }),
};
// Real fur: the skin is drawn many times, each time a little further out, and only the hairs are kept. pelt20 has 20 hairs to a unit; curl20 is wool.
const HAIR = `float hr(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`;
const pelt = (L, dense, curl) => {
  const m = new S({ vertexColors: true, roughness: 0.85 }); m.onBeforeCompile = (s) => {
    s.uniforms.uT = L.clock; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 shell; uniform float uT; varying float vS, vL; varying vec3 vB;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vS = shell.x; vL = shell.y; vB = position; float sl = shell.x * shell.y; vec3 bend = vec3(sin(uT * 1.9 + position.y * 1.7 + position.x), 0., cos(uT * 1.6 + position.x * 1.9)) * .13; transformed += normal * sl * ${curl ? '1.' : '.82'} + (vec3(0., ${curl ? '-.1' : '-.62'}, 0.) + bend) * sl * shell.x;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying float vS, vL; varying vec3 vB; ${HAIR}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 hp = vB * ${dense.toFixed(1)}, id; float w = length(fwidth(hp)), far = smoothstep(.45, 1.5, w); ${curl ? 'hp += vec3(sin(vB.y * 23. + vB.x * 9.), cos(vB.x * 21. + vB.z * 11.), sin(vB.z * 22. + vB.y * 8.)) * (.5 + vS * .9);' : 'hp += sin(hp.yzx * .73 + sin(hp.zxy * .41)) * .75;'} id = floor(hp); vec3 q = fract(hp) - .5; float h = .45 + .55 * hr(id), r = length(q - (vec3(hr(id + 3.), hr(id + 5.), hr(id + 7.)) - .5) * .3);
 float side = abs(dot(normalize(vNormal), normalize(vViewPosition))); h = mix(h, .85, far) * mix(.4, 1., smoothstep(.05, .55, side)); float furry = smoothstep(.02, .09, vL * ${(dense / 14).toFixed(2)}); if (vS > .01 && (furry < .3 || vS > h || r > mix(.68 * (1. - vS / h * .75), 2., far))) discard; diffuseColor.rgb *= mix(1., mix(${curl ? '.62' : '.42'}, 1.12, sqrt(vS)) * (vS > .01 ? .9 + .2 * hr(id + 11.) : 1.), furry);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .09;'); };
  m.customProgramCacheKey = () => 'pelt' + dense + curl; return m;
};
const CLOUD = `float hc(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float cl(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hc(i), hc(i + vec3(1,0,0)), f.x), mix(hc(i + vec3(0,1,0)), hc(i + vec3(1,1,0)), f.x), f.y), mix(mix(hc(i + vec3(0,0,1)), hc(i + vec3(1,0,1)), f.x), mix(hc(i + vec3(0,1,1)), hc(i + vec3(1,1,1)), f.x), f.y), f.z); } float smoke(vec3 p){ return cl(p) * .55 + cl(p * 2.1 + 5.) * .3 + cl(p * 4.3 + 9.) * .15; }`;
// Fire and sunlight. kind: 'flame' is a cone along +x of length 1, 'sun' a boiling ball, 'halo' the soft light around it.
export const burning = (kind) => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, premultipliedAlpha: true,
  vertexShader: `uniform float t; varying vec3 n, e, q; varying float u; ${CLOUD} void main(){ q = position; u = position.x; vec3 p = position; ${kind === 'flame' ? 'p.yz += (vec2(cl(vec3(u * 5. - t * 7., 1., t)), cl(vec3(u * 5. - t * 7., 7., t))) - .5) * u * .22; p.yz *= 1. + (cl(vec3(position.yz * 9., u * 6. - t * 9.)) - .5) * .7 * u; p.y += u * u * .1;' : ''} vec4 w = modelViewMatrix * vec4(p, 1.); n = normalMatrix * normal; e = -w.xyz; gl_Position = projectionMatrix * w; }`,
  fragmentShader: `uniform float t; varying vec3 n, e, q; varying float u; ${CLOUD} void main(){ float f = abs(dot(normalize(n), normalize(e))); ${kind === 'flame'
    ? 'float on = clamp(sin((t - u * .55) * .85) * 4. - 1.7, 0., 1.), s = smoke(vec3(u * 7. - t * 8., q.yz * 13.)), k = smoothstep(.08, .75, f) * smoothstep(1., .45, u + (s - .5) * .9) * smoothstep(.12 + u * .3, .5 + u * .22, s + (1. - u) * .3) * on; vec3 c = mix(vec3(.75, .08, .01), vec3(1., .42, .04), smoothstep(.05, .5, k)); c = mix(c, vec3(1., .82, .3), smoothstep(.4, .85, k * (1.15 - u * .5))); c = mix(c, vec3(1., .97, .82), smoothstep(.75, 1., k * (1.25 - u))); gl_FragColor = vec4(c * k, k * .75);'
    : kind === 'sun' ? 'float s = smoke(q * 3.2 + vec3(0., t * .35, t * .2)), s2 = smoke(q * 7. - vec3(t * .4, 0., t * .3)); vec3 c = mix(vec3(1., .45, .05), vec3(1., .86, .32), smoothstep(.3, .65, s)); c = mix(c, vec3(1., .98, .82), smoothstep(.5, .72, s2) * .8 + pow(f, 3.) * .25); gl_FragColor = vec4(c * (.75 + .35 * f), 1.);'
    : 'float s = cl(q * 4. + t * .6), k = pow(f, 2.6) * (.75 + .35 * s); gl_FragColor = vec4(vec3(1., .62, .16) * k * .85, k * .25);'} }` });
export const matOf = (L, k) => (L.pelts ??= {})[k] ??= (/^(pelt|curl)\d/.test(k) ? pelt(L, +k.slice(4), k[0] === 'c') : MATS[k]?.(L)) ?? L[k];

// ---- Shapes.
export const ball = new THREE.SphereGeometry(1, 20, 14), bead = new THREE.SphereGeometry(1, 9, 7), spike = new THREE.ConeGeometry(1, 1, 7, 3).translate(0, 0.5, 0);
for (const g of [ball, bead, spike]) { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); g.userData.keep = true; }
const grid = (n, m, at, uv, flip) => {
  const p = [], t = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { p.push(...at(i / n, j / m)); t.push(...uv(i / n, j / m)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; if (flip) ix.push(a, b, a + 1, a + 1, b, b + 1); else ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
export const sheet = (n, m, at) => grid(n, m, at, (u, v) => [u, v]);
const spline = (P5, f) => { const n = P5.length - 1, x = clamp(f) * n, i = min(n - 1, floor(x)), t = x - i, [a, b, c, d] = [P5[max(0, i - 1)], P5[i], P5[i + 1], P5[min(n, i + 2)]]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)); };
// A body along a path of [x, y, z, half height, half width]. cells: how many scales go around it. bump(f, a) swells it; a is the angle, 0 on the back and PI on the belly.
export function loft(path, { n = 40, m = 20, cells = 12, stretch = 1, up = [0, 1, 0], bump } = {}) {
  const pts = Array.from({ length: n + 1 }, (_, i) => spline(path.map((p) => (p.length > 4 ? p : [...p, p[3]])), i / n)), V = THREE.Vector3, U = new V(...up), frames = []; let run = 0; const uAt = [];
  pts.forEach((p, i) => { const a = pts[max(0, i - 1)], b = pts[min(n, i + 1)], T = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); U.addScaledVector(T, -U.dot(T)).normalize(); frames.push([U.clone(), new V().crossVectors(T, U)]); if (i) run += hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) * cells / (PI * max(0.05, (p[3] + p[4]) + (a[3] + a[4])) / 1) / stretch; uAt.push(run / 4); });
  const k = max(1, Math.round(cells / 4)), g = grid(n, m, (f, q) => { const i = Math.round(f * n), [x, y, z, h, w] = pts[i], [u, s] = frames[i], a = q * PI * 2, b = bump ? bump(f, a) : 1, H = max(0.002, h) * cos(a) * b, W = max(0.002, w) * sin(a) * b; return [x + u.x * H + s.x * W, y + u.y * H + s.y * W, z + u.z * H + s.z * W]; }, (f, q) => [uAt[Math.round(f * n)], q * k]);
  const nr = g.attributes.normal, w = m + 1; for (let i = 0; i <= n; i++) { const a = i * w, b = a + m, v = new V(nr.getX(a) + nr.getX(b), nr.getY(a) + nr.getY(b), nr.getZ(a) + nr.getZ(b)).normalize(); nr.setXYZ(a, v.x, v.y, v.z); nr.setXYZ(b, v.x, v.y, v.z); }
  g.userData = { n, m, pts, at: (f) => { const i = Math.round(clamp(f) * n), p = pts[i], [u, s] = frames[i]; return { p: p.slice(0, 3), h: p[3], w: p[4], u: u.toArray(), s: s.toArray(), on: (a, k2 = 1) => [0, 1, 2].map((q) => p[q] + u.getComponent(q) * p[3] * cos(a) * k2 + s.getComponent(q) * p[4] * sin(a) * k2) }; } }; return g;
}
// A horn, claw or tentacle: round, and thin at the end.
export const horn = (pts, r, o = {}) => loft(pts.map((p, i) => { const f = i / (pts.length - 1), q = typeof r === 'function' ? r(f) : r * (1 - f * 0.96); return [...p, q, q]; }), { n: 14, m: 8, cells: 4, ...o });
// A flat blade with a pointed end, for fins. Thick in the middle.
export const blade = (path, thick, o = {}) => loft(path.map((p) => [p[0], p[1], p[2], thick * (p[4] ?? 1), p[3]]), { n: 20, m: 12, cells: 8, ...o });

// One feather from its root along +x, lying flat. bend lowers the tip.
const plume = (bend = 0.12, roll = 0.1) => made[`f${bend},${roll}`] ??= grid(7, 2, (u, v) => [u, -bend * u * u + roll * (0.25 - (v - 0.5) ** 2) * 0.8, v - 0.5], (u, v) => [v, u]);

// ---- A beast is bones and painted parts. It is put together once and then copied.
const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), n3 = new THREE.Matrix3(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), c3 = new THREE.Color();
export class Beast {
  constructor() { this.bones = []; this.at = {}; this.parts = {}; this.long = 0.2; this.shells = 12; }
  bone(name, parent, p) { this.at[name] = this.bones.length; this.bones.push({ name, parent: parent ? this.at[parent] : -1, p }); return this; }
  // Weights along a line of bones, so that skin bends softly between them. key: what decides the place (default: the nearest point of the line).
  chain(names, key) {
    const ids = names.map((n) => this.at[n]), ps = ids.map((i) => this.bones[i].p);
    return (p) => {
      let k = 0, t = 0; if (key) { const v = key(p), ks = ps.map(key); while (k < ks.length - 2 && v > ks[k + 1]) k++; t = (v - ks[k]) / (ks[k + 1] - ks[k]); if (k === ks.length - 2 && t > 1) return [[ids.at(-1), 1]]; t = clamp(t); }
      else { let best = 1e9; for (let i = 0; i < ps.length - 1; i++) { const a = ps[i], b = ps[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, q = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l), e = hypot(a[0] + d[0] * q - p[0], a[1] + d[1] * q - p[1], a[2] + d[2] * q - p[2]); if (e < best - 1e-6) { best = e; k = i; t = q; } } if (k === ps.length - 2 && t === 1) return [[ids.at(-1), 1]]; }
      if (t < 0.5) return k ? [[ids[k - 1], 0.5 - t], [ids[k], 0.5 + t]] : [[ids[0], 1]];
      return [[ids[k], 1.5 - t], [ids[k + 1], t - 0.5]];
    };
  }
  // paint: a colour, or (colour, { f, a, x, y, z }) => for bodies made with loft. on: a bone, or weights from chain().
  put(mat, geo, paint, on, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
    const o = this.parts[mat] ??= { pos: [], nor: [], uv: [], col: [], si: [], sw: [], ix: [], ln: [] }, G = geo.attributes, base = o.pos.length / 3, { n, m, pts } = geo.userData, w = typeof on === 'string' ? [[this.at[on], 1]] : null;
    m4.compose(v3.set(...p), qt.setFromEuler(eu.set(r[0], r[1], r[2], r[3] ?? 'XYZ')), typeof s === 'number' ? s3.setScalar(s) : s3.set(...s)); const M = m4.clone(), flip = M.determinant() < 0; n3.getNormalMatrix(M); const N3 = n3.clone();
    for (let i = 0; i < G.position.count; i++) {
      const row = pts ? floor(i / (m + 1)) : 0; v3.fromBufferAttribute(G.position, i); const lx = v3.x, ly = v3.y, lz = v3.z; v3.applyMatrix4(M); const x = v3.x, y = v3.y, z = v3.z; o.pos.push(x, y, z);
      let far = 1; if (typeof paint === 'function') far = paint(c3, { f: pts ? row / n : 0, a: pts ? (i % (m + 1)) / m * PI * 2 : 0, x, y, z, lx, ly, lz, u: G.uv?.getX(i) ?? 0, v: G.uv?.getY(i) ?? 0 }); else c3.copy(ink(paint)); o.ln.push(this.long * (typeof far === 'number' ? far : 1)); o.col.push(c3.r, c3.g, c3.b);
      const ws = w ?? on(pts ? v3.set(...pts[row]).applyMatrix4(M).toArray() : [x, y, z]); o.si.push(ws[0][0], ws[1]?.[0] ?? 0, 0, 0); o.sw.push(ws[0][1], ws[1]?.[1] ?? 0, 0, 0);
      v3.fromBufferAttribute(G.normal, i).applyMatrix3(N3).normalize(); o.nor.push(v3.x, v3.y, v3.z); o.uv.push(G.uv?.getX(i) ?? 0, G.uv?.getY(i) ?? 0);
    }
    const I = geo.index.array; for (let i = 0; i < I.length; i += 3) o.ix.push(base + I[i], base + I[i + (flip ? 2 : 1)], base + I[i + (flip ? 1 : 2)]); return this;
  }
  done(bones = true) {
    this.geos ??= Object.fromEntries(Object.entries(this.parts).map(([k, o]) => { const hairy = /^(pelt|curl)\d/.test(k); if (hairy) this.coat(o); const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(o.pos, 3)); g.setAttribute('normal', new F(o.nor, 3)); g.setAttribute('uv', new F(o.uv, 2)); g.setAttribute('color', new F(o.col, 3)); if (bones) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o.si, 4)); g.setAttribute('skinWeight', new F(o.sw, 4)); } g.setIndex(o.ix); if (hairy) g.setAttribute('shell', new F(o.sh, 2)); g.userData.keep = true; return [k, g]; })); this.parts = null; return this;
  }
  // Copies a skin once for every layer of its fur.
  coat(o) {
    const n = o.pos.length / 3, ix = o.ix.slice(), K = this.shells, base = Object.fromEntries(['pos', 'nor', 'uv', 'col', 'si', 'sw'].map((k) => [k, o[k].slice()])); o.sh = o.ln.flatMap((l) => [0, l]);
    for (let q = 1; q <= K; q++) { for (const k in base) for (const v of base[k]) o[k].push(v); for (const l of o.ln) o.sh.push(q / K, l); for (const i of ix) o.ix.push(i + n * q); }
  }
  spawn(L) {
    this.geos ?? this.done(); const obj = new THREE.Group(), b = {}, list = this.bones.map((d) => { const o = new THREE.Bone(), q = d.parent < 0 ? [0, 0, 0] : this.bones[d.parent].p; o.position.set(d.p[0] - q[0], d.p[1] - q[1], d.p[2] - q[2]); o.userData.home = o.position.clone(); return b[d.name] = o; });
    this.bones.forEach((d, i) => (d.parent < 0 ? obj : list[d.parent]).add(list[i])); obj.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), I = new THREE.Matrix4();
    for (const [k, g] of Object.entries(this.geos)) { const o = new THREE.SkinnedMesh(g, matOf(L, k)); o.bind(sk, I); o.frustumCulled = false; if (o.material.transparent) o.renderOrder = 29; obj.add(o); } return { obj, b };
  }
}
// An animal that is assembled the first time it is needed. live(b, L, obj) gives the function that moves it.
export const animal = (assemble, live) => { let kit; const make = (L) => { make.warm(); const { obj, b } = kit.spawn(L); const lids = Object.keys(b).filter((k) => k.startsWith('lid')).map((k) => b[k]), off = Math.random(), run = live(b, L, obj); return { obj, tick: (t, ...more) => { run(t, ...more); const u = (t * 0.21 + off) % 1, k = u > 0.96 ? sin((u - 0.96) / 0.04 * PI) : 0; for (const o of lids) o.scale.set(k ? 1 : 0.001, k || 0.001, k ? 1 : 0.001); } }; }; make.warm = () => { kit ??= assemble().done(); }; return make; };
export const wave = (b, names, f) => names.forEach((n, i) => f(b[n].rotation, i));
export const row = (name, n) => Array.from({ length: n }, (_, i) => name + i);
export const both = [-1, 1];

// ---- Wings.
// Wing skin between long fingers. J: S shoulder, E elbow, W wrist, tips of the fingers from the front one, T where the skin meets the body. s: side.
export function web(b, mat, J, s, on, { skinPaint, bone, boneMat = 'horn', r = 0.1, bow = 0.25, deep = 0.24, sag = 0.16, claw, low }) {
  const Z = (p) => [p[0], p[1], p[2] * s], along = (a, c, t) => a.map((v, i) => lerp(v, c[i], t)), arm = (u) => (u < 0.5 ? along(J.W, J.E, u * 2) : along(J.E, J.S, u * 2 - 1));
  const finger = (i) => (v) => { const p = along(J.W, J.tips[i], v); p[0] += bow * sin(PI * v); return p; };
  for (let i = 0; i < J.tips.length - 1; i++) b.put(mat, sheet(low ? 4 : 8, low ? 4 : 9, (u, v) => { const p = along(finger(i)(v), finger(i + 1)(v), u), k = 1 - deep * sin(PI * u) * v; for (let q = 0; q < 3; q++) p[q] = lerp(J.W[q], p[q], k); p[1] -= sag * sin(PI * u) * v; return Z(p); }), skinPaint, on);
  const last = finger(J.tips.length - 1); b.put(mat, sheet(low ? 6 : 14, low ? 4 : 9, (u, v) => { const top = arm(u), low = along(J.tips.at(-1), J.T, u), k = v * (1 - deep * 1.1 * sin(PI * u)), p = along(top, low, k); p[0] += bow * sin(PI * v) * (1 - u); p[1] -= sag * sin(PI * u) * v * 1.4; return Z(p); }), skinPaint, on);
  b.put(mat, sheet(8, 2, (u, v) => { const p = along(arm(u), along(J.W, J.S, u), v * 0.82); return Z(p); }), skinPaint, on);
  b.put(boneMat, horn([J.S, along(J.S, J.E, 0.5), J.E].map(Z), (f) => r * (1.7 - f * 0.55), { cells: 8, n: low ? 3 : 10, m: low ? 5 : 10 }), bone, on); b.put(boneMat, horn([J.E, along(J.E, J.W, 0.5), J.W].map(Z), (f) => r * (1.2 - f * 0.25), { cells: 8, n: low ? 3 : 10, m: low ? 5 : 10 }), bone, on); b.put(boneMat, low ? bead : ball, bone, on, Z(J.E), r * 1.22); b.put(boneMat, low ? bead : ball, bone, on, Z(J.W), r * 1.15);
  J.tips.forEach((_, i) => b.put(boneMat, horn([0, 0.2, 0.45, 0.75, 1.03].map((v) => Z(finger(i)(v))), (f) => r * (0.72 - f * 0.6) * (1 + 0.25 * Math.exp(-(((f - 0.42) / 0.05) ** 2))), { n: low ? 6 : 18, m: low ? 4 : 10 }), bone, on));
  if (claw) b.put('horn', horn([[0, 0, 0], [0.22, 0.12, 0.04], [0.42, 0.02, 0.06]].map((p) => Z([J.W[0] + p[0] * claw, J.W[1] + p[1] * claw, J.W[2] + p[2] * claw])), r * 0.8, low ? { n: 4, m: 4 } : {}), '#f3e2c0', on);
}
// A feathered wing. J: S, E, W, H (hand). lens: length of the outer and inner feathers. paint(kind, i, n) gives the painter of one feather.
export function wing(b, J, s, on, { lens = [2.6, 1.7], count = [10, 13], wide = 0.42, paint, rows = 3, skin: hideC, r = 0.16 }) {
  const Z = (p) => [p[0], p[1], p[2] * s], along = (a, c, t) => a.map((v, i) => lerp(v, c[i], t)), g = plume(0.1, 0.12);
  const one = (p, a, l, w, y, tilt, col) => b.put('feather', g, col, on, Z([p[0], p[1] + y, p[2]]), [l, 1, w], [tilt * s, s * a, 0, 'YXZ']);
  const arm = (t) => (t < 0.5 ? along(J.W, J.E, t * 2) : along(J.E, J.S, t * 2 - 1));
  for (let i = 0; i < count[0]; i++) { const f = i / (count[0] - 1), p = along(J.H, J.W, f), a = lerp(-PI * 0.52, -PI * 0.93, pow(f, 0.8)); one(p, a, lens[0] * (0.86 + 0.22 * sin(PI * min(1, f * 1.15 + 0.12))) * lerp(1, lens[1] / lens[0] * 1.12, smooth(0.55, 1, f)), wide, -0.012 * i, 0.1, paint('long', f)); }
  for (let i = 1; i < count[1]; i++) { const f = i / (count[1] - 1); one(arm(f), lerp(-PI * 0.93, -PI * 1.03, f), lens[1] * (1.1 - 0.3 * f), wide * 1.1, -0.012 * (count[0] + i), 0.1, paint('back', f)); }
  for (let q = 0; q < rows; q++) { const n = 15 - q, l = lerp(0.62, 0.26, q / max(1, rows - 1)); for (const low of [0, 1]) for (let i = 0; i < n; i++) { const f = i / (n - 1), p = f < 0.42 ? along(J.H, J.W, f / 0.42) : arm((f - 0.42) / 0.58), a = f < 0.42 ? lerp(-PI * 0.55, -PI * 0.93, pow(f / 0.42, 0.8)) : lerp(-PI * 0.93, -PI * 1.03, (f - 0.42) / 0.58); one(p, a, lens[f < 0.42 ? 0 : 1] * l, wide * lerp(1, 0.72, q / rows), (low ? -0.2 : 0.035) + (low ? -1 : 1) * (q * 0.03) - 0.004 * i, 0.12, paint(low ? 'under' : 'cover', f, q)); } }
  b.put('down', horn([J.S, along(J.S, J.E, 0.5), J.E].map(Z), (f) => r * (1.6 - f * 0.5), { cells: 12 }), hideC, on); b.put('down', horn([J.E, along(J.E, J.W, 0.5), J.W, along(J.W, J.H, 0.6), J.H].map(Z), (f) => r * (1.1 - f * 0.75), { cells: 12 }), hideC, on);
}
// Loose feathers, for tails and crests.
export const quill = (b, on, p, l, w, r, col, bend = 0.12) => b.put('feather', plume(bend, 0.12), col, on, p, [l, 1, w], r);
// An eyelid that closes when the animal blinks: p is the middle of the eye.
export function lidOn(b, on, p, r, col, mat = 'suede') { const n = `lid${b.bones.length}`; b.bone(n, on, [p[0], p[1] + (r[1] ?? r), p[2]]); b.put(mat, ball, col, n, p, r); }
// Tufts of fur or down all over a shape. spots: [point, direction, length, width].
export function tufts(b, mat, spots, paint, on) { for (const [p, d, l, w] of spots) { v3.set(...d).normalize(); qt.setFromUnitVectors(s3.set(0, 1, 0), v3); const e = new THREE.Euler().setFromQuaternion(qt); b.put(mat, tuft, paint, on, p, [w, l, w], [e.x, e.y, e.z]); } }
const tuft = new THREE.ConeGeometry(1, 1, 5, 2).translate(0, 0.42, 0); { const p = tuft.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.08; p.setX(i, p.getX(i) + y * y * 0.35); } tuft.computeVertexNormals(); }
// Eyes: a shining ball, a coloured ring, a pupil and a spark of light, looking to the side s.
export function eye(b, on, p, r, s, { white = '#fff8ea', iris = '#ffb52e', slit = false, glow = false, lid, out = 0.55, fwd = 0.25, brow = true } = {}) {
  const d = new THREE.Vector3(fwd, 0.12, s).normalize(), q = (k, x = 0, y = 0) => [p[0] + d.x * r * k + x * r, p[1] + d.y * r * k + y * r, p[2] + d.z * r * k], ry = Math.atan2(d.x, d.z), t = [0, ry, 0];
  b.put('gloss', ball, white, on, p, r); b.put(glow ? 'neon' : 'gloss', ball, iris, on, q(out), [r * 0.72, r * 0.72, r * 0.52], t); b.put('gloss', ball, '#0e0a10', on, q(out + 0.24), slit ? [r * 0.16, r * 0.58, r * 0.34] : [r * 0.42, r * 0.44, r * 0.34], t); b.put('neon', bead, '#ffffff', on, q(out + 0.52, 0.2, 0.24), r * 0.12);
  if (lid) { const n = `lid${b.bones.length}`; b.bone(n, on, [p[0], p[1] + r * 1.22, p[2]]); b.put('suede', ball, lid, n, q(0.1), r * 1.22); }
  if (lid && brow) b.put('horn', loft([[-1.25, 0.35, 0, 0.02], [-0.6, 0.86, 0, 0.3], [0.2, 0.92, 0, 0.32], [0.95, 0.5, 0, 0.22], [1.4, 0.1, 0, 0.02]].map(([x, y, z, k]) => [p[0] + x * r, p[1] + y * r, p[2] + s * r * 0.62, k * r, k * r * 1.5]), { n: 12, m: 8 }), lid, on);
}
