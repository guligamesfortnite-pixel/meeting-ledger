// The eight powers: three that help and five that cause trouble. Names, times and pictures.
const ball = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
const mouse = (x, y) => [[ball(x - 7, y - 7, 5.4) + ball(x + 7, y - 7, 5.4), '#ffb3bf', '#5b4a55', 2.5], [ball(x, y, 9), '#e9dfe2', '#5b4a55', 2.5], [ball(x - 3.2, y - 1, 1.5) + ball(x + 3.2, y - 1, 1.5), '#2b1d26'], [ball(x, y + 3.4, 1.7), '#ff6f8b']];
// Each picture is a list of [path, fill, outline, outline width] in a 64 by 64 box.
export const POWERS = {
  magnet: { name: 'Magnet', shout: 'Cheese magnet!', good: true, time: 8, art: [['M13 12 V34 A19 19 0 0 0 51 34 V12 H38 V34 A6 6 0 0 1 26 34 V12 Z', '#f04438', '#7c1712', 4], ['M13 12 H26 V23 H13 Z M38 12 H51 V23 H38 Z', '#ffffff', '#7c1712', 3]] },
  fast: { name: 'Speed', shout: 'Super speed!', good: true, time: 6, art: [['M38 5 L13 36 H28 L24 59 L51 26 H35 Z', '#ffd83a', '#8a5200', 4]] },
  double: { name: 'Double jump', shout: 'Double jump!', good: true, time: 9, art: [['M14 33 L32 14 L50 33 M14 52 L32 33 L50 52', null, '#1b5f8f', 15], ['M14 33 L32 14 L50 33 M14 52 L32 33 L50 52', null, '#ffffff', 8]] },
  slow: { name: 'Slow', shout: 'So slow...', time: 5, art: [['M8 50 H46 Q56 49 54 33', null, '#5d3a18', 13], ['M8 50 H46 Q56 49 54 33', null, '#ffe2a8', 8], ['M53 30 L49 19 M55 30 L60 20', null, '#ffe2a8', 3.5], [ball(27, 32, 16), '#e58a45', '#5d3a18', 4], ['M27 32 C27 27 35 27 35 33 C35 42 19 42 18 32 C18 23 28 20 34 23', null, '#5d3a18', 3.5]] },
  vanish: { name: 'No cheese', shout: 'No cheese!', time: 7, art: [['M7 38 L47 13 Q57 22 57 38 Z', '#ffdc5e', '#7a4708', 4], ['M7 38 H57 V51 H7 Z', '#ffb42e', '#7a4708', 4], ['M11 10 L53 56', null, '#ffffff', 12], ['M11 10 L53 56', null, '#e3262e', 7]] },
  dizzy: { name: 'Dizzy', shout: 'Dizzy!', time: 6, art: [['M32 33 C32 26 43 26 43 35 C43 46 24 47 22 33 C20 16 43 10 51 25 C59 43 42 58 26 54', null, '#2f6b1a', 12], ['M32 33 C32 26 43 26 43 35 C43 46 24 47 22 33 C20 16 43 10 51 25 C59 43 42 58 26 54', null, '#c9f56a', 6.5]] },
  blind: { name: 'Lights out', shout: 'Lights out!', time: 5, art: [['M5 32 Q32 7 59 32 Q32 57 5 32 Z', '#ffffff', '#1d1626', 4], [ball(32, 32, 9), '#1d1626'], ['M12 54 L52 10', null, '#ffffff', 11], ['M12 54 L52 10', null, '#1d1626', 6]] },
  triple: { name: 'Seeing triple', shout: 'Seeing triple!', time: 7, art: [...mouse(32, 20), ...mouse(17, 44), ...mouse(47, 44)] },
};
export const GOOD = Object.keys(POWERS).filter((k) => POWERS[k].good), BAD = Object.keys(POWERS).filter((k) => !POWERS[k].good);

export const icon = (kind) => `<svg viewBox="0 0 64 64" aria-hidden="true">${POWERS[kind].art.map(([d, fill, line, w]) => `<path d="${d}" fill="${fill ?? 'none'}"${line ? ` stroke="${line}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke"` : ''}/>`).join('')}</svg>`;

// Good powers float in round golden bubbles, bad ones in spiky purple ones.
export function badge(kind) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), good = POWERS[kind].good; g.translate(S / 2, S / 2);
  g.beginPath(); if (good) g.arc(0, 0, 108, 0, 7); else for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, r = i % 2 ? 94 : 122; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  const k = g.createRadialGradient(-30, -40, 10, 0, 0, 118); for (const [at, col] of good ? [[0, '#d8fff4'], [0.6, '#4fd0b8'], [1, '#16877a']] : [[0, '#e3b6ff'], [0.6, '#9147d1'], [1, '#4d1a85']]) k.addColorStop(at, col);
  g.fillStyle = k; g.fill(); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = good ? '#ffd968' : '#2d0d52'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-46, -62, 26, 13, -0.7, 0, 7); g.fill();
  g.scale(2.2, 2.2); g.translate(-32, -32);
  for (const [d, fill, line, w] of POWERS[kind].art) { const p = new Path2D(d); if (line) { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); } if (fill) { g.fillStyle = fill; g.fill(p); } }
  return c;
}
