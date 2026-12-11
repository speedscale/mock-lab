#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$root"

scenario=${1:-}
case "$scenario" in
  record|pass|outage) ;;
  *) echo "Usage: bash run.sh record|pass|outage" >&2; exit 2 ;;
esac

config=${PROXYMOCK_CONFIG:-}
if [[ "$config" != /* || ! -r "$config" ]]; then
  echo "Set PROXYMOCK_CONFIG to the absolute path to your dev CLI config." >&2
  exit 2
fi
proxymock=("${PROXYMOCK:-proxymock}" --config "$config" --context "${PROXYMOCK_CONTEXT:-my-context}" --no-cert-install)

front=http://127.0.0.1:43170
proxy=http://127.0.0.1:43174
recording="${PERIMETER_RECORDING:-$root/recording}"
services=(inventory pricing delivery)
origin_ports=(43171 43172 43173)
ports=(43170 "${origin_ports[@]}" 43174)
if [[ "$scenario" == record ]]; then
  ports+=(43175)
elif [[ ! -d "$recording" ]]; then
  echo "Missing recording directory: $recording" >&2
  exit 2
fi

port_up() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

for port in "${ports[@]}"; do
  if port_up "$port"; then
    echo "Port $port is already in use." >&2
    exit 1
  fi
done

mkdir -p "$root/results"
run_dir=$(mktemp -d "$root/results/$scenario.XXXXXX")
printf 'Evidence: %s\n' "$run_dir"

pids=()
stop() {
  if (( ${#pids[@]} )); then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start() {
  local logfile=$1
  shift
  "$@" >"$run_dir/$logfile.log" 2>&1 &
  pids+=("$!")
}

wait_for_port() {
  for _ in {1..80}; do
    if port_up "$1"; then return; fi
    sleep 0.25
  done
  echo "Port $1 never opened. See $run_dir." >&2
  exit 1
}

if [[ "$scenario" == record ]]; then
  for index in "${!services[@]}"; do
    start "${services[$index]}" node app.mjs "${services[$index]}"
    wait_for_port "${origin_ports[$index]}"
  done
  start proxymock "${proxymock[@]}" record --app-port 43170 --proxy-in-port 43175 \
    --proxy-out-port 43174 --out "$run_dir/capture"
else
  mock_args=(mock --in "$recording" --proxy-out-port 43174 --no-passthrough \
    --out "$run_dir/responder" --out-format json)
  if [[ "$scenario" == outage ]]; then
    mock_args+=(--chaos '(location REGEX "^/delivery-options"): status=503')
  fi
  start proxymock "${proxymock[@]}" "${mock_args[@]}"
fi

wait_for_port 43174
start orders env ORDER_PROXY="$proxy" node app.mjs orders
wait_for_port 43170

if [[ "$scenario" == record ]]; then
  curl --noproxy '*' --fail --silent --show-error "$front/api/order-preview" \
    | tee "$run_dir/order-preview.json" \
    | node -e 'if (!JSON.parse(require("node:fs").readFileSync(0, "utf8")).canCheckout) process.exit(1)'
  echo "Recorded the order service calling all three live dependencies."
  exit 0
fi

echo "Inventory, pricing, and delivery processes are stopped."
if ! PERIMETER_SCENARIO="$scenario" PERIMETER_SCREENSHOT="$run_dir/order-preview.png" \
  "${proxymock[@]}" replay --in "$recording" --browser "$root/journeys" \
  --test-against "$front" --out "$run_dir/browser" >"$run_dir/journey.log" 2>&1; then
  tail -n 35 "$run_dir/journey.log" >&2
  exit 1
fi

grep -E '^  ✓|^Browser journeys:|^Journey results:' "$run_dir/journey.log"
node --input-type=module - "$run_dir" "$scenario" <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const [, , evidence, scenario] = process.argv;
const log = readFileSync(evidence + '/orders.log', 'utf8');
const actual = log.split('\n').filter(line => line.includes(': HTTP ')).sort();
const expected = [
  '/delivery-options: HTTP ' + (scenario === 'outage' ? 503 : 200),
  '/inventory: HTTP 200',
  '/pricing: HTTP 200',
];
assert.deepEqual(actual, expected);
const counts = JSON.parse(readFileSync(evidence + '/responder/responder-counts.json', 'utf8'));
assert.equal(counts.hits, 3);
assert.equal(counts.misses, 0);
assert.equal(counts.passthroughs, 0);

console.log('Responses at the live order service:');
for (const line of actual) console.log('  ' + line);
console.log('Mock responder: 3 matched requests, 0 misses, 0 passthroughs.');
JS
