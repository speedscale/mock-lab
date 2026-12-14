#!/usr/bin/env bash
# Records orders-loop publishing to a topic and reading it back through a
# subscription, then runs it again with no broker: the proxymock mock answers
# the publishes and feeds the recorded deliveries back on the subscription
# while proxymock replay sends the recorded orders.
#
#   scripts/roundtrip.sh record    record against the Pub/Sub emulator
#   scripts/roundtrip.sh replay    replay with the emulator stopped
#
# TEST_CONFIG=publish-check also compares what the service published with the
# recording; EVENT_TYPE changes what the service publishes.
set -euo pipefail
cd "$(dirname "$0")/.."

PROXYMOCK=${PROXYMOCK:-proxymock}
RECORDING=${RECORDING:-proxymock/recording}
SUBSCRIBE_WHILE_RECORDING=${SUBSCRIBE_WHILE_RECORDING:-true}
TEST_CONFIG=${TEST_CONFIG:-}
EMULATOR=pubsub-roundtrip-emulator
RUN=.run/$(date +%Y%m%d-%H%M%S)-$1
mkdir -p "$RUN"
PIDS=()
cleanup() {
  for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && kill "$pid" 2>/dev/null || true; done
  for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT

wait_port() { for _ in $(seq 1 100); do nc -z localhost "$1" 2>/dev/null && return 0; sleep 0.2; done; echo "port $1 never opened" >&2; return 1; }
processed() { curl -s localhost:8080/processed; }
ORDERS=(ord-001 ord-002 ord-003 ord-004 ord-005)
# wait_processed passes once the worker has processed each order exactly once:
# a missing order or a duplicate delivery fails it.
wait_processed() {
  local want ok=false
  want=$(printf '%s\n' "${ORDERS[@]}" | jq -R . | jq -sc .)
  for _ in $(seq 1 ${1:-100}); do
    if processed | jq -e --argjson want "$want" '(.orderIds // []) | sort == $want' >/dev/null; then ok=true; break; fi
    sleep 0.2
  done
  echo "processed: $(processed)"
  $ok
}

# replay_failed shows what the publish check found, or the end of the replay log.
replay_failed() {
  echo "replay failed, see $RUN/replay.log"
  local diff="$RUN/replayed/http-output-diff.json"
  if [ -f "$diff" ] && jq -e '.differences | length > 0' "$diff" >/dev/null; then
    jq -r '.differences[] | "\(.kind) on \(.field): recorded \(.expected), published \(.actual) (\(.count) calls to \(.endpoint))"' "$diff"
  else
    tail -30 "$RUN/replay.log"
  fi
}

go build -buildvcs=false -o bin/orders-loop ./cmd/orders-loop

case "$1" in
record)
  docker rm -f "$EMULATOR" >/dev/null 2>&1 || true
  docker run -d --rm --name "$EMULATOR" -p 8085:8085 gcr.io/google.com/cloudsdktool/google-cloud-cli:emulators \
    gcloud beta emulators pubsub start --host-port=0.0.0.0:8085 --project=shop >/dev/null
  for _ in $(seq 1 150); do curl -s localhost:8085 >/dev/null 2>&1 && break; sleep 0.2; done
  curl -sf -X PUT localhost:8085/v1/projects/shop/topics/orders >/dev/null
  curl -sf -X PUT localhost:8085/v1/projects/shop/subscriptions/orders-worker \
    -H 'Content-Type: application/json' -d '{"topic":"projects/shop/topics/orders","ackDeadlineSeconds":20}' >/dev/null

  rm -rf "$RECORDING"
  "$PROXYMOCK" record --out "$RECORDING" --app-port 8080 --map 18085=localhost:8085 --no-cert-install >"$RUN/record.log" 2>&1 &
  PIDS+=($!)
  wait_port 4143; wait_port 18085
  PUBSUB_EMULATOR_HOST=localhost:18085 SUBSCRIBE=$SUBSCRIBE_WHILE_RECORDING ./bin/orders-loop >"$RUN/app.log" 2>&1 &
  APP=$!; PIDS+=($APP)
  wait_port 8080
  for i in "${!ORDERS[@]}"; do
    curl -sf -X POST localhost:4143/orders -H 'Content-Type: application/json' \
      -d "{\"orderId\":\"${ORDERS[$i]}\",\"amount\":$(((i + 1) * 10)).5}"; echo
    sleep 0.3
  done
  if [ "$SUBSCRIBE_WHILE_RECORDING" = true ]; then wait_processed || { echo "the worker did not process each order exactly once, see $RUN/app.log"; exit 1; }; fi
  kill -TERM "$APP"; wait "$APP" || true
  sleep 1
  ;;
replay)
  docker rm -f "$EMULATOR" >/dev/null 2>&1 || true
  "$PROXYMOCK" mock --in "$RECORDING" --out "$RUN/mocked" --map 18085=localhost:8085 --no-passthrough --no-cert-install >"$RUN/mock.log" 2>&1 &
  PIDS+=($!)
  wait_port 18085
  PUBSUB_EMULATOR_HOST=localhost:18085 ./bin/orders-loop >"$RUN/app.log" 2>&1 &
  APP=$!; PIDS+=($APP)
  wait_port 8080
  # the publishes are compared from the mock's observed output, so the replay needs its directory
  CHECK=()
  [ -n "$TEST_CONFIG" ] && CHECK=(--test-config "$TEST_CONFIG" --mocks-out "$RUN/mocked")
  "$PROXYMOCK" replay --in "$RECORDING" --test-against http://localhost:8080 --out "$RUN/replayed" "${CHECK[@]}" \
    --fail-if 'requests.failed!=0' --no-cert-install >"$RUN/replay.log" 2>&1 || { replay_failed; exit 1; }
  echo "replay: 5 orders sent, 0 failed${TEST_CONFIG:+, publishes match the recording}"
  wait_processed 150 || { echo "the worker did not process each recorded order exactly once, see $RUN/app.log and $RUN/mocked"; exit 1; }
  kill -TERM "$APP"; wait "$APP" || true
  sleep 1
  ;;
*) echo "usage: $0 record|replay" >&2; exit 2 ;;
esac
echo "logs: $RUN"
