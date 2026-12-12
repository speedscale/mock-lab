// The API the shop calls. No dependencies, so it runs on a stock node image.
//
// GET /items is the item list the page cannot work without. GET /recommendations
// is a side panel the page can live without. The CORS headers allow the custom
// headers the page and the journeys send, so the browser's preflight passes.
const http = require('node:http');

const port = Number(process.env.PORT || 8081);
const items = [
  { id: 1, name: 'apple', price: 1.25 },
  { id: 2, name: 'pear', price: 2.5 },
];
const recommendations = [{ id: 3, name: 'plum' }];

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Headers', 'X-Shop, X-Attempt, X-Chaos-Scenario');
  res.setHeader('Vary', 'Origin');

  if (req.method === 'OPTIONS') {
    res.writeHead(204).end();
    return;
  }

  const routes = { '/items': items, '/recommendations': recommendations };
  if (req.method !== 'GET' || !(url.pathname in routes)) {
    res.writeHead(404).end();
    return;
  }

  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(routes[url.pathname]));
}).listen(port, () => console.log(`shop-api on :${port}`));
