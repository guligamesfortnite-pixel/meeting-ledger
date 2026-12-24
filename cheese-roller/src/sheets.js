// The cards for racing, the leaderboard and accounts.
const $ = (id) => document.getElementById(id), text = (id, v) => { $(id).textContent = v; };
export const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export class Sheets {
  // hooks: sound(name), closed(id), and what the race buttons do: quick(), invite(), join(code), brie(), again(), back()
  constructor(online, hooks) {
    this.online = online; this.hooks = hooks; this.id = null; this.tab = 'best'; this.mode = 'login';
    const click = (id, fn) => $(id).addEventListener('click', fn);
    click('rquick', () => hooks.quick()); click('rinvite', () => hooks.invite()); click('rbrie', () => hooks.brie()); click('ragain', () => hooks.again()); click('rback', () => this.close()); click('bback', () => this.close()); click('aback', () => this.close());
    $('rform').addEventListener('submit', (e) => { e.preventDefault(); const c = $('rcode').value.trim().toUpperCase(); if (c.length === 4) hooks.join(c); else { text('rnote', 'A race code has 4 letters.'); } });
    click('rcopy', async () => { try { await navigator.clipboard.writeText(this.link); text('rcopy', 'Copied!'); } catch { text('rcopy', 'Copying is blocked'); } setTimeout(() => text('rcopy', 'Copy the link'), 2000); });
    for (const t of ['best', 'today', 'wins']) click(`b-${t}`, () => { this.tab = t; hooks.sound('pick'); this.board(); });
    click('bjoin', () => this.account('join'));
    click('a-login', () => this.account('login')); click('a-join', () => this.account('join'));
    $('aform').addEventListener('submit', (e) => { e.preventDefault(); this.submit(); });
    click('aout', async () => { await this.work($('aout'), () => online.logout()); }); click('adel', () => { $('dform').hidden = false; $('adel').hidden = true; $('dpass').focus(); });
    $('dform').addEventListener('submit', (e) => { e.preventDefault(); this.work($('dgo'), async () => { await online.remove($('dpass').value); $('dpass').value = ''; }); });
  }
  show(id) { if (this.id) document.body.classList.remove(this.id); this.id = id; document.body.classList.add('sheet', id); }
  close(quiet) { if (!this.id) return; const id = this.id; document.body.classList.remove('sheet', id); this.id = null; document.activeElement?.blur(); if (!quiet) this.hooks.closed(id); }

  // Racing. view: menu, wait, invite, friend, end
  race(view, title, note = '') { this.show('race'); $('race').dataset.view = view; text('rtitle', title); text('rnote', note); $('rbrie').hidden = true; if (view === 'menu') $('rcode').value = ''; text('rback', view === 'end' ? 'Done' : 'Back'); }
  invite(code) { this.link = `${location.origin}${location.pathname}#race=${code}`; text('rroom', code); }
  offerBrie(note) { $('rbrie').hidden = false; if (note) text('rnote', note); }
  times(mine, name, rival) { $('rtimes').replaceChildren(...[['You', mine], [name, rival]].sort((a, b) => (a[1] ?? 1e9) - (b[1] ?? 1e9)).map(([n, t]) => { const d = document.createElement('div'), a = document.createElement('bdi'), b = document.createElement('b'); a.textContent = n; b.textContent = typeof t === 'number' ? clock(t) : t ?? 'Still rolling'; d.append(a, b); return d; })); }
  again(label, off) { text('ragain', label); $('ragain').disabled = !!off; }

  async board() {
    this.show('board'); for (const t of ['best', 'today', 'wins']) $(`b-${t}`).setAttribute('aria-selected', t === this.tab);
    const tab = this.tab, list = $('blist'); $('bjoin').hidden = true; text('bnote', 'Loading\u2026'); list.replaceChildren();
    let r; try { r = await this.online.call(`board?tab=${tab}`); } catch (e) { if (this.tab === tab) text('bnote', e.message); return; }
    if (this.id !== 'board' || this.tab !== tab) return;
    const row = (rank, name, v, me) => { const li = document.createElement('li'); if (me) li.className = 'mine'; for (const [tag, s] of [['span', rank], ['bdi', name], ['b', v]]) { const e = document.createElement(tag); e.textContent = s; li.append(e); } return li; };
    list.replaceChildren(...r.rows.map((o, i) => row(i + 1, o.name, o.v, o.me))); if (r.me && !r.rows.some((o) => o.me)) list.append(row(r.me.rank, this.online.me?.name ?? 'You', r.me.v, true)); list.scrollTop = 0;
    const empty = { best: 'Nobody is here yet. Be the first!', today: 'Nobody has a score today yet. Be the first!', wins: 'No races won yet. Be the first!' }[tab];
    text('bnote', !r.rows.length ? empty : this.online.me && !r.me ? { best: 'Finish a run to get on the list.', today: 'Play today\u2019s challenge to get on the list.', wins: 'Win a race to get on the list.' }[tab] : ''); $('bjoin').hidden = !!this.online.me;
  }

  account(mode) {
    this.show('account'); const me = this.online.me; $('account').dataset.view = me ? 'me' : 'form'; $('dform').hidden = true; $('adel').hidden = false; text('derror', '');
    if (me) { text('atitle', me.name); text('abest', me.best || 'None yet'); text('awins', me.wins); return; }
    if (mode) this.mode = mode; const join = this.mode === 'join'; text('atitle', join ? 'Make an account' : 'Log in'); for (const t of ['login', 'join']) $(`a-${t}`).setAttribute('aria-selected', t === this.mode);
    text('ago', join ? 'Make my account' : 'Log in'); text('aerror', ''); $('apass').autocomplete = join ? 'new-password' : 'current-password';
    text('ahint', join ? 'Everyone sees your name, so don\u2019t use your real one. Use a password you use nowhere else, and write it down: a lost one can\u2019t be brought back.' : 'Your cheese, skins and story pages come with you.');
  }
  async submit() {
    const name = $('aname').value.trim(), pass = $('apass').value, join = this.mode === 'join';
    if (!name || !pass) { text('aerror', 'Fill in both boxes.'); return; }
    await this.work($('ago'), async () => { await (join ? this.online.join(name, pass) : this.online.login(name, pass)); $('apass').value = ''; });
  }
  async work(button, fn) { if (button.disabled) return; button.disabled = true; text('aerror', ''); text('derror', ''); try { await fn(); this.hooks.sound('buy'); if (this.id === 'account') this.account(); } catch (e) { text('aerror', e.message); text('derror', e.message); } finally { button.disabled = false; } }
}
