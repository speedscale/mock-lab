#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
namespace=order-preview-lab
selector=order-preview:delivery.order-preview-lab.svc.cluster.local:43173
results="$root/../results"
snapshot_file="$results/cluster-snapshot-id"

usage() {
  echo "Usage: bash run.sh up|record|down | bash run.sh api|browser healthy|http-500|no-response|latency-4s" >&2
  exit 2
}

command=${1:-}
scenario=${2:-}
case "$command" in
  up|record|down) ;;
  api|browser) [[ -f "$root/config/order-preview-$scenario.json" ]] || usage ;;
  *) usage ;;
esac

: "${KUBE_CONTEXT:?Set KUBE_CONTEXT to the kubeconfig context of your dev cluster}"
kube=(kubectl --context "$KUBE_CONTEXT" -n "$namespace")
if [[ "$command" != up && "$command" != down ]]; then
  : "${CLUSTER:?Set CLUSTER to the cluster name shown by speedctl infra inspectors}"
  : "${SPEEDSCALE_CONFIG:?Set SPEEDSCALE_CONFIG to the absolute path of your dev CLI config}"
  cli=(--config "$SPEEDSCALE_CONFIG" --context "${SPEEDSCALE_CONTEXT:-my-context}")
  proxymock=("${PROXYMOCK:-proxymock}" "${cli[@]}" --no-cert-install)
  speedctl=("${SPEEDCTL:-speedctl}" "${cli[@]}")
fi

fail() { echo "$*" >&2; exit 1; }

# Prints the order API pod that is not shutting down, once it is the only one.
order_pod() {
  local pods
  for _ in {1..60}; do
    pods=$("${kube[@]}" get pods -l app=order-preview -o json | jq -r \
      '.items[] | select(.metadata.deletionTimestamp == null) | select(any(.status.conditions[]?; .type == "Ready" and .status == "True")) | .metadata.name')
    if [[ -n "$pods" && "$pods" != *$'\n'* ]] &&
      [[ $("${kube[@]}" get pods -l app=order-preview --no-headers | wc -l) -eq 1 ]]; then
      echo "$pods"
      return
    fi
    sleep 1
  done
  fail "The order API never settled on one ready pod."
}

preview() {
  "${kube[@]}" exec "$1" -c order-preview -- wget -qO- http://127.0.0.1:43170/api/order-preview
}

case "$command" in
up)
  kubectl --context "$KUBE_CONTEXT" create namespace "$namespace"
  "${kube[@]}" create configmap order-preview-app --from-file="$root/../app.mjs" --from-file="$root/../index.html"
  "${kube[@]}" apply -f "$root/shop.yaml"
  for name in order-preview inventory pricing delivery; do
    "${kube[@]}" rollout status "deployment/$name" --timeout=120s
  done
  exit 0
  ;;
down)
  kubectl --context "$KUBE_CONTEXT" delete namespace "$namespace"
  rm -f "$snapshot_file"
  exit 0
  ;;
record)
  mkdir -p "$results"
  capture=(--kube-context "$KUBE_CONTEXT" -n "$namespace" --workload order-preview -o pretty)
  "${proxymock[@]}" cluster capture inject "${capture[@]}"
  trap '"${proxymock[@]}" cluster capture uninject "${capture[@]}"' EXIT
  sleep 45
  pod=$(order_pod)
  for _ in 1 2 3; do preview "$pod"; echo; sleep 2; done
  sleep 10
  id=$("${speedctl[@]}" create snapshot --name 'Order preview healthy recording' --cluster "$CLUSTER" \
    -n "$namespace" --service order-preview --start 5m | jq -r .snapshot.id)
  for _ in {1..30}; do
    snapshot=$("${speedctl[@]}" get snapshot "$id" | jq '.snapshot // .')
    [[ $(jq -r .status <<<"$snapshot") == 'In Progress' ]] || break
    sleep 3
  done
  jq -e --arg key "$selector" '.status == "Complete" and .outTraffic[$key].numRequests > 0' <<<"$snapshot" >/dev/null ||
    fail "Snapshot $id has no recorded delivery call."
  echo "$id" >"$snapshot_file"
  echo "Recorded snapshot $id"
  exit 0
  ;;
esac

snapshot=${SNAPSHOT_ID:-$(cat "$snapshot_file" 2>/dev/null || true)}
[[ -n "$snapshot" ]] || fail "Run 'bash run.sh record' first, or set SNAPSHOT_ID."
[[ -z $("${kube[@]}" get trafficreplays -o name) ]] || fail "A replay is already running in $namespace."

mkdir -p "$results"
run_dir=$(mktemp -d "$results/cluster-$command-$scenario.XXXXXX")
echo "Evidence: $run_dir"

report=
forward=
cleanup() {
  [[ -z "$forward" ]] || kill "$forward" 2>/dev/null || true
  [[ -z "$report" ]] || "${speedctl[@]}" infra cancel-replay "$report" || true
}
trap cleanup EXIT

"${proxymock[@]}" cloud replay --cluster "$CLUSTER" -n "$namespace" --workload order-preview \
  --snapshot-id "$snapshot" --mock "$selector" --test-config "$root/config/order-preview-$scenario.json" \
  --build-tag "$command-$scenario" -o json >"$run_dir/replay.json" 2>"$run_dir/replay.log" ||
  fail "The replay did not start. See $run_dir/replay.log."
report=$(jq -r .reportID "$run_dir/replay.json")
jq -r .reportURL "$run_dir/replay.json"

for _ in {1..60}; do
  "${kube[@]}" get trafficreplays -o json >"$run_dir/trafficreplay.json"
  [[ $(jq -r '.items[0].status.initializedTime // empty' "$run_dir/trafficreplay.json") ]] && break
  sleep 2
done
pod=$(order_pod)
"${kube[@]}" get pod "$pod" -o json | jq .spec.hostAliases >"$run_dir/host-aliases.json"

since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
sleep 1
status=0
if [[ "$command" == api ]]; then
  preview "$pod" >"$run_dir/order-preview.json" || status=$?
else
  "${kube[@]}" port-forward "pod/$pod" 43170:43170 >"$run_dir/port-forward.log" 2>&1 &
  forward=$!
  for _ in {1..40}; do curl --noproxy '*' -fs http://127.0.0.1:43170/health >/dev/null && break; sleep 0.25; done
  outcome=outage
  [[ "$scenario" == healthy ]] && outcome=pass
  PERIMETER_SCENARIO=$outcome PERIMETER_SCREENSHOT="$run_dir/order-preview.png" PERIMETER_ARTIFACTS="$run_dir/playwright" \
    "$root/../../node_modules/.bin/playwright" test --config "$root/playwright.config.ts" --reporter=list \
    2>&1 | tee "$run_dir/journey.log" || status=$?
fi

"${kube[@]}" logs "$pod" -c order-preview --since-time="$since" >"$run_dir/orders.log"
for name in inventory pricing delivery; do
  "${kube[@]}" logs "deployment/$name" --since-time="$since" >"$run_dir/$name.log"
done
"${kube[@]}" get pods,jobs -o name >"$run_dir/workloads.txt"

"${speedctl[@]}" infra cancel-replay "$report"
stopped=$report
report=
for _ in {1..60}; do
  "${speedctl[@]}" get report "$stopped" >"$run_dir/report.json"
  jq -e '.report.aggregates[]? | select(.name == "hostMatchCount")' "$run_dir/report.json" >/dev/null && break
  sleep 3
done
(cd "$run_dir" && "${proxymock[@]}" cloud pull report "$stopped" >pull.log 2>&1) || echo "Could not pull report artifacts. See $run_dir/pull.log."

restored=$(date -u +%Y-%m-%dT%H:%M:%SZ)
sleep 1
preview "$(order_pod)" >"$run_dir/restored.json"
"${kube[@]}" logs deployment/delivery --since-time="$restored" >"$run_dir/delivery-restored.log"

(( status == 0 )) || fail "The $command run failed. See $run_dir."
node "$root/check.mjs" "$run_dir" "$command" "$scenario"
