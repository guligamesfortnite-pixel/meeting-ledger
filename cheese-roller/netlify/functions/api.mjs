// Accounts, saved progress and the leaderboard. Everything lives under /api/.
import { challenge } from '../../src/daily.js';
import { cheeseUpTo, farthest } from '../lib/fair.mjs';
import { q } from '../lib/db.mjs';
import { badName, checkPassword, cookie, hashPassword, logIn, rude, sha, whoIs } from '../lib/players.mjs';

const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const no = (error, status = 400, headers) => json({ error }, status, headers);
class Stop extends Error {}

// Counts tries per key over the last hour.
async function limit(key, max, minutes) {
  await q(`DELETE FROM tries WHERE at < now() - interval '1 hour'`);
  const [{ n }] = await q(`SELECT count(*)::int AS n FROM tries WHERE key = $1 AND at > now() - $2::int * interval '1 minute'`, [key, minutes]);
  if (n >= max) throw new Stop('Too many tries. Wait a few minutes and try again.');
  await q('INSERT INTO tries (key) VALUES ($1)', [key]);
}

// Saved progress is only ever a few numbers and lists of short names.
const ids = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((s) => typeof s === 'string' && /^[a-z0-9]{1,20}$/.test(s)))].slice(0, max) : []);
const num = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v)) || 0));
function cleanSave(s) {
  s = s && typeof s === 'object' ? s : {}; const id = (v) => ids([v], 1)[0], d = s.daily;
  return { wallet: num(s.wallet, 1e7), best: num(s.best, 1e6), owned: ids(s.owned, 200), pages: ids(s.pages, 60), newPages: ids(s.newPages, 60), worn: { cheese: id(s.worn?.cheese), sweater: id(s.worn?.sweater) },
    daily: d && /^\d{4}-\d\d-\d\d$/.test(d.day) ? { day: d.day, best: num(d.best, 1e6), won: d.won === true } : null };
}
const show = (p) => ({ name: p.name, best: p.best, wins: p.wins, save: p.save, rev: p.rev });

const LISTS = {
  best: ['SELECT id, name, best AS v FROM players WHERE best > 0 ORDER BY best DESC, best_at LIMIT 60', 'SELECT count(*)::int + 1 AS n FROM players WHERE best > $1'],
  wins: ['SELECT id, name, wins AS v FROM players WHERE wins > 0 ORDER BY wins DESC, id LIMIT 60', 'SELECT count(*)::int + 1 AS n FROM players WHERE wins > $1'],
  today: ['SELECT p.id, p.name, d.score AS v FROM daily_scores d JOIN players p ON p.id = d.player WHERE d.day = $1::date ORDER BY d.score DESC, d.at LIMIT 60', 'SELECT count(*)::int + 1 AS n FROM daily_scores WHERE day = $2::date AND score > $1'],
};
async function board(tab, me) {
  const [top, above] = LISTS[tab], day = challenge().day, today = tab === 'today', rows = (await q(top, today ? [day] : [])).filter((r) => !rude(r.name)).slice(0, 50);
  let mine = null;
  if (me) { const v = today ? (await q('SELECT score FROM daily_scores WHERE day = $1::date AND player = $2', [day, me.id]))[0]?.score : me[tab]; if (v) mine = { rank: (await q(above, today ? [v, day] : [v]))[0].n, v }; }
  return { rows: rows.map((r) => ({ name: r.name, v: r.v, ...(me && r.id === me.id ? { me: true } : {}) })), me: mine };
}

const DO = {
  async join({ name, password, save }, { ip }) {
    const bad = badName(name); if (bad) return no(bad);
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) return no('Use at least 8 letters or numbers for the password.');
    if (password.toLowerCase().includes(name.toLowerCase())) return no('The password can\u2019t have your name in it.');
    await limit(`join:${ip}`, 12, 60);
    const [p] = await q('INSERT INTO players (name, key, pass, save) VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (key) DO NOTHING RETURNING id, name, best, wins, save, rev', [name, name.toLowerCase(), await hashPassword(password), JSON.stringify(cleanSave(save))]);
    if (!p) return no('That name is taken.', 409);
    return json({ me: show(p) }, 200, { 'set-cookie': cookie(await logIn(p.id)) });
  },
  async login({ name, password }, { ip }) {
    if (typeof name !== 'string' || typeof password !== 'string' || name.length > 20 || password.length > 200) return no('Wrong name or password.', 401);
    const key = name.trim().toLowerCase(); await limit(`in:${ip}`, 40, 15); await limit(`in:${ip}:${sha(key)}`, 8, 15); await limit(`in:${sha(key)}`, 100, 60);
    const [p] = await q('SELECT id, name, pass, best, wins, save, rev FROM players WHERE key = $1', [key]);
    if (!await checkPassword(password, p?.pass)) return no('Wrong name or password.', 401);
    return json({ me: show(p) }, 200, { 'set-cookie': cookie(await logIn(p.id)) });
  },
  async logout(_, { me }) { if (me) await q('DELETE FROM sessions WHERE token = $1', [me.token]); return json({ ok: true }, 200, { 'set-cookie': cookie('') }); },
  async delete({ password }, { me, ip }) {
    if (!me) return no('Log in first.', 401); await limit(`del:${ip}`, 10, 15);
    const [p] = await q('SELECT pass FROM players WHERE id = $1', [me.id]);
    if (typeof password !== 'string' || !await checkPassword(password.slice(0, 200), p.pass)) return no('Wrong password.', 401);
    await q('DELETE FROM players WHERE id = $1', [me.id]); return json({ ok: true }, 200, { 'set-cookie': cookie('') });
  },
  // Two devices can play at once: a save made from an old copy is sent back to be merged first.
  async save({ save, rev }, { me }) {
    if (!me) return no('Log in first.', 401);
    const [p] = await q('UPDATE players SET save = $1::jsonb, rev = rev + 1 WHERE id = $2 AND rev = $3 RETURNING rev', [JSON.stringify(cleanSave(save)), me.id, num(rev, 2e9)]);
    return p ? json({ rev: p.rev }) : json({ save: me.save, rev: me.rev }, 409);
  },
  async start(_, { me }) { if (!me) return no('Log in first.', 401); await q('UPDATE sessions SET run_at = now(), used_at = now() WHERE token = $1', [me.token]); return json({ ok: true }); },
  async score({ x, cheese, seed, day, picks }, { me }) {
    if (!me) return no('Log in first.', 401); if (!me.run_at) return no('No run to score.');
    x = num(x, 60000); cheese = num(cheese, 60000); const began = new Date(me.run_at), daily = day ? challenge(began) : null;
    if (daily && daily.day !== day) return no('That challenge is over.'); if (!Number.isInteger(seed)) return no('No course.');
    // One start counts for one score.
    const [run] = await q('UPDATE sessions SET run_at = NULL WHERE token = $1 AND run_at IS NOT NULL RETURNING token', [me.token]); if (!run) return no('No run to score.');
    // The 8 seconds allow for a slow connection when the run began.
    if (x > farthest(Math.min(7200, (Date.now() - began) / 1000 + 8)) || cheese > cheeseUpTo(daily ? daily.seed : seed, x, picks)) return no('That score doesn\u2019t add up.');
    const score = x + cheese * 10;
    await q('UPDATE players SET best = $1, best_at = now() WHERE id = $2 AND best < $1', [score, me.id]);
    if (daily) await q('INSERT INTO daily_scores (day, player, score) VALUES ($1::date, $2, $3) ON CONFLICT (day, player) DO UPDATE SET score = excluded.score, at = now() WHERE daily_scores.score < excluded.score', [day, me.id, score]);
    const tab = daily ? 'today' : 'best', better = daily ? null : score > me.best, best = Math.max(me.best, score);
    return json({ best, better, ...(await board(tab, { ...me, best })).me });
  },
};

export default async function api(req, context) {
  const url = new URL(req.url), what = url.pathname.replace(/^\/api\/|\/$/g, '');
  try {
    if (req.method === 'GET') {
      const me = await whoIs(req.headers.get('cookie'));
      if (what === 'me') return json({ me: me && show(me) });
      if (what === 'board' && Object.hasOwn(LISTS, url.searchParams.get('tab'))) return json(await board(url.searchParams.get('tab'), me));
      return no('Not found', 404);
    }
    if (req.method !== 'POST' || !Object.hasOwn(DO, what)) return no('Not found', 404);
    // Only this game's own pages may ask for changes.
    if (!(req.headers.get('content-type') ?? '').startsWith('application/json') || !['same-origin', null].includes(req.headers.get('sec-fetch-site'))) return no('Not allowed', 403);
    const text = await req.text(); if (text.length > 12000) return no('Too big', 413);
    let body; try { body = JSON.parse(text || '{}'); } catch { return no('Not allowed'); }
    return await DO[what](body && typeof body === 'object' ? body : {}, { me: await whoIs(req.headers.get('cookie')), ip: sha(String(context?.ip ?? '')).slice(0, 24) });
  } catch (e) {
    if (e instanceof Stop) return no(e.message, 429);
    console.error(what, e); return no('Something went wrong. Try again in a moment.', 500);
  }
}
export const config = { path: '/api/*' };
