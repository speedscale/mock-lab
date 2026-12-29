const http = require('node:http');

http.createServer(async (req, res) => {
  // The control server also stands in for an unavailable inventory API.
  if (req.url.startsWith('/stock/')) {
    res.writeHead(503).end();
    return;
  }

  const color = req.url === '/red' ? 'red' : 'blue';
  const url = 'http://127.0.0.1:3011/stock/' + color;
  let stock = 'Request failed';
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    stock = response.ok ? Number((await response.json()).available) : 'HTTP ' + response.status;
  } catch (error) {
    console.error(error);
  }

  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end(`<p>Server: <span id="server">${stock}</span></p>
    <p>Browser: <span id="browser"></span></p>
    <script>
      fetch('${url}').then(r => r.json()).then(data => {
        document.getElementById('browser').textContent = data.available;
      });
    </script>`);
}).listen(Number(process.argv[2]), '127.0.0.1');
