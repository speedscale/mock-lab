// API gateway: the only backend the browser talks to. It signs users in,
// checks their token, and calls the catalog and orders services.
//
// PORT (default 8080), CATALOG_URL (http://localhost:8081),
// ORDERS_URL (http://localhost:8082), JWT_SECRET, LATENCY_MS
import http from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';

const port = Number(process.env.PORT ?? 8080);
const catalogUrl = process.env.CATALOG_URL ?? 'http://localhost:8081';
const ordersUrl = process.env.ORDERS_URL ?? 'http://localhost:8082';
const secret = process.env.JWT_SECRET ?? 'swag-store-dev-secret';
const latency = Number(process.env.LATENCY_MS ?? 0);

// Demo accounts. The password is test data for this lab, nothing else.
const users = [
  { id: 'u-alice', name: 'Alice Chen', email: 'alice@example.com', password: 'swag-demo-pass' },
  { id: 'u-bob', name: 'Bob Okafor', email: 'bob@example.com', password: 'swag-demo-pass' },
];

const b64url = (buf) => Buffer.from(buf).toString('base64url');
function sign(user) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ sub: user.id, name: user.name, iat: now, exp: now + 8 * 3600 }));
  const sig = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}
function verify(token) {
  const [header, payload, sig] = (token ?? '').split('.');
  if (!sig) return null;
  const want = createHmac('sha256', secret).update(`${header}.${payload}`).digest();
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (claims.exp < Date.now() / 1000) return null;
  return users.find((u) => u.id === claims.sub) ?? null;
}

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, x-client-version',
  'access-control-max-age': '600',
};
function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json', ...cors });
  res.end(JSON.stringify(body));
}
async function upstream(base, path, init) {
  const r = await fetch(`${base}${path}`, init);
  return { status: r.status, body: await r.json() };
}
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

// End of the current day in UTC: the deal banner counts down to it.
function endOfDay() {
  const d = new Date();
  d.setUTCHours(23, 59, 59, 0);
  return d.toISOString();
}

// Three or more of one item take 10% off that item. Amounts are added up in
// cents, so a total is never a fraction of a cent out.
async function quote(items, zip) {
  let subtotal = 0;
  let discount = 0;
  const lines = [];
  for (const item of items ?? []) {
    const { status, body } = await upstream(catalogUrl, `/products/${encodeURIComponent(item.productId)}`);
    if (status !== 200) return { error: `unknown product ${item.productId}` };
    const qty = Math.max(1, Math.min(10, Number(item.qty) || 1));
    lines.push({ productId: body.id, name: body.name, price: body.price, qty });
    const line = Math.round(body.price * 100) * qty;
    subtotal += line;
    if (qty >= 3) discount += Math.round(line / 10);
  }
  const goods = subtotal - discount;
  const shipping = goods >= 7500 || lines.length === 0 ? 0 : 600;
  const tax = Math.round((goods * 8) / 100);
  const dollars = (cents) => cents / 100;
  return {
    lines,
    subtotal: dollars(subtotal),
    discount: dollars(discount),
    shipping: dollars(shipping),
    tax: dollars(tax),
    total: dollars(goods + shipping + tax),
    zip: zip ?? '',
  };
}

async function route(req, res, body) {
  const url = new URL(req.url, 'http://gateway');
  const path = url.pathname;
  const user = verify(req.headers.authorization?.replace(/^Bearer /, ''));

  if (req.method === 'GET' && path === '/healthz') return send(res, 200, { status: 'ok' });

  if (req.method === 'POST' && path === '/auth/login') {
    const u = users.find((x) => x.email === body.email && x.password === body.password);
    if (!u) return send(res, 401, { error: 'Wrong email or password' });
    return send(res, 200, { token: sign(u), user: publicUser(u) });
  }
  if (req.method === 'GET' && path === '/me') {
    return user ? send(res, 200, publicUser(user)) : send(res, 401, { error: 'Sign in first' });
  }

  if (req.method === 'GET' && path === '/catalog/categories') {
    const r = await upstream(catalogUrl, '/categories');
    return send(res, r.status, r.body);
  }
  if (req.method === 'GET' && path === '/catalog/products') {
    const r = await upstream(catalogUrl, `/products${url.search}`);
    return send(res, r.status, r.body);
  }
  const product = path.match(/^\/catalog\/products\/([\w-]+)$/);
  if (req.method === 'GET' && product) {
    const r = await upstream(catalogUrl, `/products/${product[1]}`);
    return send(res, r.status, r.body);
  }

  if (req.method === 'GET' && path === '/deals') {
    const r = await upstream(catalogUrl, '/products?featured=true&pageSize=4');
    return send(res, 200, { title: 'Featured swag, 15% off today', endsAt: endOfDay(), products: r.body.items });
  }
  if (req.method === 'GET' && path === '/shipping/estimate') {
    const zip = url.searchParams.get('zip') ?? '';
    return send(res, 200, { carrier: 'Parcel Post', businessDays: zip.startsWith('9') ? 2 : 4 });
  }
  if (req.method === 'POST' && path === '/cart/quote') {
    const q = await quote(body.items, body.zip);
    return send(res, q.error ? 400 : 200, q);
  }

  if (path === '/orders') {
    if (!user) return send(res, 401, { error: 'Sign in first' });
    if (req.method === 'GET') {
      const r = await upstream(ordersUrl, `/orders?userId=${user.id}`);
      return send(res, r.status, r.body);
    }
    if (req.method === 'POST') {
      const q = await quote(body.items, body.address?.zip);
      if (q.error) return send(res, 400, q);
      const r = await upstream(ordersUrl, '/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ userId: user.id, items: q.lines, total: q.total, address: body.address, cardToken: body.cardToken }),
      });
      return send(res, r.status, r.body);
    }
  }
  send(res, 404, { error: 'not found' });
}

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, cors);
        return res.end();
      }
      setTimeout(async () => {
        console.log(`${req.method} ${req.url}`);
        try {
          await route(req, res, raw ? JSON.parse(raw) : {});
        } catch (err) {
          console.error(err);
          send(res, 502, { error: `upstream failed: ${err.message}` });
        }
      }, latency);
    });
  })
  .listen(port, () => console.log(`gateway listening on :${port}`));
