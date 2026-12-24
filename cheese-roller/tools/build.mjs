// Copies only the files players need into dist/, so the server code is never published as a web page.
import { cp, mkdir, rm } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true }); await mkdir('dist');
for (const f of ['index.html', 'style.css', 'src', 'vendor']) await cp(f, `dist/${f}`, { recursive: true });
