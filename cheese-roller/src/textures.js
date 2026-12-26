// Every texture in the game is painted here on canvases.
import * as THREE from 'three';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rand = (a, b) => a + Math.random() * (b - a);
function finish(c, { srgb = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Wood grain running along the v axis, returned as colour + height (for bumps).
export function wood() {
  const W = 512, H = 1024, [c, g] = canvas(W, H), [b, bg] = canvas(W, H);
  g.fillStyle = '#d9a066'; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#999'; bg.fillRect(0, 0, W, H);
  const knots = Array.from({ length: 5 }, () => ({ x: rand(60, W - 60), y: rand(100, H - 100), r: rand(12, 24) }));
  const bend = (x, y) => {
    let o = Math.sin(y / H * Math.PI * 2 + x * 0.013) * 7;
    for (const k of knots) {
      const dy = (y - k.y) / (k.r * 3.2), dx = x - k.x;
      o += Math.sign(dx || 1) * k.r * 1.25 * Math.exp(-dy * dy) * Math.exp(-Math.abs(dx) / (k.r * 2.6));
    }
    return o;
  };
  for (let i = 0; i < 190; i++) {
    const x = rand(0, W), dark = Math.random() < 0.62, a = rand(0.05, 0.3), w = rand(0.8, 4);
    for (const [ctx, col] of [[g, dark ? `rgba(126,72,30,${a})` : `rgba(255,214,154,${a})`], [bg, dark ? `rgba(20,20,20,${a * 1.3})` : `rgba(240,240,240,${a})`]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      for (const ox of [-W, 0, W]) {
        ctx.beginPath();
        for (let y = 0; y <= H; y += 16) ctx.lineTo(x + ox + bend(x, y), y);
        ctx.stroke();
      }
    }
  }
  for (const k of knots) for (let r = k.r; r > 2; r -= 3.2) {
    g.strokeStyle = `rgba(104,56,22,${0.25 + 0.4 * (1 - r / k.r)})`; g.lineWidth = 2;
    g.beginPath(); g.ellipse(k.x, k.y, r * 0.75, r * 1.5, 0, 0, 7); g.stroke();
  }
  return { map: finish(c, { repeat: true }), bump: finish(b, { srgb: false, repeat: true }) };
}

// Subtle marbling for cheese so large faces are not flat.
export function cheese() {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const x = rand(0, 512), y = rand(0, 512), r = rand(14, 60), k = g.createRadialGradient(x, y, 0, x, y, r);
    const col = Math.random() < 0.5 ? '255,214,130' : '255,255,240';
    k.addColorStop(0, `rgba(${col},.2)`); k.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(214,140,40,.28)'; g.beginPath(); g.arc(rand(0, 512), rand(0, 512), rand(1, 4), 0, 7); g.fill(); }
  return finish(c, { repeat: true });
}

// Storybook cloud: red channel = light, alpha = shape. The sky tints it.
export function cloud() {
  const W = 512, H = 256, [c, g] = canvas(W, H);
  const puffs = [], n = 7 + Math.floor(rand(0, 4));
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n, arch = Math.sin(f * Math.PI);
    puffs.push([70 + f * (W - 140) + rand(-10, 10), 172 - arch * rand(30, 62), 26 + arch * rand(26, 46)]);
  }
  for (let i = 0; i < 6; i++) puffs.push([rand(100, W - 100), rand(165, 185), rand(26, 40)]);
  puffs.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of puffs) {
    const k = g.createRadialGradient(x - r * 0.25, y - r * 0.4, r * 0.1, x, y, r);
    k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.6, 'rgba(240,240,240,.98)');
    k.addColorStop(0.88, 'rgba(212,212,212,.7)'); k.addColorStop(1, 'rgba(206,206,206,0)');
    g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const d = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, low = THREE.MathUtils.smoothstep(y, 120, 215);
    const v = d.data[i] * (1 - low * 0.46);
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] *= 1 - THREE.MathUtils.smoothstep(y, 180, 222);
  }
  g.putImageData(d, 0, 0);
  return finish(c, { srgb: false });
}

export function dot() {
  const [c, g] = canvas(64, 64), k = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(0.35, 'rgba(255,255,255,.65)'); k.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = k; g.fillRect(0, 0, 64, 64);
  return finish(c, { srgb: false });
}

export function mist() {
  const [c, g] = canvas(512, 256);
  for (let i = 0; i < 60; i++) {
    const x = rand(110, 402), y = rand(90, 166), r = rand(40, 88), k = g.createRadialGradient(x, y, 0, x, y, r);
    k.addColorStop(0, 'rgba(255,255,255,.12)'); k.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return finish(c, { srgb: false });
}

// One seamless strip of painted hills. R = light and shade, G = lit windows, A = shape.
export function stripes(a, b) {
  const [c, g] = canvas(64, 64); g.fillStyle = a; g.fillRect(0, 0, 64, 64); g.fillStyle = b;
  for (const y of [-64, 0, 64]) { g.beginPath(); g.moveTo(0, y + 32); g.lineTo(64, y - 32); g.lineTo(64, y); g.lineTo(0, y + 64); g.fill(); }
  return finish(c, { repeat: true });
}

// The home world, seen from the moon.
export function planet() {
  const [c, g] = canvas(512, 512), R = 190; g.translate(256, 256);
  let k = g.createRadialGradient(0, 0, R * 0.9, 0, 0, 252); k.addColorStop(0, 'rgba(130,190,255,.55)'); k.addColorStop(1, 'rgba(130,190,255,0)'); g.fillStyle = k; g.fillRect(-256, -256, 512, 512);
  g.beginPath(); g.arc(0, 0, R, 0, 7); g.clip(); k = g.createLinearGradient(-R, -R, R, R); k.addColorStop(0, '#6cc3ff'); k.addColorStop(1, '#2a6fd0'); g.fillStyle = k; g.fillRect(-R, -R, 2 * R, 2 * R);
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, q = r * (1 + 0.22 * Math.sin(a * 3 + x) + 0.13 * Math.sin(a * 5 + y)); g.lineTo(x + Math.cos(a) * q * 1.2, y + Math.sin(a) * q); } g.fill(); };
  blob(-70, -60, 62, '#5cbf62'); blob(-30, 40, 40, '#6cc96a'); blob(95, 10, 58, '#58b85e'); blob(60, 125, 34, '#6cc96a'); blob(70, -130, 30, '#eef8ff');
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineCap = 'round'; for (const [x, y, w, t] of [[-120, -10, 90, 16], [-60, 95, 120, 14], [20, -70, 110, 15], [70, 70, 80, 12]]) { g.lineWidth = t; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 16, x + w, y); g.stroke(); }
  k = g.createRadialGradient(-70, -80, 60, -40, -50, 300); k.addColorStop(0, 'rgba(6,8,34,0)'); k.addColorStop(0.55, 'rgba(6,8,34,.12)'); k.addColorStop(1, 'rgba(6,8,34,.92)'); g.fillStyle = k; g.fillRect(-R, -R, 2 * R, 2 * R);
  return finish(c, {});
}

export function hills(layer, style) {
  const K = style && layer < 2 ? 2 : 1, W = 2048, H = 512, [c, g] = canvas(W / K, H / K); g.scale(1 / K, 1 / K);
  const waves = [[1, 40, rand(0, 6)], [2, 34, rand(0, 6)], [3, 26, rand(0, 6)], [5, 12, rand(0, 6)], [9, 4, rand(0, 6)]];
  const amp = [1.5, 1.15, 0.9][layer];
  const top = (x) => 190 + waves.reduce((s, [f, a, p]) => s + Math.sin(x / W * 6.28318 * f + p) * a * amp, 0);
  const grey = (v, a = 1, win = 0) => `rgba(${v},${win},0,${a})`;
  g.fillStyle = grey(120); g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) g.lineTo(x, top(x));
  g.lineTo(W, H); g.fill();
  g.save(); g.clip();
  // Soft light on the crests and rolling field stripes below them.
  for (let x = 0; x < W; x += 2) {
    const y = top(x), k = g.createLinearGradient(0, y, 0, y + 120);
    k.addColorStop(0, grey(205, 0.75)); k.addColorStop(0.3, grey(170, 0.35)); k.addColorStop(1, grey(120, 0));
    g.fillStyle = k; g.fillRect(x, y - 1, 2, 121);
  }
  for (let f = 0; f < layer * 7; f++) {
    const cx = rand(0, W), w = rand(100, 230), off = rand(34, 130), tilt = rand(-0.25, 0.25), light = Math.random() < 0.5;
    for (const ox of [-W, 0, W]) for (let k = 0; k < 7; k++) {
      g.strokeStyle = grey(light ? 190 : 70, 0.13); g.lineWidth = 6;
      g.beginPath();
      for (let i = 0; i <= 20; i++) { const u = i / 20 - 0.5, x = cx + ox + u * w; g.lineTo(x, top(((x % W) + W) % W) + off + k * 11 + u * w * tilt + Math.cos(u * 3) * -12); }
      g.stroke();
    }
  }
  g.restore();
  const tree = (x, y, s) => {
    for (const ox of [-W, 0, W]) {
      if (style) { grow(x + ox, y, s, x | 0); continue; }
      g.fillStyle = grey(50); g.fillRect(x + ox - s * 0.08, y - s * 0.6, s * 0.16, s * 0.75);
      if ((x | 0) % 3 === 0) {
        for (let k = 0; k < 3; k++) { g.fillStyle = grey(62 + k * 17); g.beginPath(); const yy = y - s * (0.35 + k * 0.42), w = s * (0.5 - k * 0.11); g.moveTo(x + ox - w, yy); g.quadraticCurveTo(x + ox, yy + s * 0.1, x + ox + w, yy); g.lineTo(x + ox, yy - s * 0.75); g.fill(); }
      } else {
        g.fillStyle = grey(66); g.beginPath(); g.ellipse(x + ox, y - s, s * 0.46, s * 0.58, 0, 0, 7); g.fill();
        g.fillStyle = grey(112, 0.8); g.beginPath(); g.ellipse(x + ox - s * 0.13, y - s * 1.16, s * 0.24, s * 0.3, 0, 0, 7); g.fill();
      }
    }
  };
  // What grows on the hills of the other worlds.
  const grow = (x, y, s, n) => {
    if (style === 'snow') for (let k = 0; k < 3; k++) { const yy = y - s * (0.2 + k * 0.42), w = s * (0.5 - k * 0.11); g.fillStyle = grey(70 + k * 8); g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x + w, yy); g.lineTo(x, yy - s * 0.8); g.fill(); g.fillStyle = grey(225); g.beginPath(); g.moveTo(x - w * 0.55, yy - s * 0.34); g.lineTo(x + w * 0.45, yy - s * 0.42); g.lineTo(x, yy - s * 0.8); g.fill(); }
    else if (style === 'candy') { const r = s * (0.42 + n % 3 * 0.08), h = s * (0.9 + n % 4 * 0.2); g.fillStyle = grey(235); g.fillRect(x - s * 0.05, y - h, s * 0.1, h + 6); for (let k = 0; k < 4; k++) { g.fillStyle = grey(k % 2 ? 225 : 90 + n % 3 * 30); g.beginPath(); g.arc(x, y - h - r * 0.6, r * (1 - k * 0.24), 0, 7); g.fill(); } }
    else if (style === 'crystal') for (const [a, h] of [[-0.35, 1], [0.05, 1.7], [0.42, 1.1]]) { g.save(); g.translate(x, y + 5); g.rotate(a); const w = s * 0.17, q = s * h; for (const [side, v] of [[-1, 210], [1, 120]]) { g.fillStyle = grey(v, 1, n % 2 ? 190 : 90); g.beginPath(); g.moveTo(0, 0); g.lineTo(side * w, 0); g.lineTo(side * w, -q * 0.75); g.lineTo(0, -q); g.fill(); } g.restore(); }
    else if (style === 'coral') { const lean = (n % 5 - 2) * 0.08; if (n % 4 === 0) { g.fillStyle = grey(170); for (const k of [-0.42, 0, 0.42]) g.fillRect(x + k * s - s * 0.07, y - s * 1.5, s * 0.14, s * 1.7); g.fillStyle = grey(215); g.fillRect(x - s * 0.62, y - s * 1.68, s * 1.24, s * 0.2); g.beginPath(); g.moveTo(x - s * 0.66, y - s * 1.68); g.lineTo(x, y - s * 2.1); g.lineTo(x + s * 0.66, y - s * 1.68); g.fill(); } else { g.lineCap = 'round'; const arm = (px, py, a, l, w, d) => { const qx = px + Math.sin(a) * l, qy = py - Math.cos(a) * l; g.strokeStyle = grey(90 + d * 45); g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); if (d < 3) for (const k of [-0.5, 0.45]) arm(qx, qy, a + k, l * 0.72, w * 0.7, d + 1); else { g.fillStyle = grey(220, 1, 170); g.beginPath(); g.arc(qx, qy, w * 0.75, 0, 7); g.fill(); } }; arm(x, y + s * 0.2, lean, s * 0.62, s * 0.16, 0); } }
    else if (style === 'volcano') { if (n % 11 === 0) { const w = s * 1.5, h = s * 2.1; g.fillStyle = grey(125); g.beginPath(); g.moveTo(x - w, y + s * 0.6); g.quadraticCurveTo(x - s * 0.45, y - h * 0.6, x - s * 0.3, y - h); g.lineTo(x + s * 0.3, y - h); g.quadraticCurveTo(x + s * 0.45, y - h * 0.6, x + w, y + s * 0.6); g.fill(); g.fillStyle = grey(140, 1, 255); g.beginPath(); g.ellipse(x, y - h, s * 0.3, s * 0.09, 0, 0, 7); g.fill(); } else for (const [k, h] of [[-0.4, 0.9], [0, 1.5], [0.36, 1.1]]) { g.fillStyle = grey(60 + h * 30); g.beginPath(); g.moveTo(x + k * s - s * 0.24, y + s * 0.4); g.lineTo(x + k * s + s * 0.05, y - s * h); g.lineTo(x + k * s + s * 0.24, y + s * 0.4); g.fill(); } }
    else if (style === 'gears') { if (n % 3) { const r = s * (0.75 + n % 4 * 0.14), yy = y - r * 0.55, teeth = 12 + n % 3 * 2; g.fillStyle = grey(95 + n % 4 * 28); g.beginPath(); for (let k = 0; k <= teeth * 4; k++) { const a = k / teeth / 4 * 6.28318, q = k % 4 < 2 ? r : r * 0.83; g.lineTo(x + Math.cos(a) * q, yy + Math.sin(a) * q); } g.fill(); g.fillStyle = grey(55); g.beginPath(); g.arc(x, yy, r * 0.55, 0, 7); g.fill(); g.strokeStyle = grey(150); g.lineWidth = r * 0.15; for (let k = 0; k < 3; k++) { const a = k * 1.047 + n; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.6, yy + Math.sin(a) * r * 0.6); g.lineTo(x - Math.cos(a) * r * 0.6, yy - Math.sin(a) * r * 0.6); g.stroke(); } } else { const h = s * (1.5 + n % 5 * 0.22); g.fillStyle = grey(80); g.fillRect(x - s * 0.34, y - h, s * 0.68, h + s * 0.4); g.fillStyle = grey(150); g.fillRect(x - s * 0.42, y - h, s * 0.84, s * 0.14); g.fillStyle = grey(70); g.beginPath(); g.moveTo(x - s * 0.42, y - h); g.lineTo(x, y - h - s * 0.75); g.lineTo(x + s * 0.42, y - h); g.fill(); g.fillStyle = grey(150, 1, 255); g.beginPath(); g.arc(x, y - h + s * 0.42, s * 0.2, 0, 7); g.fill(); for (const k of [0.85, 1.15]) g.fillRect(x - s * 0.1, y - h + s * k, s * 0.2, s * 0.18); } }
    else if (style === 'city') { const w = s * (0.5 + n % 3 * 0.12), h = s * (1.1 + n % 7 * 0.3); g.fillStyle = grey(60 + n % 4 * 16); g.fillRect(x - w / 2, y - h, w, h + s * 0.6); g.fillStyle = grey(150, 1, 200); g.fillRect(x - w / 2, y - h, w * 0.06, h); if (n % 2) { g.fillStyle = grey(90); g.fillRect(x - w * 0.03, y - h - s * 0.45, w * 0.07, s * 0.45); g.fillStyle = grey(200, 1, 255); g.beginPath(); g.arc(x, y - h - s * 0.45, s * 0.05, 0, 7); g.fill(); } for (let r = 0; r * s * 0.15 < h - s * 0.1; r++) for (let k = 0; k < 3; k++) if ((r * 7 + k * 3 + n) % 5 > 1) { g.fillStyle = grey(170, 1, 150 + (r * 37 + k * 11 + n) % 105); g.fillRect(x - w * 0.34 + k * w * 0.26, y - h + s * 0.08 + r * s * 0.15, w * 0.16, s * 0.075); } }
    else if (style === 'dunes') { if (n % 3 === 0) { const h = s * (1.1 + n % 4 * 0.3), w = h * 0.95; g.fillStyle = grey(210); g.beginPath(); g.moveTo(x - w, y + s * 0.35); g.lineTo(x, y - h); g.lineTo(x + w * 0.3, y + s * 0.35); g.fill(); g.fillStyle = grey(85); g.beginPath(); g.moveTo(x + w * 0.3, y + s * 0.35); g.lineTo(x, y - h); g.lineTo(x + w, y + s * 0.35); g.fill(); g.fillStyle = grey(240, 1, 255); g.beginPath(); g.moveTo(x - w * 0.12, y - h * 0.86); g.lineTo(x, y - h); g.lineTo(x + w * 0.12, y - h * 0.86); g.fill(); } else { g.strokeStyle = grey(60); g.lineWidth = s * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y + s * 0.2); g.quadraticCurveTo(x + s * 0.05, y - s * 0.5, x + s * 0.2, y - s); g.stroke(); g.lineWidth = s * 0.08; for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; g.beginPath(); g.moveTo(x + s * 0.2, y - s); g.quadraticCurveTo(x + s * 0.2 + Math.cos(a) * s * 0.35, y - s * 1.25 + Math.sin(a) * s * 0.12, x + s * 0.2 + Math.cos(a) * s * 0.55, y - s * 0.85 + Math.sin(a) * s * 0.14); g.stroke(); } } }
    else if (style === 'mushrooms') { if (n % 3) { const h = s * (0.9 + n % 5 * 0.22), r = s * (0.42 + n % 4 * 0.1); g.fillStyle = grey(150); g.beginPath(); g.moveTo(x - r * 0.2, y + s * 0.3); g.quadraticCurveTo(x - r * 0.1, y - h * 0.5, x - r * 0.18, y - h); g.lineTo(x + r * 0.18, y - h); g.quadraticCurveTo(x + r * 0.12, y - h * 0.5, x + r * 0.24, y + s * 0.3); g.fill(); g.fillStyle = grey(110, 1, 60); g.beginPath(); g.ellipse(x, y - h + 1, r, r * 0.85, 0, Math.PI, 0); g.fill(); g.fillStyle = grey(200, 1, 230); g.beginPath(); g.ellipse(x, y - h, r * 0.96, r * 0.13, 0, 0, 7); g.fill(); for (const [a, b] of [[-0.5, 0.3], [0.1, 0.58], [0.55, 0.28]]) { g.beginPath(); g.arc(x + a * r, y - h - b * r, r * 0.1, 0, 7); g.fill(); } } else { g.fillStyle = grey(62); for (const [a, b, r] of [[-0.35, 0.9, 0.42], [0.3, 1, 0.46], [0, 1.4, 0.5]]) { g.beginPath(); g.ellipse(x + a * s, y - b * s, r * s, r * s * 0.8, 0, 0, 7); g.fill(); } g.fillRect(x - s * 0.1, y - s * 0.9, s * 0.2, s * 1.2); } }
    else if (style === 'spires') { const h = s * (1.2 + n % 5 * 0.3), w = s * 0.2; if (n % 3) { g.fillStyle = grey(150); g.fillRect(x - w, y - h, w * 2, h + s * 0.5); g.fillStyle = grey(215); g.fillRect(x - w * 1.35, y - h, w * 2.7, s * 0.1); g.fillStyle = grey(70); g.beginPath(); g.moveTo(x - w * 1.4, y - h); g.lineTo(x, y - h - s * 0.85); g.lineTo(x + w * 1.4, y - h); g.fill(); g.fillStyle = grey(200, 1, 240); g.fillRect(x - w * 0.35, y - h + s * 0.25, w * 0.7, s * 0.26); g.fillRect(x - w * 0.35, y - h + s * 0.68, w * 0.7, s * 0.2); } else { g.fillStyle = grey(200); for (const k of [-0.5, -0.17, 0.17, 0.5]) g.fillRect(x + k * s - s * 0.05, y - s * 0.95, s * 0.1, s * 1.3); g.fillRect(x - s * 0.66, y - s * 1.08, s * 1.32, s * 0.15); g.beginPath(); g.moveTo(x - s * 0.7, y - s * 1.06); g.lineTo(x, y - s * 1.5); g.lineTo(x + s * 0.7, y - s * 1.06); g.fill(); } }
    else if (style === 'jungle') { const palm = (px, h, q) => { g.strokeStyle = grey(75); g.lineWidth = s * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, y + s * 0.3); g.quadraticCurveTo(px + q * s * 0.1, y - h * 0.5, px + q * s * 0.25, y - h); g.stroke(); const X = px + q * s * 0.25; g.lineWidth = s * 0.11; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; g.strokeStyle = grey(70 + k * 14); g.beginPath(); g.moveTo(X, y - h); g.quadraticCurveTo(X + Math.cos(a) * s * 0.42, y - h - s * 0.32, X + Math.cos(a) * s * 0.72, y - h + s * 0.2 + Math.sin(a) * s * 0.12); g.stroke(); } }; if (n % 13 === 0) { for (let k = 0; k < 5; k++) { g.fillStyle = grey(120 + k * 22); const w = s * (0.95 - k * 0.17); g.fillRect(x - w, y - s * (0.35 + k * 0.33), w * 2, s * 0.36); } g.fillStyle = grey(190, 1, 220); g.fillRect(x - s * 0.13, y - s * 1.62, s * 0.26, s * 0.24); } else if (n % 2) palm(x, s * (1.2 + n % 4 * 0.2), n % 4 ? 1 : -1); else for (const [a, b, r] of [[-0.5, 0.25, 0.5], [0.45, 0.3, 0.55], [0, 0.6, 0.62]]) { g.fillStyle = grey(60 + b * 60); g.beginPath(); g.ellipse(x + a * s, y - b * s, r * s, r * s * 0.75, 0, 0, 7); g.fill(); } }
    else if (style === 'haunted') { if (n % 4 === 0) { const h = s * 1.1, w = s * 0.4, q = (n % 3 - 1) * 0.12; g.save(); g.translate(x, y + s * 0.2); g.transform(1, 0, q, 1, 0, 0); g.fillStyle = grey(70); g.fillRect(-w, -h, w * 2, h); g.beginPath(); g.moveTo(-w * 1.3, -h); g.lineTo(-w * 0.1, -h - s * 0.75); g.lineTo(w * 1.3, -h); g.fill(); g.fillRect(w * 0.4, -h - s * 0.6, w * 0.3, s * 0.5); g.fillStyle = grey(190, 1, 255); for (const [a, b] of [[-0.55, 0.75], [0.2, 0.75], [-0.18, 1.18]]) g.fillRect(a * w, -h * b, w * 0.36, s * 0.2); g.restore(); } else if (n % 4 === 1) { g.fillStyle = grey(140); for (const [a, b] of [[-0.35, 0.4], [0.05, 0.55], [0.42, 0.36]]) { g.beginPath(); g.roundRect(x + a * s - s * 0.12, y - b * s, s * 0.24, b * s + s * 0.3, [s * 0.12, s * 0.12, 0, 0]); g.fill(); } } else { g.strokeStyle = grey(52); g.lineCap = 'round'; const arm = (px, py, a, l, w, d) => { const qx = px + Math.sin(a) * l, qy = py - Math.cos(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); if (d < 3) for (const k of [-0.65, 0.5]) arm(qx, qy, a + k * (1 + (n + d) % 3 * 0.2), l * 0.68, w * 0.62, d + 1); }; arm(x, y + s * 0.2, (n % 5 - 2) * 0.07, s * 0.68, s * 0.12, 0); } }
    else if (style === 'blocks') { const w = s * 0.62, k = n % 5; if (k < 2) { for (let j = 0; j < 2 + n % 2; j++) { const X = x + (j % 2 ? 0.06 : -0.05) * s, Y = y - j * w; g.fillStyle = grey(100 + (n + j * 3) % 4 * 32); g.fillRect(X - w / 2, Y - w, w, w + (j ? 0 : s * 0.4)); g.fillStyle = grey(225); g.fillRect(X - w * 0.33, Y - w * 0.83, w * 0.66, w * 0.66); g.fillStyle = grey(110); g.beginPath(); g.arc(X, Y - w * 0.5, w * 0.2, 0, 7); g.fill(); } } else if (k < 4) { const h = s * (0.9 + n % 3 * 0.35); g.fillStyle = grey(190); g.fillRect(x - w * 0.45, y - h, w * 0.9, h + s * 0.4); g.fillStyle = grey(90); g.beginPath(); g.moveTo(x - w * 0.65, y - h); g.lineTo(x, y - h - w); g.lineTo(x + w * 0.65, y - h); g.fill(); g.fillStyle = grey(210, 1, 190); g.beginPath(); g.arc(x, y - h * 0.62, w * 0.2, Math.PI, 0); g.lineTo(x + w * 0.2, y - h * 0.35); g.lineTo(x - w * 0.2, y - h * 0.35); g.fill(); } else { for (let j = 0; j < 5; j++) { g.fillStyle = grey(90 + j * 34); g.beginPath(); g.ellipse(x, y - j * s * 0.22, w * (0.85 - j * 0.14), s * 0.13, 0, 0, 7); g.fill(); } g.beginPath(); g.arc(x, y - s * 1.2, s * 0.16, 0, 7); g.fill(); } }
    else { g.fillStyle = grey(70); g.beginPath(); g.ellipse(x, y + s * 0.5, s * 0.75, s * 0.22, 0, 0, 7); g.fill(); g.strokeStyle = grey(225); g.lineWidth = s * 0.09; g.beginPath(); g.ellipse(x, y + s * 0.53, s * 0.78, s * 0.24, 0, 0, 3.14); g.stroke(); }
  };
  const big = { coral: [16, 22, 34], volcano: [24, 30, 38], gears: [26, 32, 42], city: [38, 46, 56], dunes: [26, 34, 38], mushrooms: [22, 28, 38], spires: [26, 32, 42], jungle: [22, 28, 40], haunted: [26, 34, 46], blocks: [26, 32, 42] }[style], size = big ? big[layer] : [0, 13, 26][layer] || (style === 'crystal' ? 12 : 0);
  if (size) {
    for (let k = 0; k < (style === 'city' ? 46 : style === 'dunes' ? 15 : layer === 2 ? 22 : 34); k++) {
      const cx = rand(0, W), n = 1 + Math.floor(rand(0, 5));
      for (let i = 0; i < n; i++) { const x = (cx + i * size * rand(0.7, 1.1)) % W; tree(x, top(x) + rand(2, 14), size * rand(0.75, 1.3)); }
    }
    if (!style) for (let k = 0; k < (layer === 2 ? 5 : 7); k++) {
      const x = rand(120, W - 120), y = top(x) + size * 0.8, s = size * 1.1;
      g.fillStyle = grey(205); g.fillRect(x - s * 0.6, y - s * 0.8, s * 1.2, s * 0.95);
      g.fillStyle = grey(78); g.beginPath(); g.moveTo(x - s * 0.8, y - s * 0.75); g.lineTo(x, y - s * 1.55); g.lineTo(x + s * 0.8, y - s * 0.75); g.fill();
      g.fillStyle = grey(70); g.fillRect(x + s * 0.28, y - s * 1.5, s * 0.17, s * 0.5);
      g.fillStyle = grey(110, 1, 255); g.fillRect(x - s * 0.38, y - s * 0.52, s * 0.27, s * 0.3); g.fillRect(x + s * 0.1, y - s * 0.52, s * 0.27, s * 0.3);
    }
  }
  const t = finish(c, { srgb: false }); t.wrapS = THREE.RepeatWrapping; return t;
}

// Fades a stilt out as it sinks into the clouds.
export function fadeDown() {
  const [c, g] = canvas(4, 128), k = g.createLinearGradient(0, 0, 0, 128);
  k.addColorStop(0, '#fff'); k.addColorStop(0.35, '#ddd'); k.addColorStop(1, '#000');
  g.fillStyle = k; g.fillRect(0, 0, 4, 128);
  return finish(c, { srgb: false });
}
