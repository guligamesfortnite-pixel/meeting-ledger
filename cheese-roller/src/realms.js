// Ten more worlds, where everything moves: their light, their boardwalks and the islands that float past.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MORE } from './isles.js';
import { arcOf, ball, box, cone, crystal, curve, fade, flat, gear, isle, place, rock, sway, torus, tube } from './parts.js';

const DEPTH = 3.3, rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)], PI = Math.PI, sin = Math.sin, cos = Math.cos;
const night = { alt: -11, rain: 0, storm: 0, fog: 0, overcast: 0, cloud: 0, wind: 3 };
// fx: what the sky does (1 sunlight through water, 2 striped sun, 3 desert sun, 4 burning sky, 5 gears in the clouds,
// 6 northern lights, 7 a whirling storm, 8 a rainbow, 9 a haunted moon, 10 wallpaper).
// floor: what lies below (1 sea bed, 2 lava, 3 neon grid, 4 sand, 5 pond, 6 stormy sea, 7 river, 8 graveyard mist, 9 play mat). flakes: how many, colour, and how they move.
export const REALMS = [
  { name: 'The Sunken City', glow: '#4ff0e0', key: 2, hills: 'coral', hillGlow: [0.5, 2.2, 1.9], look: {
    fixed: true, force: night, moon: 0, stars: 0, sunI: 2.3, hI: 1.7, fx: 1, floor: 1, sea: 0, flakes: [150, '#d6fffb', 'bubbles'],
    tint: { top: ['#1587b8'], mid: ['#1191b0'], low: ['#3fd0c4'], haze: ['#1b8ba6'], near: ['#0c4a70'], far: ['#1f86a0'], sun: ['#d5fff2'], hs: ['#a8f0ff'], hg: ['#3fb6a8'], cl: ['#8fe8e4'], cs: ['#14688a'] } } },
  { name: 'Dragonfire Peak', glow: '#ff7a2e', key: -2, hills: 'volcano', hillGlow: [1.9, 0.5, 0.1], look: {
    fixed: true, force: night, moon: 0, stars: 0.35, sunI: 2.6, hI: 1.7, fx: 4, floor: 2, sea: 0, flakes: [220, '#ffa23a', 'embers'],
    tint: { top: ['#1a0a2e'], mid: ['#4d1746'], low: ['#f0601e'], haze: ['#6e2438'], near: ['#24122a'], far: ['#5c2a58'], sun: ['#ffe0c4'], hs: ['#c9a8ff'], hg: ['#ff6a30'], cl: ['#a04a3a'], cs: ['#3a1420'] } } },
  { name: 'Clockwork City', glow: '#ffcf6a', key: 4, hills: 'gears', hillGlow: [2.6, 1.6, 0.6], look: {
    fixed: true, force: { ...night, cloud: 0.16 }, moon: 0, stars: 0.3, sunI: 2.7, hI: 1.15, fx: 5, sea: 0.9,
    tint: { top: ['#1d5a72'], mid: ['#5fa09c'], low: ['#ffd48a'], haze: ['#d8b483'], near: ['#4a4440'], far: ['#8f8a72'], sun: ['#fff0d0'], hs: ['#d8f2f0'], hg: ['#c08a52'], cl: ['#ffe3bb'], cs: ['#a8755a'] } } },
  { name: 'Neon Nights', glow: '#ff4fd8', key: -1, hills: 'city', hillGlow: [0.75, 0.75, 1.9], look: {
    fixed: true, force: night, moon: 0, stars: 1, sunI: 1.9, hI: 1.35, fx: 2, floor: 3, sea: 0,
    tint: { top: ['#07031f'], mid: ['#34107a'], low: ['#ff4fa8'], haze: ['#5b1c90'], near: ['#150a40'], far: ['#3d1786'], sun: ['#ffb8f0'], hs: ['#a8a0ff'], hg: ['#ff4fc8'], cl: ['#7a4fd0'], cs: ['#24104f'] } } },
  { name: 'The Golden Sands', glow: '#ffd23f', key: 8, hills: 'dunes', hillGlow: [2.8, 1.9, 0.4], look: {
    fixed: true, force: night, moon: 0, stars: 0.5, sunI: 2.7, hI: 1.25, fx: 3, floor: 4, sea: 0, flakes: [150, '#ffe3a0', 'sand'],
    tint: { top: ['#33227a'], mid: ['#cf5f92'], low: ['#ffc25e'], haze: ['#e07e62'], near: ['#8f4034'], far: ['#d07a58'], sun: ['#ffe9b8'], hs: ['#f0ccff'], hg: ['#e8a558'], cl: ['#ffd9a8'], cs: ['#c07a6a'] } } },
  { name: 'Whispering Woods', glow: '#7dffb0', key: 3, hills: 'mushrooms', hillGlow: [0.5, 2.2, 1.5], look: {
    fixed: true, force: night, moon: 0, stars: 0.6, sunI: 2.1, hI: 1.75, fx: 6, floor: 5, sea: 0, flakes: [190, '#d8ff7a', 'fireflies'],
    tint: { top: ['#062a35'], mid: ['#0f5f5c'], low: ['#8fe6a0'], haze: ['#2b8c78'], near: ['#0b332f'], far: ['#1f6f62'], sun: ['#e6ffd0'], hs: ['#a8ffe0'], hg: ['#5fd08a'], cl: ['#8fe0c0'], cs: ['#1a5a50'] } } },
  { name: 'Thunder Isles', glow: '#8fd0ff', key: 6, hills: 'spires', hillGlow: [2.4, 2.0, 1.0], look: {
    fixed: true, force: { ...night, storm: 0.85, rain: 0.35, overcast: 0.25, cloud: 0.35, wind: 22 }, moon: 0, stars: 0, sunI: 1.7, hI: 1.15, bloom: 0.3, fx: 7, floor: 6, sea: 0.25,
    tint: { top: ['#141d3a'], mid: ['#34507e'], low: ['#a8cfe4'], haze: ['#5a7ea2'], near: ['#26364f'], far: ['#50709a'], sun: ['#eef6ff'], hs: ['#bcd8ff'], hg: ['#7f9cc0'], cl: ['#9fb6d4'], cs: ['#34435f'] } } },
  { name: 'Dino Valley', glow: '#a8f05a', key: 7, hills: 'jungle', hillGlow: [2.2, 1.7, 0.5], look: {
    fixed: true, bloom: 0.3, force: { ...night, cloud: 0.12 }, moon: 0, stars: 0, sunI: 3, hI: 1.45, fx: 8, floor: 7, sea: 0, flakes: [70, '#9be04a', 'leaves'],
    tint: { top: ['#2f9ad8'], mid: ['#86d6e6'], low: ['#fff0b0'], haze: ['#b6dfae'], near: ['#2c6b3c'], far: ['#74b877'], sun: ['#fff2cc'], hs: ['#d8f4ff'], hg: ['#a8cf72'], cl: ['#ffffff'], cs: ['#a8c8c0'] } } },
  { name: 'Haunted Hollow', glow: '#a5ff6a', key: -4, hills: 'haunted', hillGlow: [2.9, 1.5, 0.25], look: {
    fixed: true, bloom: 0.32, force: night, moon: 0, stars: 0.8, sunI: 2.1, hI: 1.6, fx: 9, floor: 8, sea: 0, flakes: [70, '#8dffb4', 'fireflies'],
    tint: { top: ['#150b30'], mid: ['#3a2068'], low: ['#8a62b8'], haze: ['#4a3a78'], near: ['#160e2a'], far: ['#3d2c66'], sun: ['#e4e8ff'], hs: ['#b8a8ff'], hg: ['#6fcf8a'], cl: ['#7a68b0'], cs: ['#261a48'] } } },
  { name: 'The Toy Box', glow: '#ff8fb0', key: 5, hills: 'blocks', hillGlow: [2.4, 1.9, 0.8], look: {
    fixed: true, force: night, moon: 0, stars: 0, sunI: 2, hI: 1.05, bloom: 0.26, fx: 10, floor: 9, sea: 0, flakes: [90, null],
    tint: { top: ['#5fb0f0'], mid: ['#9ad4fa'], low: ['#ffeec8'], haze: ['#ffdcc4'], near: ['#e8837a'], far: ['#f7b98c'], sun: ['#fff4dc'], hs: ['#e8f4ff'], hg: ['#ffc8a0'], cl: ['#ffffff'], cs: ['#d8c8d8'] } } },
];

export function realmMaterials(L, m, stilt, bulb, wood) {
  const S = THREE.MeshStandardMaterial, P = THREE.MeshPhysicalMaterial;
  L.metal = new S({ vertexColors: true, roughness: 0.27, metalness: 0.72, envMapIntensity: 1.7 });
  L.neon = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.75, 1.75, 1.75) });
  L.ray = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  L.clock = { value: 0 };
  // A picture made of light: bright edges, see-through middle, running lines.
  L.holo = new THREE.ShaderMaterial({ uniforms: { t: L.clock }, transparent: true, depthWrite: true, vertexColors: true,
    vertexShader: 'varying vec3 n, e, c; varying float y; void main(){ c = color; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); e = normalize(-p.xyz); y = (modelMatrix * vec4(position, 1.)).y; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float t; varying vec3 n, e, c; varying float y; void main(){ float f = pow(1. - abs(dot(normalize(n), e)), 1.6), s = .62 + .38 * sin(y * 26. - t * 7.), b = smoothstep(.92, 1., sin(y * .7 - t * 1.7)); gl_FragColor = vec4(c * (f * 2.1 + .3 + b * .9) * s * (.93 + .07 * sin(t * 37.)), .72 + .28 * f); }' });
  const sand = new P({ color: '#f0c987', bumpMap: m.plank.bumpMap, bumpScale: 1.1, roughness: 0.75 }), plate = new S({ color: '#e0a95a', roughness: 0.32, metalness: 0.6, bumpMap: m.plank.bumpMap, bumpScale: 0.5, envMapIntensity: 1.6 });
  const basalt = new S({ color: '#6d5a66', bumpMap: m.plank.bumpMap, bumpScale: 2, roughness: 0.6 }), panel = new P({ color: '#2a2068', roughness: 0.2, clearcoat: 1, metalness: 0.2 }), shell = new P({ color: '#9fe0cf', bumpMap: m.plank.bumpMap, bumpScale: 1, roughness: 0.45, clearcoat: 0.6 });
  L.coral = new P({ color: '#ff8f8a', roughness: 0.5, clearcoat: 0.4 }); L.pebble = new P({ color: '#ffffff', roughness: 0.35, clearcoat: 0.7 }); L.brass = new S({ color: '#f0b955', roughness: 0.28, metalness: 0.75, envMapIntensity: 1.7 }); L.copper = new S({ color: '#c8713f', roughness: 0.32, metalness: 0.7, envMapIntensity: 1.6 });
  L.hot = new S({ color: '#ff8a2a', emissive: '#ff5a12', emissiveIntensity: 2.2, roughness: 0.5 }); L.pink = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.5, 1.9) }); L.cyan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.9, 2.5) });
  L.gold = new S({ color: '#ffca45', roughness: 0.25, metalness: 0.7, envMapIntensity: 1.8 }); L.blue = new P({ color: '#22a8b8', roughness: 0.3, clearcoat: 0.8 });
  const cloth = (...c) => c.map((q) => new S({ color: q, roughness: 0.9, side: THREE.DoubleSide })), grain = m.plank.bumpMap;
  const moss = new S({ color: '#7fae5e', bumpMap: grain, bumpScale: 2.2, roughness: 0.9 }), bark = new S({ color: '#7a5a3e', bumpMap: grain, bumpScale: 1.6, roughness: 0.85 }), marble = new P({ color: '#cdd7e6', bumpMap: grain, bumpScale: 0.3, roughness: 0.22, clearcoat: 1 }), bamboo = new P({ color: '#e0bd62', bumpMap: grain, bumpScale: 1.4, roughness: 0.55, clearcoat: 0.3 });
  const grave = new S({ color: '#7d6c96', bumpMap: grain, bumpScale: 2.4, roughness: 0.75 }), ruler = new P({ color: '#ffd968', roughness: 0.28, clearcoat: 0.9 }); L.vine = new S({ color: '#4fae4a', roughness: 0.8 }); L.bone = new P({ color: '#dccfb0', roughness: 0.45, clearcoat: 0.5 }); L.slime = new S({ color: '#8dff4a', emissive: '#4fe02a', emissiveIntensity: 1.1, roughness: 0.2 }); L.bolt = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.7, 2.8) });
  const bulbs = (...c) => c.map(bulb), iron = new S({ color: '#4a4250', roughness: 0.45, metalness: 0.6 });
  L.of.push(
    { plank: shell, beam: L.coral, stilt: stilt('#5fb8b0'), post: L.coral, flags: bulbs('#ffffff', '#ffd1e4', '#c8fff2', '#ffe9b8'), bulbs: true, lamp: bulb('#9ffff0'), rope: new S({ color: '#3fae7a', roughness: 0.8 }), body: new P({ color: '#ff9a94', roughness: 0.35, clearcoat: 0.8 }) },
    { plank: basalt, beam: iron, stilt: stilt('#4a3540', null), post: iron, flags: bulbs('#ff6a1e', '#ffb52e', '#ff6a1e', '#ff3f1e'), bulbs: true, lamp: bulb('#ff9a3a'), rope: new S({ color: '#8a7f8a', roughness: 0.4, metalness: 0.7 }), body: new P({ color: '#7a2530', roughness: 0.35, clearcoat: 0.6 }) },
    { plank: plate, beam: L.copper, stilt: stilt('#b07040', null), post: L.copper, flags: bulbs('#ffd98a', '#ffb45a', '#ffe9c0', '#ffb45a'), bulbs: true, lamp: bulb('#ffdf9a'), rope: new S({ color: '#8a5a3a', roughness: 0.5, metalness: 0.5 }), body: L.brass },
    { plank: panel, beam: new P({ color: '#241a5a', roughness: 0.3, clearcoat: 1 }), stilt: stilt('#5a3fd0', null), post: new P({ color: '#2c2168', roughness: 0.25, clearcoat: 1 }), flags: bulbs('#ff4fd8', '#3fe6ff', '#b48cff', '#5bffb0'), bulbs: true, lamp: bulb('#3fe6ff'), rope: L.pink, body: new P({ color: '#4a2fc0', roughness: 0.2, clearcoat: 1 }) },
    { plank: sand, beam: new S({ color: '#d9a55a', roughness: 0.8 }), stilt: stilt('#d9a868', null), post: L.gold, flags: cloth('#e2483d', '#22a8b8', '#ffca45', '#3f6fd0'), lamp: bulb('#ffe08a'), rope: L.gold, body: sand },
    { plank: moss, beam: bark, stilt: stilt('#6a5a44', null), post: bark, flags: bulbs('#7dffb0', '#ff9ae0', '#8fe8ff', '#eaff8a'), bulbs: true, lamp: bulb('#a8ffc0'), rope: L.vine, body: bark },
    { plank: marble, beam: L.gold, stilt: stilt('#c4d0e4', null), post: marble, flags: cloth('#2f6fe0', '#ffd24a', '#2f6fe0', '#f4f8ff'), lamp: bulb('#a8dcff'), rope: L.gold, body: marble },
    { plank: bamboo, beam: bark, stilt: stilt('#b08a4a', null), post: L.bone, flags: cloth('#5fbf4a', '#ff8a3a', '#ffd23f', '#3fa88a'), lamp: bulb('#ffe9a0'), rope: L.vine, body: bamboo },
    { plank: grave, beam: iron, stilt: stilt('#4a3f5c', null), post: iron, flags: bulbs('#ff9a2e', '#a5ff6a', '#ff9a2e', '#c08aff'), bulbs: true, lamp: bulb('#a5ff6a'), rope: iron, body: new P({ color: '#5a4a78', roughness: 0.4, clearcoat: 0.6 }) },
    { plank: ruler, beam: new P({ color: '#ee4b4b', roughness: 0.25, clearcoat: 1 }), stilt: stilt('#4f9ff0', null), post: new P({ color: '#ffb52e', roughness: 0.25, clearcoat: 1 }), flags: cloth('#ee4b4b', '#ffd23f', '#3f9fe8', '#5fc060'), lamp: bulb('#fff0b0'), rope: new P({ color: '#ffffff', roughness: 0.4 }), body: new P({ color: '#3f9fe8', roughness: 0.25, clearcoat: 1 }) },
  );
}

const nub = new THREE.SphereGeometry(1, 12, 9), rivet = new THREE.SphereGeometry(1, 8, 6), slab = new THREE.BoxGeometry(1, 1, 1), cog = gear(1, 12, 0.22, 4), brick = new RoundedBoxGeometry(1, 1, 1, 2, 0.06); for (const g of [nub, rivet, slab, cog, brick]) g.userData.keep = true;
// The front edge of a platform. Nothing here can be hit.
export function dressRealm(L, g, len, w) {
  const front = DEPTH / 2;
  if (w === 5) {
    L.many(g, nub, L.pebble, L.along(len, 0.34, (x) => { const s = rand(0.09, 0.24); return [[x + rand(-0.1, 0.1), -0.2 - rand(0, 0.24), front], [s, s, s * 0.8], null, pick(['#ff7f8f', '#ffb36b', '#ff9fd0', '#ffe07a', '#b28cff', '#ff6f61'])]; }));
    L.many(g, cone, L.pebble, L.along(len, 0.62, (x) => { const h = rand(0.5, 1.3); return [[x + rand(-0.2, 0.2), -0.35 - h / 2, front - 0.12], [0.075, h, 0.03], [PI, 0, rand(-0.12, 0.12)], pick(['#2fae6a', '#46c98a', '#1f8f6f'])]; }));
    L.many(g, nub, L.pebble, L.along(len, 2.6, (x) => { const s = rand(0.12, 0.17); return [[x + rand(-0.6, 0.6), 0.02, pick([-1.05, 1.35])], [s, s * 0.45, s], null, pick(['#fff6ea', '#ffd1dc', '#ffe6b8'])]; }));
  } else if (w === 6) {
    L.many(g, slab, L.hot, L.along(len, len, (x) => [[x, -0.31, front - 0.02], [len - 0.1, 0.08, 0.1]]));
    L.many(g, nub, L.hot, L.along(len, 0.8, (x) => { const h = rand(0.12, 0.5); return [[x + rand(-0.3, 0.3), -0.33 - h * 0.6, front], [0.085, h, 0.07]]; }));
    L.many(g, cone, L.beamOf(6), L.along(len, 0.95, (x) => { const h = rand(0.4, 0.95); return [[x + rand(-0.2, 0.2), -0.5 - h / 2, front - 0.25], [0.2, h, 0.2], [PI, 0, 0]]; }));
  } else if (w === 7) {
    L.many(g, slab, L.copper, L.along(len, len, (x) => [[x, -0.2, front], [len + 0.02, 0.2, 0.06]])); L.many(g, rivet, L.brass, L.along(len, 0.42, (x) => [[x, -0.2, front + 0.04], 0.05]));
    g.userData.movers = [[0.64, 0.9, L.brass, 0.25], [0.44, -1.3, L.copper, 0.75]].map(([r, speed, mat, k]) => { const n = Math.max(1, Math.round(len / 4.8)), o = new THREE.InstancedMesh(cog, mat, n); o.frustumCulled = false; g.add(o); return [o, (q, t) => { for (let i = 0; i < n; i++) q.setMatrixAt(i, place([len * (i + k) / n, -0.62, front - 0.1], [r, r, 1], [0, 0, t * speed + i])); q.instanceMatrix.needsUpdate = true; }]; });
  } else if (w === 8) {
    for (const [y, m] of [[-0.06, L.cyan], [-0.36, L.pink]]) L.many(g, slab, m, [[[len / 2, y, front + 0.08], [len - 0.06, 0.055, 0.05]]]);
    L.many(g, slab, L.cyan, L.along(len, 1.6, (x) => [[x, 0.004, 0], [0.035, 0.012, DEPTH - 0.5]]));
    const run = new THREE.Mesh(slab, L.neon.clone()); run.material.vertexColors = false; run.material.color.set(3, 3, 3); run.userData.own = true; run.scale.set(0.9, 0.09, 0.07); run.position.set(0, -0.21, front + 0.08); g.add(run); g.userData.movers = [[run, (q, t) => { const u = t * 5 % (len + 6); q.visible = u < len - 0.5; q.position.x = 0.5 + u; }]];
  } else if (w === 9) {
    L.many(g, slab, L.gold, [[[len / 2, -0.05, front + 0.07], [len, 0.07, 0.05]], [[len / 2, -0.33, front + 0.07], [len, 0.07, 0.05]]]);
    L.many(g, brick, L.pebble, L.along(len, 0.36, (x, i) => [[x, -0.19, front + 0.08], [[0.2, 0.16, 0.05], [0.09, 0.2, 0.05], [0.14, 0.14, 0.05]][i % 3], [0, 0, i % 3 === 2 ? PI / 4 : 0], ['#1fa3b5', '#d6452f', '#2f5fc0'][i % 3]]));
    L.many(g, nub, L.beamOf(9), L.along(len, 1.7, (x) => [[x + rand(-0.5, 0.5), -0.02, pick([-1.2, 1.2])], [rand(0.3, 0.6), 0.06, rand(0.2, 0.36)]]));
  } else if (w === 10) {
    L.many(g, nub, L.vine, L.along(len, 0.4, (x) => { const s = rand(0.16, 0.34); return [[x, -0.12 - rand(0, 0.12), front], [s, s * 0.75, 0.13]]; }));
    L.many(g, tube, L.vine, L.along(len, 0.75, (x) => { const h = rand(0.4, 1.5); return [[x + rand(-0.25, 0.25), -0.3 - h / 2, front + 0.02], [0.022, h, 0.022]]; }));
    const caps = L.along(len, 1.3, (x) => [x + rand(-0.4, 0.4), rand(0.11, 0.24), pick([-1.3, front]), pick(['#ff7fc8', '#7dffc8', '#8fd0ff', '#ffd27a'])]);
    L.many(g, tube, L.bone, caps.map(([x, s, z]) => [[x, z > 0 ? -0.05 : s * 0.5, z], [s * 0.26, s, s * 0.26]])); L.many(g, nub, L.pebbleGlow ??= glowPebble(), caps.map(([x, s, z, c]) => [[x, (z > 0 ? -0.05 : s * 0.5) + s * 0.55, z], [s, s * 0.6, s], null, c]));
  } else if (w === 11) {
    L.many(g, slab, L.gold, [[[len / 2, -0.03, front + 0.07], [len, 0.06, 0.05]], [[len / 2, -0.37, front + 0.07], [len, 0.06, 0.05]]]);
    L.many(g, slab, L.bolt, L.along(len, 0.62, (x, i) => [[x, -0.2, front + 0.08], [0.27, 0.05, 0.03], [0, 0, i % 2 ? 0.75 : -0.75]]));
    L.many(g, cone, L.gold, L.along(len, 2.1, (x) => [[x, -0.72, front - 0.15], [0.17, 0.6, 0.17], [PI, 0, 0]]));
  } else if (w === 12) {
    L.many(g, tube, L.vine, L.along(len, 0.5, (x) => { const h = rand(0.3, 1.2); return [[x + rand(-0.2, 0.2), -0.25 - h / 2, front], [0.03, h, 0.03]]; }));
    L.many(g, nub, L.vine, L.along(len, 0.27, (x) => [[x + rand(-0.1, 0.1), -0.12 - rand(0, 0.5), front + 0.03], [0.17, 0.075, 0.06], [0, 0, rand(-1.2, 1.2)]]));
    L.many(g, cone, L.bone, L.along(len, 1.55, (x) => [[x, -0.42, front + 0.02], [0.1, 0.42, 0.1], [PI, 0, rand(-0.15, 0.15)]]));
  } else if (w === 13) {
    L.many(g, nub, L.slime, L.along(len, 0.42, (x) => { const h = rand(0.1, 0.5); return [[x + rand(-0.12, 0.12), -0.1 - h * 0.5, front], [0.13, h, 0.08]]; }));
    const spots = L.along(len, 2.6, (x) => [x + rand(-0.7, 0.7), rand(0.15, 0.25)]);
    L.many(g, nub, L.pebble, spots.flatMap(([x, s]) => [-0.55, 0, 0.55].map((k) => [[x + k * s, s * 0.72, -1.25], [s * 0.7, s * 0.8, s], null, k ? '#f07818' : '#ff8f2a']))); L.many(g, tube, L.vine, spots.map(([x, s]) => [[x, s * 1.6, -1.25], [0.03, 0.12, 0.03], [0, 0, 0.3]]));
  } else {
    L.many(g, slab, L.beamOf(14), L.along(len, 0.26, (x, i) => { const h = i % 5 ? 0.12 : 0.24; return [[x, -0.02 - h / 2, front + 0.075], [0.035, h, 0.02]]; }));
    L.many(g, brick, L.pebble, L.along(len, 1.05, (x, i) => [[x, -0.62, front - 0.2], [0.5, 0.5, 0.5], [0, rand(-0.2, 0.2), 0], ['#ee4b4b', '#3f9fe8', '#ffd23f', '#5fc060', '#b07cf0'][i % 5]]));
    L.many(g, nub, L.pebble, L.along(len, 1.05, (x) => [[x, -0.62, front + 0.05], [0.13, 0.13, 0.03], null, '#ffffff']));
  }
}
const glowPebble = () => { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .75;'); }; return m; };


export const WILD = {
  // The Sunken City
  5: () => {
    const base = isle('#f0dcae', '#5f86a0'), weed = (x, z, h, c, off) => ({ toy: [[curve([[0, 0, 0], [0.12, h * 0.35, 0], [-0.1, h * 0.7, 0], [0.06, h, 0]], (f) => 0.11 * (1 - f * 0.85)), c]], at: [x, 0, z], move: sway(0.24, 1.4, off) });
    const fan = (x, z, s, c, off) => ({ toy: [-0.9, -0.55, -0.2, 0.15, 0.5, 0.85].flatMap((a, i) => { const h = s * (1 + (i % 2) * 0.25), p = [sin(a) * h, cos(a) * h, 0]; return [[curve([[0, 0, 0], [p[0] * 0.4, p[1] * 0.55, 0], p], (f) => 0.09 * s * (1 - f * 0.45)), c], [ball, c, p, 0.12 * s]]; }), at: [x, 0, z], move: sway(0.07, 1.1, off) });
    const column = (x, z, h, broken) => [[tube, '#e9f3ea', [x, 0.12, z], [0.42, 0.24, 0.42]], [tube, '#dcebe2', [x, h / 2, z], [0.27, h, 0.27]], ...arcOf(8, (a) => [tube, '#bcd6cf', [x + cos(a) * 0.26, h / 2, z + sin(a) * 0.26], [0.045, h - 0.1, 0.045]]), ...(broken ? [] : [[box, '#e9f3ea', [x, h + 0.12, z], [0.85, 0.24, 0.85]]])];
    const chest = [[box, '#8a4f2a', [0, 0.45, 0], [1.9, 0.9, 1.2]], ...[-0.78, 0, 0.78].map((x) => [box, '#ffca45', [x, 0.45, 0], [0.16, 0.96, 1.26]]), ...Array.from({ length: 16 }, (_, i) => [tube, i % 3 ? '#ffd34f' : '#ffeaa0', [sin(i * 2.4) * 0.72, 0.9 + (i % 4) * 0.05, cos(i * 1.7) * 0.4], [0.17, 0.05, 0.17], [sin(i) * 0.7, 0, cos(i) * 0.7]]), [ball, '#ffffff', [0.35, 1.06, 0.3], 0.15], [ball, '#ff5f7d', [-0.4, 1.04, 0.32], 0.13]];
    const shellHalf = arcOf(9, (_, i) => { const a = (i - 4) * 0.3; return [ball, i % 2 ? '#ffb7cf' : '#ff93b8', [sin(a) * 0.75, 0.05, cos(a) * 0.75 + 0.1], [0.24, 0.16, 0.78], [0, a, 0]]; });
    const fish = (c, d, r, s, h, off) => ({ toy: [[ball, c, [0, 0, 0], [0.42, 0.27, 0.13]], [ball, d, [0.12, 0, 0.01], [0.07, 0.25, 0.135]], [ball, '#ffffff', [0.27, 0.07, 0.1], 0.06], [ball, '#17202c', [0.29, 0.07, 0.14], 0.035], [cone, d, [0, 0.27, 0], [0.16, 0.2, 0.03]]], kids: [{ toy: [[flat([[0, 0], [-0.32, 0.24], [-0.22, 0], [-0.32, -0.24]], 0.03), d]], at: [-0.36, 0, 0], move: (o, t) => { o.rotation.y = sin(t * 11 + off) * 0.6; } }], move: (o, t) => { const a = t * s + off; o.position.set(cos(a) * r, h + sin(a * 2) * 0.25, sin(a) * r * 0.75); o.rotation.y = -a - PI / 2 * Math.sign(s); } });
    return [
      { toy: base, kids: [fan(-0.75, 0, 1.35, '#ff6f8f', 0), fan(0.55, -0.25, 1.75, '#ffa45c', 2), fan(1.25, 0.4, 0.85, '#b48cff', 4), weed(-1.35, 0.3, 1.5, '#35b877', 1), fish('#ffb52e', '#ffffff', 1.9, 0.9, 1.6, 0), fish('#4fa8ff', '#ffe07a', 1.5, -1.1, 2.3, 2)] },
      { toy: [...base, ...column(-1, 0, 2.3), ...column(0.4, -0.1, 2.3), ...column(1.35, 0.3, 1.1, true), [box, '#dcebe2', [-0.3, 2.66, -0.05], [2.5, 0.3, 0.95]], [flat([[-1.25, 0], [1.25, 0], [0, 0.7]], 0.7), '#e9f3ea', [-0.3, 2.82, -0.05]]], kids: [weed(-0.35, 0.55, 1.9, '#2fae6a', 0), weed(0.95, 0.6, 1.4, '#46c98a', 2), weed(-1.5, 0.5, 1.1, '#46c98a', 3), fish('#ff7f5c', '#ffffff', 2.1, 0.8, 1.2, 1)] },
      { toy: base, kids: [{ metal: chest.filter((p) => p[1][1] === 'f'), toy: chest.filter((p) => p[1][1] !== 'f'), at: [0, 0, 0.2], kids: [{ toy: [[new THREE.CylinderGeometry(0.6, 0.6, 1.9, 24, 1, false, 0, PI), '#9a5a30', [0, 0, 0.6], 1, [0, 0, PI / 2]]], metal: [-0.78, 0, 0.78].map((x) => [new THREE.CylinderGeometry(0.64, 0.64, 0.16, 24, 1, false, 0, PI), '#ffca45', [x, 0, 0.6], 1, [0, 0, PI / 2]]), at: [0, 0.9, -0.6], move: (o, t) => { o.rotation.x = -0.75 - Math.max(-0.45, sin(t * 0.8)) * 0.55; } }, { ray: [[new THREE.CylinderGeometry(1.5, 0.5, 3, 20, 1, true), fade('#7a5a10', '#000000', -1.5, 1.4)]], at: [0, 2.3, 0], move: (o, t) => { o.scale.setScalar(0.85 + sin(t * 0.8) * 0.25); o.rotation.y = t; } }] }, weed(-1.4, 0, 1.6, '#35b877', 2), weed(1.45, -0.1, 1.2, '#46c98a', 4)] },
      { toy: base, kids: [{ toy: shellHalf, size: 1.35, kids: [{ toy: shellHalf, rot: [0, 0, 0], at: [0, 0.12, -0.1], move: (o, t) => { o.rotation.x = -0.65 - sin(t * 0.9) * 0.4; } }, { shine: [[ball, '#fff4fb', [0, 0.36, 0.5], 0.34]], move: (o, t) => { o.position.y = 0.05 + Math.max(0, sin(t * 0.9)) * 0.18; } }] }, fan(-1.35, -0.3, 0.9, '#ffa45c', 1), weed(1.4, 0, 1.6, '#2fae6a', 3), fish('#b48cff', '#ffe07a', 1.8, 1, 1.9, 0)] },
    ];
  },
  // Dragonfire Peak
  6: () => {
    const base = isle('#54424e', '#2c2029'), spike = (x, z, s, r) => [crystal, fade('#2a2030', '#6a5068', 0, 1), [x, -0.1, z], [0.4 * s, 1.5 * s, 0.4 * s], [0, x, r]], tipOf = (x, z, s, r) => [cone, '#8a6a84', [x - sin(r) * 1.7 * s, 1.55 * s, z], [0.22 * s, 0.7 * s, 0.22 * s], [0, x, r]];
    const flame = (at, s, off = 0) => ({ neon: [[cone, fade('#ff6a12', '#ffd84a', -0.5, 0.5), [0, 0.5, 0], [0.32, 1.1, 0.32]], [ball, '#ff7a1e', [0, 0.08, 0], [0.33, 0.22, 0.33]], [cone, '#fff0a0', [0, 0.3, 0.12], [0.16, 0.6, 0.16]]], at, size: s, move: (o, t) => { const k = t * 9 + off; o.scale.set(s * (1 + sin(k * 1.3) * 0.12), s * (1 + sin(k) * 0.22 + sin(k * 2.3) * 0.12), s); o.rotation.z = sin(k * 0.7) * 0.12; } });
    const brick2 = '#6a5560', tower = [[tube, brick2, [0, 1.2, 0], [0.8, 2.4, 0.8]], [tube, '#7d6672', [0, 2.5, 0], [1, 0.35, 1]], ...arcOf(8, (a) => [box, '#7d6672', [cos(a) * 0.86, 2.85, sin(a) * 0.86], [0.34, 0.4, 0.34], [0, -a, 0]]), [box, '#2a1a20', [0, 0.45, 0.76], [0.5, 0.9, 0.12]]];
    const egg = (x, z, s, c, d, off) => ({ toy: [[ball, c, [0, 0.62, 0], [0.5, 0.68, 0.5]], ...arcOf(9, (a, i) => [ball, d, [cos(a * 2.1) * 0.42, 0.35 + i * 0.07, sin(a * 2.1) * 0.42], [0.11, 0.11, 0.11]])], neon: [[flat([[0, 0], [0.1, 0.22], [0.02, 0.24], [0.14, 0.5], [-0.04, 0.27], [0.03, 0.24], [-0.06, 0.02]], 0.02, 0), '#ffc04a', [0.05, 0.5, 0.49]]], at: [x, 0.1, z], size: s, move: (o, t) => { const k = Math.max(0, sin(t * 0.9 + off)); o.rotation.z = sin(t * 21) * 0.13 * k * k * k; } });
    return [
      { toy: [...base, spike(-0.9, 0, 1.3, 0.22), tipOf(-0.9, 0, 1.3, 0.22), spike(0, -0.4, 1.9, -0.05), tipOf(0, -0.4, 1.9, -0.05), spike(0.95, 0, 1.1, -0.3), tipOf(0.95, 0, 1.1, -0.3)], shine: [[ball, '#ff7a1e', [0.1, 0.02, 0.7], [0.95, 0.16, 0.42]], [ball, '#ffb03a', [0.1, 0.08, 0.7], [0.6, 0.14, 0.25]], [cone, '#ff6a12', [0.6, -0.75, 1.05], [0.16, 1.5, 0.12], [PI, 0, 0]]], kids: [0, 2, 4].map((k) => ({ neon: [[ball, '#ffb03a', [0, 0, 0], 0.13]], move: (o, t) => { const u = (t * 0.7 + k / 6) % 1; o.position.set(-0.3 + k * 0.2, 0.1 + sin(u * PI) * 0.5, 0.75); o.scale.setScalar(0.4 + sin(u * PI)); } })) },
      { toy: [...base, ...tower], shine: [[box, '#ffa03a', [0, 1.6, 0.78], [0.26, 0.5, 0.08]], [box, '#ffa03a', [0.55, 1.6, 0.56], [0.2, 0.45, 0.08], [0, 0.78, 0]], [box, '#ffa03a', [-0.55, 1.6, 0.56], [0.2, 0.45, 0.08], [0, -0.78, 0]]], kids: [flame([0, 2.6, 0], 1.55), { toy: [[flat([[0, 0], [1.25, -0.12], [0.95, -0.38], [1.25, -0.66], [0, -0.7]], 0.04), '#c8302c'], [ball, '#ffca45', [0.45, -0.36, 0.03], [0.17, 0.17, 0.05]]], at: [0.62, 2.25, 0.62], move: (o, t) => { o.rotation.y = -0.25 + sin(t * 2.6) * 0.28; o.rotation.z = sin(t * 3.1) * 0.06; } }] },
      { toy: [...base, ...arcOf(14, (a, i) => [tube, i % 2 ? '#7a5a40' : '#5f4430', [cos(a) * 1.05, 0.22 + (i % 3) * 0.1, sin(a) * 0.75], [0.09, 1.05, 0.09], [0, -a, 1.45]])], kids: [egg(-0.45, 0.05, 1.05, '#d8483f', '#ffb04a', 0), egg(0.45, 0.15, 0.95, '#3f9a7a', '#c8ffd0', 2), egg(0, -0.3, 1.25, '#6a4fc0', '#d8c0ff', 4), flame([-1.45, 0, 0.3], 0.7, 2), flame([1.45, 0, 0.3], 0.7, 4)] },
      { toy: [...base, [box, '#6a5560', [0.3, 0.3, 0], [0.9, 0.6, 0.7]]], metal: [[box, '#8f98a8', [0.3, 0.86, 0], [1.5, 0.32, 0.62]], [cone, '#8f98a8', [-0.7, 0.88, 0], [0.18, 0.75, 0.28], [0, 0, PI / 2]], [box, '#747d8d', [0.3, 0.64, 0], [0.7, 0.2, 0.5]]], neon: [[box, '#ff9a2e', [0.35, 1.06, 0], [1, 0.09, 0.16]]], kids: [{ metal: [[box, '#a8b2c4', [-1.35, 0.12, 0], [0.46, 0.6, 0.46]]], toy: [[tube, '#8a5a34', [-0.65, 0.12, 0], [0.07, 1.4, 0.07], [0, 0, PI / 2]]], at: [1.7, 1.2, 0], move: (o, t) => { const u = t * 0.75 % 1; o.rotation.z = u < 0.72 ? -Math.sin(u / 0.72 * PI / 2) * 1.05 : -1.05 * (1 - ((u - 0.72) / 0.28) ** 2); } }, { neon: arcOf(12, (a) => [ball, '#ffd84a', [cos(a) * 1, Math.abs(sin(a)) * 0.9 + 0.1, sin(a * 3) * 0.4], 0.065]), at: [0.35, 1.1, 0], move: (o, t) => { const u = t * 0.75 % 1; o.visible = u < 0.35; o.scale.setScalar(0.15 + u * 3); } }, flame([-1.35, 0, -0.1], 1.1, 1)] },
    ];
  },
  // Clockwork City
  7: () => {
    const base = isle('#a8764a', '#6a4632'), puff = (x, y, z, n = 4) => Array.from({ length: n }, (_, k) => ({ toy: [[ball, '#fff4e2', [0, 0, 0], 0.3], [ball, '#f4e2cc', [0.2, 0.08, 0.05], 0.22]], move: (o, t) => { const u = (t * 0.35 + k / n) % 1; o.position.set(x + sin(u * 5 + k) * 0.18 + u * 0.4, y + u * 2, z); o.scale.setScalar(Math.max(0.001, sin(Math.min(1, u * 1.15) * PI)) * (0.55 + u)); } }));
    const spin = (g, c, at, s, extra = []) => ({ metal: [[g, c], ...extra], at, move: (o, t) => { o.rotation.z = t * s; } });
    const G1 = gear(1, 16, 0.26), G2 = gear(0.62, 10, 0.26, 4), G3 = gear(0.8, 13, 0.26, 5), axle = (r) => [tube, '#7a4a2c', [0, 0, 0], [r, 0.5, r], [PI / 2, 0, 0]];
    const hand = (l, w, s) => ({ toy: [[box, '#3a2420', [0, l / 2, 0], [w, l, 0.05]], [cone, '#3a2420', [0, l + 0.06, 0], [w * 1.4, 0.2, 0.05]]], at: [0, 2.35, 0.76 + w * 0.3], move: (o, t) => { o.rotation.z = -Math.floor(t * s * 2) / 2 * 0.52 - Math.min(1, (t * s * 2 % 1) * 5) * 0.26; } });
    return [
      { toy: [...base, [box, '#8a4f3a', [0, 1.1, 0], [1.3, 2.3, 1.2]], [box, '#a8623f', [0, 2.35, 0], [1.6, 1.5, 1.4]], [cone, '#3f7a78', [0, 3.75, 0], [1.25, 1.35, 1.2], [0, PI / 4, 0]], [tube, '#fff6e2', [0, 2.35, 0.68], [0.6, 0.08, 0.6], [PI / 2, 0, 0]], [box, '#3a2420', [0, 0.95, 0.58], [0.72, 1.3, 0.08]]], metal: [[torus(0.62, 0.07), '#f0b955', [0, 2.35, 0.72]], ...arcOf(12, (a, i) => [ball, '#8a5a30', [cos(a) * 0.49, 2.35 + sin(a) * 0.49, 0.73], i % 3 ? 0.03 : 0.055]), [ball, '#f0b955', [0, 4.5, 0], 0.15]], kids: [hand(0.42, 0.055, 1), hand(0.27, 0.08, 0.12), { metal: [[tube, '#f0b955', [0, -0.45, 0], [0.03, 0.9, 0.03]], [ball, '#ffd98a', [0, -0.92, 0], [0.22, 0.22, 0.07]]], at: [0, 1.62, 0.66], move: (o, t) => { o.rotation.z = sin(t * PI) * 0.28; } }] },
      { toy: [...base, [box, '#7a4a36', [-0.35, 0.5, -0.35], [0.4, 1.4, 0.4]], [box, '#7a4a36', [1, 0.6, -0.35], [0.36, 1.2, 0.4]]], kids: [spin(G1, '#f0b955', [-0.35, 1.35, 0], 0.8, [axle(0.18)]), spin(G2, '#d07a48', [1.13, 1.05, 0], -1.28, [axle(0.13)]), spin(G3, '#c9d2dc', [0.62, 2.55, -0.1], -0.985, [axle(0.14)]), ...puff(-1.3, 0.2, 0.2, 3)] },
      { toy: [...base, [box, '#5f3a2c', [0, 0.25, 0], [2.6, 0.4, 1.1]]], metal: [[tube, '#4f8f8a', [-0.15, 1, 0], [0.55, 1.9, 0.55], [0, 0, PI / 2]], ...[-0.95, -0.15, 0.65].map((x) => [torus(0.56, 0.055), '#f0b955', [x, 1, 0], 1, [0, PI / 2, 0]]), [ball, '#f0b955', [0.82, 1, 0], [0.32, 0.55, 0.55]], [tube, '#c8713f', [-0.7, 1.95, 0], [0.19, 1.1, 0.19]], [tube, '#f0b955', [-0.7, 2.5, 0], [0.29, 0.16, 0.29]], [ball, '#f0b955', [0.2, 1.6, 0], [0.25, 0.3, 0.25]]], neon: [[tube, '#ffb03a', [0.2, 1, 0.52], [0.18, 0.1, 0.18], [PI / 2, 0, 0]]], kids: [...puff(-0.7, 2.6, 0), spin(gear(0.55, 10, 0.16, 4), '#f0b955', [-0.7, 0.62, 0.78], -2.6), spin(gear(0.55, 10, 0.16, 4), '#f0b955', [0.75, 0.62, 0.78], -2.6), { metal: [[box, '#dfe6ee', [0.72, 0, 0], [1.6, 0.12, 0.08]]], move: (o, t) => { o.position.set(-0.7 + cos(-t * 2.6) * 0.3, 0.62 + sin(-t * 2.6) * 0.3, 0.95); } }] },
      { toy: base, kids: [{ metal: [[tube, '#c8713f', [0, 0.12, 0], [0.75, 0.24, 0.75]], [ball, '#e3e8ee', [0, 0.85, 0], [0.5, 0.62, 0.45]], [ball, '#e3e8ee', [0, 1.72, 0], 0.45], [tube, '#f0b955', [-0.4, 2.08, 0], [0.34, 0.08, 0.34], [PI / 2, 0, 0.3]], [tube, '#f0b955', [0.4, 2.08, 0], [0.34, 0.08, 0.34], [PI / 2, 0, -0.3]], [tube, '#c8713f', [0, 1.3, 0], [0.24, 0.12, 0.24]], [cone, '#c8713f', [0, 1.65, 0.5], [0.11, 0.24, 0.11], [PI / 2, 0, 0]]], neon: [[ball, '#7ff0ff', [-0.17, 1.82, 0.38], 0.085], [ball, '#7ff0ff', [0.17, 1.82, 0.38], 0.085], [ball, '#ffb03a', [0, 0.95, 0.43], 0.11]], kids: [{ metal: [[tube, '#f0b955', [-0.25, 0, 0], [0.05, 0.5, 0.05], [0, 0, PI / 2]], [torus(0.26, 0.08), '#f0b955', [-0.55, 0.27, 0], 1, [0, PI / 2, PI / 2]], [torus(0.26, 0.08), '#f0b955', [-0.55, -0.27, 0], 1, [0, PI / 2, PI / 2]]], at: [-0.42, 0.95, 0], move: (o, t) => { o.rotation.x = t * 2.4; } }], move: (o, t) => { o.rotation.y = Math.round(t * 0.5) * 0.9 + sin(Math.min(1, (t * 0.5 + 0.5) % 1 * 5) * PI / 2) * 0.9; } }, spin(G2, '#d07a48', [1.45, 0.45, 0], 1)] },
    ];
  },
  // Neon Nights
  8: () => {
    const base = [[tube, '#2c2168', [0, -0.25, 0], [1.9, 0.5, 1.5]], [cone, '#1b1348', [0, -1.7, 0], [1.6, 2.4, 1.2], [PI, 0, 0]]], ring = [[torus(1.9, 0.05, 64), '#ff4fd8', [0, -0.05, 0], [1, 0.79, 1], [PI / 2, 0, 0]], [torus(1.25, 0.04, 64), '#3fe6ff', [0, -1.15, 0], [1, 0.79, 1], [PI / 2, 0, 0]]];
    const palm = (x, z, h, c, d, off) => ({ neon: [[curve([[0, 0, 0], [0.12, h * 0.5, 0], [0.3, h, 0]], 0.05), c], ...[0, 1.05, 2.1, 3.14, 4.2, 5.25].map((a) => [curve([[0.3, h, 0], [0.3 + cos(a) * 0.55, h + 0.32, sin(a) * 0.5], [0.3 + cos(a) * 1.05, h - 0.2, sin(a) * 0.9]], (f) => 0.055 * (1 - f * 0.7)), d])], at: [x, 0, z], move: sway(0.05, 1.3, off) });
    const invader = ['0010000100', '0001001000', '0011111100', '0110110110', '1111111111', '1011111101', '1010000101', '0001111000'].flatMap((r, y) => [...r].flatMap((v, x) => (v === '1' ? [[box, y < 4 ? '#5bffb0' : '#3fe6ff', [(x - 4.5) * 0.09, (3.5 - y) * 0.09, 0], [0.088, 0.088, 0.04]]] : [])));
    const wedge = flat([[-0.9, -0.35], [0.75, 0.1], [0.9, -0.1], [0.9, -0.35]], 0.7, 0.05);
    const tower = (x, z, w, h, c) => [[box, '#1f1656', [x, h / 2, z], [w, h, w]]], windows = (x, z, w, h, c) => Array.from({ length: Math.floor(h / 0.24) }, (_, i) => [0, 1, 2].filter((k) => (i * 7 + k * 5) % 4).map((k) => [box, (i + k) % 5 ? c : '#fff0a0', [x + (k - 1) * w * 0.28, 0.2 + i * 0.24, z + w / 2], [w * 0.17, 0.11, 0.03]])).flat();
    const bars = Array.from({ length: 9 }, (_, i) => ({ neon: [[box, ['#ff4fd8', '#d65cff', '#8f7bff', '#3fa8ff', '#3fe6ff'][Math.min(i, 8 - i)], [0, 0.5, 0], [0.24, 1, 0.24]]], at: [(i - 4) * 0.35, 0.35, 0.1], move: (o, t) => { o.scale.y = 0.25 + Math.abs(sin(t * 4.1 + i * 0.9) * sin(t * 2.3 + i * 1.7)) * 2.3; } }));
    return [
      { toy: [...base, [box, '#4a2fc0', [0, 1.35, 0], [1.6, 2.7, 1.1]], [box, '#1b1348', [0, 1.75, 0.5], [1.3, 1, 0.2]], [box, '#ff4fa8', [0, 1.02, 0.72], [1.5, 0.18, 0.5], [0.3, 0, 0]], [tube, '#17103a', [-0.35, 1.2, 0.76], [0.04, 0.3, 0.04]], [ball, '#ff4b5c', [-0.35, 1.38, 0.76], 0.1]], neon: [...ring, [box, '#ffe14a', [0, 2.5, 0.56], [1.4, 0.32, 0.06]], ...[[0.12, '#5bffb0'], [0.38, '#3fe6ff']].map(([x, c]) => [ball, c, [x, 1.16, 0.8], 0.075]), [box, '#ff4fd8', [-0.82, 1.35, 0.5], [0.05, 2.6, 0.05]], [box, '#ff4fd8', [0.82, 1.35, 0.5], [0.05, 2.6, 0.05]]], kids: [{ neon: invader, at: [0, 1.75, 0.63], move: (o, t) => { const u = Math.floor(t * 3); o.position.x = [-0.12, 0, 0.12, 0][u % 4]; o.position.y = 1.75 + (u % 2) * 0.05; } }, palm(-1.45, 0, 1.6, '#ff4fd8', '#5bffb0', 0)] },
      { toy: [...base, ...tower(-0.95, -0.2, 0.7, 2.1), ...tower(1, -0.25, 0.62, 1.5), [tube, '#4a2fc0', [0.05, 0.15, 0.3], [0.5, 0.3, 0.5]]], neon: [...ring, ...windows(-0.95, -0.2, 0.7, 1.9, '#3fe6ff'), ...windows(1, -0.25, 0.62, 1.3, '#ff7fe0'), [torus(0.4, 0.05), '#3fe6ff', [0.05, 0.31, 0.3], 1, [PI / 2, 0, 0]]], ray: [[new THREE.CylinderGeometry(1.05, 0.32, 1.7, 28, 1, true), fade('#1fb6e0', '#04202c', -0.85, 0.85), [0.05, 1.2, 0.3]]], kids: [{ holo: [[wedge, '#ffd23f'], [ball, '#ff9a1e', [0.25, -0.12, 0.33], 0.14], [ball, '#ff9a1e', [0.62, -0.05, 0.33], 0.1], [ball, '#ff9a1e', [-0.2, -0.24, 0.33], 0.08]], at: [0.05, 2.35, 0.3], move: (o, t) => { o.rotation.y = t * 1.1; o.position.y = 2.35 + sin(t * 1.6) * 0.12; } }] },
      { toy: [...base, [box, '#1b1348', [0, 0.15, 0.1], [3.4, 0.35, 0.6]], ...[-1.5, 1.5].flatMap((x) => [[box, '#2f2280', [x, 0.95, -0.35], [0.75, 1.8, 0.6]], [tube, '#0f0a2c', [x, 0.65, -0.03], [0.29, 0.06, 0.29], [PI / 2, 0, 0]], [tube, '#0f0a2c', [x, 1.35, -0.03], [0.2, 0.06, 0.2], [PI / 2, 0, 0]]])], neon: [...ring, ...[-1.5, 1.5].flatMap((x) => [[torus(0.29, 0.035), '#3fe6ff', [x, 0.65, 0.01]], [torus(0.2, 0.03), '#ff4fd8', [x, 1.35, 0.01]]])], kids: bars },
      { toy: base, neon: ring, kids: [palm(-0.8, 0.1, 2, '#3fe6ff', '#ff4fd8', 1), palm(0.75, -0.2, 2.6, '#ff4fd8', '#5bffb0', 3), { neon: [[flat([[0.1, 0.9], [-0.42, -0.05], [-0.05, -0.05], [-0.18, -0.9], [0.44, 0.15], [0.06, 0.15]], 0.1, 0.01), '#ffe14a']], at: [-0.05, 1.05, 0.6], move: (o, t) => { o.rotation.y = t * 1.4; o.visible = (t * 9 | 0) % 23 !== 0; } }] },
    ];
  },
  // The Golden Sands
  9: () => {
    const base = isle('#f2cf88', '#b8763e'), palm = (x, z, h, off) => ({ toy: [[curve([[0, 0, 0], [0.18, h * 0.5, 0], [0.45, h, 0]], (f) => 0.16 - f * 0.07), '#a06a3c'], ...[0, 0.9, 1.8, 2.7, 3.6, 4.5, 5.4].map((a) => [curve([[0.45, h, 0], [0.45 + cos(a) * 0.65, h + 0.38, sin(a) * 0.6], [0.45 + cos(a) * 1.3, h - 0.28, sin(a) * 1.1]], (f) => 0.13 * sin(0.35 + f * 2.7)), a % 1.8 ? '#3f9a4c' : '#57b45c']), ...[0, 2, 4].map((a) => [ball, '#8a4a24', [0.45 + cos(a) * 0.17, h - 0.12, sin(a) * 0.17], 0.13])], at: [x, 0, z], move: sway(0.055, 1.2, off) });
    const stone = '#e3b468', cat = [[box, '#d9a55a', [0, 0.22, 0], [1.6, 0.44, 1.3]], [ball, '#3a3450', [0, 0.98, -0.12], [0.46, 0.72, 0.42]], [curve([[0, 0.9, 0.05], [0, 1.4, 0.1], [0, 1.9, 0.06]], (f) => 0.36 - f * 0.12), '#3a3450'], [ball, '#3a3450', [0, 2.1, 0.1], [0.36, 0.33, 0.33]], ...[-1, 1].flatMap((s) => [[cone, '#3a3450', [s * 0.21, 2.5, 0.05], [0.14, 0.42, 0.09], [0, 0, -s * 0.16]], [curve([[s * 0.17, 1.05, 0.2], [s * 0.18, 0.7, 0.34], [s * 0.17, 0.44, 0.36]], 0.1), '#3a3450'], [ball, '#3a3450', [s * 0.17, 0.5, 0.45], [0.12, 0.09, 0.17]]]), [ball, '#3a3450', [0, 2, 0.4], [0.13, 0.1, 0.1]]], trim = [[torus(0.28, 0.06), '#ffca45', [0, 1.72, 0.08], 1, [PI / 2 - 0.1, 0, 0]], [torus(0.33, 0.05), '#ffca45', [0, 1.58, 0.09], 1, [PI / 2 - 0.1, 0, 0]], [torus(0.1, 0.022, 20), '#ffca45', [0.21, 2.35, 0.16]]];
    const glyphs = (w, y0, n, z) => Array.from({ length: n }, (_, i) => [[torus(0.1, 0.03, 20), [0, 0], 1], [box, [0, 0], [0.25, 0.05, 0.04]], [box, [0.05, 0], [0.05, 0.2, 0.04]], [ball, [0, 0], [0.12, 0.06, 0.03]]].slice(i % 4, i % 4 + 1).map(([g, [x, y], s]) => [g, '#5ff0ff', [x + w, y + y0 + i * 0.36, z], s])).flat();
    const snake = Array.from({ length: 7 }, (_, i) => i).reduceRight((kid, i) => ({ toy: [[ball, i % 2 ? '#3fae5a' : '#2f8a4a', [0, 0.16, 0], [0.17 - i * 0.004, 0.24, 0.17 - i * 0.004]], ...(i > 3 && i < 6 ? [[ball, '#e8d06a', [0, 0.18, 0.06], [0.3, 0.24, 0.1]]] : []), ...(i === 6 ? [[ball, '#3fae5a', [0, 0.36, 0.1], [0.2, 0.15, 0.27]], [ball, '#ffe14a', [-0.11, 0.44, 0.25], 0.05], [ball, '#ffe14a', [0.11, 0.44, 0.25], 0.05], [box, '#ff3f4f', [0, 0.32, 0.43], [0.03, 0.02, 0.2]]] : [])], at: [0, i ? 0.3 : 0, 0], kids: kid ? [kid] : [], move: (o, t) => { o.rotation.z = sin(t * 1.9 - i * 0.65) * 0.24; o.rotation.x = cos(t * 1.3 - i * 0.5) * 0.09; } }), null);
    const pot = (s) => [[new THREE.LatheGeometry([[0, 0], [0.42, 0.02], [0.66, 0.4], [0.6, 0.78], [0.36, 1], [0.46, 1.14], [0.38, 1.14], [0.28, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 28), '#c8703a', [0, 0, 0], s], [torus(0.655, 0.045), '#22a8b8', [0, 0.45 * s, 0], s, [PI / 2, 0, 0]], [torus(0.62, 0.035), '#ffca45', [0, 0.66 * s, 0], s, [PI / 2, 0, 0]]];
    return [
      { toy: [...base, [new THREE.CylinderGeometry(0.34, 0.56, 3, 4), stone, [0, 1.6, 0], 1, [0, PI / 4, 0]], [box, '#d9a55a', [0, 0.14, 0], [1.3, 0.28, 1.3]]], metal: [[new THREE.ConeGeometry(0.34, 0.5, 4), '#ffd24f', [0, 3.34, 0], 1, [0, PI / 4, 0]]], shine: glyphs(0, 0.65, 6, 0.36), kids: [palm(-1.25, 0.1, 1.7, 0), { neon: [[ball, '#ffe07a', [0, 0, 0], 0.16]], ray: [[torus(0.42, 0.05), '#6a5018', [0, 0, 0]]], at: [0, 3.95, 0], move: (o, t) => { o.scale.setScalar(1 + sin(t * 2.4) * 0.22); o.position.y = 3.95 + sin(t * 1.2) * 0.1; } }] },
      { toy: [...base, ...cat], metal: trim, kids: [{ neon: [-1, 1].map((s) => [ball, '#8dff6a', [s * 0.14, 2.14, 0.4], [0.085, 0.065, 0.05]]), toy: [], move: (o, t) => { const b = t * 0.35 % 1 > 0.965; o.scale.y = b ? 0.08 : 1; o.position.y = b ? 1.97 : 0; o.position.x = sin(t * 0.7) * 0.025; } }, { toy: [[curve([[0.35, 0.5, -0.4], [0.95, 0.42, -0.2], [1, 0.5, 0.35], [0.7, 0.55, 0.6]], 0.085), '#3a3450']] }, palm(1.55, -0.2, 1.3, 3)] },
      { toy: [...base, ...pot(1.15), [box, '#3f6fd0', [-1.2, 0.12, 0.3], [0.8, 0.08, 0.6], [0, 0.3, 0]]], kids: [{ at: [0, 1.1, 0], kids: [snake], move: (o, t) => { o.position.y = 0.75 + Math.min(0.35, sin(t * 0.6) * 0.8); } }, { toy: pot(0.55), at: [1.3, 0, 0.25] }] },
      { toy: [...base, [ball, '#3f9a4c', [0, -0.02, 0.35], [1.35, 0.17, 0.72]]], shine: [[ball, '#2fc6d8', [0, 0.08, 0.4], [1.1, 0.12, 0.54]]], kids: [palm(-1.05, -0.2, 2.1, 1), palm(0.75, -0.5, 1.6, 4), { neon: [[torus(0.5, 0.025, 40), '#7ff0ff', [0, 0, 0], 1, [PI / 2, 0, 0]]], at: [0, 0.21, 0.42], move: (o, t) => { const u = t * 0.5 % 1; o.scale.set(0.2 + u * 1.5, 1, 0.12 + u * 0.75); o.visible = u < 0.85; } }] },
    ];
  },
  ...MORE,
};
