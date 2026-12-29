// Turns the course data from logic.js into wooden platforms, traps, crates, forks and cheese.
import * as THREE from 'three';
import { badge } from './powers.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as tex from './textures.js';
import { FORK_LEN, SWING_LEN, RAMP_LEN, RAMP_UP, R, PAW, clamp, rampY, flyPoint, pawPoint } from './logic.js';
import { Lands, LANDS } from './lands.js';
import { Wonders } from './wonders.js';
import { ball, build, rock, shard, tube } from './parts.js';
import { COATS, GRAB } from './kingdom.js';
import { wedgeGeometry } from './character.js';

const DEPTH = 3.3;

export function makeMaterials() {
  const wood = tex.wood(), marble = tex.cheese(), S = THREE.MeshStandardMaterial, P = THREE.MeshPhysicalMaterial;
  marble.repeat.set(0.6, 0.6);
  const woodMat = (color) => {
    const m = new P({ color, map: wood.map, bumpMap: wood.bump, bumpScale: 1.6, roughness: 0.72, clearcoatRoughness: 0.12 });
    // Each plank samples its own strip of the painted grain.
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_INSTANCING
          vec2 plankShift = vec2(fract(instanceMatrix[3].x * .377 + modelMatrix[3].x * .13), fract(instanceMatrix[3].x * .713));
          vMapUv = vMapUv * vec2(.3, .8) + plankShift; vBumpMapUv = vBumpMapUv * vec2(.3, .8) + plankShift;
        #endif`);
    };
    return m;
  };
  const fur = (color, sheen) => new P({ color, roughness: 0.92, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen) });
  const m = {
    plank: woodMat('#fff0d8'), beam: woodMat('#b97b48'), crate: woodMat('#f0b271'), crateFrame: woodMat('#a5653a'), trapWood: woodMat('#f0594a'), trapPad: new P({ color: '#fff1d2', roughness: 0.5, clearcoat: 0.4 }),
    nail: new S({ color: '#6d5747', roughness: 0.45, metalness: 0.7 }),
    stilt: new S({ color: '#a06a40', map: wood.map, roughness: 0.9, alphaMap: tex.fadeDown(), transparent: true, depthWrite: false }),
    rope: new S({ color: '#d8b98a', roughness: 1 }),
    metal: new S({ color: '#dfe6ee', roughness: 0.2, metalness: 0.95 }),
    trapMetal: new S({ color: '#e8b46a', roughness: 0.28, metalness: 0.9 }),
    red: new P({ color: '#e2483d', roughness: 0.4, clearcoat: 0.6 }),
    cheese: new P({ color: '#ffc021', map: marble, roughness: 0.36, clearcoat: 0.85, clearcoatRoughness: 0.18, emissive: '#ff9500', emissiveIntensity: 0.05 }),
    rind: new P({ color: '#ffa81c', roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.15, emissive: '#ff8a00', emissiveIntensity: 0.05 }),
    cheeseCore: new S({ color: '#b9620a', roughness: 0.6 }),
    pickup: new P({ color: '#ffc328', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, emissive: '#ffa400', emissiveIntensity: 0.28 }),
    fur: fur('#b8adb0', '#fff2ea'), cream: fur('#fff0df', '#ffffff'), pink: new S({ color: '#ffa9b4', roughness: 0.6 }),
    coat: new P({ color: '#ffffff', vertexColors: true, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.45, sheenColor: new THREE.Color('#fff4ec') }),
    earPink: new S({ color: '#ff9fb0', roughness: 0.75 }), nose: new P({ color: '#ff6f8b', roughness: 0.2, clearcoat: 1 }),
    eye: new P({ color: '#160f14', roughness: 0.06, clearcoat: 1 }), shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    blush: new S({ color: '#ff9fa6', roughness: 1, transparent: true, opacity: 0.75 }), line: new S({ color: '#4a3036', roughness: 0.8 }),
    whisker: new S({ color: '#fffaf2', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.2 }), scarf: new S({ color: '#e5473f', roughness: 0.85 }),
    puff: new S({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.12 }),
    label: new S({ color: '#fff3d6', roughness: 0.6 }),
    lamp: new S({ color: '#ffe2a0', emissive: '#ffae42', emissiveIntensity: 0.3, roughness: 0.4 }),
  };
  m.flags = ['#ef6a5b', '#ffd15c', '#5fb8b0', '#f6a6b2'].map((c) => new S({ color: c, roughness: 0.9, side: THREE.DoubleSide }));
  m.lands = new Lands(m);
  const dry = new Map([m.plank, m.beam, m.crate, m.crateFrame, m.trapWood, ...m.lands.woods].map((w) => [w, w.color.clone()]));
  // Rain darkens the wood and gives it a glossy film of water.
  m.setWeather = (wet, night) => {
    for (const [w, c] of dry) { w.color.copy(c).multiplyScalar(1 - 0.42 * wet); w.roughness = 0.72 - 0.44 * wet; w.clearcoat = wet; w.envMapIntensity = 1 + wet * 0.9; w.bumpScale = 1.6 - wet * 0.8; }
    m.lamp.emissiveIntensity = 0.3 + night * 3.4;
    m.pickup.emissiveIntensity = 0.28 + night * 0.3; m.cheese.emissiveIntensity = m.rind.emissiveIntensity = 0.05 + night * 0.12;
  };
  return m;
}

export class World {
  constructor(scene, mats) {
    this.scene = scene; this.flat = new THREE.Group(); this.hill = new THREE.Group(); scene.add(this.flat, this.hill); this.m = mats; this.views = new Map(); this.level = null;
    this.g = {
      plank: new RoundedBoxGeometry(1, 0.3, DEPTH, 3, 0.07), nail: new THREE.SphereGeometry(0.035, 8, 6), wedge: wedgeGeometry(),
      stilt: new THREE.CylinderGeometry(0.15, 0.15, 13, 10, 1, true), post: new RoundedBoxGeometry(0.17, 1.25, 0.17, 2, 0.05),
      ball: new THREE.SphereGeometry(1, 20, 14), box: new RoundedBoxGeometry(1, 1, 1, 3, 0.06), flag: new THREE.BufferGeometry(),
    };
    this.g.flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.15, 0, 0, 0.15, 0, 0, 0, -0.32, 0], 3)); this.g.flag.computeVertexNormals();
    this.shared = new Set(Object.values(this.g)); this.badges = {}; this.hide = 0; this.ride = null; this.lands = mats.lands; this.aim = new THREE.Color(); this.wonders = new Wonders(scene, mats.lands);
  }

  setLevel(level) { for (const [id, v] of this.views) this.drop(id, v); this.level = level; }
  drop(id, v) {
    v.obj.removeFromParent(); this.views.delete(id);
    v.obj.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.isSprite && !this.shared.has(o.geometry) && !o.geometry.userData.keep) o.geometry.dispose(); if (o.userData.own) o.material.dispose(); });
  }

  sync() {
    const L = this.level, alive = new Set();
    const need = (list, make) => { for (const o of list) { alive.add(o.id); if (!this.views.has(o.id)) { const v = { obj: make(o), data: o }; this.views.set(o.id, v); (o.hill ? this.hill : this.flat).add(v.obj); } } };
    need(L.solids, (s) => (s.type === 'crate' ? this.crate(s) : this.platform(s)));
    need(L.traps, (t) => this.trap(t)); need(L.forks, (f) => this.fork(f)); need(L.cheeses, (c) => this.pickup(c)); need(L.powers, (p) => this.power(p)); need(L.gates, (g) => this.gate(g)); need(L.lines, (l) => this.line(l)); need(L.caves, (c) => this.cave(c));
    for (const [id, v] of this.views) if (!alive.has(id)) this.drop(id, v);
  }

  mesh(geo, mat, p, s, cast = true) {
    const o = new THREE.Mesh(geo, mat); o.position.set(...p); if (s) o.scale.set(...s); o.castShadow = cast; o.receiveShadow = true; return o;
  }

  // The finish line: a banner between two posts, and a chequered strip across the boards.
  line(l) {
    const g = new THREE.Group(), c = document.createElement('canvas'), W = c.width = 1024, H = c.height = 256, x = c.getContext('2d'), n = 32, q = W / n;
    x.fillStyle = '#fff8ea'; x.fillRect(0, 0, W, H); x.fillStyle = '#33201a'; for (let i = 0; i < n; i++) for (const j of [0, 1, 6, 7]) if ((i + j) % 2) x.fillRect(i * q, j * q, q, q);
    x.font = '900 118px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e0453c'; x.fillText('FINISH', W / 2, H / 2 + 6, W * 0.8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }), post = this.lands.of[l.w].beam;
    const flag = this.mesh(new THREE.BoxGeometry(5, 1.25, 0.06), m, [0, 4.35, -1.5]); flag.userData.own = true; g.add(flag);
    for (const s of [-2.6, 2.6]) g.add(this.mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.3, 20), post, [s, 2.5, -1.5]), this.mesh(new THREE.SphereGeometry(0.24, 24, 18), this.m.scarf, [s, 5.25, -1.5]));
    const dark = new THREE.MeshStandardMaterial({ color: '#33201a', roughness: 0.8 }), light = new THREE.MeshStandardMaterial({ color: '#fff8ea', roughness: 0.8 });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const b = this.mesh(new THREE.BoxGeometry(0.42, 0.02, 0.4), (i + j) % 2 ? dark : light, [(i - 0.5) * 0.42, 0.012, (j - 3) * 0.4], null, false); b.userData.own = true; g.add(b); }
    g.position.set(l.x, l.top, 0); return g;
  }

  platform(s) {
    const g = new THREE.Group(), len = s.x1 - s.x0, n = Math.max(3, Math.round(len / 0.78)), w = len / n, m = this.m, L = this.lands.of[s.w];
    const mat4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    const planks = new THREE.InstancedMesh(this.g.plank, L.plank, n), nails = new THREE.InstancedMesh(this.g.nail, m.nail, n * 2);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * w, r = Math.random(), z = (Math.random() - 0.5) * 0.16;
      e.set(0, (Math.random() - 0.5) * 0.02 + (r > 0.5 ? Math.PI : 0), (Math.random() - 0.5) * 0.014);
      mat4.compose(new THREE.Vector3(x, -0.16 + Math.random() * 0.012, z), q.setFromEuler(e), new THREE.Vector3(w - 0.035, 1, 1));
      planks.setMatrixAt(i, mat4);
      planks.setColorAt(i, col.setHSL(0.09 + r * 0.03, 0.15 + Math.random() * 0.25, 0.78 + Math.random() * 0.17));
      for (const [k, nz] of [[0, 1.2], [1, -1.2]]) nails.setMatrixAt(i * 2 + k, mat4.makeTranslation(x, -0.008, nz));
    }
    planks.castShadow = planks.receiveShadow = true; g.add(planks, nails); g.userData.boards = { planks, nails, n, w, flat: planks.instanceMatrix.array.slice(), pins: nails.instanceMatrix.array.slice() };
    for (const z of [1.2, -1.2]) g.add(this.mesh(new RoundedBoxGeometry(len - 0.4, 0.34, 0.32, 2, 0.08), L.beam, [len / 2, -0.47, z]));
    this.lands.dress(g, len, s.w, s.type === 'mover');

    if (s.type === 'mover') {
      // Moving platforms ride on a fluffy cloud.
      const k = 7; for (let i = 0; i < k; i++) {
        const f = i / (k - 1), r = 0.52 + Math.sin(f * Math.PI) * 0.42 + Math.random() * 0.12;
        g.add(this.mesh(this.g.ball, m.puff, [0.35 + f * (len - 0.7), -0.98 - Math.sin(f * 3.14) * 0.18, (i % 2 - 0.5) * 0.9], [r, r * 0.72, r], false));
        g.add(this.mesh(this.g.ball, m.puff, [0.6 + f * (len - 1.2), -0.92, 1.05], [r * 0.62, r * 0.5, r * 0.6], false));
      }
      for (const x of [0.18, len - 0.18]) g.add(this.mesh(this.g.ball, m.lamp, [x, -0.3, 1.72], [0.1, 0.1, 0.1], false));
    } else {
      const gap = Math.max(1, Math.round(len / 7));
      if (L.stilt) for (let i = 0; i <= gap; i++) for (const z of [1.2, -1.2]) { const p = this.mesh(this.g.stilt, L.stilt, [0.8 + (len - 1.6) * i / gap, -7, z], null, false); p.receiveShadow = false; g.add(p); }
      this.railing(g, len, L);
    }
    g.position.set(s.x0, s.top, 0);
    return g;
  }

  // Posts, rope and little flags along the back edge. Only decoration: nothing here can be hit.
  railing(g, len, m) {
    const z = -1.45, count = Math.max(2, Math.round(len / 4.2) + 1), xs = [];
    for (let i = 0; i < count; i++) xs.push(0.35 + (len - 0.7) * i / (count - 1));
    const lampAt = Math.floor(Math.random() * 2);
    xs.forEach((x, i) => {
      g.add(this.mesh(this.g.post, m.post, [x, 0.5, z]));
      const lamp = i % 2 === lampAt;
      g.add(this.mesh(this.g.ball, lamp ? m.lamp : m.post, [x, lamp ? 1.26 : 1.15, z], lamp ? [0.17, 0.19, 0.17] : [0.12, 0.1, 0.12], !lamp));
      if (!i) return;
      const a = xs[i - 1], b = x, sag = 0.34, pts = [];
      for (let k = 0; k <= 12; k++) { const f = k / 12; pts.push(new THREE.Vector3(a + (b - a) * f, 1.0 - sag * 4 * f * (1 - f), z)); }
      g.add(this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.026, 5), m.rope, [0, 0, 0]));
      for (let k = 1; k < 6; k++) {
        const f = k / 6, fl = this.mesh(m.bulbs ? this.g.ball : this.g.flag, m.flags[(k + i) % 4], [a + (b - a) * f, (m.bulbs ? 0.93 : 0.99) - sag * 4 * f * (1 - f), z + 0.03], m.bulbs ? [0.075, 0.095, 0.075] : null, !m.bulbs);
        if (!m.bulbs) fl.userData.flag = k + i * 2; g.add(fl);
      }
    });
  }

  crate(s) {
    const g = new THREE.Group(), k = s.size, m = this.m, b = 0.17;
    g.add(this.mesh(this.g.box, m.crate, [0, k / 2, 0], [k - 0.08, k - 0.08, k - 0.08]));
    for (const a of [-1, 1]) for (const c of [-1, 1]) {
      const o = k / 2 - b / 2;
      g.add(this.mesh(this.g.box, m.crateFrame, [a * o, k / 2, c * o], [b, k, b]), this.mesh(this.g.box, m.crateFrame, [0, k / 2 + a * o, c * o], [k, b, b]), this.mesh(this.g.box, m.crateFrame, [c * o, k / 2 + a * o, 0], [b, b, k]));
    }
    const x = this.mesh(this.g.box, m.crateFrame, [0, k / 2, k / 2 - 0.05], [k * 1.18, b * 0.85, 0.09]); x.rotation.z = Math.PI / 4; g.add(x);
    g.position.set((s.x0 + s.x1) / 2, s.bottom, 0);
    return g;
  }

  trap(t) {
    const g = new THREE.Group(), m = this.m;
    g.add(this.mesh(this.g.box, m.trapWood, [0, 0.08, 0], [t.w, 0.16, 1.5]));
    const spring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 12), m.metal);
    for (let i = 0; i < 9; i++) { const c = spring.clone(); c.position.set(0, 0.22, -0.44 + i * 0.11); c.scale.setScalar(1.35); g.add(c); }
    const arm = new THREE.Group(); arm.position.set(0, 0.22, 0);
    const bar = (p, s) => arm.add(this.mesh(this.g.box, m.trapMetal, p, s));
    bar([0.3, 0, 0.6], [0.62, 0.085, 0.085]); bar([0.3, 0, -0.6], [0.62, 0.085, 0.085]); bar([0.6, 0, 0], [0.085, 0.085, 1.28]);
    g.add(arm); g.userData.arm = arm;
    g.add(this.mesh(this.g.box, m.trapPad, [-0.33, 0.18, 0], [0.42, 0.06, 0.62]));
    const bait = this.mesh(this.g.wedge, m.pickup, [-0.33, 0.33, 0.05], [0.85, 0.85, 0.85]); bait.rotation.set(-0.9, 0.3, 0); g.add(bait);
    g.position.set(t.x, t.top, 0);
    return g;
  }

  fork(f) {
    const g = new THREE.Group(), m = this.m, L = FORK_LEN;
    // Silver fork: tines down, long red handle up to the rope it swings on.
    const tine = new THREE.CapsuleGeometry(0.058, 1.0, 6, 12);
    for (let i = 0; i < 4; i++) g.add(this.mesh(tine, m.metal, [-0.33 + i * 0.22, -L + 0.56, 0]));
    const pts = [[0.05, 0], [0.07, 0.5], [0.09, 1]].map(([r, y]) => new THREE.Vector2(r, y));
    g.add(this.mesh(this.g.box, m.metal, [0, -L + 1.3, 0], [0.8, 0.42, 0.15]));
    g.add(this.mesh(this.g.ball, m.metal, [0, -L + 1.48, 0], [0.4, 0.32, 0.09]));
    g.add(this.mesh(new THREE.LatheGeometry(pts, 16), m.metal, [0, -L + 1.65, 0]));
    g.add(this.mesh(new THREE.CapsuleGeometry(0.17, 1.6, 8, 18), m.red, [0, -L + 3.55, 0], [1, 1, 0.7]));
    for (const y of [2.62, 4.45]) g.add(this.mesh(this.g.ball, m.metal, [0, -L + y, 0], [0.2, 0.09, 0.16]));
    g.add(this.mesh(new THREE.CylinderGeometry(0.03, 0.03, L - 4.4, 6), m.rope, [0, -(L - 4.4) / 2, 0]));
    const beam = new THREE.Group(); beam.add(this.mesh(this.g.box, m.beam, [0, 0.12, 0], [1.6, 0.3, 0.3]));
    for (let i = 0; i < 5; i++) { const r = 0.45 + Math.sin(i / 4 * 3.14) * 0.35; beam.add(this.mesh(this.g.ball, m.puff, [-1 + i * 0.5, 0.45, (i % 2) * 0.4 - 0.2], [r, r * 0.7, r], false)); }
    const o = new THREE.Group(); o.add(g, beam); o.userData.swing = g; o.position.set(f.px, f.py, 0);
    return o;
  }

  pickup(c) {
    const o = this.mesh(this.g.wedge, this.m.pickup, [c.x, c.y, c.z ?? 0], [1.12, 1.12, 1.12]); o.userData.phase = c.x; return o;
  }

  // The way out of a mountain: a rocky hill with a hole, which the mouse rolls out of.
  cave(c) {
    const a = c.w === 0 ? ['#9a8a78', '#b5a48e', '#7f7062'] : ['#6f6690', '#877eaa', '#584f78'], rocks = [[-4.6, 1.2, 1.6, 2.5], [-2.6, 1.5, 1.9, 2.3], [-1, 1, 2.1, 1.35], [-3.6, 3.6, 0.9, 2.4], [-1.7, 3.7, 1, 1.75], [-4.8, 2, -1.8, 2.9], [-2.4, 2.6, -2.2, 2.6], [-0.9, 1.6, -2.1, 1.9], [-2.9, 5, -0.6, 2.1], [-1.2, 4.6, -0.7, 1.5], [-5.6, 0.4, 0.3, 2.6]];
    const g = build({ toy: [...rocks.map(([x, y, z, s], i) => [rock, a[i % 3], [x, y, z], [s, s * 0.95, s * 0.85], [i, i * 2, 0]]), [ball, '#120c1e', [-1.1, 1.35, 0], [0.7, 2.1, 1.4]]], shine: [...shard('#7fe6ff', [0.1, 0, 1.9], [0.35, 0.95, 0.35], [0.1, 0, -0.35]), ...shard('#c08aff', [-0.4, 0, 2.7], [0.3, 0.7, 0.3], [0.3, 0, 0.2]), ...shard('#ffd98a', [0.15, 0, -2.1], [0.4, 1.3, 0.4], [0, 0, -0.25])] }, this.lands);
    g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); g.position.set(c.x + 0.6, 0, 0); return g;
  }

  // The bait: a huge golden cheese on a plate, a sign that is a little too friendly, and somebody watching from the clouds.
  bait(d, g) {
    const m = this.m, u = g.userData, x = d.x0 - PAW.plate, own = (o) => { o.userData.own = true; return o; };
    const plate = build({ toy: [[tube, '#ffffff', [0, 0.05, 0], [1.15, 0.1, 1.15]], [tube, '#6fc3f0', [0, 0.085, 0], [0.98, 0.06, 0.98]], [tube, '#ffffff', [0, 0.1, 0], [0.82, 0.06, 0.82]]] }, this.lands); plate.position.set(x + 0.2, d.top, 0); g.add(plate);
    const cheese = u.lure = new THREE.Group(), w = this.mesh(this.g.wedge, m.pickup, [0, 0, 0], [2.5, 2.5, 3.4]); w.rotation.set(0, 0.5, 0); cheese.add(w); cheese.position.set(x + 0.2, d.top + 0.85, 0); g.add(cheese);
    const c = document.createElement('canvas'), W = c.width = 768, H = c.height = 320, q = c.getContext('2d'); q.lineJoin = 'round'; q.beginPath(); q.moveTo(24, 40); q.lineTo(590, 40); q.lineTo(744, 160); q.lineTo(590, 280); q.lineTo(24, 280); q.closePath(); q.fillStyle = '#ffe9b8'; q.fill(); q.strokeStyle = '#9a5a2c'; q.lineWidth = 22; q.stroke();
    q.font = '900 116px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#d13b34'; q.fillText('FREE', 330, 108, 480); q.fillText('CHEESE', 330, 218, 500); q.fillStyle = '#9a5a2c'; q.font = '900 60px sans-serif';
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const board = own(new THREE.Mesh(new THREE.PlaneGeometry(3, 1.25), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.8, side: THREE.DoubleSide }))); board.position.set(d.x0 - 5.6, d.top + 2.35, -1.25); board.rotation.z = -0.06; g.add(board, this.mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 14), m.beam, [d.x0 - 5.9, d.top + 1.2, -1.34]));
    const eyes = u.eyes = new THREE.Group(), pupils = u.pupils = []; for (const s of [-1, 1]) { const e = own(new THREE.Mesh(this.g.ball, new THREE.MeshBasicMaterial({ color: new THREE.Color('#8dff4a').multiplyScalar(1.5), fog: false }))), p = own(new THREE.Mesh(this.g.ball, new THREE.MeshBasicMaterial({ color: '#0c0616', fog: false }))); e.scale.set(1.5, 0.95, 0.4); e.rotation.z = s * 0.28; p.scale.set(0.3, 0.86, 0.3); e.position.x = p.position.x = s * 2.1; p.position.z = 0.35; p.userData.x = s * 2.1; pupils.push(p); eyes.add(e, p); }
    const dark = own(new THREE.Mesh(new THREE.PlaneGeometry(19, 12), new THREE.MeshBasicMaterial({ map: this.murk ??= (() => { const k = document.createElement('canvas'); k.width = k.height = 256; const h = k.getContext('2d'); for (const [a, b, r] of [[128, 130, 100], [70, 150, 62], [186, 150, 62], [90, 92, 52], [166, 92, 52]]) { const e = h.createRadialGradient(a, b, 0, a, b, r); e.addColorStop(0, 'rgba(24,12,52,.85)'); e.addColorStop(0.55, 'rgba(24,12,52,.6)'); e.addColorStop(1, 'rgba(24,12,52,0)'); h.fillStyle = e; h.fillRect(0, 0, 256, 256); } const z = new THREE.CanvasTexture(k); z.colorSpace = THREE.SRGBColorSpace; return z; })(), transparent: true, depthWrite: false, fog: false }))); dark.position.z = -0.8; eyes.add(dark); eyes.position.set(d.x0 + 4.2, d.top + 5.6, -9); g.add(eyes);
    const paw = u.paw = build(this.grab ??= GRAB(COATS.blue), this.lands); paw.traverse((o) => { o.castShadow = true; }); paw.visible = false; g.add(paw);
  }

  // A milestone: a ramp or a swing, and the portal it throws the mouse through.
  gate(d) {
    const g = new THREE.Group(), m = this.m, L = this.lands.of[d.w], next = LANDS[d.to], glow = new THREE.Color(next.glow);
    const own = (o) => { o.userData.own = true; return o; }, bright = (k) => new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(k), fog: false });
    if (d.kind === 'bait') this.bait(d, g);
    else if (d.kind === 'ramp') {
      const side = new THREE.Shape(); side.moveTo(0, -0.62); side.lineTo(RAMP_LEN, -0.62); for (let i = 24; i >= 0; i--) side.lineTo(RAMP_LEN * i / 24, RAMP_UP * (i / 24) ** 2 - 0.12);
      const body = this.mesh(new THREE.ExtrudeGeometry(side, { depth: 2.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), L.body, [d.x0, d.top, -1.25]); g.add(body);
      let arc = 0; const pts = Array.from({ length: 91 }, (_, i) => { const x = RAMP_LEN * i / 90, y = RAMP_UP * (i / 90) ** 2; if (i) arc += Math.hypot(RAMP_LEN / 90, y - RAMP_UP * ((i - 1) / 90) ** 2); return [x, y, Math.atan(2 * RAMP_UP / RAMP_LEN * i / 90), arc]; });
      const n = Math.round(arc / 0.5), planks = new THREE.InstancedMesh(this.g.plank, L.plank, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i < n; i++) { const p = pts.find((k) => k[3] >= arc * (i + 0.5) / n); M.compose(new THREE.Vector3(p[0] + Math.sin(p[2]) * 0.08, p[1] - Math.cos(p[2]) * 0.08, 0), Q.setFromAxisAngle(Z, p[2]), new THREE.Vector3(arc / n - 0.03, 0.5, 1)); planks.setMatrixAt(i, M); planks.setColorAt(i, new THREE.Color().setScalar(i % 2 ? 1 : 0.8)); }
      planks.castShadow = planks.receiveShadow = true; const deck = new THREE.Group(); deck.position.set(d.x0, d.top, 0); deck.add(planks); g.add(deck);
      const arrow = new THREE.Shape([[-0.42, -0.42], [0, -0.42], [0.42, 0], [0, 0.42], [-0.42, 0.42], [0, 0]].map((p) => new THREE.Vector2(...p))), geo = new THREE.ShapeGeometry(arrow); g.userData.arrows = [];
      for (let i = 0; i < 4; i++) { const x = 3.9 + i * 1.35, y = RAMP_UP * (x / RAMP_LEN) ** 2, a = new THREE.Mesh(geo, bright(1)); a.position.set(d.x0 + x + 0.15, d.top + y - 0.85 - i * 0.1, 1.33); a.rotation.z = Math.atan(2 * RAMP_UP / RAMP_LEN * x / RAMP_LEN); a.scale.setScalar(0.72 + i * 0.13); g.add(own(a)); g.userData.arrows.push(a.material); }
      if (L.stilt) for (const x of [1, 4.5, 8]) for (const z of [0.9, -0.9]) { const s = this.mesh(this.g.stilt, L.stilt, [d.x0 + x, d.top - 6.9, z], null, false); s.receiveShadow = false; g.add(s); }
    } else {
      // A swing hanging from a golden star.
      const swing = new THREE.Group(), pts = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.52 : 1.1; return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); });
      const star = this.mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.24, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.14, bevelSegments: 6 }), m.lamp, [d.hx, d.py, -0.95], null, false), low = SWING_LEN + R;
      for (const z of [0.66, -0.66]) { const r = this.mesh(new THREE.CylinderGeometry(0.045, 0.045, low, 10), m.rope, [0, -low / 2, z]); swing.add(r); for (let i = 1; i < 8; i++) swing.add(own(new THREE.Mesh(this.g.ball, bright(1.1)))); swing.children.slice(-7).forEach((b, i) => { b.position.set(0, -low * (i + 1) / 8, z); b.scale.setScalar(0.085); }); }
      swing.add(this.mesh(this.g.box, m.red, [0, -low - 0.09, 0], [2.1, 0.18, 1.7]), this.mesh(this.g.box, m.lamp, [0, -low - 0.09, 0.86], [2.0, 0.08, 0.06], false), this.mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.7, 16).rotateX(Math.PI / 2), m.metal, [0, 0, 0]));
      swing.position.set(d.hx, d.py, 0); g.add(star, swing); g.userData.swinging = swing; g.userData.star = star;
    }
    const [px, py] = flyPoint(d, 0.5), q = this.portal(next.glow); q.root.position.set(px, py, 0); q.root.rotation.y = 0.95; g.add(q.root); if (d.kind === 'bait') q.root.visible = false;
    g.userData.portal = q.root; g.userData.swirl = q.swirl; g.userData.gate = d; g.userData.glow = q.glow; return g;
  }
  // A glowing ring with a swirl of light in it.
  portal(color) {
    const glow = new THREE.Color(color), portal = new THREE.Group(), own = (o) => { o.userData.own = true; return o; }, bright = (k) => new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(k), fog: false });
    portal.add(own(new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.2, 20, 90), bright(1.5))), own(new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.07, 12, 90), bright(1.1))));
    const swirl = own(new THREE.Mesh(new THREE.CircleGeometry(3.3, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, col: { value: glow } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy / 3.3; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float t; uniform vec3 col; varying vec2 v; void main(){ float r = length(v), a = atan(v.y, v.x), s = .5 + .5 * sin(a * 3. + r * 9. - t * 4.), k = .5 + .5 * sin(a * 5. - r * 14. + t * 3.); vec3 c = mix(col * .55, vec3(1.25), pow(1. - r, 2.) * .8 + s * k * .35); gl_FragColor = vec4(c * (.8 + .5 * s), smoothstep(1., .8, r) * (.55 + .4 * s)); }' })));
    swirl.renderOrder = 38; portal.add(swirl); portal.children[0].userData.k = 1.5;
    return { root: portal, swirl, glow, set: (c) => { glow.set(c); portal.children[0].material.color.copy(glow).multiplyScalar(1.5); portal.children[1].material.color.copy(glow).multiplyScalar(1.1); } };
  }

  power(p) {
    const g = new THREE.Group(), m = this.badges[p.kind] ??= new THREE.SpriteMaterial({ map: Object.assign(new THREE.CanvasTexture(badge(p.kind)), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }), transparent: true, alphaTest: 0.02 });
    const s = new THREE.Sprite(m); s.scale.setScalar(1.55); g.add(s); g.userData.power = s;
    g.position.set(p.x, p.y, 0.1); return g;
  }

  // hide: 0 to 1, how far the cheese has vanished.
  // Landing sends a wave through the planks, away from the cheese. k: how hard it came down.
  thump(ground, x, k) { const v = this.views.get(ground?.id); if (!v?.obj.userData.boards) return; (v.waves ??= []).push({ x: x - ground.x0, t: 0, k: k * 0.34 }); if (v.waves.length > 3) v.waves.shift(); }
  swell(v, x) { let y = 0; for (const w of v.waves) { const d = Math.abs(x - w.x), a = w.t * 15 - d; if (a > 0) y -= w.k * Math.min(1, a * 0.9) * Math.exp(-a * 0.32 - d * 0.13) * Math.cos(a * 0.95); } return y; }
  // How much the boards have moved under the mouse.
  sag(ground, x) { const v = this.views.get(ground?.id); return v?.waves?.length ? this.swell(v, x - ground.x0) : 0; }
  ripple(v, dt) {
    const b = v.obj.userData.boards, P = b.planks.instanceMatrix, N = b.nails.instanceMatrix; for (const w of v.waves) w.t += dt; v.waves = v.waves.filter((w) => w.t < 1.5);
    for (let i = 0; i < b.n; i++) { const x = (i + 0.5) * b.w, y = this.swell(v, x), r = (this.swell(v, x + 0.3) - this.swell(v, x - 0.3)) / 0.6, k = i * 16; P.array[k + 13] = b.flat[k + 13] + y; P.array[k + 1] = b.flat[k + 1] + r * b.flat[k]; for (const j of [0, 1]) N.array[(i * 2 + j) * 16 + 13] = b.pins[(i * 2 + j) * 16 + 13] + y; } P.needsUpdate = N.needsUpdate = true;
  }

  update(dt, t, wind) {
    for (const v of this.views.values()) {
      const d = v.data, o = v.obj; if (v.waves?.length) this.ripple(v, dt);
      if (o.userData.gate) {
        const u = o.userData, r = this.ride?.gate === d ? this.ride : null; u.swirl.material.uniforms.t.value = t; u.portal.children[1].scale.setScalar(1 + Math.sin(t * 3) * 0.03);
        // On a swing the portal takes the colour of the world that is being looked at.
        if (d.kind === 'swing') { u.glow.lerp(this.aim.set(LANDS[d.look ?? d.to].glow), Math.min(1, dt * 9)); o.traverse((c) => { if (c.userData.own && c.material.isMeshBasicMaterial) c.material.color.copy(u.glow).multiplyScalar(c.userData.k ??= 1.1); }); }
        if (u.lure) {
          // The paw comes down, closes round the mouse and is gone, cheese and all.
          const on = r?.phase === 'paw', gone = r && !on, [mx, my] = pawPoint(d, on ? r.t : 0), down = on ? 1 - (1 - Math.min(1, r.t / PAW.reach)) ** 2 : 0, near = 1 - clamp((d.x0 - (this.focus ?? 0) - 3) / 16, 0, 1);
          u.paw.visible = on; u.paw.position.set(mx + (1 - down) * 4, my + (1 - down) * 12, 0); u.paw.rotation.set(0, 0, (r?.turn ?? 0) * 0.5 - (1 - down) * 0.2); const wide = 1 - Math.min(1, Math.max(0, (on ? r.t - PAW.reach : 0) / 0.14)); u.paw.children.slice(-2).forEach((q, i) => { q.position.x = (i ? 1 : -1) * wide * 0.7; }); u.lure.visible = !gone && !(on && r.t > PAW.hold); u.lure.rotation.y = Math.sin(t * 1.6) * 0.5; u.lure.position.y = d.top + 0.85 + Math.sin(t * 2.6) * 0.1; u.portal.visible = !!(gone || v.free); if (gone) v.free = 1;
          const lid = Math.sin(t * 0.9 + 1) > 0.97 ? 0.08 : 1; u.eyes.visible = near > 0.02 && !gone; u.eyes.scale.set(near, near, 1); u.eyes.children.forEach((q, i) => { if (i < 4) q.scale.y = (i % 2 ? 0.86 : 0.95) * lid; }); u.eyes.position.y = d.top + 5.6 + Math.sin(t * 0.8) * 0.25; for (const p of u.pupils) p.position.x = p.userData.x + clamp(((this.focus ?? 0) - d.x0) * 0.05, -0.75, 0.3);
        }
        u.arrows?.forEach((a, i) => { a.color.set(LANDS[d.to].glow).multiplyScalar(0.55 + 1.3 * Math.max(0, Math.sin(t * 7 - i * 1.1))); });
        if (u.swinging) { u.star.rotation.z = Math.sin(t * 1.2) * 0.12; if (r?.phase === 'swing') { v.free = 0; u.swinging.rotation.z = r.turn; } else { v.free = (v.free ?? 9) + dt; u.swinging.rotation.z = Math.sin(t * 1.6) * 0.05 + 0.84 * Math.exp(-v.free * 0.9) * Math.cos(v.free * 2.3); } }
        continue;
      }
      if (d.w > 4 && d.type !== 'crate' && d.x1 > this.wonders.x - 26 && d.x0 < this.wonders.x + 30) for (const c of [o, ...o.children]) if (c.userData.movers && (c === o || Math.abs(d.x0 + c.position.x - this.wonders.x) < 26)) for (const [q, f] of c.userData.movers) f(q, t + (c.userData.since ?? 0));
      if (d.type === 'plat' && d.w) for (const c of o.children) if (c.userData.bob !== undefined) c.position.y = c.userData.bob + Math.sin(t * 0.8 + c.position.x + d.x0) * 0.16;
      if (d.type === 'mover') { o.position.x = d.x0; o.position.y = d.top; }
      else if (o.userData.swing) o.userData.swing.rotation.z = d.angle;
      else if (o.userData.arm) { const a = o.userData.arm; a.rotation.z = d.snapped ? Math.min(Math.PI * 0.96, a.rotation.z + dt * 32) : 0.42 + Math.sin(t * 3 + d.x) * 0.05; }
      else if (o.userData.phase !== undefined) {
        o.position.x = d.x; if (d.hill) o.position.z = d.z ?? 0;
        if (d.taken) { // It jumps up, then dives into the mouse.
          v.gone = (v.gone || 0) + dt * 3.4; const g = Math.min(1, v.gone), m = this.eat ?? o.position; v.from ??= o.position.clone(); o.position.lerpVectors(v.from, m, g * g); o.position.y += Math.sin(g * Math.PI) * 1.1; o.rotation.y += dt * 16; o.scale.setScalar(Math.max(0.001, 1.12 * (1 + Math.sin(g * Math.PI) * 0.35) * (1 - g ** 3))); o.visible = g < 1; }
        else { o.rotation.set(0.35, Math.sin(t * 1.9 + d.x * 0.5) * 0.85, 0.25); o.position.y = d.y + Math.sin(t * 2.6 + d.x) * 0.08; o.scale.setScalar(Math.max(0.001, 1.12 * (1 - this.hide))); o.visible = this.hide < 0.98; }
      } else if (o.userData.power) {
        const s = o.userData.power, beat = 1 + Math.sin(t * 5 + d.x) * 0.05;
        if (d.taken) { v.gone = (v.gone || 0) + dt * 4; o.scale.setScalar(1 + v.gone * 0.9); o.visible = v.gone < 1; o.position.y += dt * 2; }
        else { o.position.y = d.y + Math.sin(t * 2.2 + d.x) * 0.12; s.scale.setScalar(1.55 * beat); s.material.rotation = Math.sin(t * 2.4) * 0.1; }
      } else if (d.type === 'plat') for (const c of o.children) if (c.userData.flag) c.rotation.x = Math.sin(t * (2.4 + wind * 0.12) + c.userData.flag * 0.9 + d.x0) * clamp(0.16 + wind * 0.018, 0, 0.6);
    }
  }
}
