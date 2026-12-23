// The mouse's wardrobe. Every sweater is painted with smooth curves over a fine knit.
import * as THREE from 'three';
import { taper } from './shapes.js';

const W = 2048, H = 512, FRONT = 0.44;   // the picture wraps once around the body; FRONT faces the player
const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/* ---------- Pictures ---------- each is drawn around 0,0 and about 230 tall. */
const P = (g, d, fill, stroke, w) => { const p = new Path2D(d); if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } if (fill) { g.fillStyle = fill; g.fill(p); } };
const dot = (g, x, y, r, col, ry = r, a = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, r, ry, a, 0, 7); g.fill(); };
const star = (g, x, y, r, col, n = 5, k = 0.5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = g.strokeStyle = col; g.lineWidth = r * 0.22; g.lineJoin = 'round'; g.fill(); g.stroke(); };
const flake = (g, x, y, r, col) => { g.save(); g.translate(x, y); g.strokeStyle = col; g.lineWidth = r * 0.13; g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(-r * 0.25, -r * 0.93); g.lineTo(0, -r * 0.67); g.lineTo(r * 0.25, -r * 0.93); g.moveTo(-r * 0.19, -r * 0.56); g.lineTo(0, -r * 0.36); g.lineTo(r * 0.19, -r * 0.56); g.stroke(); } g.restore(); };
const leaf = (g, a, col, vein) => { g.save(); g.rotate(a); P(g, 'M0 0 C14 -22 22 -14 30 -34 C40 -22 50 -26 64 -40 C70 -24 84 -22 104 -8 C86 2 82 16 74 28 C60 18 50 20 40 32 C32 16 18 18 0 0 Z', col, col, 6); P(g, 'M8 -1 L88 -7', null, vein, 5); g.restore(); };

const cheese = (g) => { P(g, 'M-104 34 L62 -72 Q104 -40 104 34 Z', '#ffd95e', '#ffd95e', 14); P(g, 'M-104 34 H104 V76 H-104 Z', '#ffb92e', '#ffb92e', 14); for (const [x, y, r] of [[36, -16, 18], [-24, 16, 13], [70, 14, 10], [-56, 58, 11], [16, 58, 15], [76, 60, 9]]) dot(g, x, y, r, '#d98c14'); };
const tree = (g) => { P(g, 'M-13 84 H13 V110 H-13 Z', '#8a5630', '#8a5630', 6); for (const [y, w, h] of [[88, 92, 78], [36, 72, 72], [-14, 50, 62]]) P(g, `M0 ${y - h} L${w} ${y} Q0 ${y + 18} ${-w} ${y} Z`, '#1f8a4c', '#1f8a4c', 12); P(g, 'M-60 72 Q4 92 66 58 M-44 20 Q6 38 48 8 M-26 -28 Q4 -18 28 -36', null, '#ffe9a8', 7); for (const [x, y, c] of [[-34, 52, '#ff6b81'], [22, 48, '#7fd4ff'], [-14, 2, '#ffd84a'], [26, -2, '#ff6b81'], [52, 82, '#ffd84a'], [-10, 84, '#7fd4ff'], [2, -46, '#ff6b81']]) dot(g, x, y, 9.5, c); star(g, 0, -88, 22, '#ffdc55'); };
const ginger = (g) => { const b = '#cf8443'; P(g, 'M0 -30 V34 M-62 -6 H62 M-4 30 L-34 88 M4 30 L34 88', null, b, 48); dot(g, 0, -68, 46, b); P(g, 'M-16 -62 Q0 -44 16 -62', null, '#fff6ea', 6); dot(g, -15, -80, 6, '#5b2f17'); dot(g, 15, -80, 6, '#5b2f17'); P(g, 'M-66 -22 q9 8 0 16 q-9 8 0 16 M66 -22 q9 8 0 16 q-9 8 0 16 M-50 76 q10 -4 14 8 q8 2 12 12 M50 76 q-10 -4 -14 8 q-8 2 -12 12', null, '#fff6ea', 6); for (const y of [-12, 14, 40]) dot(g, 0, y, 7.5, '#e2433f'); };
const deer = (g) => { P(g, 'M-26 -52 C-34 -82 -58 -84 -64 -112 M-40 -76 C-58 -72 -76 -78 -84 -92 M26 -52 C34 -82 58 -84 64 -112 M40 -76 C58 -72 76 -78 84 -92', null, '#f3dfc0', 13); dot(g, -62, -34, 32, '#c98d55', 15, 0.35); dot(g, 62, -34, 32, '#c98d55', 15, -0.35); P(g, 'M0 -64 C48 -64 52 -24 42 8 C36 46 30 82 0 82 C-30 82 -36 46 -42 8 C-52 -24 -48 -64 0 -64 Z', '#d9a066'); dot(g, 0, 50, 35, '#f3dfc0', 32); dot(g, -21, -14, 8.5, '#2b1710', 11); dot(g, 21, -14, 8.5, '#2b1710', 11); dot(g, 0, 32, 18, '#ff3b30', 15); dot(g, -5, 27, 5, '#ffb0a8', 4); P(g, 'M-14 60 Q0 72 14 60', null, '#8a5a33', 5); };
const holly = (g) => { leaf(g, -0.35, '#2f9a50', '#a4dfa6'); leaf(g, Math.PI + 0.35, '#2f9a50', '#a4dfa6'); leaf(g, -Math.PI / 2, '#268344', '#a4dfa6'); for (const [x, y] of [[-17, 12], [17, 12], [0, 38]]) { dot(g, x, y, 19, '#e3323c'); dot(g, x - 6, y - 7, 5, '#ffb9b4'); } };
const snowman = (g) => { dot(g, 0, 58, 58, '#ffffff', 54); dot(g, 0, -28, 43, '#ffffff', 40); P(g, 'M-30 -62 H30 V-108 H-30 Z', '#2d3350', '#2d3350', 10); P(g, 'M-52 -62 H52', null, '#2d3350', 14); P(g, 'M-31 -74 H31', null, '#e2433f', 11); dot(g, -14, -36, 6, '#2d3350'); dot(g, 14, -36, 6, '#2d3350'); P(g, 'M0 -28 L36 -20 L0 -13 Z', '#ff8b2c', '#ff8b2c', 5); P(g, 'M-38 4 Q0 24 38 4 M22 12 L32 50', null, '#e2433f', 17); for (const y of [44, 70]) dot(g, -4, y, 6.5, '#2d3350'); P(g, 'M-54 44 L-92 14 M-78 26 L-92 34 M54 44 L92 14 M78 26 L92 34', null, '#8a5a33', 8); };
const menorah = (g) => { P(g, 'M0 -34 V84 M-40 88 H40 M-26 -18 C-26 22 26 22 26 -18 M-52 -18 C-52 48 52 48 52 -18 M-78 -18 C-78 74 78 74 78 -18 M-104 -18 C-104 100 104 100 104 -18', null, '#ffd35c', 10); for (let i = -4; i <= 4; i++) { const x = i * 26, y = i ? -24 : -40; P(g, `M${x} ${y} V${y - 30}`, null, i % 2 ? '#ffffff' : '#a9d5ff', 11); P(g, `M${x} ${y - 70} C${x + 14} ${y - 50} ${x + 9} ${y - 38} ${x} ${y - 38} C${x - 9} ${y - 38} ${x - 14} ${y - 50} ${x} ${y - 70} Z`, '#ff9d2e'); dot(g, x, y - 46, 4, '#fff1b0', 7); } };
const penguin = (g) => { dot(g, 0, 12, 68, '#27314f', 90); P(g, 'M-60 -8 Q-104 30 -84 62 M60 -8 Q104 30 84 62', null, '#27314f', 24); dot(g, 0, 32, 46, '#ffffff', 62); dot(g, -20, -34, 25, '#ffffff', 27); dot(g, 20, -34, 25, '#ffffff', 27); dot(g, -17, -34, 7, '#1c2440', 9); dot(g, 17, -34, 7, '#1c2440', 9); P(g, 'M-14 -14 H14 L0 6 Z', '#ffa630', '#ffa630', 7); dot(g, -27, 102, 26, '#ffa630', 11); dot(g, 27, 102, 26, '#ffa630', 11); P(g, 'M-46 14 Q0 38 46 14', null, '#e2433f', 17); P(g, 'M-50 -62 C-40 -112 40 -112 50 -62 Z', '#e2433f', '#e2433f', 8); P(g, 'M-50 -60 H50', null, '#ffffff', 17); dot(g, 0, -108, 14, '#ffffff'); };
const berry = (g) => { P(g, 'M0 96 C-64 60 -86 6 -70 -30 C-54 -58 -18 -54 0 -40 C18 -54 54 -58 70 -30 C86 6 64 60 0 96 Z', '#ee3a4c', '#ee3a4c', 6); for (const [x, y] of [[-42, -14], [0, -14], [42, -14], [-22, 16], [22, 16], [-2, 46], [-46, 14], [46, 14], [-22, 50], [20, 52], [0, 74]]) dot(g, x, y, 4.5, '#ffe28a', 7.5); P(g, 'M0 -40 L-54 -58 L-22 -64 L-28 -92 L0 -72 L28 -92 L22 -64 L54 -58 Z', '#3da653', '#3da653', 9); P(g, 'M0 -70 Q4 -92 16 -102', null, '#3da653', 9); };

/* ---------- The rack ---------- */
export const SWEATERS = [
  { id: 'scarf', name: 'Red scarf', price: 0, note: 'The classic. Flaps nicely in the wind.' },
  { id: 'stripes', name: 'Cozy stripes', price: 40, note: 'Soft, simple and warm.', main: '#3f8f9b', trim: '#fff1d6', art: (p) => { for (let y = 84; y < 512; y += 128) { p.band(y, 58, '#fff1d6'); p.band(y + 64, 12, '#f0ab45'); } } },
  { id: 'strawberry', name: 'Strawberry', price: 60, note: 'Sweet, and slightly too summery.', main: '#ffc4cf', trim: '#4fae62', art: (p) => { p.around(6, 256, 0.92, berry); p.around(6, 120, 1, (g) => dot(g, 0, 0, 11, '#ffffff'), 0.5); p.around(6, 380, 1, (g) => dot(g, 0, 0, 11, '#ffffff'), 0.5); p.around(6, 250, 1, (g) => dot(g, 0, 0, 15, '#ffffff'), 0.5); } },
  { id: 'cheesy', name: 'Cheese lover', price: 70, note: 'Tells everyone what you care about.', main: '#7b4a9c', trim: '#ffc83a', art: (p) => { p.around(6, 250, 0.95, cheese); p.around(6, 250, 1, (g) => { dot(g, 0, -60, 9, '#c9a2e4'); dot(g, 0, 64, 9, '#c9a2e4'); }, 0.5); } },
  { id: 'snowflake', name: 'Snowflake', price: 90, note: 'Every flake is a little different. Almost.', main: '#2563a8', trim: '#f4f9ff', art: (p) => { p.around(6, 250, 1, (g) => flake(g, 0, 0, 104, '#f4f9ff')); p.around(6, 176, 1, (g) => flake(g, 0, 0, 38, '#a9d2ff'), 0.5); p.around(6, 336, 1, (g) => flake(g, 0, 0, 38, '#a9d2ff'), 0.5); p.dots(410, 40, 8, '#f4f9ff'); } },
  { id: 'holly', name: 'Holly', price: 110, note: 'Shiny berries, no prickles.', main: '#fff3df', trim: '#cf2f38', art: (p) => { p.around(6, 254, 0.95, holly); p.around(6, 150, 1, (g) => dot(g, 0, 0, 13, '#e3323c'), 0.5); p.around(6, 360, 1, (g) => dot(g, 0, 0, 13, '#e3323c'), 0.5); p.band(420, 12, '#2f9a50'); } },
  { id: 'tree', name: 'Christmas tree', price: 120, note: 'Decorated, with a star on top.', main: '#c62f35', trim: '#fff4e0', art: (p) => { p.around(6, 262, 1.12, tree); p.around(6, 190, 1, (g) => flake(g, 0, 0, 34, '#fff4e0'), 0.5); p.around(6, 350, 1, (g) => dot(g, 0, 0, 10, '#fff4e0'), 0.5); } },
  { id: 'hanukkah', name: 'Hanukkah lights', price: 130, note: 'All eight candles lit.', main: '#24509c', trim: '#ffffff', art: (p) => { p.around(5, 264, 1.05, menorah); p.around(5, 236, 1, (g) => star(g, 0, 0, 30, '#ffffff', 6, 0.577), 0.5); p.around(5, 372, 1, (g) => star(g, 0, 0, 15, '#ffd35c', 6, 0.577), 0.5); } },
  { id: 'candycane', name: 'Candy cane', price: 150, note: 'Peppermint swirls from top to bottom.', main: '#fff7f0', trim: '#d8232f', art: (p) => p.swirl(10, [[0, 0.42, '#d8232f'], [0.63, 0.1, '#3aa35c']]) },
  { id: 'fairisle', name: 'Fair Isle', price: 160, note: 'Granny spent all year on this one.', main: '#8f2436', trim: '#f6e6cd', art: (p) => { p.band(116, 14, '#f6e6cd'); p.zigzag(158, 26, 32, 13, '#f0b24a'); p.band(200, 10, '#f6e6cd'); p.around(12, 266, 1, (g) => flake(g, 0, 0, 48, '#f6e6cd')); p.around(12, 266, 1, (g) => P(g, 'M0 -26 L17 0 L0 26 L-17 0 Z', '#5fae8c', '#5fae8c', 6), 0.5); p.band(332, 10, '#f6e6cd'); p.zigzag(374, 26, 32, 13, '#5fae8c'); p.band(416, 14, '#f6e6cd'); } },
  { id: 'snowman', name: 'Snowman', price: 170, note: 'Guaranteed not to melt.', main: '#4aa3c7', trim: '#ffffff', art: (p) => { p.hills(400, 26, '#ffffff'); p.around(5, 278, 1.05, snowman); p.around(20, 150, 1, (g, i) => dot(g, 0, (i * 67) % 190 - 40, 7 + i % 3 * 2, '#ffffff'), 0.3); } },
  { id: 'gingerbread', name: 'Gingerbread', price: 180, note: 'Please do not eat the sweater.', main: '#24643f', trim: '#fff1dc', art: (p) => { p.around(6, 258, 1.12, ginger); p.around(6, 200, 1, (g) => star(g, 0, 0, 20, '#ffd84a'), 0.5); p.around(6, 330, 1, (g) => dot(g, 0, 0, 11, '#e2433f'), 0.5); } },
  { id: 'penguin', name: 'Penguin', price: 200, note: 'Dressed for the South Pole.', main: '#7fcbe0', trim: '#e2433f', art: (p) => { p.hills(408, 20, '#ffffff'); p.around(5, 272, 1.08, penguin); p.around(5, 200, 1, (g) => flake(g, 0, 0, 42, '#ffffff'), 0.5); p.around(5, 316, 1, (g) => dot(g, 0, 0, 11, '#ffffff'), 0.5); } },
  { id: 'reindeer', name: 'Reindeer', price: 230, note: 'Comes with antlers. The nose glows.', main: '#7a2331', trim: '#f7e8d0', extra: 'antlers', art: (p) => { p.around(5, 270, 1.15, deer); p.around(5, 200, 1, (g) => flake(g, 0, 0, 40, '#f7e8d0'), 0.5); p.around(5, 330, 1, (g) => flake(g, 0, 0, 26, '#f7e8d0'), 0.5); } },
  { id: 'gift', name: 'Christmas present', price: 260, note: 'To you, from the mouse. Big bow included.', main: '#1f7d5a', trim: '#ffd35c', extra: 'bow', art: (p) => { p.around(16, 180, 1, (g, i) => star(g, 0, i % 2 * 150, 15, '#8fd9b4')); p.stripe(FRONT, 84, '#ffd35c'); p.stripe(FRONT + 0.5, 84, '#ffd35c'); p.band(286, 84, '#ffd35c'); p.band(286, 10, '#fff2bd'); } },
  { id: 'lights', name: 'Twinkle lights', price: 280, note: 'Real blinking lights. Best at night.', main: '#1e2f57', trim: '#e9eefc', extra: 'lights', art: (p) => { p.around(26, 250, 1, (g, i) => star(g, 0, (i * 83) % 330 - 160, 7, '#93a9dc', 4, 0.35)); for (const y of WIRE) p.wave(y, 38, 6, 9, '#3f9a5e'); } },
  { id: 'elf', name: 'Elf helper', price: 310, note: 'Works one night a year. Comes with the hat.', main: '#2f9148', trim: '#e2433f', extra: 'elf', art: (p) => { p.spikes(150, 14, '#e2433f', '#ffd35c'); for (const y of [246, 316, 386]) p.around(2, y, 1, (g) => { dot(g, 0, 3, 19, '#1c5f30'); dot(g, 0, 0, 18, '#ffd35c'); dot(g, -5, -6, 5, '#fff6cf'); }); } },
  { id: 'santa', name: 'Santa suit', price: 350, note: 'Fluffy trim, big belt and the hat.', main: '#d3202b', trim: '#ffffff', extra: 'santa', art: (p) => p.stripe(FRONT, 96, '#ffffff') },
];
const WIRE = [150, 330], wireY = (u, y) => y + Math.sin(u * Math.PI * 12) * 38;

function painter(g) {
  const line = (w, col, f) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (let x = -40; x <= W + 40; x += 4) g.lineTo(x, f(x / W)); g.stroke(); };
  return {
    around: (n, y, scale, draw, shift = 0) => { for (let i = 0; i < n; i++) { const x = (((FRONT + (i + shift) / n) % 1) + 1) % 1 * W; for (const o of [-W, 0, W]) if (x + o > -300 && x + o < W + 300) { g.save(); g.translate(x + o, y); g.scale(scale, scale); draw(g, i); g.restore(); } } },
    band: (y, w, col) => { g.fillStyle = col; g.fillRect(0, y - w / 2, W, w); },
    stripe: (u, w, col) => { g.fillStyle = col; g.fillRect((u % 1) * W - w / 2, 0, w, H); },
    dots: (y, n, r, col) => { for (let i = 0; i < n; i++) dot(g, (i + 0.5) / n * W, y, r, col); },
    wave: (y, amp, n, w, col) => line(w, col, (u) => y + Math.sin(u * Math.PI * 2 * n) * amp),
    zigzag: (y, amp, n, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); for (let i = -1; i <= n * 2 + 1; i++) g.lineTo(i / (n * 2) * W, y + (i % 2 ? amp : -amp) / 2); g.stroke(); },
    hills: (y, amp, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, y + Math.sin(x / W * Math.PI * 10) * amp * 0.6 + Math.sin(x / W * Math.PI * 6 + 1) * amp * 0.4); g.lineTo(W, H); g.fill(); },
    spikes: (y, n, a, b) => { for (const [d, col] of [[14, b], [0, a]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); for (let i = 0; i <= n * 2; i++) g.lineTo((i / (n * 2) + FRONT) % 1 >= 0 ? i / (n * 2) * W : 0, i % 2 ? y + d : 70 + d); g.lineTo(W, 0); g.fill(); } },
    swirl: (n, bands) => { const step = W / n; for (let i = -4; i < n + 4; i++) for (const [at, w, col] of bands) { const x = (i + at) * step; g.fillStyle = col; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * step, 0); g.lineTo(x + w * step - H * 0.8, H); g.lineTo(x - H * 0.8, H); g.fill(); } },
  };
}

// Fine knitting: rows of little V stitches, soft enough to melt away from a distance.
function stitches(shade, bump) {
  const [c, g] = make(16, 16); if (bump) { g.fillStyle = '#666'; g.fillRect(0, 0, 16, 16); }
  g.lineCap = 'round'; g.lineWidth = bump ? 5 : 2; g.strokeStyle = shade;
  for (const y of [-16, 0, 16]) { g.beginPath(); if (bump) { g.moveTo(2.5, y + 1); g.lineTo(6, y + 13); g.moveTo(13.5, y + 1); g.lineTo(10, y + 13); } else { g.moveTo(0, y); g.lineTo(8, y + 15); g.lineTo(16, y); } g.stroke(); }
  return c;
}
let bumpMap;
function knit(main, art) {
  const [c, g] = make(W, H); g.fillStyle = main; g.fillRect(0, 0, W, H); art?.(painter(g));
  g.fillStyle = g.createPattern(stitches('rgba(30,10,30,.13)'), 'repeat'); g.fillRect(0, 0, W, H);
  if (!bumpMap) { const [b, bg] = make(W, H); bg.fillStyle = bg.createPattern(stitches('#fff', true), 'repeat'); bg.fillRect(0, 0, W, H); bumpMap = new THREE.CanvasTexture(b); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  for (const m of [t, bumpMap]) { m.wrapS = m.wrapT = THREE.RepeatWrapping; m.anisotropy = 16; } return t;
}

// Builds the wearable parts: they are added to the mouse's own body, head and arms.
export function buildSweater(item) {
  const M = THREE.MeshPhysicalMaterial, wool = (o) => new M({ roughness: 0.95, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), ...o });
  const map = knit(item.main, item.art), plain = knit(item.main), plainBump = bumpMap.clone(); for (const t of [plain, plainBump]) t.repeat.set(0.24, 0.5);
  const main = wool({ map, bumpMap, bumpScale: 0.7 }), sleeve = wool({ map: plain, bumpMap: plainBump, bumpScale: 0.7 }), trim = wool({ color: item.trim }), fluffy = item.extra === 'santa';
  const body = new THREE.Group(), head = new THREE.Group(), arms = [0, 1].map(() => new THREE.Group()), blink = [], ball = new THREE.SphereGeometry(1, 40, 28);
  const mesh = (parent, geo, mat, p, s, r) => { const o = new THREE.Mesh(geo, mat); o.position.set(...p); if (s) o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const at = (th, ph, k = 1) => [0.015 - Math.cos(ph) * Math.sin(th) * 0.365 * k, 0.44 + Math.cos(th) * 0.392 * k, Math.sin(ph) * Math.sin(th) * 0.338 * k];
  mesh(body, new THREE.SphereGeometry(1, 112, 56, 0, Math.PI * 2, Math.PI * 0.2, Math.PI * 0.46), main, [0.015, 0.44, 0], [0.365, 0.392, 0.338]);
  const loop = (y, r, tube, mat) => mesh(body, new THREE.TorusGeometry(1, tube, 20, 96), mat, [0.015, y, 0], [r, r * 0.926, 1], [Math.PI / 2, 0, 0]);
  loop(0.255, 0.318, fluffy ? 0.17 : 0.1, trim).scale.z = 0.3;
  mesh(body, new THREE.TorusGeometry(0.215, fluffy ? 0.08 : 0.062, 20, 72), trim, [0.02, 0.715, 0], null, [Math.PI / 2, 0.16, 0]).scale.z = 1.15;
  for (const a of arms) { mesh(a, new THREE.CapsuleGeometry(0.078, 0.13, 12, 28), sleeve, [0, -0.095, 0]); mesh(a, new THREE.TorusGeometry(0.066, fluffy ? 0.036 : 0.024, 14, 36), trim, [0, -0.19, 0], null, [Math.PI / 2, 0, 0]); }

  const gold = new THREE.MeshStandardMaterial({ color: '#ffcc4d', metalness: 0.85, roughness: 0.25 });
  const hat = (cone, brim, tip, points, size) => { const h = new THREE.Group(); h.position.set(-0.02, 0.33, 0); h.rotation.z = 0.16; head.add(h); mesh(h, new THREE.TorusGeometry(0.2, 0.062, 20, 64), brim, [0, 0, 0], null, [Math.PI / 2, 0, 0]); mesh(h, taper(points, (f) => 0.205 * (1 - f) ** 0.8 + 0.03, 48, 40), cone, [0, 0, 0]); mesh(h, ball, tip, points.at(-1), [size, size, size]); };
  if (item.extra === 'santa') {
    const black = new M({ color: '#1d1512', roughness: 0.3, clearcoat: 0.7 }); loop(0.4, 0.366, 0.06, black).scale.z = 1;
    mesh(body, new THREE.TorusGeometry(0.06, 0.017, 12, 4), gold, [0.39, 0.4, 0], null, [Math.PI / 4, Math.PI / 2, 0]);
    hat(wool({ color: item.main }), trim, trim, [[0, 0, 0], [-0.02, 0.17, 0], [-0.13, 0.31, 0.02], [-0.29, 0.32, 0.05], [-0.41, 0.2, 0.08]], 0.082);
  }
  if (item.extra === 'elf') hat(wool({ color: item.main }), trim, gold, [[0, 0, 0], [0, 0.2, 0], [-0.06, 0.38, 0.01], [-0.2, 0.47, 0.03], [-0.34, 0.4, 0.06]], 0.055);
  if (item.extra === 'bow') {
    const satin = new M({ color: '#ffd35c', roughness: 0.32, sheen: 0.5, clearcoat: 0.4 }), b = new THREE.Group(), a = (FRONT - 0.5) * Math.PI * 2; b.position.set(0.015 + Math.cos(a) * 0.385, 0.45, -Math.sin(a) * 0.36); b.rotation.y = a + Math.PI / 2; body.add(b);
    for (const s of [1, -1]) { mesh(b, ball, satin, [0.095 * s, 0.03, 0], [0.095, 0.062, 0.034], [0, 0, 0.35 * s]); mesh(b, taper([[0.01 * s, 0, 0], [0.05 * s, -0.07, 0.012], [0.085 * s, -0.15, 0]], (f) => 0.02 + f * 0.018, 16, 16), satin, [0, 0, 0], [1, 1, 0.5]); }
    mesh(b, ball, satin, [0, 0.01, 0.018], [0.042, 0.042, 0.036]);
  }
  if (item.extra === 'antlers') {
    const horn = new THREE.MeshStandardMaterial({ color: '#8a5a33', roughness: 0.8 });
    for (const s of [1, -1]) { const h = new THREE.Group(); h.position.set(0.04, 0.34, 0.1 * s); h.rotation.x = 0.3 * s; head.add(h); for (const [pts, r] of [[[[0, 0, 0], [0, 0.13, 0.02 * s], [-0.01, 0.24, 0], [0, 0.33, 0.03 * s]], 0.03], [[[0, 0.12, 0.02 * s], [0, 0.17, 0.08 * s], [0, 0.24, 0.12 * s]], 0.024], [[[0, 0.2, 0], [0.02, 0.25, -0.05 * s], [0.03, 0.31, -0.07 * s]], 0.022]]) mesh(h, taper(pts, (f) => r * (1 - f * 0.35) * Math.min(1, Math.sqrt((1.001 - f) * 9)), 26, 16), horn, [0, 0, 0]); }
    const nose = new THREE.MeshStandardMaterial({ color: '#ff2b20', emissive: '#ff1a10', emissiveIntensity: 1.2, roughness: 0.3 }); mesh(head, ball, nose, [0.505, -0.045, 0], [0.062, 0.056, 0.068]);
  }
  if (item.extra === 'lights') {
    const cols = ['#ff4236', '#ffc531', '#36d06a', '#4aa8ff', '#ff6fd0'];
    for (let i = 0; i < 26; i++) { const u = (i + 0.5) / 26, y = wireY(u, WIRE[i % 2]) + 22, m = new THREE.MeshStandardMaterial({ color: cols[i % 5], emissive: cols[i % 5], roughness: 0.3 }); mesh(body, ball, m, at(Math.PI * (0.2 + 0.46 * y / H), u * Math.PI * 2, 1.03), [0.026, 0.034, 0.026]).castShadow = false; blink.push(m); }
  }
  return { body, head, arms, update: (t) => blink.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * 4 + i * 2.1) > -0.1 ? 2.4 : 0.15; }) };
}
