// The Node.js version of the amqp10 lab's order service, on rhea.
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import http from 'node:http';
import rhea from 'rhea';

const env = (name, def) => process.env[name] || def;

const SOURCE = 'orders-node';
const ORDERS = 'orders';
const EXPORTS = 'exports';
const DEAD_LETTERS = 'DLQ';
const CREDIT = 10;
const MAX_EXPORT_ROWS = 100000;

const state = { orders: [], dead_letters: [], exports: [] };
// the promise of each unsettled publish, settled by the broker's outcome for its delivery
const outcomes = new Map();

const container = rhea.create_container({ id: SOURCE });
const host = env('AMQP_HOST', 'localhost');
const port = Number(env('AMQP_PORT', '5672'));
const conn = container.connect({
  host,
  port,
  username: env('AMQP_USER', 'artemis'),
  password: env('AMQP_PASSWORD', 'artemis'),
  reconnect: false,
});
conn.on('connection_error', (ctx) => die(`connection error: ${ctx.connection.error?.description}`));
conn.on('disconnected', (ctx) => die(`disconnected from the broker: ${ctx.error?.message ?? 'closed'}`));

const senders = { [ORDERS]: conn.open_sender(ORDERS), [EXPORTS]: conn.open_sender(EXPORTS) };
for (const sender of Object.values(senders)) {
  sender.on('accepted', (ctx) => settle(ctx.delivery, null));
  sender.on('rejected', (ctx) => {
    settle(ctx.delivery, ctx.delivery.remote_state?.error?.description ?? 'rejected');
  });
  sender.on('released', (ctx) => settle(ctx.delivery, 'released'));
}

function settle(delivery, error) {
  const outcome = outcomes.get(delivery);
  outcomes.delete(delivery);
  if (!outcome) return;
  if (error) outcome.reject(new Error(error));
  else outcome.resolve();
}

async function publish(queue, id, subject, contentType, body) {
  const sender = senders[queue];
  while (!sender.sendable()) await once(sender, 'sendable');
  const delivery = sender.send({
    durable: true,
    message_id: id,
    subject,
    content_type: contentType,
    application_properties: { id, source: SOURCE },
    body: rhea.message.data_section(body),
  });
  return new Promise((resolve, reject) => outcomes.set(delivery, { resolve, reject }));
}

// consume accepts what handle returns true for and rejects the rest, which the broker moves to the DLQ
function consume(queue, handle) {
  const receiver = conn.open_receiver({ source: queue, autoaccept: false, credit_window: CREDIT });
  receiver.on('message', (ctx) => {
    if (handle(ctx.message)) ctx.delivery.accept();
    else ctx.delivery.reject();
  });
  return once(receiver, 'receiver_open');
}

// a data section arrives as a section object, an amqp-value section as the value itself
const bodyOf = (msg) => (msg.body?.typecode === 0x75 ? msg.body.content : Buffer.from(String(msg.body)));
const digest = (buf) => createHash('sha256').update(buf).digest('hex');

// handleOrder takes an order with a positive quantity and refuses the rest
function handleOrder(msg) {
  let order;
  try {
    order = readOrder(JSON.parse(bodyOf(msg).toString('utf8')));
  } catch {
    return false;
  }
  if (!order || order.quantity <= 0) return false;
  state.orders.push(order);
  return true;
}

function handleExport(msg) {
  const body = bodyOf(msg);
  let rows = -1;
  for (const b of body) if (b === 0x0a) rows++;
  state.exports.push({ id: msg.application_properties?.id, rows, bytes: body.length, sha256: digest(body) });
  return true;
}

function handleDeadLetter(msg) {
  state.dead_letters.push(msg.application_properties?.id);
  return true;
}

// exportCSV builds the export every app builds for the same row count, byte for byte
function exportCSV(rows) {
  const lines = ['order_id,sku,quantity\n'];
  for (let n = 1; n <= rows; n++) {
    lines.push(`ord-${String(n).padStart(6, '0')},SKU-${String(n % 50).padStart(2, '0')},${(n % 9) + 1}\n`);
  }
  return Buffer.from(lines.join(''));
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJSON(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'bad request');
  }
}

// readOrder reads an order the way the other apps do: sku defaults to empty and quantity to 0
function readOrder(o) {
  const { id = '', sku = '', quantity = 0 } = o ?? {};
  if (typeof id !== 'string' || typeof sku !== 'string' || !Number.isInteger(quantity)) return null;
  return { id, sku, quantity };
}

async function postOrder(req) {
  const order = readOrder(await readJSON(req));
  if (!order || order.id === '') throw new HttpError(400, 'bad request');
  const body = Buffer.from(JSON.stringify(order));
  await publishOr502(ORDERS, order.id, 'order.created', 'application/json', body);
  return [202, { id: order.id, queue: ORDERS }];
}

async function postExport(req) {
  const { id, rows } = (await readJSON(req)) ?? {};
  if (typeof id !== 'string' || id === '' || !Number.isInteger(rows) || rows <= 0 || rows > MAX_EXPORT_ROWS) {
    throw new HttpError(400, 'bad request');
  }
  const body = exportCSV(rows);
  await publishOr502(EXPORTS, id, 'export.ready', 'text/csv', body);
  return [202, { id, rows, bytes: body.length, sha256: digest(body) }];
}

async function publishOr502(queue, id, subject, contentType, body) {
  try {
    await publish(queue, id, subject, contentType, body);
  } catch (err) {
    throw new HttpError(502, `broker: ${err.message}`);
  }
}

const routes = {
  'POST /orders': postOrder,
  'POST /exports': postExport,
  'GET /processed': async () => [200, state],
};

const server = http.createServer(async (req, res) => {
  const route = routes[`${req.method} ${new URL(req.url, 'http://x').pathname}`];
  let status, body;
  try {
    if (!route) throw new HttpError(404, 'not found');
    [status, body] = await route(req);
  } catch (err) {
    status = err.status ?? 500;
    body = { error: err.message };
  }
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
});

function die(message) {
  console.error(`${SOURCE}: ${message}`);
  process.exit(1);
}

await Promise.all([
  once(senders[ORDERS], 'sendable'),
  once(senders[EXPORTS], 'sendable'),
  consume(ORDERS, handleOrder),
  consume(EXPORTS, handleExport),
  consume(DEAD_LETTERS, handleDeadLetter),
]);
const listen = Number(env('PORT', '8080'));
server.listen(listen, () => console.log(`${SOURCE} listening on :${listen}, broker ${host}:${port}`));

// close the connection, so the broker drops this app's consumers before the next app attaches its own
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close();
    conn.removeAllListeners('disconnected');
    conn.once('connection_close', () => process.exit(0));
    conn.close();
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
