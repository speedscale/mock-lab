#!/usr/bin/env bash
# Send the lab's request sequence to the order service at $1 (default http://localhost:8080) and print one
# line per request: method, path, status and body. The last line is GET /processed once the service's
# consumers have taken every message, so every app prints the same lines against an empty broker.
set -euo pipefail
base=${1:-http://localhost:8080}
out=$(mktemp)
trap 'rm -f "$out"' EXIT

call() {
  local method=$1 path=$2 body=${3:-}
  local args=(-sS -o "$out" -w '%{http_code}' -X "$method")
  if [[ -n $body ]]; then
    args+=(-H 'Content-Type: application/json' --data "$body")
  fi
  local status
  status=$(curl "${args[@]}" "$base$path")
  printf '%s %s %s %s\n' "$method" "$path" "$status" "$(cat "$out")"
}

call POST /orders '{"id":"ord-001","sku":"BK-ROAD-58","quantity":1}'
call POST /orders '{"id":"ord-002","sku":"HL-AERO","quantity":2}'
call POST /orders '{"id":"ord-003","sku":"CH-11S","quantity":0}'
call POST /orders '{"sku":"CH-11S","quantity":1}'
call POST /orders '{"id":"ord-004","sku":"PD-CLIP","quantity":3}'
call POST /exports '{"id":"exp-001","rows":20000}'
call POST /exports '{"id":"exp-002","rows":0}'

# the consumers run in the background, so wait until they have taken the three good orders, the rejected one
# from the DLQ and the export
for _ in $(seq 1 100); do
  curl -sS -o "$out" "$base/processed"
  if jq -e '(.orders | length) == 3 and (.dead_letters | length) == 1 and (.exports | length) == 1' "$out" \
    >/dev/null; then
    break
  fi
  sleep 0.1
done
call GET /processed
