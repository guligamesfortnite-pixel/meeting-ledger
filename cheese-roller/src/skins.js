// Everything the item shop sells: cheeses with smell trails, and knitted sweaters.
import * as THREE from 'three';
import { R } from './logic.js';

const rand = (a, b) => a + Math.random() * (b - a);
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, wrap) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/* ---------- Cheeses ----------
   trail.ribbons: scent bands floating behind the wheel. glow 1 = light, 0 = paint.
   trail.bits: little things that tumble out. cell = picture in the trail sheet (see trail.js). */
export const CHEESES = [
  { id: 'swiss', name: 'Swiss', price: 0, smell: 'Toasted hazelnuts and sweet milk.', crumb: [1, 0.62, 0.1],
    trail: { ribbons: [{ c: [1, 0.85, 0.45], w: 0.1, amp: 0.22, a: 0.45, glow: 0.5 }], bits: [{ cell: 'nut', rate: 5, size: 0.34, g: 5, up: 2.2 }, { cell: 'puff', rate: 9, size: 0.6, c: [1, 0.93, 0.74], a: 0.35, up: 0.5, grow: 1.4 }] } },
  { id: 'gouda', name: 'Gouda', price: 60, smell: 'Warm butter and caramel.', crumb: [0.95, 0.5, 0.1], rim: '#d3261f', rough: 0.22, face: gouda,
    trail: { ribbons: [{ c: [1, 0.55, 0.1], w: 0.17, amp: 0.3, a: 0.9, glow: 0.15 }, { c: [1, 0.8, 0.32], w: 0.09, amp: 0.36, a: 0.95, glow: 0.4 }], bits: [{ cell: 'candy', rate: 6, size: 0.42, g: 4.5, up: 2.4 }, { cell: 'star', rate: 8, size: 0.26, c: [1.4, 0.85, 0.25], glow: 1, up: 0.8 }] } },
  { id: 'camembert', name: 'Camembert', price: 100, smell: 'Fresh mushrooms on a forest walk.', crumb: [1, 0.95, 0.84], rim: '#cfc8b8', tint: '#e6dfd0', rough: 0.85, face: camembert,
    trail: { ribbons: [{ c: [0.93, 0.86, 0.72], w: 0.15, amp: 0.2, a: 0.6, glow: 0 }], bits: [{ cell: 'mushroom', rate: 6.5, size: 0.5, g: 4.5, up: 2.6 }, { cell: 'puff', rate: 14, size: 0.7, c: [0.96, 0.92, 0.84], a: 0.4, up: 0.4, grow: 1.6 }] } },
  { id: 'tzfatit', name: 'Tzfatit', price: 140, smell: 'Cool milk, za\u2019atar and mint.', crumb: [1, 1, 0.96], rim: '#cbc9bc', tint: '#dfdccf', rough: 0.75, face: tzfatit, weave: true,
    trail: { ribbons: [{ c: [0.42, 0.8, 0.36], w: 0.1, amp: 0.34, a: 0.8, glow: 0.1 }, { c: [1, 1, 0.97], w: 0.13, amp: 0.24, a: 0.75, glow: 0.1 }], bits: [{ cell: 'leaf', rate: 13, size: 0.42, g: 1.1, up: 1.3, spin: 5 }, { cell: 'drop', rate: 6, size: 0.24, g: 8, up: 2.2 }] } },
  { id: 'smoked', name: 'Smoked cheddar', price: 180, smell: 'A campfire on a cold night.', crumb: [1, 0.45, 0.1], rim: '#6b3115', rough: 0.45, face: smoked,
    trail: { ribbons: [{ c: [1, 0.36, 0.06], w: 0.07, amp: 0.2, a: 0.9, glow: 1 }], bits: [{ cell: 'puff', rate: 26, size: 0.85, c: [0.36, 0.33, 0.35], a: 0.5, up: 1.5, grow: 2.2, life: 1.3 }, { cell: 'dot', rate: 26, size: 0.17, c: [2.2, 0.8, 0.18], glow: 1, up: 2, wiggle: 3 }] } },
  { id: 'cranberry', name: 'Cranberry Wensleydale', price: 220, smell: 'Tart berries, cream and winter air.', crumb: [0.95, 0.3, 0.36], rim: '#a3122f', rough: 0.25, tint: '#e2dad2', face: cranberry,
    trail: { ribbons: [{ c: [0.95, 0.16, 0.3], w: 0.11, amp: 0.32, a: 0.85, glow: 0.2 }, { c: [1, 0.9, 0.93], w: 0.08, amp: 0.26, a: 0.85, glow: 0.3 }], bits: [{ cell: 'berry', rate: 6, size: 0.34, g: 6, up: 2.8 }, { cell: 'snow', rate: 15, size: 0.36, c: [1.1, 1.2, 1.4], glow: 0.5, up: 0.7, spin: 2, wiggle: 1.5 }] } },
  { id: 'blue', name: 'Blue cheese', price: 280, smell: 'Sharp, salty and a little bit wild.', crumb: [0.5, 0.72, 0.85], rim: '#8d9a9c', rough: 0.6, tint: '#dcd8cc', face: blue,
    trail: { ribbons: [{ c: [0.12, 0.5, 1.3], w: 0.14, amp: 0.42, a: 0.8, glow: 0.8 }, { c: [0.1, 1.2, 1.0], w: 0.08, amp: 0.5, a: 0.9, glow: 0.9 }, { c: [0.5, 0.36, 1.3], w: 0.06, amp: 0.34, a: 0.9, glow: 0.9 }], bits: [{ cell: 'star', rate: 24, size: 0.34, c: [0.5, 1.3, 1.9], glow: 1, up: 0.9, spin: 3 }, { cell: 'curl', rate: 4, size: 0.62, c: [0.24, 0.72, 1.1], a: 0.8, up: 1.2 }] } },
  { id: 'limburger', name: 'Limburger', price: 350, smell: 'Old gym socks. The flies love it.', crumb: [0.9, 0.55, 0.2], rim: '#c4631c', rough: 0.2, face: limburger,
    trail: { ribbons: [{ c: [0.52, 0.86, 0.1], w: 0.2, amp: 0.46, a: 0.6, glow: 0.2 }, { c: [0.78, 0.95, 0.2], w: 0.1, amp: 0.55, a: 0.75, glow: 0.3 }], bits: [{ cell: 'puff', rate: 20, size: 0.8, c: [0.55, 0.8, 0.14], a: 0.42, up: 1.1, grow: 1.9, life: 1.2 }, { cell: 'sock', rate: 3.2, size: 0.62, g: 5, up: 3 }, { cell: 'curl', rate: 5, size: 0.62, c: [0.38, 0.66, 0.08], a: 0.9, up: 1.6 }, { cell: 'fly', rate: 5, size: 0.24, up: 1, wiggle: 9 }] } },
];

function base(col) { const [c, g] = make(512, 512); g.fillStyle = col; g.fillRect(0, 0, 512, 512); return [c, g]; }
function ring(g, r0, r1, col) { const k = g.createRadialGradient(256, 256, r0, 256, 256, r1); k.addColorStop(0, col.replace(/[\d.]+\)$/, '0)')); k.addColorStop(1, col); g.fillStyle = k; g.fillRect(0, 0, 512, 512); }
function blots(g, n, r0, r1, cols) { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(rand(0, 512), rand(0, 512), rand(r0, r1), rand(r0, r1), rand(0, 3), 0, 7); g.fill(); } }

function gouda() {
  const [c, g] = base('#ffc545'); blots(g, 120, 10, 44, ['rgba(255,226,140,.12)', 'rgba(240,160,40,.08)']); ring(g, 190, 262, 'rgba(226,120,20,.6)');
  for (let i = 0; i < 26; i++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 185, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, s = rand(4, 13); g.fillStyle = '#c97c16'; g.beginPath(); g.ellipse(x, y, s, s * 0.7, a, 0, 7); g.fill(); g.fillStyle = '#e99f2c'; g.beginPath(); g.ellipse(x + 1, y + 2, s * 0.75, s * 0.45, a, 0, 7); g.fill(); }
  return c;
}
function camembert() {
  const [c, g] = base('#f7f1e4'); blots(g, 260, 6, 30, ['rgba(255,255,255,.35)', 'rgba(214,190,150,.13)']);
  g.lineCap = 'round'; for (let i = -3; i <= 3; i++) for (const a of [0.6, 2.17]) { g.save(); g.translate(256, 256); g.rotate(a); g.strokeStyle = 'rgba(196,164,116,.5)'; g.lineWidth = 9; g.beginPath(); g.moveTo(-205 + Math.abs(i) * 14, i * 58); g.lineTo(205 - Math.abs(i) * 14, i * 58); g.stroke(); g.restore(); }
  ring(g, 200, 262, 'rgba(214,180,128,.5)'); return c;
}
function tzfatit() {
  const [c, g] = base('#fffdf6');
  for (let r = 24; r < 260; r += 26) { const n = Math.round(r / 5); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + (r % 52 ? 0 : 3.14 / n); g.save(); g.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); g.rotate(a); g.fillStyle = 'rgba(190,186,166,.5)'; g.fillRect(-9, -8, 19, 5); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(-9, -3, 19, 8); g.restore(); } }
  for (let i = 0; i < 110; i++) { g.fillStyle = ['#4d8a3a', '#6fa84a', '#386b34'][i % 3]; g.beginPath(); g.ellipse(rand(20, 492), rand(20, 492), rand(3, 9), rand(2, 4), rand(0, 3), 0, 7); g.fill(); }
  return c;
}
function smoked() {
  const [c, g] = base('#f39a2b'); blots(g, 100, 20, 70, ['rgba(255,190,80,.12)', 'rgba(150,60,10,.07)']); ring(g, 90, 262, 'rgba(92,34,8,.92)');
  g.strokeStyle = 'rgba(90,36,10,.55)'; g.lineWidth = 9; for (let i = 0; i < 5; i++) { g.beginPath(); for (let x = 60; x <= 452; x += 8) g.lineTo(x, 116 + i * 70 + Math.sin(x * 0.03 + i) * 9); g.stroke(); } return c;
}
function cranberry() {
  const [c, g] = base('#fff4e6'); blots(g, 90, 10, 40, ['rgba(255,214,200,.25)', 'rgba(255,255,255,.4)']); ring(g, 215, 262, 'rgba(190,30,60,.55)');
  for (let i = 0; i < 52; i++) { const a = i * 2.4, r = Math.sqrt(i / 52) * 218, x = 256 + Math.cos(a) * r + rand(-9, 9), y = 256 + Math.sin(a) * r + rand(-9, 9), s = rand(9, 19); g.fillStyle = 'rgba(232,96,116,.35)'; g.beginPath(); g.arc(x, y, s * 1.5, 0, 7); g.fill(); g.fillStyle = '#b3132f'; g.beginPath(); g.ellipse(x, y, s, s * 0.8, a, 0, 7); g.fill(); g.fillStyle = 'rgba(255,170,180,.7)'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.3, s * 0.2, 0, 7); g.fill(); }
  return c;
}
function blue() {
  const [c, g] = base('#f6f0dc'); blots(g, 80, 10, 50, ['rgba(255,255,255,.35)', 'rgba(190,210,200,.2)']); g.lineCap = 'round';
  const vein = (x, y, a, w, n) => { for (let i = 0; i < n; i++) { a += rand(-0.7, 0.7); const nx = x + Math.cos(a) * 15, ny = y + Math.sin(a) * 15; for (const [col, k] of [['rgba(110,170,190,.35)', 2.4], [i % 3 ? '#2f6f96' : '#2c8a88', 1]]) { g.strokeStyle = col; g.lineWidth = w * k * rand(0.6, 1.3); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); } x = nx; y = ny; if (Math.random() < 0.13 && w > 3) vein(x, y, a + rand(-1.4, 1.4), w * 0.6, n >> 1); } };
  for (let i = 0; i < 17; i++) vein(rand(50, 460), rand(50, 460), rand(0, 6), rand(4, 10), 13);
  ring(g, 212, 262, 'rgba(104,122,128,.75)'); return c;
}
function limburger() {
  const [c, g] = base('#f0a245'); blots(g, 150, 8, 50, ['rgba(255,212,130,.2)', 'rgba(190,80,20,.12)']); ring(g, 130, 262, 'rgba(178,72,16,.85)');
  g.strokeStyle = 'rgba(168,78,20,.4)'; g.lineWidth = 5; for (let i = 0; i < 11; i++) { g.beginPath(); for (let x = 0; x <= 512; x += 10) g.lineTo(x, i * 50 + Math.sin(x * 0.02 + i * 1.3) * 13); g.stroke(); }
  for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(126,140,44,.5)'; g.beginPath(); g.arc(rand(60, 452), rand(60, 452), rand(6, 17), 0, 7); g.fill(); } return c;
}

// A wheel without big holes: painted faces, coloured rind and rounded edges.
export function plainWheel(skin, mats) {
  const g = new THREE.Group(), W = 1.15, bevel = 0.1, shape = new THREE.Shape(); shape.absarc(0, 0, R - bevel, 0, Math.PI * 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: W - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 72 }); geo.translate(0, 0, -(W - bevel * 2) / 2);
  const map = texture(skin.face()); map.repeat.set(0.5 / R, 0.5 / R); map.offset.set(0.5, 0.5);
  const P = THREE.MeshPhysicalMaterial, coat = 1 - skin.rough;
  const face = new P({ map, color: skin.tint ?? '#ffffff', bumpMap: map, bumpScale: 1.2, roughness: 0.25 + skin.rough * 0.6, clearcoat: coat * 0.8, clearcoatRoughness: 0.2, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.05 });
  const rim = new P({ color: skin.rim, roughness: skin.rough, clearcoat: coat, clearcoatRoughness: 0.15 });
  const body = new THREE.Mesh(geo, [face, rim]); body.castShadow = body.receiveShadow = true; g.add(body);
  if (skin.weave) for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(R - 0.006, 0.03, 8, 60), rim); b.position.z = i * 0.19; b.castShadow = true; g.add(b); }
  // Something on the rim that shows it is rolling.
  if (!skin.weave) for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, W * 0.72), mats.label); const a = i * 2.094; b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a + Math.PI / 2; g.add(b); }
  g.userData.mats = [face];
  return g;
}

/* ---------- Sweaters ----------
   Each one is knitted from a chart, stitch by stitch, 72 stitches around and 18 rows down. */
export const SWEATERS = [
  { id: 'scarf', name: 'Red scarf', price: 0, note: 'The classic. Flaps nicely in the wind.' },
  { id: 'stripes', name: 'Cozy stripes', price: 40, note: 'Soft, simple and warm.', main: '#3f8f9b', trim: '#fff1d6', chart: (p) => { for (let y = 0; y < 18; y++) if (y % 6 > 2) p.row(y, '#fff1d6'); for (let y = 2; y < 18; y += 6) p.row(y, '#e8a23c'); } },
  { id: 'cheesy', name: 'Cheese lover', price: 70, note: 'Tells everyone what you care about.', main: '#7b4a9c', trim: '#ffc83a', chart: (p) => { p.row(1, '#ffc83a'); p.row(16, '#ffc83a'); p.repeat(WEDGE, 5, 6, { x: '#ffc83a', o: '#b9780f' }); } },
  { id: 'snowflake', name: 'Snowflake', price: 90, note: 'Every flake is a little different. Almost.', main: '#2563a8', trim: '#f4f9ff', chart: (p) => { p.band(1, '#f4f9ff'); p.band(16, '#f4f9ff'); p.repeat(FLAKE, 6, 5, { x: '#f4f9ff' }); } },
  { id: 'tree', name: 'Christmas tree', price: 120, note: 'Decorated, with a star on top.', main: '#c62f35', trim: '#fff4e0', chart: (p) => { p.band(16, '#fff4e0'); p.row(1, '#fff4e0'); p.repeat(TREE, 6, 4, { x: '#1f7a43', s: '#ffd84a', r: '#ff9fae', b: '#8fd8ff', t: '#7a4a24' }); } },
  { id: 'candycane', name: 'Candy cane', price: 150, note: 'Peppermint swirls from top to bottom.', main: '#fff7f0', trim: '#d8232f', chart: (p) => { p.each((x, y) => ((x + y * 1) % 9 < 4 ? '#d8232f' : (x + y) % 9 === 6 ? '#3aa35c' : null)); } },
  { id: 'gingerbread', name: 'Gingerbread', price: 180, note: 'Please do not eat the sweater.', main: '#24643f', trim: '#fff1dc', chart: (p) => { p.band(1, '#fff1dc'); p.band(16, '#e2433f'); p.repeat(GINGER, 5, 4, { x: '#c57a3a', w: '#fff6ea', r: '#e2433f' }); } },
  { id: 'reindeer', name: 'Reindeer', price: 230, note: 'Comes with antlers. The nose glows.', main: '#7a2331', trim: '#f7e8d0', extra: 'antlers', chart: (p) => { p.band(1, '#f7e8d0'); p.band(16, '#f7e8d0'); p.repeat(DEER, 4, 4, { x: '#d9a066', o: '#2b1710', r: '#ff3b30', a: '#f7e8d0' }); } },
  { id: 'lights', name: 'Twinkle lights', price: 280, note: 'Real blinking lights. Best at night.', main: '#1e2f57', trim: '#e9eefc', extra: 'lights', chart: (p) => { p.each((x, y) => ((x * 7 + y * 13) % 37 === 0 ? '#8ea4d8' : null)); for (let x = 0; x < 72; x++) for (const b of [4, 11]) p.set(x, Math.round(b + Math.sin(x / 72 * 6.283 * 6) * 1.4), '#2f8a50'); } },
  { id: 'santa', name: 'Santa suit', price: 350, note: 'Fluffy trim, big belt and the hat.', main: '#d3202b', trim: '#ffffff', extra: 'santa', chart: (p) => { for (let y = 0; y < 18; y++) for (let x = 34; x < 38; x++) p.set(x, y, '#ffffff'); } },
];

const WEDGE = ['.......xx', '.....xxxx', '...xxxxxx', '.xxxxxxxx', 'xxxoxxxxx', 'xxxxxxoxx', 'xxxxxxxxx'];
const FLAKE = ['....x....', '.x..x..x.', '..x.x.x..', '...xxx...', 'xxxxxxxxx', '...xxx...', '..x.x.x..', '.x..x..x.', '....x....'];
const TREE = ['....s....', '...xxx...', '...xxx...', '..xrxxx..', '..xxxxx..', '.xxxxbxx.', '...xxx...', '..xbxxx..', '.xxxxxrx.', 'xxrxxxxxx', '....t....'];
const GINGER = ['...xxx...', '..xwxwx..', '..xxxxx..', '...xrx...', '.xxxxxxx.', 'xxxxrxxxx', '...xxx...', '...xrx...', '..xxxxx..', '..xx.xx..', '.www.www.'];
const DEER = ['a.a.....a.a', 'aaa.....aaa', '.aa.....aa.', '..a.xxx.a..', '.xxxxxxxxx.', '..xoxxxox..', '...xxxxx...', '...xxxxx...', '...xrrrx...', '....rrr....', '.....r.....'];

function knit(main, chart) {
  const W = 72, H = 18, S = 16, grid = Array.from({ length: H }, () => Array(W).fill(main));
  const p = {
    set: (x, y, c) => { if (grid[y] && c) grid[y][((x % W) + W) % W] = c; }, row: (y, c) => { for (let x = 0; x < W; x++) p.set(x, y, c); },
    band: (y, c) => { for (let x = 0; x < W; x++) { p.set(x, y, c); if (x % 4 < 1) { p.set(x, y - 1, c); p.set(x, y + 1, c); } } },
    each: (f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set(x, y, f(x, y)); },
    // One motif sits where the player sees it best; the rest are spread evenly around.
    repeat: (art, n, top, key) => { const w = art[0].length; for (let k = 0; k < n; k++) { const x0 = Math.round(33 + k * W / n - w / 2); art.forEach((r, y) => [...r].forEach((ch, x) => p.set(x0 + x, top + y, key[ch]))); } },
  };
  chart?.(p);
  const [c, g] = make(W * S, H * S), [b, bg] = make(W * S, H * S); bg.fillStyle = '#333'; bg.fillRect(0, 0, W * S, H * S);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x * S, Y = y * S; g.fillStyle = grid[y][x]; g.fillRect(X, Y, S, S); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(X, Y, S, S);
    for (const s of [-1, 1]) for (const [ctx, col] of [[g, grid[y][x]], [bg, '#ddd']]) { ctx.save(); ctx.translate(X + S / 2 + s * S * 0.24, Y + S / 2); ctx.rotate(s * -0.42); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, S * 0.23, S * 0.62, 0, 0, 7); ctx.fill(); ctx.restore(); }
  }
  return [texture(c, true), Object.assign(new THREE.CanvasTexture(b), { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })];
}

// Builds the wearable parts. body, arms and head are the mouse's own groups.
export function buildSweater(item) {
  const P = THREE.MeshPhysicalMaterial, wool = (o) => new P({ roughness: 0.95, sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), ...o });
  const [map, bump] = knit(item.main, item.chart), [plain, plainBump] = knit(item.main); for (const t of [plain, plainBump]) t.repeat.set(0.3, 0.5);
  const main = wool({ map, bumpMap: bump, bumpScale: 2.2 }), sleeve = wool({ map: plain, bumpMap: plainBump, bumpScale: 2 }), trim = wool({ color: item.trim }), fluffy = item.extra === 'santa';
  const body = new THREE.Group(), head = new THREE.Group(), arms = [0, 1].map(() => new THREE.Group()), blink = [];
  const mesh = (parent, geo, mat, p, s, r) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const ball = new THREE.SphereGeometry(1, 20, 14);
  const at = (th, ph, k = 1) => [0.015 - Math.cos(ph) * Math.sin(th) * 0.365 * k, 0.44 + Math.cos(th) * 0.392 * k, Math.sin(ph) * Math.sin(th) * 0.338 * k];
  mesh(body, new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI * 0.2, Math.PI * 0.46), main, [0.015, 0.44, 0], [0.365, 0.392, 0.338]);
  // Hem, collar and cuffs.
  const loop = (y, r, tube, mat) => { const o = mesh(body, new THREE.TorusGeometry(1, tube, 12, 44), mat, [0.015, y, 0], [r, r * 0.926, 1], [Math.PI / 2, 0, 0]); return o; };
  loop(0.255, 0.318, fluffy ? 0.17 : 0.1, trim).scale.z = 0.3;
  const collar = mesh(body, new THREE.TorusGeometry(0.215, fluffy ? 0.08 : 0.062, 12, 30), trim, [0.02, 0.715, 0], null, [Math.PI / 2, 0.16, 0]); collar.scale.z = 1.15;
  for (const a of arms) { mesh(a, new THREE.CapsuleGeometry(0.078, 0.13, 6, 14), sleeve, [0, -0.095, 0]); mesh(a, new THREE.TorusGeometry(0.066, fluffy ? 0.036 : 0.024, 10, 20), trim, [0, -0.19, 0], null, [Math.PI / 2, 0, 0]); }

  if (item.extra === 'santa') {
    const black = new P({ color: '#1d1512', roughness: 0.3, clearcoat: 0.7 }), gold = new THREE.MeshStandardMaterial({ color: '#ffcc4d', metalness: 0.85, roughness: 0.25 });
    loop(0.4, 0.366, 0.06, black).scale.z = 1; mesh(body, new THREE.TorusGeometry(0.06, 0.017, 8, 4), gold, [0.39, 0.4, 0], null, [Math.PI / 4, Math.PI / 2, 0]);
    const red = wool({ color: item.main }), hat = new THREE.Group(); hat.position.set(-0.02, 0.33, 0); hat.rotation.set(0, 0, 0.16); head.add(hat);
    mesh(hat, new THREE.TorusGeometry(0.2, 0.062, 12, 30), trim, [0, 0, 0], null, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 9; i++) { const f = i / 8, r = 0.2 * (1 - f * 0.78); mesh(hat, ball, red, [-f * f * 0.34, 0.03 + Math.sin(f * 2.2) * 0.29, f * f * 0.05], [r, r * 0.85, r]); }
    mesh(hat, ball, trim, [-0.4, 0.23, 0.06], [0.08, 0.08, 0.08]);
  }
  if (item.extra === 'antlers') {
    const horn = new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.8 }), cap = (p, l, r, parent) => mesh(parent, new THREE.CapsuleGeometry(0.026, l, 5, 10), horn, p, null, r);
    for (const s of [1, -1]) { const h = new THREE.Group(); h.position.set(0.02, 0.35, 0.1 * s); h.rotation.x = 0.3 * s; head.add(h); cap([0, 0.12, 0], 0.26, [0, 0, 0], h); cap([0, 0.19, 0.055 * s], 0.11, [0.85 * s, 0, 0], h); cap([0.02, 0.25, -0.045 * s], 0.1, [-0.7 * s, 0, 0], h); }
    const nose = new THREE.MeshStandardMaterial({ color: '#ff2b20', emissive: '#ff1a10', emissiveIntensity: 1.6, roughness: 0.3 }); mesh(head, ball, nose, [0.505, -0.045, 0], [0.062, 0.056, 0.068]);
  }
  if (item.extra === 'lights') {
    const cols = ['#ff4236', '#ffc531', '#36d06a', '#4aa8ff', '#ff6fd0'];
    for (let i = 0; i < 24; i++) {
      const row = i % 2, x = (i + 0.5) / 24, y = (row ? 11 : 4) + Math.sin(x * 6.283 * 6) * 1.4 + 1.3, m = new THREE.MeshStandardMaterial({ color: cols[i % 5], emissive: cols[i % 5], roughness: 0.3 });
      mesh(body, ball, m, at(Math.PI * (0.2 + 0.46 * y / 18), x * Math.PI * 2, 1.03), [0.026, 0.034, 0.026]).castShadow = false; blink.push(m);
    }
  }
  return { body, head, arms, update: (t) => blink.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * 4 + i * 2.1) > -0.1 ? 2.4 : 0.15; }) };
}
