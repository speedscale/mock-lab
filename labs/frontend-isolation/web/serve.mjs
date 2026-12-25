// Serves the built frontend from dist/ and writes /config.js from the
// environment, so one build runs anywhere:
//
//   PORT       listen port (default 4173)
//   API_BASE   where the browser calls the API (default http://api.localtest.me:8080)
//   BUGS       comma-separated deliberate bugs: rename-checkout, search-param,
//              slow-render, layout-shift, a11y, total-off-by-a-cent,
//              missing-add-button, typo, wrong-review, mixed-language,
//              covered-total, wrong-price, raw-template
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const port = Number(process.env.PORT ?? 4173);
const config = {
  apiBase: process.env.API_BASE ?? 'http://api.localtest.me:8080',
  bugs: (process.env.BUGS ?? '').split(',').map((b) => b.trim()).filter(Boolean),
};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

http
  .createServer(async (req, res) => {
    const path = new URL(req.url, 'http://web').pathname;
    if (path === '/config.js') {
      res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
      return res.end(`window.APP_CONFIG = ${JSON.stringify(config)};\n`);
    }
    if (path === '/healthz') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      return res.end('ok');
    }
    // Client-side routes fall back to index.html.
    const file = normalize(join(root, path));
    const target = file.startsWith(root) && extname(file) ? file : join(root, 'index.html');
    try {
      const body = await readFile(target);
      res.writeHead(200, { 'content-type': types[extname(target)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('not found');
    }
  })
  .listen(port, () => console.log(`web on :${port}, API at ${config.apiBase}, bugs: ${config.bugs.join(', ') || 'none'}`));
