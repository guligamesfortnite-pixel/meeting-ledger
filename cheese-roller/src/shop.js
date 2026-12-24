// The item shop: the cheese you collect buys new cheeses and sweaters.
import { CHEESES } from './skins.js';
import { SWEATERS } from './sweaters.js';

const $ = (id) => document.getElementById(id);
export const WEDGE = '<svg viewBox="0 0 24 24" class="wedge" aria-hidden="true"><path d="M2 15 L19 5 Q22 9 22 15 Z" fill="#ffd45a"/><path d="M2 15 H22 V20 Q22 21 21 21 H3 Q2 21 2 20 Z" fill="#ffb52e"/><circle cx="9" cy="18" r="1.6" fill="#d98a12"/><circle cx="16" cy="17.6" r="1.2" fill="#d98a12"/></svg>';

export class Shop {
  // hooks: { wear(kind, item), tab(kind), thumb(kind, item) => image url, sound(name) }
  constructor(store, hooks) {
    this.store = store; this.hooks = hooks; this.lists = { cheese: CHEESES, sweater: SWEATERS }; this.tab = 'cheese';
    this.thumbs = {}; this.load();
    for (const k of ['cheese', 'sweater']) $(`tab-${k}`).addEventListener('click', () => this.show(k));
    $('items').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.pick(b.dataset.id); });
    $('buy').addEventListener('click', () => this.buy());
  }
  // Reads what is saved. Runs again when an account's progress arrives.
  load() {
    const { store } = this; this.wallet = Math.max(0, Number(store.get('wallet', 0)) || 0);
    const saved = store.get('owned', []); this.owned = new Set(Array.isArray(saved) ? saved : []); this.owned.add('swiss').add('scarf');
    this.on = { cheese: 'swiss', sweater: 'scarf' }; const worn = store.get('worn', {});
    for (const k of ['cheese', 'sweater']) if (this.find(k, worn?.[k]) && this.owned.has(worn[k])) this.on[k] = worn[k];
    this.look = { ...this.on };
  }
  find(kind, id) { return this.lists[kind].find((i) => i.id === id); }
  save() { this.store.set('wallet', this.wallet); this.store.set('owned', [...this.owned]); this.store.set('worn', this.on); }
  earn(n) { this.wallet += n; this.save(); this.money(); }
  money() { for (const e of document.querySelectorAll('.wallet b')) e.textContent = this.wallet; }

  open() { this.look = { ...this.on }; this.money(); this.show(this.tab); }
  // Anything only tried on goes back on the shelf.
  close() { for (const k of ['cheese', 'sweater']) if (this.look[k] !== this.on[k]) { this.look[k] = this.on[k]; this.hooks.wear(k, this.find(k, this.on[k])); } }

  show(kind) {
    this.tab = kind; for (const k of ['cheese', 'sweater']) $(`tab-${k}`).setAttribute('aria-selected', k === kind);
    const box = $('items'); box.replaceChildren(...this.lists[kind].map((it) => {
      const b = document.createElement('button'); b.className = 'item'; b.dataset.id = it.id;
      b.innerHTML = '<span class="pic"></span><span class="name"></span><span class="tag"></span>'; b.children[1].textContent = it.name; return b;
    }));
    box.scrollTop = 0; this.refresh(); this.hooks.tab(kind); this.fillThumbs(kind);
  }
  // Pictures are rendered one per frame the first time a shelf is opened.
  fillThumbs(kind) {
    const list = this.lists[kind], job = this.job = {}; let i = 0;
    const next = () => {
      if (job !== this.job || i >= list.length) return; const it = list[i++], key = `${kind}.${it.id}`;
      const fresh = !this.thumbs[key], url = this.thumbs[key] ??= this.hooks.thumb(kind, it), pic = $('items').querySelector(`[data-id="${it.id}"] .pic`);
      if (pic) pic.style.backgroundImage = `url(${url})`; if (fresh) setTimeout(next, 16); else next();
    }; next();
  }
  refresh() {
    const kind = this.tab, it = this.find(kind, this.look[kind]), have = this.owned.has(it.id), worn = this.on[kind] === it.id, short = it.price - this.wallet;
    for (const b of $('items').children) {
      const id = b.dataset.id, x = this.find(kind, id), tag = b.querySelector('.tag'); b.setAttribute('aria-pressed', id === it.id); b.classList.toggle('worn', this.on[kind] === id);
      if (this.owned.has(id)) tag.textContent = this.on[kind] === id ? 'On now' : 'Yours'; else tag.innerHTML = `${WEDGE}${x.price}`;
    }
    $('iname').textContent = it.name; $('inote').textContent = kind === 'cheese' ? `Smells like: ${it.smell}` : it.note;
    const buy = $('buy'); buy.disabled = have || short > 0; buy.classList.toggle('done', have);
    buy.innerHTML = have ? (worn ? 'On now' : 'Yours') : short > 0 ? `${WEDGE}${short} more to go` : `Buy for ${WEDGE}${it.price}`;
  }
  // Tapping tries it on; things you own stay on.
  pick(id) {
    const k = this.tab, it = this.find(k, id); if (!it) return; this.look[k] = id; if (this.owned.has(id) && this.on[k] !== id) { this.on[k] = id; this.save(); }
    this.hooks.wear(k, it); this.hooks.sound('pick'); this.refresh();
  }
  buy() {
    const k = this.tab, it = this.find(k, this.look[k]); if (this.owned.has(it.id) || this.wallet < it.price) return;
    this.wallet -= it.price; this.owned.add(it.id); this.on[k] = it.id; this.save(); this.money(); this.refresh(); this.hooks.sound('buy'); this.hooks.bought?.();
  }
}
