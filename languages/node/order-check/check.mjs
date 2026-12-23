import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { after, test } from "node:test";
import { createApp } from "./app.mjs";
import recorded from "./recorded.json" with { type: "json" };

async function start(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

const calls = [];
const catalog = http.createServer((req, res) => {
  calls.push(req.method + " " + req.url);
  const body = recorded.dependency[req.url];
  res.writeHead(body ? 200 : 404, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
});
const catalogUrl = await start(catalog);
const base = await start(createApp(catalogUrl));

test("dashboard returns the same stats with a tracking parameter", async () => {
  calls.length = 0;
  for (const path of ["/api/stats", "/api/stats?utm_source=dashboard"]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.deepEqual(await response.json(), recorded.stats);
  }
  assert.deepEqual(calls, ["GET /v1/projects", "GET /v1/projects"]);
});

test("checkout preserves the recorded order status on creation and lookup", async () => {
  calls.length = 0;
  const auth = await fetch(base + "/oauth/token", { method: "POST" });
  assert.equal(auth.status, 200);
  const { access_token } = await auth.json();
  const headers = { authorization: "Bearer " + access_token, "content-type": "application/json" };
  const create = await fetch(base + "/api/orders", {
    method: "POST", headers, body: JSON.stringify({ project: recorded.project })
  });
  const order = await create.json();
  assert.ok(order.order_id);
  const lookup = await fetch(base + "/api/orders/" + order.order_id, { headers });
  const saved = await lookup.json();
  assert.equal(saved.order_id, order.order_id);
  assert.deepEqual(calls, ["GET /v1/project/" + recorded.project]);

  const codes = [create.status, lookup.status];
  const statuses = [order.status, saved.status];
  console.table(["Create", "Lookup"].map((step, i) => ({
    step, HTTP: codes[i], recorded: recorded.statuses[i], observed: statuses[i]
  })));
  assert.deepEqual(codes, recorded.codes);
  assert.deepEqual(statuses, recorded.statuses);
});
