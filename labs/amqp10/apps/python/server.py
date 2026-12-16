"""The Python version of the amqp10 lab's order service, on python-qpid-proton."""

import hashlib
import json
import os
import queue
import signal
import sys
import threading
from concurrent.futures import Future
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

from proton import Message
from proton.handlers import MessagingHandler
from proton.reactor import ApplicationEvent, Container, EventInjector

SOURCE = "orders-python"
ORDERS = "orders"
EXPORTS = "exports"
DEAD_LETTERS = "DLQ"
CREDIT = 10
MAX_EXPORT_ROWS = 100000
PUBLISH_TIMEOUT = 30


def env(name, default):
    return os.environ.get(name) or default


def digest(body):
    return hashlib.sha256(body).hexdigest()


def read_order(o):
    """Reads an order the way the other apps do: sku defaults to empty and quantity to 0."""
    if not isinstance(o, dict):
        return None
    order = {"id": o.get("id", ""), "sku": o.get("sku", ""), "quantity": o.get("quantity", 0)}
    if not isinstance(order["id"], str) or not isinstance(order["sku"], str):
        return None
    if not isinstance(order["quantity"], int) or isinstance(order["quantity"], bool):
        return None
    return order


def export_csv(rows):
    """Builds the export every app builds for the same row count, byte for byte."""
    lines = ["order_id,sku,quantity\n"]
    lines.extend(f"ord-{n:06d},SKU-{n % 50:02d},{n % 9 + 1}\n" for n in range(1, rows + 1))
    return "".join(lines).encode()


class Broker(MessagingHandler):
    """Owns the AMQP connection. Proton is single threaded, so it runs on the container's thread and HTTP
    threads hand it publishes through the injector."""

    def __init__(self):
        super().__init__(prefetch=CREDIT, auto_accept=False)
        self.injector = EventInjector()
        self.outbox = queue.Queue()
        self.ready = threading.Event()
        self.lock = threading.Lock()
        self.state = {"orders": [], "dead_letters": [], "exports": []}
        self.conn = None
        self.senders = {}
        self.receivers = {}
        self.pending = {}
        self.links_open = 0
        self.closing = False

    def on_start(self, event):
        c = event.container
        c.selectable(self.injector)
        self.conn = c.connect(
            "amqp://%s:%s" % (env("AMQP_HOST", "localhost"), env("AMQP_PORT", "5672")),
            user=env("AMQP_USER", "artemis"),
            password=env("AMQP_PASSWORD", "artemis"),
            allowed_mechs="PLAIN",
            # proton refuses PLAIN without TLS unless told to; the lab's broker has no TLS
            allow_insecure_mechs=True,
            reconnect=False,
        )
        for address in (ORDERS, EXPORTS):
            self.senders[address] = c.create_sender(self.conn, address)
        for address, handle in (
            (ORDERS, self.handle_order),
            (EXPORTS, self.handle_export),
            (DEAD_LETTERS, self.handle_dead_letter),
        ):
            self.receivers[c.create_receiver(self.conn, address)] = handle

    def on_link_opened(self, event):
        self.links_open += 1
        if self.links_open == len(self.senders) + len(self.receivers):
            self.ready.set()

    def publish(self, address, msg):
        """Called from HTTP threads: blocks until the broker settles the message, and raises if it refuses
        it."""
        future = Future()
        self.outbox.put((address, msg, future))
        self.injector.trigger(ApplicationEvent("publish"))
        future.result(timeout=PUBLISH_TIMEOUT)

    def on_publish(self, event):
        while not self.outbox.empty():
            address, msg, future = self.outbox.get_nowait()
            self.pending[self.senders[address].send(msg)] = future

    def on_accepted(self, event):
        self.settle_publish(event.delivery, None)

    def on_rejected(self, event):
        self.settle_publish(event.delivery, "rejected")

    def on_released(self, event):
        self.settle_publish(event.delivery, "released")

    def settle_publish(self, delivery, error):
        future = self.pending.pop(delivery, None)
        if future is None:
            return
        if error:
            future.set_exception(RuntimeError(error))
        else:
            future.set_result(None)

    def on_message(self, event):
        """Accepts what the link's handler returns true for and rejects the rest, which the broker moves to
        the DLQ."""
        if self.receivers[event.receiver](event.message):
            self.accept(event.delivery)
        else:
            self.reject(event.delivery)

    def handle_order(self, msg):
        """Takes an order with a positive quantity and refuses the rest."""
        try:
            order = read_order(json.loads(body_of(msg)))
        except ValueError:
            return False
        if order is None or order["quantity"] <= 0:
            return False
        with self.lock:
            self.state["orders"].append(order)
        return True

    def handle_export(self, msg):
        body = body_of(msg)
        rows = body.count(b"\n") - 1
        e = {"id": msg.properties.get("id"), "rows": rows, "bytes": len(body), "sha256": digest(body)}
        with self.lock:
            self.state["exports"].append(e)
        return True

    def handle_dead_letter(self, msg):
        with self.lock:
            self.state["dead_letters"].append(msg.properties.get("id"))
        return True

    def snapshot(self):
        with self.lock:
            return {k: list(v) for k, v in self.state.items()}

    def close(self):
        """Called from the main thread: closes the connection, so the broker drops this app's consumers before
        the next app attaches its own."""
        self.closing = True
        self.injector.trigger(ApplicationEvent("close"))

    def on_close(self, event):
        self.conn.close()
        self.injector.close()

    def on_transport_error(self, event):
        if not self.closing:
            fail("connection to the broker failed: %s" % event.transport.condition)

    def on_disconnected(self, event):
        if not self.closing:
            fail("disconnected from the broker")


def body_of(msg):
    """A data section arrives as bytes, an amqp-value section as the value itself."""
    body = msg.body
    if isinstance(body, (bytes, memoryview)):
        return bytes(body)
    return str(body).encode()


def message(id_, subject, content_type, body):
    # inferred makes proton send bytes as a data section rather than an amqp-value holding binary
    return Message(
        id=id_,
        subject=subject,
        content_type=content_type,
        durable=True,
        properties={"id": id_, "source": SOURCE},
        body=body,
        inferred=True,
    )


def fail(reason):
    print("%s: %s" % (SOURCE, reason), file=sys.stderr, flush=True)
    os._exit(1)


class HTTPError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


broker = Broker()


def read_json(handler):
    length = int(handler.headers.get("Content-Length") or 0)
    try:
        return json.loads(handler.rfile.read(length))
    except ValueError:
        raise HTTPError(400, "bad request")


def publish_or_502(address, msg):
    try:
        broker.publish(address, msg)
    except Exception as e:
        raise HTTPError(502, "broker: %s" % e)


def post_order(handler):
    order = read_order(read_json(handler))
    if order is None or order["id"] == "":
        raise HTTPError(400, "bad request")
    body = json.dumps(order, separators=(",", ":")).encode()
    publish_or_502(ORDERS, message(order["id"], "order.created", "application/json", body))
    return 202, {"id": order["id"], "queue": ORDERS}


def post_export(handler):
    e = read_json(handler)
    id_ = e.get("id") if isinstance(e, dict) else None
    rows = e.get("rows") if isinstance(e, dict) else None
    if not isinstance(id_, str) or id_ == "" or not isinstance(rows, int) or isinstance(rows, bool):
        raise HTTPError(400, "bad request")
    if rows <= 0 or rows > MAX_EXPORT_ROWS:
        raise HTTPError(400, "bad request")
    body = export_csv(rows)
    publish_or_502(EXPORTS, message(id_, "export.ready", "text/csv", body))
    return 202, {"id": id_, "rows": rows, "bytes": len(body), "sha256": digest(body)}


ROUTES = {
    ("POST", "/orders"): post_order,
    ("POST", "/exports"): post_export,
    ("GET", "/processed"): lambda handler: (200, broker.snapshot()),
}


class Handler(BaseHTTPRequestHandler):
    def handle_one(self):
        route = ROUTES.get((self.command, urlparse(self.path).path))
        try:
            if route is None:
                raise HTTPError(404, "not found")
            status, body = route(self)
        except HTTPError as e:
            status, body = e.status, {"error": str(e)}
        data = json.dumps(body, separators=(",", ":"), ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_GET = handle_one
    do_POST = handle_one

    def log_message(self, format, *args):
        pass


def main():
    container = Container(broker)
    container.container_id = SOURCE
    reactor = threading.Thread(target=container.run, daemon=True)
    reactor.start()
    if not broker.ready.wait(timeout=30):
        fail("the broker did not attach every link in 30s")

    port = int(env("PORT", "8080"))
    server = ThreadingHTTPServer(("", port), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    print("%s listening on :%d, broker %s:%s" % (SOURCE, port, env("AMQP_HOST", "localhost"),
                                                  env("AMQP_PORT", "5672")), flush=True)

    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda signum, frame: stop.set())
    stop.wait()
    server.shutdown()
    broker.close()
    reactor.join(timeout=2)


if __name__ == "__main__":
    main()
