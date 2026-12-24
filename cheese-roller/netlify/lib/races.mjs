// The race rooms. Two players roll down the same course and see each other live; the server keeps time.
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { FINISH } from '../../src/logic.js';
import { q } from './db.mjs';
import { shortestTime } from './fair.mjs';
import { whoIs } from './players.mjs';

export const LEAD = 3600, SLACK = 1.5;       // ms of countdown; seconds a finish message may be late
const LETTERS = 'BCDFGHJKMNPQRTVWXZ', LONGEST = 5 * 60e3, MAX = 180;
const rooms = new Map(), sockets = new Set(); let beat = null;
const send = (p, m) => { if (p?.ws.readyState === 1) p.ws.send(JSON.stringify(m)); };
const word = (v) => (typeof v === 'string' && /^[a-z]{1,20}$/.test(v) ? v : '');
const other = (p) => p.room?.players.find((o) => o !== p);

function newCode() { let c; do c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; }
function enter(p, room) { room.players.push(p); p.room = room; p.again = false; if (room.players.length === 2) start(room); }
function start(room) {
  clearTimeout(room.timer); clearTimeout(room.end); room.seed = randomInt(2 ** 31); room.t0 = Date.now() + LEAD; room.racing = true; room.decided = false; room.gone = null;
  room.players.forEach((p, i) => { const o = room.players[1 - i]; p.time = null; p.again = false; send(p, { t: 'match', seed: room.seed, lead: LEAD, rival: { name: o.name, look: o.look } }); });
  room.end = setTimeout(() => { for (const p of room.players) p.ws.close(1000, 'time'); }, LONGEST + LEAD);
}
// The winner is certain once a slower finish could no longer beat them. Someone who left still counts if they finished first.
function settle(room) {
  const all = [...room.players, ...(room.gone ? [room.gone] : [])], first = all.filter((p) => p.time != null).sort((p, o) => p.time - o.time)[0]; if (!first) return;
  const tie = all.every((p) => p.time != null) && Math.abs(all[0].time - all[1].time) < 0.02;
  for (const p of room.players) send(p, { t: 'result', place: tie ? 0 : p === first ? 1 : 2, time: p.time, rival: all.find((o) => o !== p)?.time ?? null, left: !!room.gone });
  if (room.decided) return; room.decided = true; const loser = all.find((p) => p !== first);
  if (!tie && first.id && loser?.id && loser.id !== first.id) q('UPDATE players SET wins = wins + 1 WHERE id = $1', [first.id]).catch((e) => console.error('win', e));
}
function leave(p) {
  const room = p.room; if (!room) return; p.room = null; room.players = room.players.filter((o) => o !== p);
  if (!room.players.length) { clearTimeout(room.timer); clearTimeout(room.end); rooms.delete(room.code); return; }
  room.gone = p; for (const o of room.players) send(o, { t: 'left' });
  if (room.racing && !room.decided && room.players[0].time != null) { clearTimeout(room.timer); settle(room); }
}

const ON = {
  hello(p, m) {
    if (p.room) return; p.look = { cheese: word(m.look?.cheese), sweater: word(m.look?.sweater) };
    if (m.mode === 'join') {
      const room = rooms.get(String(m.code ?? '').toUpperCase());
      if (!room || room.players.length !== 1 || room.t0) { send(p, { t: 'no', why: room ? 'full' : 'gone' }); return; }
      enter(p, room); return;
    }
    if (m.mode === 'quick') { const open = [...rooms.values()].find((r) => r.quick && !r.t0 && r.players.length === 1 && (!p.id || r.players[0].id !== p.id)); if (open) { enter(p, open); return; } }
    const room = { code: newCode(), quick: m.mode === 'quick', players: [] }; rooms.set(room.code, room); enter(p, room); send(p, { t: 'room', code: room.code });
  },
  pos(p, m) { const n = [m.x, m.y, m.r].map(Number); if (p.room?.racing && n.every((v) => Math.abs(v) < 1e5)) send(other(p), { t: 'pos', x: n[0], y: n[1], r: n[2], g: m.g ? 1 : 0, d: m.d === 2 ? 2 : m.d ? 1 : 0 }); },
  done(p, m) {
    const room = p.room, gone = (Date.now() - room?.t0) / 1000; if (!room?.racing || p.time != null || !(gone > shortestTime(FINISH))) return;
    p.time = Math.round(Math.min(gone, Math.max(gone - SLACK, Number(m.time) || gone)) * 100) / 100; const o = other(p); send(o, { t: 'rival', time: p.time });
    if (!o) settle(room); else if (o.time != null) { clearTimeout(room.timer); settle(room); } else room.timer = setTimeout(() => settle(room), SLACK * 1000 + 100);
  },
  again(p) { const o = other(p); if (!o || p.time == null && !p.room.decided) return; p.again = true; if (o.again) start(p.room); else send(o, { t: 'again' }); },
};

const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
export async function upgrade(req, socket, head) {
  socket.on('error', () => {});
  if (!/^\/live\/?(\?|$)/.test(req.url) || sockets.size >= MAX) { socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n'); return; }
  // Another website may not use a player's login; without a login everyone races as a guest.
  let me = null, home = ''; try { home = new URL(req.headers.origin).host; } catch { /* no origin, so no login */ }
  if ([req.headers.host, req.headers['x-forwarded-host']].includes(home) || process.env.URL && new URL(process.env.URL).host === home) try { me = await whoIs(req.headers.cookie); } catch (e) { console.error('who', e); }
  wss.handleUpgrade(req, socket, head, (ws) => {
    const p = { ws, id: me?.id ?? null, name: me?.name ?? `Guest ${randomInt(10, 100)}`, look: {}, room: null, live: true, budget: 60 }; sockets.add(p);
    beat ??= setInterval(() => { for (const o of sockets) { if (!o.live) o.ws.terminate(); else { o.live = false; o.budget = 400; o.ws.ping(); } } }, 12e3);
    ws.on('pong', () => { p.live = true; });
    ws.on('message', (data) => { p.live = true; if (--p.budget < 0) { ws.close(1008, 'slow down'); return; } let m; try { m = JSON.parse(data); } catch { return; } if (m && Object.hasOwn(ON, m.t)) ON[m.t](p, m); });
    ws.on('error', () => {}); ws.on('close', () => { sockets.delete(p); leave(p); if (!sockets.size) { clearInterval(beat); beat = null; } });
    p.budget = 400; send(p, { t: 'hi', name: p.name });
  });
}
export function closeAll() { for (const p of sockets) p.ws.close(1012, 'restart'); }
