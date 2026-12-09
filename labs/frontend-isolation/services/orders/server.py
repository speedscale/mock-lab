"""Orders service: places orders, charges the card through the payments
provider, and lists a user's orders. Standard library only.

PORT (default 8082), PAYMENTS_URL (default http://localhost:8083),
DB_PATH (default orders.db), LATENCY_MS
"""
import json
import os
import sqlite3
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PORT = int(os.environ.get("PORT", "8082"))
PAYMENTS_URL = os.environ.get("PAYMENTS_URL", "http://localhost:8083")
DB_PATH = os.environ.get("DB_PATH", "orders.db")
LATENCY = int(os.environ.get("LATENCY_MS", "0")) / 1000


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT, placed_at TEXT,"
        " total_cents INTEGER, status TEXT, charge_id TEXT, items TEXT, address TEXT)"
    )
    return conn


def charge(amount_cents, source):
    req = urllib.request.Request(
        f"{PAYMENTS_URL}/v1/charges",
        data=json.dumps({"amount": amount_cents, "currency": "usd", "source": source}).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer sk_test_swagstore"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.load(resp)
    except urllib.error.HTTPError as err:
        return err.code, json.load(err)


class Handler(BaseHTTPRequestHandler):
    def send(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        time.sleep(LATENCY)
        url = urlparse(self.path)
        if url.path == "/healthz":
            return self.send(200, {"status": "ok"})
        if url.path != "/orders":
            return self.send(404, {"error": "not found"})
        user = parse_qs(url.query).get("userId", [""])[0]
        with db() as conn:
            rows = conn.execute(
                "SELECT id, placed_at, total_cents, status, items FROM orders WHERE user_id = ? ORDER BY placed_at DESC",
                (user,),
            ).fetchall()
        self.send(200, [
            {"id": r[0], "placedAt": r[1], "total": r[2] / 100, "status": r[3], "items": json.loads(r[4])}
            for r in rows
        ])

    def do_POST(self):
        time.sleep(LATENCY)
        if urlparse(self.path).path != "/orders":
            return self.send(404, {"error": "not found"})
        body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        items = body.get("items") or []
        if not body.get("userId") or not items:
            return self.send(400, {"error": "userId and items are required"})
        total_cents = round(float(body.get("total", 0)) * 100)
        status, result = charge(total_cents, body.get("cardToken", ""))
        if status != 200:
            message = result.get("error", {}).get("message", "payment failed")
            return self.send(402, {"error": message})
        order = {
            "id": f"ORD-{uuid.uuid4().hex[:8].upper()}",
            "placedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "total": total_cents / 100,
            "status": "paid",
            "items": items,
        }
        with db() as conn:
            conn.execute(
                "INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (order["id"], body["userId"], order["placedAt"], total_cents, order["status"],
                 result.get("id"), json.dumps(items), json.dumps(body.get("address"))),
            )
        self.send(201, order)

    def log_message(self, fmt, *args):
        print(f"{self.command} {self.path}", flush=True)


if __name__ == "__main__":
    db().close()
    print(f"orders listening on :{PORT}", flush=True)
    ThreadingHTTPServer(("", PORT), Handler).serve_forever()
