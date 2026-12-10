import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 4173;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
  const rawUrl = (req.url || '/').split('?')[0];
  let safePath = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(ROOT, safePath);

  // SPA routing for /, /app, /sim
  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    const indexCandidate = path.join(fullPath, 'index.html');
    if (fs.existsSync(indexCandidate)) {
      fullPath = indexCandidate;
    } else if (!path.extname(safePath)) {
      fullPath = path.join(ROOT, 'index.html');
    }
  }

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': contentType,
    'Cache-Control': 'no-cache'
  });
  fs.createReadStream(fullPath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`SAQI 55 running at http://127.0.0.1:${PORT}`);
  console.log(`  • Game & Simulation: http://127.0.0.1:${PORT}/sim`);
  console.log(`  • Farmer Mobile PWA: http://127.0.0.1:${PORT}/app`);
});
