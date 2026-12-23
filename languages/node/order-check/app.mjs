// Adapted from ../index.js with a dashboard fix and a deliberate order regression.
import http from "node:http";
import crypto from "node:crypto";

const validTokens = new Set();
const orders = new Map();
const randId = (prefix, n) => prefix + crypto.randomBytes(n).toString("hex");
const readBody = (req) =>
  new Promise((resolve) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => resolve(b));
  });
const authed = (req) => {
  const h = req.headers["authorization"] || "";
  return h.startsWith("Bearer ") && validTokens.has(h.slice(7));
};

const sendJSON = (res, code, obj) => {
  res.writeHead(code, { "content-type": "application/json" });
  res.end(JSON.stringify(obj));
};

export const createApp = (catalog) => http.createServer(async (req, res) => {
  const p = req.url;
  const m = req.method;
  try {
    if (m === "POST" && p === "/oauth/token") {
      const token = randId("", 32);
      validTokens.add(token);
      sendJSON(res, 200, { access_token: token, token_type: "Bearer", expires_in: 3600 });
    } else if (m === "POST" && p === "/api/orders") {
      if (!authed(req)) return sendJSON(res, 401, { error: "missing or invalid bearer token" });
      let project = "";
      try { project = JSON.parse(await readBody(req)).project || ""; } catch {}
      if (!project) return sendJSON(res, 400, { error: "project is required" });
      const r = await fetch(catalog + "/v1/project/" + project);
      if (r.status !== 200) return sendJSON(res, 404, { error: "unknown project", project });
      const order = { order_id: randId("order-", 8), project, status: "pending", created: new Date().toISOString() };
      orders.set(order.order_id, order);
      sendJSON(res, 201, order);
    } else if (m === "GET" && p.startsWith("/api/orders/")) {
      if (!authed(req)) return sendJSON(res, 401, { error: "missing or invalid bearer token" });
      const order = orders.get(p.slice("/api/orders/".length));
      if (!order) return sendJSON(res, 404, { error: "order not found" });
      sendJSON(res, 200, order);
    } else if (p === "/api/stats" || (m === "GET" && p.startsWith("/api/stats?"))) {
      const r = await fetch(catalog + "/v1/projects");
      const projects = await r.json();
      const byMaturity = {};
      for (const proj of projects) byMaturity[proj.maturity] = (byMaturity[proj.maturity] || 0) + 1;
      sendJSON(res, 200, { total: projects.length, by_maturity: byMaturity });
    } else {
      sendJSON(res, 404, { error: "not found" });
    }
  } catch (e) {
    sendJSON(res, 502, { error: String(e) });
  }
});
