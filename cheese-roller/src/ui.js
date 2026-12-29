// Score, weather corner, charge bar, buttons and the hand-drawn logo.
import { POWERS, icon } from './powers.js';
import { clock } from './sheets.js';

const $ = (id) => document.getElementById(id);

// The seven letters of the title, drawn as thick rounded strokes.
const GLYPH = {
  C: 'M58 24 C44 6 14 12 12 48 C11 84 42 94 59 74', H: 'M14 12 V88 M56 10 V88 M14 51 H56', E: 'M54 14 H15 V86 H56 M15 50 H48',
  S: 'M54 22 C42 6 14 12 16 31 C18 50 54 46 55 67 C56 90 24 94 12 76', R: 'M14 88 V13 H34 C62 13 62 50 34 51 H16 M34 51 L58 88', O: 'M36 11 C2 11 2 89 36 89 C70 89 70 11 36 11 Z', L: 'M15 12 V86 H54',
};
const HOLES = { C: [[13, 58, 5], [38, 14, 3.4]], H: [[14, 30, 4.6], [56, 68, 5]], E: [[15, 70, 4.8], [40, 14, 3.4]], S: [[34, 46, 4.4], [50, 78, 3.4]], R: [[14, 66, 4.8], [48, 24, 3.6]], O: [[11, 42, 4.8], [58, 68, 4]], L: [[15, 36, 4.8], [38, 86, 3.6]] };

function logo() {
  const word = (w, y, scale) => { let x = 0; const step = 77 * scale, width = step * w.length; return [...w].map((c, i) => { x = 300 - width / 2 + i * step; const f = i - (w.length - 1) / 2; return [c, x, y + f * f * 2.6, f * 2.6, scale]; }); };
  const all = [...word('CHEESE', 12, 1.12), ...word('ROLLER', 132, 1.12)];
  const layer = (fn) => all.map(([c, x, y, r, s], i) => `<g transform="translate(${x} ${y}) rotate(${r} 36 50) scale(${s})"><g class="l" style="animation-delay:${-i * 0.27}s">${fn(c)}</g></g>`).join('');
  const st = (c, w, col, extra = '') => `<path d="${GLYPH[c]}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
  return `<svg viewBox="0 0 600 262" aria-hidden="true"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffe680"/><stop offset=".55" stop-color="#ffc63a"/><stop offset="1" stop-color="#ff9f1f"/></linearGradient></defs>
    ${layer((c) => st(c, 36, '#5a2f16') + st(c, 36, '#5a2f16', 'transform="translate(0 7)"'))}
    ${layer((c) => st(c, 23, '#d97a10', 'transform="translate(0 3.5)"') + st(c, 22, 'url(#lg)') + st(c, 3.6, '#fff6cf', 'transform="translate(-4 -5.5)" opacity=".85"') + HOLES[c].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d07d12"/><circle cx="${x + 0.6}" cy="${y + 1.2}" r="${r * 0.74}" fill="#f0a024"/>`).join(''))}</svg>`;
}

const cloudPath = 'M13 34 a8 8 0 0 1 1-16 a11 11 0 0 1 21-2 a9 9 0 0 1 1 18 Z';
const sun = (x, y, r, col = '#ffd045') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>` + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${x + c * r * 1.4} ${y + s * r * 1.4} L${x + c * r * 1.85} ${y + s * r * 1.85}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }).join('');
const cloud = (c = '#fff', dy = 0) => `<path d="${cloudPath}" fill="${c}" transform="translate(0 ${dy})"/>`;
const drops = '<path d="M16 36 l-3 7 M25 36 l-3 7 M34 36 l-3 7" stroke="#8fd0ff" stroke-width="3" stroke-linecap="round"/>';
const ICON = {
  clear: sun(24, 24, 10), partly: sun(31, 16, 8) + cloud('#fff', 5), cloud: `<g transform="translate(8 -6) scale(.85)">${cloud('#c9d6e6')}</g>${cloud('#fff', 6)}`,
  sunset: `${sun(24, 27, 10, '#ff9d4d')}<path d="M4 33 H44 V46 H4 Z" fill="#5a2f16" opacity=".0"/><path d="M6 40 H42 M13 46 H35" stroke="#ffd9a0" stroke-width="3" stroke-linecap="round"/>`,
  moon: '<path d="M31 6 a19 19 0 1 0 12 26 a15 15 0 0 1 -12 -26 Z" fill="#fff0bd"/><path d="M38 8 l1.4 3.6 l3.6 1.4 l-3.6 1.4 l-1.4 3.6 l-1.4 -3.6 l-3.6 -1.4 l3.6 -1.4 Z" fill="#fff"/>',
  rain: cloud('#e4edf8', -2) + drops, storm: cloud('#aab6cf', -3) + '<path d="M26 27 l-8 11 h6 l-3 9 l10 -13 h-6 l4 -7 Z" fill="#ffd045"/>',
  fog: '<path d="M8 14 H36 M13 22 H42 M6 30 H34 M14 38 H40" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
};
const SPEAKER = '<path d="M4 9.5 H8 L13 5 V19 L8 14.5 H4 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>';

export class UI {
  constructor() { this.shown = {}; $('logo').innerHTML = logo(); }
  text(id, v) { if (this.shown[id] !== v) { this.shown[id] = v; $(id).textContent = v; } }
  state(s) { document.body.className = s; }
  score(n, cheese, best) { this.text('score', String(n)); this.text('cheese', String(cheese)); this.text('best', String(best)); }
  speed(v) { this.text('speed', `${v.toFixed(1)}\u00d7`); }
  // One badge per active power, with a ring that runs out.
  powers(fx) {
    const box = $('fx'), on = Object.keys(fx).filter((k) => fx[k] > 0), key = on.join();
    if (key !== this.fxKey) { this.fxKey = key; box.innerHTML = on.map((k) => `<div class="fx ${POWERS[k].good ? 'good' : 'bad'}"><span class="dial">${icon(k)}</span><b>${POWERS[k].name}</b></div>`).join(''); }
    on.forEach((k, i) => { box.children[i].firstElementChild.style.setProperty('--left', `${Math.round(fx[k] / POWERS[k].time * 360)}deg`); });
  }
  // Hearts left and how strong the king still is (null while he is not there).
  den(hearts, king) {
    if (this.hearts !== hearts) { this.hearts = hearts; const h = $('hearts'); h.setAttribute('aria-label', `${hearts} of 3 hearts left`); if (!h.children.length) h.innerHTML = '<svg viewBox="0 0 40 36"><path d="M20 33 C6 23 2 17 2 11 C2 5 7 2 11 2 C15 2 18 4 20 8 C22 4 25 2 29 2 C33 2 38 5 38 11 C38 17 34 23 20 33 Z"/></svg>'.repeat(3); [...h.children].forEach((e, i) => e.classList.toggle('lost', i >= hearts)); }
    $('king').hidden = king === null; if (king !== null) $('king').querySelector('i').style.transform = `scaleX(${Math.max(0, king)})`;
  }
  heat(v, hot) { const e = $('heat'), k = Math.round(v * 100); if (this.shown.heat === k && this.shown.hot === hot) return; this.shown.heat = k; this.shown.hot = hot; e.firstElementChild.style.transform = `scaleX(${k / 100})`; e.classList.toggle('some', k > 0); e.classList.toggle('hot', hot); }
  tip(msg) { const e = $('dentip'); if (msg) e.textContent = msg; e.classList.toggle('on', !!msg); }
  toast(msg) { const e = $('toast'); e.textContent = msg; e.classList.remove('go-now'); void e.offsetWidth; e.classList.add('go-now'); }
  pop() { const e = $('score'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  charge(on, v, x, y) {
    const e = $('charge'); e.classList.toggle('on', on); if (!on) return;
    e.style.transform = `translate(${x}px, ${y}px)`; e.classList.toggle('full', v >= 1); e.firstElementChild.style.clipPath = `inset(0 ${(1 - Math.max(0.06, v)) * 100}% 0 0 round 99px)`;
  }
  weather(time, w, forced) {
    this.text('clock', time);
    this.text('wtext', forced ? `Test sky: ${w.label}` : ['Israel', w.label, Number.isFinite(w.temp) ? `${Math.round(w.temp)}°` : ''].filter(Boolean).join(', '));
    if (this.icon !== w.icon) { this.icon = w.icon; $('wicon').innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${ICON[w.icon]}</svg>`; }
  }
  muted(m) { const b = $('mute'); b.setAttribute('aria-label', m ? 'Turn sound on' : 'Mute sound'); b.setAttribute('aria-pressed', m); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${SPEAKER}${m ? '<path d="M16.5 9.5 L21.5 14.5 M21.5 9.5 L16.5 14.5" stroke="#e5473f" stroke-width="2.2" stroke-linecap="round"/>' : '<path d="M16 9 Q18 12 16 15 M18.6 6.6 Q22.4 12 18.6 17.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'}</svg>`; }
  race(me, them, seconds, first) {
    const at = (id, f) => { $(id).style.left = `${Math.min(1, Math.max(0, f)) * 100}%`; }; at('rme', me); at('rthem', them);
    this.text('rplace', first ? '1st' : '2nd'); this.text('rclock', clock(seconds));
  }
  daily(d, rec, left, wedge) {
    this.text('dday', `${d.label}. Everyone gets the same course.`); this.text('dgoal', String(d.goal)); this.text('dbest', rec.best ? String(rec.best) : 'None yet');
    this.text('dnote', `${rec.won ? 'You beat today\u2019s goal!' : 'Try as often as you like.'} New course in ${left}.`);
    const prize = `${rec.won ? 'Won ' : ''}${wedge}${d.bonus}`; if (this.shown.dprize !== prize) { this.shown.dprize = prize; $('dprize').innerHTML = prize; }
  }
  over({ title, score, detail, earned }) { this.text('earned', `+${earned}`); this.text('why', title); this.text('final', String(score)); this.text('detail', detail); }
}
