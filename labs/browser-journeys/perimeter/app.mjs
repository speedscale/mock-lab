import http from 'node:http';
import { readFileSync } from 'node:fs';

const host = process.env.HOST ?? '127.0.0.1';
const product = 'WH-100';
const storefrontPort = 43170;
const services = {
  inventory: { port: 43171, path: '/inventory', data: { available: 24 } },
  pricing: { port: 43172, path: '/pricing', data: { amount: 129, currency: 'USD' } },
  delivery: { port: 43173, path: '/delivery-options', data: { estimate: '2 business days' } },
};

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}

function dependency([name, { port, path }]) {
  return new Promise((resolve, reject) => {
    const origin = process.env[name.toUpperCase() + '_URL'] ?? 'http://127.0.0.1:' + port;
    const url = new URL(path + '?sku=' + product, origin);
    const started = Date.now();
    const failed = error => {
      console.log(url.pathname + ': ' + (error.code ?? error.message) + ' after ' + (Date.now() - started) + 'ms');
      reject(error);
    };
    const proxy = process.env.ORDER_PROXY ? new URL(process.env.ORDER_PROXY) : null;
    const request = http.get({
      hostname: proxy?.hostname ?? url.hostname,
      port: proxy?.port ?? url.port,
      path: proxy ? url.href : url.pathname + url.search,
      headers: { Host: url.host, Accept: 'application/json' },
    }, async response => {
      console.log(url.pathname + ': HTTP ' + response.statusCode);
      if (response.statusCode !== 200) {
        response.resume();
        resolve(null);
        return;
      }
      try {
        let body = '';
        for await (const chunk of response) body += chunk;
        resolve(JSON.parse(body));
      } catch (error) {
        failed(error);
      }
    });
    request.setTimeout(2500, () => request.destroy(new Error('Dependency timed out')));
    request.on('error', failed);
  }).catch(() => null);
}

function start(port, handler) {
  http.createServer((request, response) => {
    const url = new URL(request.url, 'http://' + host);
    if (request.method !== 'GET') {
      return json(response, 405, { error: 'Method unavailable' });
    }
    if (url.pathname === '/health') return json(response, 200, { ready: true });
    return handler(url, response);
  }).listen(port, host, () => console.log('Listening on http://' + host + ':' + port));
}

const role = process.argv[2];
if (role === 'orders') {
  const index = readFileSync(new URL('index.html', import.meta.url));
  start(storefrontPort, async (url, response) => {
    if (url.pathname === '/') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(index);
      return;
    }
    if (url.pathname !== '/api/order-preview') return json(response, 404, { error: 'Unknown route' });
    console.log('Order preview requested');
    const [inventory, pricing, delivery] = await Promise.all(Object.entries(services).map(dependency));
    json(response, 200, {
      inventory,
      pricing,
      delivery,
      canCheckout: Boolean(inventory?.available > 0 && pricing && delivery),
    });
  });
} else if (Object.hasOwn(services, role)) {
  const { port, path, data } = services[role];
  start(port, (url, response) => {
    console.log('Received ' + url.pathname + url.search);
    if (url.pathname === path && url.searchParams.get('sku') === product) {
      return json(response, 200, data);
    }
    return json(response, 404, { error: 'Unknown route or product' });
  });
} else {
  console.error('Choose orders, inventory, pricing, or delivery.');
  process.exitCode = 1;
}
