// The cheeses in the item shop, each with a trail that shows how it smells. (Sweaters are in sweaters.js.)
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
  { id: 'feta', name: 'Feta', price: 80, smell: 'Salty sea air by the beach.', crumb: [1, 1, 1], rim: '#dfe3de', tint: '#e2e2da', rough: 0.55, face: feta,
    trail: { ribbons: [{ c: [0.2, 0.68, 0.95], w: 0.16, amp: 0.42, a: 0.85, glow: 0.15 }, { c: [0.75, 0.96, 1], w: 0.07, amp: 0.5, a: 0.95, glow: 0.3 }], bits: [{ cell: 'bubble', rate: 13, size: 0.36, up: 1.3, wiggle: 2 }, { cell: 'shell', rate: 4.5, size: 0.46, g: 5, up: 2.6 }, { cell: 'drop', rate: 6, size: 0.22, c: [0.6, 0.9, 1.1], g: 8, up: 2.6 }] } },
  { id: 'parmesan', name: 'Parmesan', price: 120, smell: 'Ripe pineapple and toasted nuts.', crumb: [1, 0.85, 0.5], rim: '#c98f3c', rough: 0.4, face: parmesan,
    trail: { ribbons: [{ c: [1, 0.8, 0.1], w: 0.13, amp: 0.3, a: 0.9, glow: 0.2 }, { c: [0.5, 0.85, 0.25], w: 0.06, amp: 0.38, a: 0.85, glow: 0.15 }], bits: [{ cell: 'pineapple', rate: 5.5, size: 0.56, g: 5, up: 2.8 }, { cell: 'nut', rate: 4, size: 0.3, g: 5, up: 2.2 }, { cell: 'star', rate: 8, size: 0.22, c: [1.4, 1, 0.3], glow: 1, up: 0.8 }] } },
  { id: 'pesto', name: 'Pesto gouda', price: 160, smell: 'Fresh basil and a lot of garlic.', crumb: [0.5, 0.8, 0.3], rim: '#2e6b34', rough: 0.25, face: pesto,
    trail: { ribbons: [{ c: [0.2, 0.62, 0.16], w: 0.16, amp: 0.34, a: 0.85, glow: 0.05 }, { c: [0.72, 0.92, 0.3], w: 0.07, amp: 0.42, a: 0.9, glow: 0.2 }], bits: [{ cell: 'leaf', rate: 11, size: 0.44, g: 1.4, up: 1.5, spin: 5 }, { cell: 'garlic', rate: 5, size: 0.46, g: 5, up: 2.6 }] } },
  { id: 'lavender', name: 'Lavender goat', price: 200, smell: 'A purple field in summer.', crumb: [0.75, 0.6, 1], rim: '#9a86c4', tint: '#e6e0e6', rough: 0.7, face: lavender,
    trail: { ribbons: [{ c: [0.52, 0.32, 0.95], w: 0.15, amp: 0.34, a: 0.8, glow: 0.25 }, { c: [0.95, 0.72, 1], w: 0.07, amp: 0.44, a: 0.9, glow: 0.35 }], bits: [{ cell: 'lavender', rate: 6.5, size: 0.62, g: 2.4, up: 2, spin: 2 }, { cell: 'petal', rate: 16, size: 0.24, c: [0.85, 0.62, 1.1], g: 0.8, up: 1, spin: 5, wiggle: 2 }] } },
  { id: 'pepperjack', name: 'Pepper jack', price: 240, smell: 'Hot chili that tickles your nose.', crumb: [1, 0.4, 0.15], rim: '#d8452a', tint: '#ece4d4', rough: 0.3, face: pepperjack,
    trail: { ribbons: [{ c: [1.2, 0.2, 0.05], w: 0.15, amp: 0.36, a: 0.9, glow: 0.7 }, { c: [1.4, 0.75, 0.1], w: 0.08, amp: 0.46, a: 0.95, glow: 0.8 }], bits: [{ cell: 'flame', rate: 15, size: 0.5, glow: 0.4, up: 1.9, life: 0.8, spin: 0.2 }, { cell: 'chili', rate: 5.5, size: 0.54, g: 5, up: 2.8 }, { cell: 'dot', rate: 12, size: 0.14, c: [2, 0.7, 0.15], glow: 1, up: 2, wiggle: 3 }] } },
  { id: 'munster', name: 'Munster', price: 260, smell: 'A farmyard, straight after the cows.', crumb: [1, 0.6, 0.25], rim: '#d8702a', rough: 0.35, face: munster,
    trail: { ribbons: [{ c: [0.86, 0.66, 0.24], w: 0.17, amp: 0.36, a: 0.75, glow: 0.05 }, { c: [0.56, 0.62, 0.2], w: 0.09, amp: 0.46, a: 0.8, glow: 0.1 }], bits: [{ cell: 'straw', rate: 13, size: 0.5, g: 2.6, up: 1.9, spin: 7 }, { cell: 'daisy', rate: 5, size: 0.42, g: 2.6, up: 2.2 }, { cell: 'puff', rate: 9, size: 0.65, c: [0.72, 0.62, 0.34], a: 0.4, up: 0.8, grow: 1.6 }, { cell: 'fly', rate: 3, size: 0.24, up: 1, wiggle: 9 }] } },
  { id: 'truffle', name: 'Truffle pecorino', price: 320, smell: 'Deep forest and buried treasure.', crumb: [0.55, 0.42, 0.3], rim: '#2b2422', rough: 0.45, face: truffle,
    trail: { ribbons: [{ c: [0.24, 0.16, 0.13], w: 0.17, amp: 0.3, a: 0.75, glow: 0 }, { c: [1.3, 0.92, 0.35], w: 0.06, amp: 0.4, a: 0.95, glow: 0.7 }], bits: [{ cell: 'truffle', rate: 6, size: 0.44, g: 5, up: 2.6 }, { cell: 'star', rate: 18, size: 0.28, c: [1.7, 1.15, 0.35], glow: 1, up: 0.9, spin: 3 }, { cell: 'puff', rate: 7, size: 0.7, c: [0.36, 0.28, 0.22], a: 0.4, up: 0.6, grow: 1.6 }] } },
  { id: 'bishop', name: 'Stinking Bishop', price: 400, smell: 'Boozy pears and wet towels. A true legend.', crumb: [0.95, 0.65, 0.3], rim: '#b5652c', rough: 0.2, face: bishop,
    trail: { ribbons: [{ c: [0.62, 0.8, 0.12], w: 0.21, amp: 0.44, a: 0.7, glow: 0.15 }, { c: [0.72, 0.3, 0.75], w: 0.13, amp: 0.54, a: 0.75, glow: 0.2 }, { c: [1, 0.86, 0.3], w: 0.06, amp: 0.6, a: 0.9, glow: 0.4 }], bits: [{ cell: 'pear', rate: 5.5, size: 0.56, g: 5, up: 2.9 }, { cell: 'puff', rate: 17, size: 0.85, c: [0.66, 0.42, 0.7], a: 0.4, up: 1.1, grow: 1.9 }, { cell: 'curl', rate: 6, size: 0.62, c: [0.6, 0.75, 0.1], a: 0.9, up: 1.6 }, { cell: 'bubble', rate: 7, size: 0.28, c: [1, 0.95, 0.6], up: 1.4, wiggle: 2 }] } },
];
CHEESES.sort((a, b) => a.price - b.price);

function base(col) { const [c, g] = make(1024, 1024); g.scale(2, 2); g.fillStyle = col; g.fillRect(0, 0, 512, 512); return [c, g]; }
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

function feta() {
  const [c, g] = base('#fffefa'); blots(g, 90, 10, 46, ['rgba(255,255,255,.6)', 'rgba(170,200,205,.13)']);
  for (let i = 0; i < 85; i++) { const x = rand(20, 492), y = rand(20, 492), s = rand(3, 13), a = rand(0, 3); g.fillStyle = 'rgba(150,176,178,.55)'; g.beginPath(); g.ellipse(x, y, s, s * 0.6, a, 0, 7); g.fill(); g.fillStyle = 'rgba(214,226,224,.9)'; g.beginPath(); g.ellipse(x + 1, y + 2, s * 0.8, s * 0.42, a, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(150,176,178,.5)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = rand(60, 440), y = rand(60, 440), a = rand(0, 6); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += rand(-0.6, 0.6); x += Math.cos(a) * 17; y += Math.sin(a) * 17; g.lineTo(x, y); } g.stroke(); }
  ring(g, 215, 262, 'rgba(160,190,196,.45)'); return c;
}
function parmesan() {
  const [c, g] = base('#f8dc97'); blots(g, 150, 8, 40, ['rgba(255,244,200,.3)', 'rgba(222,170,80,.14)']);
  for (let i = 0; i < 210; i++) { g.fillStyle = i % 3 ? 'rgba(255,250,228,.85)' : 'rgba(206,150,66,.4)'; g.beginPath(); g.ellipse(rand(20, 492), rand(20, 492), rand(1.5, 5), rand(1, 3), rand(0, 3), 0, 7); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 12; i++) { let x = rand(70, 440), y = rand(70, 440), a = rand(0, 6); g.strokeStyle = 'rgba(200,142,60,.5)'; g.lineWidth = rand(2, 4.5); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += rand(-0.8, 0.8); x += Math.cos(a) * 19; y += Math.sin(a) * 19; g.lineTo(x, y); } g.stroke(); }
  ring(g, 205, 262, 'rgba(176,110,34,.8)'); return c;
}
function pesto() {
  const [c, g] = base('#9ec65a'); blots(g, 130, 10, 50, ['rgba(214,236,140,.25)', 'rgba(60,120,40,.13)']);
  for (let i = 0; i < 260; i++) { g.fillStyle = ['#3f7d31', '#5b9b3a', '#2f6529', '#e8efb4'][i % 4]; g.beginPath(); g.ellipse(rand(12, 500), rand(12, 500), rand(2, 9), rand(1.5, 4), rand(0, 3), 0, 7); g.fill(); }
  ring(g, 205, 262, 'rgba(36,92,40,.85)'); return c;
}
function lavender() {
  const [c, g] = base('#fbf6fb'); blots(g, 110, 10, 44, ['rgba(255,255,255,.5)', 'rgba(170,140,214,.15)']); ring(g, 150, 262, 'rgba(142,112,196,.7)');
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = 118; g.save(); g.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); g.rotate(a + Math.PI / 2); g.strokeStyle = '#6c9a5a'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 62); g.quadraticCurveTo(5, 25, 0, -8); g.stroke(); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { g.fillStyle = k % 2 ? '#8a63c9' : '#a481dd'; g.beginPath(); g.ellipse(s * (9 - k * 0.9), 6 - k * 13, 9 - k * 0.6, 6.5, s * -0.6, 0, 7); g.fill(); } g.restore(); }
  return c;
}
function pepperjack() {
  const [c, g] = base('#fff3da'); blots(g, 100, 10, 46, ['rgba(255,255,255,.4)', 'rgba(250,206,130,.2)']); ring(g, 205, 262, 'rgba(216,74,34,.7)');
  for (let i = 0; i < 80; i++) { const a = i * 2.4, r = Math.sqrt(i / 80) * 222; g.save(); g.translate(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); g.rotate(rand(0, 6)); const [d, l] = [['#c8261c', '#f0604a'], ['#3f8b34', '#7cc05a'], ['#e2661c', '#ffa04a']][i % 3], w = rand(7, 14), h = rand(4, 7); g.fillStyle = d; g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, h); g.fill(); g.fillStyle = l; g.beginPath(); g.roundRect(-w * 0.7, -h * 0.7, w * 1.1, h * 0.6, 2); g.fill(); g.restore(); } return c;
}
function munster() {
  const [c, g] = base('#ffe9b8'); blots(g, 110, 10, 50, ['rgba(255,250,224,.4)', 'rgba(246,190,96,.16)']); ring(g, 165, 262, 'rgba(226,106,28,.95)');
  for (let i = 0; i < 42; i++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 190, s = rand(4, 12); g.fillStyle = '#e0a650'; g.beginPath(); g.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, s, s * 0.6, a, 0, 7); g.fill(); g.fillStyle = '#f4c67a'; g.beginPath(); g.ellipse(257 + Math.cos(a) * r, 258 + Math.sin(a) * r, s * 0.75, s * 0.38, a, 0, 7); g.fill(); } return c;
}
function truffle() {
  const [c, g] = base('#f4e3bd'); blots(g, 110, 10, 46, ['rgba(255,248,220,.4)', 'rgba(196,150,84,.15)']); ring(g, 200, 262, 'rgba(44,34,30,.9)');
  for (let i = 0; i < 64; i++) { const a = i * 2.4, r = Math.sqrt(i / 64) * 214, x = 256 + Math.cos(a) * r + rand(-8, 8), y = 256 + Math.sin(a) * r + rand(-8, 8), s = rand(5, 19); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#3a2b25'; g.beginPath(); g.ellipse(0, 0, s, s * 0.72, 0, 0, 7); g.fill(); if (s > 10) { g.strokeStyle = 'rgba(214,190,156,.75)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-s * 0.6, 0); g.quadraticCurveTo(0, -s * 0.5, s * 0.6, s * 0.1); g.moveTo(-s * 0.3, s * 0.35); g.quadraticCurveTo(0, 0, s * 0.3, s * 0.4); g.stroke(); } g.restore(); } return c;
}
function bishop() {
  const [c, g] = base('#ffe2a0'); blots(g, 140, 8, 48, ['rgba(255,246,206,.4)', 'rgba(224,144,60,.16)']); ring(g, 120, 262, 'rgba(176,84,30,.9)');
  g.strokeStyle = 'rgba(150,70,28,.42)'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const r = rand(120, 240), a = rand(0, 6); g.lineWidth = rand(3, 7); g.beginPath(); g.arc(256, 256, r, a, a + rand(0.4, 1.2)); g.stroke(); }
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? 'rgba(150,110,170,.4)' : 'rgba(160,170,70,.45)'; g.beginPath(); g.arc(rand(50, 462), rand(50, 462), rand(5, 16), 0, 7); g.fill(); } return c;
}

// A wheel without big holes: painted faces, coloured rind and rounded edges.
export function plainWheel(skin, mats) {
  const g = new THREE.Group(), W = 1.15, bevel = 0.1, shape = new THREE.Shape(); shape.absarc(0, 0, R - bevel, 0, Math.PI * 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: W - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 160 }); geo.translate(0, 0, -(W - bevel * 2) / 2);
  const map = texture(skin.face()); map.repeat.set(0.5 / R, 0.5 / R); map.offset.set(0.5, 0.5);
  const P = THREE.MeshPhysicalMaterial, coat = 1 - skin.rough;
  const face = new P({ map, color: skin.tint ?? '#ffffff', bumpMap: map, bumpScale: 1.2, roughness: 0.25 + skin.rough * 0.6, clearcoat: coat * 0.8, clearcoatRoughness: 0.2, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.05 });
  const rim = new P({ color: skin.rim, roughness: skin.rough, clearcoat: coat, clearcoatRoughness: 0.15 });
  const body = new THREE.Mesh(geo, [face, rim]); body.castShadow = body.receiveShadow = true; g.add(body);
  if (skin.weave) for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(R - 0.006, 0.03, 12, 120), rim); b.position.z = i * 0.19; b.castShadow = true; g.add(b); }
  // Something on the rim that shows it is rolling.
  if (!skin.weave) for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, W * 0.72), mats.label); const a = i * 2.094; b.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); b.rotation.z = a + Math.PI / 2; g.add(b); }
  g.userData.mats = [face];
  return g;
}
