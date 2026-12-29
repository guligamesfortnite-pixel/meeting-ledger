// Plays with real accounts, scores and races against a throwaway database.
import { cheeseUpTo } from '../netlify/lib/fair.mjs';
import http from 'node:http';
import WebSocket from 'ws';
import { challenge } from '../src/daily.js';
import { FINISH, Level } from '../src/logic.js';
import { RUNS } from '../src/brie.js';
import { startOnline } from './dev-online.mjs';
import { farthest, shortestTime } from '../netlify/lib/fair.mjs';
import { q } from '../netlify/lib/db.mjs';

let bad = 0; const ok = (name, v) => { if (!v) bad++; console.log(`${v ? 'ok  ' : 'FAIL'} ${name}`); };
let handle; const server = http.createServer((a, b) => handle(a, b)); handle = await startOnline(server); await new Promise((r) => server.listen(0, '127.0.0.1', r));
const host = `127.0.0.1:${server.address().port}`; let ipN = 0;
function browser(ip = `10.0.0.${++ipN}`) {
  const b = { cookie: '', async call(what, body, extra = {}) {
    const r = await fetch(`http://${host}/api/${what}`, { method: body ? 'POST' : 'GET', headers: { 'x-test-ip': ip, cookie: b.cookie, ...(body ? { 'content-type': 'application/json' } : {}), ...extra }, body: body && JSON.stringify(body) }), c = r.headers.get('set-cookie');
    if (c) b.cookie = c.split(';')[0]; return { status: r.status, set: c, ...(await r.json()) };
  }, race(hello) {
    const ws = new WebSocket(`ws://${host}/live`, { headers: { cookie: b.cookie, origin: `http://${host}` } }), got = [], waits = [];
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', look: { cheese: 'swiss', sweater: 'santa' }, ...hello })));
    ws.on('message', (d) => { const m = JSON.parse(d); got.push(m); for (const w of [...waits]) if (w.t === m.t) { waits.splice(waits.indexOf(w), 1); w.done(m); } });
    return { ws, got, send: (m) => ws.send(JSON.stringify(m)), next: (t, ms = 9000) => { const i = got.findIndex((m) => m.t === t && !m.used); if (i >= 0) { got[i].used = true; return Promise.resolve(got[i]); } return new Promise((done, fail) => { waits.push({ t, done: (m) => { m.used = true; done(m); } }); setTimeout(() => fail(new Error(`no ${t}`)), ms).unref(); }); } };
  } }; return b;
}
const ago = (s) => q(`UPDATE sessions SET run_at = now() - $1::int * interval '1 second' WHERE run_at IS NOT NULL`, [s]);

const ann = browser(), ben = browser(), save = { wallet: 120, best: 640, owned: ['santa', '<b>', 'gouda'], pages: ['w1'], worn: { cheese: 'gouda', sweater: 'santa' }, evil: 'x' };
let r = await ann.call('join', { name: 'Ann', password: 'cheddar-moon-9', save });
ok('account made, progress kept and cleaned', r.me?.name === 'Ann' && r.me.save.wallet === 120 && r.me.save.owned.join() === 'santa,gouda' && !('evil' in r.me.save));
ok('cookie is hidden from scripts', /HttpOnly; Secure; SameSite=Lax/.test(r.set));
ok('password is stored only as a hash', !JSON.stringify(await q('SELECT * FROM players')).includes('cheddar') && !JSON.stringify(await q('SELECT * FROM sessions')).includes(ann.cookie.split('=')[1]));
ok('same name in other letters refused', (await ben.call('join', { name: 'aNN', password: 'another-pass-1' })).status === 409);
for (const [name, password, why] of [['ab', 'longenough1', 'short name'], ['Sh1t_head', 'longenough1', 'rude name'], ['Grandma_Brie', 'longenough1', 'reserved name'], ['<script>', 'longenough1', 'odd letters'], ['Benny', 'short', 'short password'], ['Benny', 'xBenny1234', 'name in password']]) ok(`refused: ${why}`, (await ben.call('join', { name, password })).status === 400);
ok('ordinary names pass', (await Promise.all(['Peacock', 'Dickens', 'Grapes', 'נועה', 'Scunthorp'].map((name) => browser().call('join', { name, password: 'zebra-river-5' })))).filter((o) => o.me).length >= 4);
ok('second account', (await ben.call('join', { name: 'Ben_2', password: 'brie-river-22' })).me);
const phone = browser(); ok('wrong password refused', (await phone.call('login', { name: 'ann', password: 'nope-nope' })).status === 401); ok('unknown name gives the same answer', (await phone.call('login', { name: 'zzz', password: 'nope-nope' })).error === 'Wrong name or password.');
r = await phone.call('login', { name: 'ANN', password: 'cheddar-moon-9' }); ok('log in on another device brings progress', r.me?.save.wallet === 120);
ok('save works', (await phone.call('save', { save: { ...save, wallet: 300 }, rev: r.me.rev })).rev === r.me.rev + 1);
r = await ann.call('save', { save, rev: 0 }); ok('an old copy cannot overwrite a newer one', r.status === 409 && r.save.wallet === 300);
const thief = browser('10.9.9.9'); let last; for (let i = 0; i < 10; i++) last = await thief.call('login', { name: 'ann', password: `guess-${i}` }); ok('guessing is stopped', last.status === 429); ok('the real player can still log in', (await browser().call('login', { name: 'ann', password: 'cheddar-moon-9' })).me);
ok('other websites are refused', (await ann.call('start', {}, { 'sec-fetch-site': 'cross-site' })).status === 403); ok('odd addresses are refused', (await ann.call('constructor', {})).status === 404 && (await ann.call('board?tab=__proto__')).status === 404);

// Scores
ok('no score without an account', (await browser().call('score', { x: 100, cheese: 0, seed: 1 })).status === 401); ok('no score without a run', (await ann.call('score', { x: 100, cheese: 0, seed: 1 })).status === 400);
await ann.call('start', {}); ok('impossible distance refused', /add up/.test((await ann.call('score', { x: 5000, cheese: 3, seed: 5 })).error));
await ann.call('start', {}); await ago(90); ok('impossible cheese refused', /add up/.test((await ann.call('score', { x: 300, cheese: 900, seed: 5 })).error));
await ann.call('start', {}); await ago(90); r = await ann.call('score', { x: 400, cheese: 30, seed: 5 }); ok('honest score counts', r.best === 700 && r.rank === 1 && r.better); ok('one run, one score', (await ann.call('score', { x: 400, cheese: 31, seed: 5 })).status === 400);
await ben.call('start', {}); await ago(120); r = await ben.call('score', { x: 600, cheese: 40, seed: 6 }); ok('better score goes first', r.rank === 1 && r.v === 1000);
// The cats give cheese too, more than there is on the boardwalk alone.
{ const { denCheese } = await import('../src/den.js'); let l, g, seed = 0; while (!g) { l = new Level(++seed); l.generate(1500); g = l.gates.find((o) => o.kind === 'bait'); } const x = g.x0 + 60, all = cheeseUpTo(seed, x), flat = l.cheeses.filter((c) => c.x < x + 14).length; ok('cheese from the cats is allowed', all >= flat * 0.5 + denCheese(g.den) && denCheese(g.den) > 0); }
// Swings let players choose worlds, and a mountain holds other cheese than a flat world. The server follows the same choices.
{ const live = new Level(80); live.ask = true; for (let x = 0; live.x < 2400;) { live.generate(x += 40); if (live.pending) live.choose(live.picked.length % 2 ? 16 : 15); } ok('picked worlds have the same cheese on the server', live.picked.length > 0 && live.cheeses.filter((c) => c.x < 2014).length === cheeseUpTo(80, 2000, live.picked) && cheeseUpTo(80, 2000, live.picked) !== cheeseUpTo(80, 2000)); }
for (const picks of ['nonsense', [99, -1, null, 2.5, {}], [15, 3]]) { await ann.call('start', {}); await ago(90); ok('any list of picks is safe', (await ann.call('score', { x: 200, cheese: 2, seed: 5, picks })).status === 200); }
const day = challenge(); await ann.call('start', {}); await ago(90); r = await ann.call('score', { x: 350, cheese: 10, seed: day.seed, day: day.day }); ok('daily score counts', r.rank === 1 && r.v === 450); await ann.call('start', {}); await ago(9); ok('old challenges refused', (await ann.call('score', { x: 10, cheese: 0, seed: 1, day: '2026-01-01' })).status === 400);
r = await ann.call('board?tab=best'); ok('leaderboard order and own row', r.rows.map((o) => o.name).join() === 'Ben_2,Ann' && r.rows[1].me && r.me.rank === 2 && !('id' in r.rows[0])); ok('today board', (await ben.call('board?tab=today')).rows[0].v === 450); ok('guests can look', (await browser().call('board?tab=best')).rows.length === 2);

// Races
const at = (t0) => new Promise((done) => setTimeout(done, t0));
let a = ann.race({ mode: 'make' }), room = await a.next('room'), b = ben.race({ mode: 'join', code: room.code.toLowerCase() }), [ma, mb] = await Promise.all([a.next('match'), b.next('match')]);
ok('friends meet on the same course', ma.seed === mb.seed && ma.rival.name === 'Ben_2' && mb.rival.name === 'Ann' && mb.rival.look.sweater === 'santa'); ok('a third player is turned away', (await browser().race({ mode: 'join', code: room.code }).next('no')).why === 'full'); ok('wrong code is explained', (await browser().race({ mode: 'join', code: 'ZZZZ' }).next('no')).why === 'gone');
a.send({ t: 'pos', x: 12.5, y: 1, r: 0, g: 1 }); r = await b.next('pos'); ok('rivals see each other move', r.x === 12.5); a.send({ t: 'pos', x: 'junk', y: 1, r: 0 }); a.send({ t: 'done', time: 1 }); await at(400); ok('instant finish ignored', !b.got.some((m) => m.t === 'rival') && !b.got.some((m) => m.t === 'pos' && !m.used));
const c = browser(), d = browser(), qa = c.race({ mode: 'quick' }); await qa.next('room'); const qb = d.race({ mode: 'quick' }); r = await qb.next('match'); ok('find a rival pairs two guests', /^Guest \d\d$/.test(r.rival.name));
const least = shortestTime(FINISH); console.log(`     waiting out the shortest possible race (${least} s)`); await at(Math.max(0, ma.lead + least * 1000 + 700));
a.send({ t: 'done', time: least + 0.4 }); await at(300); b.send({ t: 'done', time: least + 0.1 }); const [ra, rb] = await Promise.all([a.next('result'), b.next('result')]); ok('a photo finish goes to the faster time', rb.place === 1 && ra.place === 2 && ra.time - rb.time > 0.05);
await at(200); r = await ann.call('board?tab=wins'); ok('win counted once', r.rows.length === 1 && r.rows[0].name === 'Ben_2' && r.rows[0].v === 1);
a.send({ t: 'again' }); await b.next('again'); b.send({ t: 'again' }); r = await a.next('match'); ok('rematch on a new course', r.seed !== ma.seed); b.ws.close(); ok('leaving is noticed', await a.next('left'));
qa.send({ t: 'done', time: least + 1 }); await at(100); qa.ws.close(); await qb.next('left'); await at(100); qb.send({ t: 'done', time: 1e3 }); r = await qb.next('result'); ok('finishing first still wins after leaving', r.place === 2); ok('guests do not reach the board', (await ann.call('board?tab=wins')).rows.length === 1);

ok('delete needs the password', (await ann.call('delete', { password: 'x' })).status === 401); ok('account deleted', (await ann.call('delete', { password: 'cheddar-moon-9' })).ok); ok('nothing left behind', !(await phone.call('me')).me && (await browser().call('board?tab=today')).rows.length === 0);
await ben.call('logout', {}); ok('logged out', !(await ben.call('me')).me);

// The limits must never refuse a real run, and Grandma Brie must still know her way.
const times = []; for (const run of RUNS) times.push(run.time); ok('no real race is faster than the limit', Math.min(...times) / 1.4 > least && farthest(20) > 160);
ok('finish line is on every course', RUNS.every((o) => { const l = new Level(o.seed, false, FINISH); l.generate(FINISH + 120); return l.lines.length === 1 && l.finishX > FINISH && l.finishX < FINISH + 90; }));
console.log(bad ? `${bad} failed` : 'all online tests passed'); process.exit(bad ? 1 : 0);
