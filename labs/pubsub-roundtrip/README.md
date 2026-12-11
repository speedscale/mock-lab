# Pub/Sub round trip

A service that publishes to a Google Cloud Pub/Sub topic and reads the same topic back through a subscription runs with no broker. proxymock records both sides once against the emulator. On replay, the mock answers the publishes and sends the recorded messages back on the subscription, and the replay drives the service with the recorded requests.

## The service

```
client ──► orders-loop :8080 ──► Publish to projects/shop/topics/orders
                 ▲
                 └── worker ◄── StreamingPull on projects/shop/subscriptions/orders-worker
```

`orders-loop` is in [`cmd/orders-loop`](cmd/orders-loop/main.go):

- `POST /orders` publishes an `order.created` event with the order as its data and answers `202`.
- A worker on the `orders-worker` subscription of the same topic processes each event and acknowledges it.
- `GET /processed` lists the orders the worker has processed.

## Prerequisites

- Go 1.26 or newer, `curl`, `jq` and `nc`
- proxymock v2.5.1598 or newer
- Docker, only to record again
- Ports 8080, 8085, 18085 and 4143 free

Run every command from this `labs/pubsub-roundtrip` directory.

## Replay with no broker

```shell
make replay
```

The script starts the mock, then the service against it, then the replay:

```shell
proxymock mock --in proxymock/recording --map 18085=localhost:8085 --no-passthrough
PUBSUB_EMULATOR_HOST=localhost:18085 ./bin/orders-loop
proxymock replay --in proxymock/recording --test-against http://localhost:8080 --fail-if 'requests.failed!=0'
```

No emulator runs and nothing reaches Google Cloud. The replay sends the five recorded orders and the mock accepts each publish with a new message ID. The worker's `StreamingPull` matches the recorded stream by its subscription, and the mock sends it the five recorded messages, `ord-001` to `ord-005`, with the recorded time between them. The worker acknowledges them, and the mock answers the acknowledgements. The script fails unless the replay has no failed requests and `GET /processed` lists each of the five orders exactly once.

Every Pub/Sub call the mock served is in `.run/<timestamp>-replay/mocked`, tagged `HIT`: five `Publish`, the `StreamingPull`, and the `Acknowledge` and `ModifyAckDeadline` calls.

## What the mock sends to the subscriber

The mock sends the messages recorded on the subscription, not the ones the service publishes during the replay. It times them from the moment the worker opens its stream, at the recorded pace, whether or not the replay has sent the matching order yet. A replay that changes what the service publishes still delivers the recorded messages.

The subscriber has to be in the recording. A recording of only the publisher has no `StreamingPull` for `orders-worker`, so the mock misses it and the worker receives nothing. The replay of the orders still passes, and the script fails on the empty `GET /processed`. Try it with:

```shell
RECORDING=proxymock/recorded-publisher-only SUBSCRIBE_WHILE_RECORDING=false ./scripts/roundtrip.sh record
RECORDING=proxymock/recorded-publisher-only ./scripts/roundtrip.sh replay
```

To serve the recorded messages more than once, or faster than recorded, see `--pubsub-passes` and `--pubsub-gap-multiple` in the [Pub/Sub guide](https://docs.speedscale.com/guides/message-brokers/google-pubsub/).

## Record it again

```shell
make record
```

The script starts the Pub/Sub emulator in Docker on port 8085, creates the `orders` topic and the `orders-worker` subscription, and runs `proxymock record` with a reverse proxy for Pub/Sub:

```
client ──► :4143 proxymock ──► :8080 orders-loop ──► :18085 proxymock ──► :8085 emulator
```

It posts five orders through port 4143, waits for the worker to process them, and stops the service so its stream is recorded. The recording replaces `proxymock/recording`: the orders under `localhost` and Pub/Sub under `localhost-8085`.

## Run it in a cluster

The `k8s` manifests run the same service in Kubernetes, with the Pub/Sub emulator in the cluster, for recording with the Speedscale sidecar and replaying from Speedscale cloud. Build the image where the cluster can use it. On minikube:

```shell
minikube image build -t orders-loop:local .
kubectl apply -f k8s/demo.yaml
```

`demo.yaml` creates the `pubsub-roundtrip` namespace, the emulator, a job that creates the `orders` and `orders-load` topics and their subscriptions, and `orders-loop` with `PUBSUB_EMULATOR_HOST=pubsub-emulator:8085` and the Speedscale sidecar inject annotation. Without the Speedscale operator in the cluster, the annotation does nothing. `k8s/orders.yaml` is a job that posts the five orders to the service:

```shell
kubectl -n pubsub-roundtrip delete job send-orders --ignore-not-found
kubectl apply -f k8s/orders.yaml
```

The [Pub/Sub guide](https://docs.speedscale.com/guides/message-brokers/google-pubsub/) walks through recording this deployment with the sidecar and replaying it in the cluster.

## Files

| Path | What it is |
| --- | --- |
| `cmd/orders-loop` | The service under test |
| `scripts/roundtrip.sh` | `record` and `replay` |
| `proxymock/recording` | The checked-in recording |
| `Dockerfile` | The service's image, for a cluster |
| `k8s/demo.yaml` | The emulator, its topics and subscriptions, and the service |
| `k8s/orders.yaml` | A job that posts the five orders |
