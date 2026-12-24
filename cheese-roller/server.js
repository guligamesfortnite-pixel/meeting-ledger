// Tiny local server: `npm start` serves the game and opens it. After `npm install` it also runs accounts, the leaderboard and races.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
let port = Number(process.env.PORT) || 5173;

let online = null;
const server = http.createServer(async (req, res) => {
  if (online && req.url.startsWith('/api/')) { online(req, res).catch((e) => { console.error(e); res.writeHead(500).end(); }); return; }
  try {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(root, url === '/' ? 'index.html' : url);
    if (!file.startsWith(root + path.sep)) throw new Error('outside the game folder');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});

function openBrowser(url) {
  if (process.env.NO_OPEN) return;
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') server.listen(++port, '127.0.0.1');
  else throw e;
});
server.on('listening', () => {
  const url = `http://localhost:${port}`;
  console.log(`\n  Cheese Roller is rolling at ${url}\n  Press Ctrl+C to stop.\n`);
  openBrowser(url);
});
try { const { startOnline } = await import('./tools/dev-online.mjs'); online = await startOnline(server); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
server.listen(port, '127.0.0.1');
