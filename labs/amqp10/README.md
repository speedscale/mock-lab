# AMQP 1.0: an order service on ActiveMQ Artemis

An order service that publishes to and consumes from ActiveMQ Artemis over AMQP 1.0, written four times: in
Go, Java, Node.js and Python, each with that language's usual AMQP 1.0 client. Each one publishes orders and
an export, consumes them from the same queues, rejects an invalid order so that Artemis moves it to its dead
letter queue, and reads it back from there.

| Language | Client                                                                  | How its messages cross the wire                                                                                                                                                                                                                                     |
|----------|-------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Go       | [go-amqp](https://github.com/Azure/go-amqp) 1.7                         | A data section with a `content-type`; the `message-id` is the order or export id                                                                                                                                                                                    |
| Java     | [Qpid JMS](https://qpid.apache.org/components/jms/) 2.11                | An order is a `TextMessage`, sent as an `amqp-value` string with no `content-type`; an export is a `BytesMessage`, sent as a data section with `content-type` `application/octet-stream`. The `subject` comes from `JMSType` and Qpid JMS makes up the `message-id` |
| Node.js  | [rhea](https://github.com/amqp/rhea) 3.0                                | A data section with a `content-type`; the `message-id` is the order or export id                                                                                                                                                                                    |
| Python   | [python-qpid-proton](https://pypi.org/project/python-qpid-proton/) 0.41 | A data section with a `content-type`; the `message-id` is the order or export id                                                                                                                                                                                    |

Every client signs in with SASL PLAIN, sends each message unsettled and waits for the broker to accept it. Go,
Node.js and Python settle what they receive with an accepted or rejected disposition; Java acknowledges each
message, with the Qpid JMS property `JMS_AMQP_ACK_TYPE` set to rejected for the ones it refuses.

## Prerequisites

- Docker with Compose. The Artemis image runs natively on amd64 and arm64.
- For the apps you want to run: Go 1.27, JDK 17 and Maven, Node.js 20, Python 3.10 with a C compiler and the
  Python headers (`python3-dev` on Debian and Ubuntu). python-qpid-proton 0.41 is published only as source, so
  pip builds it.
- `curl` and `jq`.

Run every command below from this `amqp10` directory of your `mock-lab` clone. `make build` builds all four
apps; `make build-go` (or `-java`, `-node`, `-python`) builds one.

Every app listens on `:8080` and reads `AMQP_HOST`, `AMQP_PORT`, `AMQP_USER` and `AMQP_PASSWORD`, which
default to the broker `make up` starts: `localhost:5672`, user `artemis`, password `artemis`.

## The app

| Endpoint         | AMQP                                                                                                                                                                                                                             |
|------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `POST /orders`   | Publishes the order as JSON to the `orders` queue with the subject `order.created`, and answers 202 once the broker accepts it; 400 when it has no `id`                                                                          |
| `POST /exports`  | Builds a CSV of `rows` orders and publishes it to the `exports` queue with the subject `export.ready`. 20,000 rows is 400,022 bytes, more than Artemis's 128 KiB maximum frame size, so it crosses the wire as several transfers |
| `GET /processed` | What the consumers took: the orders accepted, the ids read from the DLQ, and each export's row count, size and SHA-256                                                                                                           |

Each app attaches two senders and three receivers on one connection, each receiver with a credit of 10:

- `orders` accepts an order with a positive quantity and rejects the rest. Artemis moves a rejected message to
  the `DLQ` queue.
- `exports` accepts each export and records its row count, size and SHA-256, the same as `POST /exports`
  answered if the message arrived whole.
- `DLQ` accepts each message and records its `id`.

Every message is durable and carries the application properties `id` and `source`, the app's name, such as
`orders-go`.

[`scripts/drive.sh`](scripts/drive.sh) sends the same requests every time: four orders, one of them with a
quantity of 0, one order with no id, an export of 20,000 rows and one of 0 rows. It prints one line per
request, and last `GET /processed` once the consumers have taken every message. Against an empty broker every
app prints exactly [`expected.txt`](expected.txt).

## 1. Start Artemis

```shell
make up
```

It starts Artemis 2.44 with the `orders` and `exports` queues. `make down` removes it, with its messages. The
Artemis console at <http://localhost:8161/console>, user `artemis`, password `artemis`, shows each queue's
messages and consumers.

## 2. Check an app

```shell
make check APP=java
```

[`scripts/check.sh`](scripts/check.sh) starts the app, sends it the request sequence and compares what it
prints with `expected.txt`:

```text
the java app answered all 8 requests as in expected.txt
```

`make check-all` checks all four apps. Each app closes its connection when it stops, so Artemis drops its
consumers before the next app starts. If a run stops partway, the messages it left in the queues reach the
next app first; `make reset` starts a fresh broker.

## 3. Run an app yourself

```shell
make run APP=node
```

In a second terminal:

```shell
make drive
```
