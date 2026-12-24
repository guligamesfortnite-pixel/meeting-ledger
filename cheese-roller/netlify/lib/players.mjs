// Names, passwords and who is logged in. Shared by the accounts function and the race server.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { q } from './db.mjs';

const slowHash = promisify(scrypt), COST = { N: 32768, r: 8, p: 1, maxmem: 80 * 1024 * 1024 };
export const sha = (s) => createHash('sha256').update(s).digest('hex');
export async function hashPassword(password) { const salt = randomBytes(16).toString('hex'); return `${salt}:${(await slowHash(password.normalize('NFKC'), salt, 32, COST)).toString('hex')}`; }
export async function checkPassword(password, stored) {
  // Unknown names take just as long as known ones.
  const [salt, hash] = (stored ?? `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':'), got = await slowHash(password.normalize('NFKC'), salt, 32, COST);
  return timingSafeEqual(got, Buffer.from(hash, 'hex')) && !!stored;
}

// Everyone sees names on the leaderboard, so rude ones are refused. Add more here; names already taken are hidden from the board too.
const RUDE = ['fuck', 'shit', 'cunt', 'nigg', 'fagg', 'bitch', 'whore', 'slut', 'penis', 'vagina', 'pussy', 'asshole', 'dildo', 'porn', 'hitler', 'nazi', 'rapist', 'retard', 'pedo', 'kike', 'שרמוט', 'זונה', 'מניאק', 'היטלר', 'נאצי'];
const TAKEN = ['admin', 'administrator', 'moderator', 'netlify', 'cheeseroller', 'grandmabrie', 'guest', 'system'];
const plain = (n) => n.toLowerCase().replace(/_/g, '').replace(/[013457]/g, (d) => 'oieast'['013457'.indexOf(d)]);
export const rude = (name) => { const a = plain(name), b = a.replace(/(.)\1+/g, '$1'); return RUDE.some((w) => a.includes(w) || b.includes(w.replace(/(.)\1+/g, '$1')) && w.length > 4); };
export function badName(name) {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_\u05D0-\u05EA]{3,14}$/.test(name)) return 'Names are 3 to 14 letters, numbers or _.';
  if (rude(name) || TAKEN.includes(plain(name))) return 'Please pick a different name.';
  return '';
}

export const COOKIE = '__Host-cheese', KEEP = 180 * 86400;
export const cookie = (token) => `${COOKIE}=${token}; Path=/; Max-Age=${token ? KEEP : 0}; HttpOnly; Secure; SameSite=Lax`;
export const readCookie = (header) => new RegExp(`(?:^|; *)${COOKIE}=([a-f0-9]{64})(?:;|$)`).exec(header ?? '')?.[1];
export async function logIn(player) { const token = randomBytes(32).toString('hex'); await q('INSERT INTO sessions (token, player) VALUES ($1, $2)', [sha(token), player]); return token; }
export async function whoIs(header) {
  const token = readCookie(header); if (!token) return null;
  const [p] = await q(`SELECT p.id, p.name, p.best, p.wins, p.save, p.rev, s.run_at, s.token FROM sessions s JOIN players p ON p.id = s.player WHERE s.token = $1 AND s.used_at > now() - interval '180 days'`, [sha(token)]);
  return p ?? null;
}
