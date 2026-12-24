// The live race server. Accounts and scores are ordinary functions; only racing needs open connections.
import { createServer } from 'node:http';
import { onShutdown } from '@netlify/server';
import { closeAll, upgrade } from '../lib/races.mjs';

const server = createServer((req, res) => { res.writeHead(426, { 'content-type': 'text/plain' }).end('This address is for races.'); });
server.on('upgrade', upgrade);
onShutdown(closeAll);
export default server;
// Frankfurt is the closest place to Israel, which keeps rivals moving smoothly.
export const config = { path: '/live', region: 'fra' };
