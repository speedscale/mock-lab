import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [, , evidence, driver, scenario] = process.argv;
const text = name => readFileSync(evidence + '/' + name, 'utf8');
const json = name => JSON.parse(text(name));
const received = name => text(name).split('\n').filter(line => line.startsWith('Received ')).length;
const deliveryHost = 'delivery.order-preview-lab.svc.cluster.local';

const observed = {
  healthy: /^\/delivery-options: HTTP 200$/m,
  'http-500': /^\/delivery-options: HTTP 500$/m,
  'no-response': /^\/delivery-options: ECONNRESET after \d+ms$/m,
  'latency-4s': /^\/delivery-options: Dependency timed out after 2[5-9]\d\dms$/m,
}[scenario];

const replay = json('trafficreplay.json').items[0];
assert.equal(replay.spec.mode, 'responder-only');
assert.doesNotMatch(text('workloads.txt'), /generator/);
const redirected = json('host-aliases.json').flatMap(alias => alias.hostnames);
assert.ok(redirected.includes(deliveryHost));
assert.ok(!redirected.some(name => /inventory|pricing/.test(name)));

const orders = text('orders.log');
assert.equal(orders.match(/^Order preview requested$/gm)?.length, 1, 'expected one order preview');
assert.match(orders, /^\/inventory: HTTP 200$/m);
assert.match(orders, /^\/pricing: HTTP 200$/m);
assert.equal(orders.match(/^\/delivery-options: /gm)?.length, 1);
assert.match(orders, observed);

assert.deepEqual(['inventory.log', 'pricing.log', 'delivery.log'].map(received), [1, 1, 0]);

const counts = Object.fromEntries(['hostMatchCount', 'hostNoMatchCount', 'hostPassthroughCount'].map(name => [
  name,
  Object.fromEntries(json('report.json').report.aggregates.filter(a => a.name === name)
    .map(a => [a.tags.host, a.gaugeVal?.val ?? 0])),
]));
assert.deepEqual(counts, {
  hostMatchCount: { [deliveryHost]: 1 },
  hostNoMatchCount: { [deliveryHost]: 0 },
  hostPassthroughCount: { [deliveryHost]: 0 },
});

const responder = text('proxymock/reports/' + json('replay.json').reportID + '/raw_rr.jsonl');
const markers = [...responder.matchAll(/"X-Speedscale-Chaos":"([^"]*)"/g)].map(match => match[1]);
if (scenario === 'healthy') {
  assert.deepEqual(markers, []);
} else {
  assert.ok(markers.length > 0 && markers.every(marker => marker.includes('rule=delivery-' + scenario)));
  console.log('Chaos rule      ' + markers[0]);
}

if (driver === 'api') {
  const order = json('order-preview.json');
  assert.equal(order.inventory.available, 24);
  assert.equal(order.pricing.amount, 129);
  assert.equal(order.delivery?.estimate, scenario === 'healthy' ? '2 business days' : undefined);
  assert.equal(order.canCheckout, scenario === 'healthy');
}

assert.equal(json('restored.json').canCheckout, true);
assert.equal(received('delivery-restored.log'), 1, 'live delivery should answer again');

console.log('Order API saw   ' + orders.match(observed)[0]);
console.log('Responder       1 delivery match, 0 misses, 0 passthroughs');
console.log('Live origins    inventory 1, pricing 1, delivery 0');
console.log('After stopping  live delivery answered and checkout was available');
