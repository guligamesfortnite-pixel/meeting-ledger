// The world picker: while the mouse hangs on a swing, every other world is a card to choose from.
import { PAGES } from './lore.js';
import { LANDS } from './lands.js';

const $ = (id) => document.getElementById(id);
export class Picker {
  // move(world): a card is being looked at. choose(world): it was picked.
  constructor({ move, choose }) {
    this.move = move; this.choose = choose; this.box = $('pickgrid'); this.any = $('pickany'); this.isOpen = false; this.since = 0; this.cover = 0;
    addEventListener('resize', () => { if (this.isOpen) this.measure(); });
    this.any.addEventListener('click', () => this.take(this.luck)); this.any.addEventListener('focus', () => this.look(this.any)); this.any.addEventListener('pointerenter', () => this.look(this.any));
  }
  // Drawn once, before the first swing.
  prepare() {
    if (this.cards) return;
    this.cards = LANDS.filter((L) => !L.look.den).map((L, w) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'world'; b.dataset.w = w; b.style.setProperty('--glow', L.glow);
      b.innerHTML = `<svg viewBox="60 0 240 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${PAGES.find((p) => p.id === `w${w}`).pic}</svg><span></span>`; b.lastChild.textContent = L.name;
      b.addEventListener('click', () => this.take(w)); b.addEventListener('focus', () => this.look(b)); b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') this.look(b); });
      this.box.append(b); return b;
    });
  }
  // here: the world we are leaving. luck: where the swing would go by itself.
  open(here, luck) {
    this.prepare(); this.luck = luck; this.isOpen = true; this.since = performance.now(); this.on = null; this.cards.forEach((b, w) => { b.hidden = w === here; });
    document.body.classList.add('picking'); this.list = this.cards.filter((b) => !b.hidden); this.look(this.list[0], false); this.measure();
  }
  // How much of the screen the cards cover.
  measure() { this.cover = this.box.parentNode.offsetHeight / innerHeight; }
  close() { this.isOpen = false; document.body.classList.remove('picking'); if (this.box.contains(document.activeElement) || document.activeElement === this.any) document.activeElement.blur(); }
  look(b, tell = true) { if (!this.isOpen || this.on === b) return; this.on?.classList.remove('on'); this.on = b; b.classList.add('on'); if (tell) this.move(b === this.any ? this.luck : Number(b.dataset.w)); }
  // A tap or a key that was meant for the jump must not pick a world.
  take(w) { if (this.isOpen && performance.now() - this.since > 400) this.choose(w); }
  key(code) {
    if (code === 'Space' || code === 'Enter' || code === 'NumpadEnter') { this.take(this.on === this.any ? this.luck : Number(this.on.dataset.w)); return true; }
    const step = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[code]; if (!step) return false;
    const n = this.list.length, cols = getComputedStyle(this.box).gridTemplateColumns.split(' ').length, i = this.list.indexOf(this.on); let to;
    if (i < 0) to = step[1] < 0 ? this.list[n - cols] : this.list[0];
    else { const j = i + step[0] + step[1] * cols; to = step[1] && (j < 0 || j >= n) ? this.any : this.list[(j + n) % n]; }
    this.look(to); to.focus({ preventScroll: true }); return true;
  }
}
