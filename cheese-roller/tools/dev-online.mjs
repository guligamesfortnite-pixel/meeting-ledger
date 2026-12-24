// Runs the online parts on this computer: a throwaway database, the accounts function and the race server.
import { NetlifyDB } from '@netlify/database-dev';
import { fileURLToPath } from 'node:url';

export async function startOnline(server, folder) {
  const db = new NetlifyDB({ logger: () => {}, directory: folder }); process.env.NETLIFY_DB_URL = await db.start(); process.env.NETLIFY_DB_DRIVER = 'server';
  await db.applyMigrations(fileURLToPath(new URL('../netlify/database/migrations', import.meta.url)));
  const { default: api } = await import('../netlify/functions/api.mjs'), { upgrade } = await import('../netlify/lib/races.mjs'); server.on('upgrade', upgrade);
  return async (req, res) => {
    const body = await new Promise((done) => { const parts = []; req.on('data', (d) => parts.push(d)).on('end', () => done(Buffer.concat(parts))); });
    const out = await api(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body: req.method === 'GET' ? undefined : body }), { ip: req.headers['x-test-ip'] ?? '127.0.0.1' });
    res.writeHead(out.status, Object.fromEntries(out.headers)).end(Buffer.from(await out.arrayBuffer()));
  };
}
