// Talks to the server: who is logged in, saved progress and scores. The game plays on without it.
const KEYS = ['wallet', 'owned', 'worn', 'pages', 'newPages', 'best', 'daily'];
const union = (a, b) => [...new Set([...(a ?? []), ...(b ?? [])])];

// Joins progress from two devices: everything found or bought anywhere is kept, and cheese earned here is added.
export function merge(there, here, base) {
  const a = there.daily, b = here.daily, same = a && b && a.day === b.day;
  return { wallet: Math.max(0, (there.wallet ?? 0) + (here.wallet ?? 0) - (base ?? 0)), owned: union(there.owned, here.owned), pages: union(there.pages, here.pages), newPages: union(here.newPages, (there.newPages ?? []).filter((p) => !here.pages?.includes(p))),
    worn: here.worn ?? there.worn, best: Math.max(there.best ?? 0, here.best ?? 0), daily: same ? { day: a.day, best: Math.max(a.best, b.best), won: a.won || b.won } : (b?.day ?? '') > (a?.day ?? '') ? b : a ?? null };
}

export class Online {
  // hooks: changed() when someone logs in or out, loaded() when saved progress has replaced what was here.
  constructor(store, hooks) {
    this.store = store; this.hooks = hooks; this.me = null; this.edits = 0; this.busy = false; this.quiet = false; this.run = null;
    // A page opened for testing never posts scores to the real leaderboard.
    this.testing = location.hash === '#debug' && !/^(localhost|127\.)/.test(location.hostname);
    addEventListener('pagehide', () => { if (this.me && this.link.dirty) this.call('save', { save: this.gather(), rev: this.link.rev }, true).catch(() => {}); });
  }
  get link() { return this.store.get('account', null) ?? {}; }
  relink(v) { this.quiet = true; this.store.set('account', v && { ...this.link, ...v }); this.quiet = false; }
  async call(what, body, keepalive = false) {
    let r; try { r = await fetch(`/api/${what}`, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body), keepalive, signal: keepalive ? undefined : AbortSignal.timeout(15000) }); if (!/json/.test(r.headers.get('content-type') ?? '')) throw 0; } catch { throw Object.assign(new Error('Can\u2019t reach the server right now. Try again in a moment.'), { offline: true }); }
    const out = await r.json(); if (!r.ok) throw Object.assign(new Error(out.error ?? 'That didn\u2019t work.'), { status: r.status, out }); return out;
  }
  gather() { return Object.fromEntries(KEYS.map((k) => [k, this.store.get(k, null)])); }
  apply(save) { this.quiet = true; for (const k of KEYS) this.store.set(k, save[k] ?? null); this.quiet = false; this.hooks.loaded(); }

  async begin() {
    let me; try { me = (await this.call('me')).me; } catch { return; }
    if (!me) { if (this.link.name) this.relink(null); return; }
    const old = this.link, dirty = old.name === me.name && old.dirty; this.me = me;
    this.apply(dirty ? merge(me.save, this.gather(), old.base) : me.save); this.relink({ name: me.name, rev: me.rev, base: me.save.wallet ?? 0, dirty: !!dirty }); this.hooks.changed(); if (dirty) this.touched();
  }
  async join(name, password) { const guest = this.gather(), { me } = await this.call('join', { name, password, save: guest }); this.store.set('guest', null); this.enter(me); }
  async login(name, password) { const { me } = await this.call('login', { name, password }); if (!this.me) this.store.set('guest', this.gather()); this.enter(me); }
  enter(me) { this.me = me; this.relink(null); this.apply(me.save); this.relink({ name: me.name, rev: me.rev, base: me.save.wallet ?? 0, dirty: false }); this.hooks.changed(); }
  // The progress that was here before logging in comes back.
  async logout() { await this.push(); await this.call('logout', {}); this.exit(); }
  async remove(password) { await this.call('delete', { password }); this.exit(); }
  exit() { this.me = null; this.run = null; this.relink(null); this.apply(this.store.get('guest', null) ?? {}); this.store.set('guest', null); this.hooks.changed(); }

  touched() { if (this.quiet || !this.me) return; this.edits++; this.relink({ dirty: true }); clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 1500); }
  async push() {
    clearTimeout(this.timer); if (!this.me || this.busy || !this.link.dirty) return; this.busy = true;
    try {
      for (let i = 0; i < 4; i++) {
        const at = this.edits, save = this.gather();
        try { const { rev } = await this.call('save', { save, rev: this.link.rev }); this.relink({ rev, base: save.wallet ?? 0, dirty: at !== this.edits }); if (at === this.edits) break; }
        catch (e) { if (e.status !== 409) throw e; const { base } = this.link; this.relink({ rev: e.out.rev, base: e.out.save.wallet ?? 0 }); this.apply(merge(e.out.save, this.gather(), base)); }
      }
    } catch (e) { if (e.status === 401) { this.me = null; this.hooks.changed(); } } finally { this.busy = false; }
  }

  startRun(seed, day) { this.run = this.me && !this.testing ? { seed, day, began: this.call('start', {}).then(() => true, () => false) } : null; }
  // Resolves to { rank, better, best } once the score is on the leaderboard, or null.
  async endRun(x, cheese, picks) {
    const run = this.run; this.run = null; if (!run || !await run.began) return null;
    try { const r = await this.call('score', { x, cheese, seed: run.seed, day: run.day, picks }); if (this.me) this.me.best = r.best; return { ...r, day: run.day }; } catch { return null; }
  }
}
