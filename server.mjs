// Tiny static server, reachable only from the computer it runs on.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url)), port = Number(process.env.PORT) || 8666;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.xml': 'application/xml' };
const url = `http://localhost:${port}`;
const open = () => process.argv.includes('--open') && spawn('cmd', ['/c', 'start', '', 'chrome', url], { stdio: 'ignore', detached: true }).unref();
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, url).pathname);
    const file = normalize(join(root, path === '/' ? 'index.html' : path));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
});
server.on('error', (e) => { if (e.code === 'EADDRINUSE') { console.log(`Port ${port} is already in use. If PULSE is already running, use ${url}`); open(); } else throw e; });
server.listen(port, 'localhost', () => { console.log(`PULSE is running at ${url}  (close this window to stop it)`); open(); });
