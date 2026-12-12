// Serves app/site on http://localhost:3000, standing in for your frontend's dev server.
// FRAGILE=1 serves the build without its failure handling (see RESILIENT in the page).
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const port = Number(process.env.PORT || 3000);
let page = fs.readFileSync(path.join(__dirname, 'site', 'index.html'), 'utf8');
if (process.env.FRAGILE === '1') page = page.replace('const RESILIENT = true;', 'const RESILIENT = false;');

http.createServer((req, res) => {
  const known = req.url === '/' || req.url === '/index.html';
  res.writeHead(known ? 200 : 404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(known ? page : '');
}).listen(port, () => console.log(`shop on http://localhost:${port}${process.env.FRAGILE === '1' ? ' (fragile build)' : ''}`));
