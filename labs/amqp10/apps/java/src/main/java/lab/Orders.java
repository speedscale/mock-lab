package lab;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import jakarta.jms.BytesMessage;
import jakarta.jms.Connection;
import jakarta.jms.JMSException;
import jakarta.jms.Message;
import jakarta.jms.MessageProducer;
import jakarta.jms.Session;
import jakarta.jms.TextMessage;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import org.apache.qpid.jms.JmsConnectionFactory;

/** The Java version of the amqp10 lab's order service, on Qpid JMS. */
public final class Orders {
    private static final String SOURCE = "orders-java";
    private static final String ORDERS = "orders";
    private static final String EXPORTS = "exports";
    private static final String DEAD_LETTERS = "DLQ";
    private static final int CREDIT = 10;
    private static final int MAX_EXPORT_ROWS = 100000;
    // Qpid JMS settles a message with the outcome in this property when it is acknowledged; 2 is rejected
    private static final String ACK_TYPE = "JMS_AMQP_ACK_TYPE";
    private static final int REJECTED = 2;

    // a JMS session is single threaded, so publishes from HTTP threads take turns on it
    private final Session producerSession;
    private final MessageProducer orders;
    private final MessageProducer exports;

    private final List<Object> processed = new ArrayList<>();
    private final List<Object> deadLetters = new ArrayList<>();
    private final List<Object> exported = new ArrayList<>();

    private Orders(Connection connection) throws JMSException {
        producerSession = connection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        orders = producerSession.createProducer(producerSession.createQueue(ORDERS));
        exports = producerSession.createProducer(producerSession.createQueue(EXPORTS));
        consume(connection, ORDERS, this::handleOrder);
        consume(connection, EXPORTS, this::handleExport);
        consume(connection, DEAD_LETTERS, this::handleDeadLetter);
    }

    static final class HttpError extends Exception {
        final int status;

        HttpError(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    record Reply(int status, Object body) {}

    @FunctionalInterface
    interface Handler {
        boolean handle(Message m) throws JMSException;
    }

    private static String env(String name, String def) {
        String v = System.getenv(name);
        return v == null || v.isEmpty() ? def : v;
    }

    public static void main(String[] args) throws IOException, JMSException {
        String broker = env("AMQP_HOST", "localhost") + ":" + env("AMQP_PORT", "5672");
        String uri = "amqp://" + broker + "?jms.clientID=" + SOURCE + "&jms.prefetchPolicy.all=" + CREDIT;
        Connection connection = new JmsConnectionFactory(env("AMQP_USER", "artemis"),
                env("AMQP_PASSWORD", "artemis"), uri).createConnection();
        Orders app = new Orders(connection);
        connection.start();

        int port = Integer.parseInt(env("PORT", "8080"));
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/", app::handle);
        server.setExecutor(Executors.newFixedThreadPool(4));
        server.start();
        System.out.println(SOURCE + " listening on :" + port + ", broker " + broker);

        // close the connection, so the broker drops this app's consumers before the next app attaches its own
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.stop(0);
            try {
                connection.close();
            } catch (JMSException e) {
                System.err.println("failed to close the connection: " + e);
            }
        }));
    }

    /** Accepts what handle returns true for and rejects the rest, which the broker moves to the DLQ. */
    private static void consume(Connection connection, String queue, Handler handle) throws JMSException {
        Session session = connection.createSession(false, Session.CLIENT_ACKNOWLEDGE);
        session.createConsumer(session.createQueue(queue)).setMessageListener(m -> {
            try {
                if (!handle.handle(m)) {
                    m.setIntProperty(ACK_TYPE, REJECTED);
                }
                m.acknowledge();
            } catch (JMSException e) {
                System.err.println("failed to settle a message from " + queue + ": " + e);
            }
        });
    }

    /** Takes an order with a positive quantity and refuses the rest. */
    private boolean handleOrder(Message m) throws JMSException {
        Map<String, Object> o;
        try {
            o = order(Json.readObject(new String(body(m), StandardCharsets.UTF_8)));
        } catch (IllegalArgumentException e) {
            return false;
        }
        if ((long) o.get("quantity") <= 0) {
            return false;
        }
        synchronized (this) {
            processed.add(o);
        }
        return true;
    }

    private boolean handleExport(Message m) throws JMSException {
        byte[] body = body(m);
        int rows = -1;
        for (byte b : body) {
            if (b == '\n') {
                rows++;
            }
        }
        Map<String, Object> e = export(m.getStringProperty("id"), rows, body);
        synchronized (this) {
            exported.add(e);
        }
        return true;
    }

    private boolean handleDeadLetter(Message m) throws JMSException {
        String id = m.getStringProperty("id");
        synchronized (this) {
            deadLetters.add(id);
        }
        return true;
    }

    private void handle(HttpExchange ex) throws IOException {
        Reply reply;
        try {
            reply = route(ex);
        } catch (HttpError e) {
            reply = new Reply(e.status, Map.of("error", e.getMessage()));
        } catch (JMSException e) {
            System.err.println(e);
            reply = new Reply(502, Map.of("error", "broker: " + e.getMessage()));
        }
        byte[] body = Json.write(reply.body()).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json");
        ex.sendResponseHeaders(reply.status(), body.length);
        ex.getResponseBody().write(body);
        ex.close();
    }

    private Reply route(HttpExchange ex) throws HttpError, JMSException, IOException {
        String route = ex.getRequestMethod() + " " + ex.getRequestURI().getPath();
        switch (route) {
            case "POST /orders" -> {
                Map<String, Object> o;
                try {
                    o = order(readObject(ex));
                } catch (IllegalArgumentException e) {
                    throw new HttpError(400, "bad request");
                }
                if (((String) o.get("id")).isEmpty()) {
                    throw new HttpError(400, "bad request");
                }
                publishOrder(o);
                return new Reply(202, ordered("id", o.get("id"), "queue", ORDERS));
            }
            case "POST /exports" -> {
                Map<String, Object> in = readObject(ex);
                if (!(in.get("id") instanceof String id) || id.isEmpty()
                        || !(in.get("rows") instanceof Long rows) || rows <= 0 || rows > MAX_EXPORT_ROWS) {
                    throw new HttpError(400, "bad request");
                }
                byte[] body = exportCSV(rows.intValue());
                publishExport(id, body);
                return new Reply(202, export(id, rows.intValue(), body));
            }
            case "GET /processed" -> {
                synchronized (this) {
                    return new Reply(200, ordered("orders", List.copyOf(processed),
                            "dead_letters", List.copyOf(deadLetters), "exports", List.copyOf(exported)));
                }
            }
            default -> throw new HttpError(404, "not found");
        }
    }

    private void publishOrder(Map<String, Object> o) throws JMSException {
        synchronized (producerSession) {
            TextMessage m = producerSession.createTextMessage(Json.write(o));
            label(m, (String) o.get("id"), "order.created");
            orders.send(m);
        }
    }

    private void publishExport(String id, byte[] body) throws JMSException {
        synchronized (producerSession) {
            BytesMessage m = producerSession.createBytesMessage();
            m.writeBytes(body);
            label(m, id, "export.ready");
            exports.send(m);
        }
    }

    /**
     * Sets what the other apps set in the AMQP properties and application properties. Qpid JMS sends JMSType
     * as the subject, but makes up its own message-id and sets a content-type only on a BytesMessage.
     */
    private static void label(Message m, String id, String subject) throws JMSException {
        m.setJMSType(subject);
        m.setStringProperty("id", id);
        m.setStringProperty("source", SOURCE);
    }

    private static Map<String, Object> readObject(HttpExchange ex) throws HttpError, IOException {
        try {
            return Json.readObject(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
        } catch (IllegalArgumentException e) {
            throw new HttpError(400, "bad request");
        }
    }

    /** Reads an order the way the other apps do: id and sku default to empty and quantity to 0. */
    private static Map<String, Object> order(Map<String, Object> in) {
        Object id = in.getOrDefault("id", "");
        Object sku = in.getOrDefault("sku", "");
        Object quantity = in.getOrDefault("quantity", 0L);
        if (!(id instanceof String) || !(sku instanceof String) || !(quantity instanceof Long)) {
            throw new IllegalArgumentException("bad order");
        }
        return ordered("id", id, "sku", sku, "quantity", quantity);
    }

    private static byte[] body(Message m) throws JMSException {
        if (m instanceof TextMessage t) {
            return t.getText().getBytes(StandardCharsets.UTF_8);
        }
        if (m instanceof BytesMessage b) {
            byte[] out = new byte[(int) b.getBodyLength()];
            b.readBytes(out);
            return out;
        }
        return new byte[0];
    }

    /** Builds the export every app builds for the same row count, byte for byte. */
    private static byte[] exportCSV(int rows) {
        StringBuilder sb = new StringBuilder("order_id,sku,quantity\n");
        for (int n = 1; n <= rows; n++) {
            sb.append(String.format("ord-%06d,SKU-%02d,%d\n", n, n % 50, n % 9 + 1));
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private static Map<String, Object> export(String id, int rows, byte[] body) {
        try {
            String sum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(body));
            return ordered("id", id, "rows", rows, "bytes", body.length, "sha256", sum);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Map<String, Object> ordered(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) {
            m.put((String) kv[i], kv[i + 1]);
        }
        return m;
    }
}
