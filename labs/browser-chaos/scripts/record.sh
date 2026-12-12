#!/usr/bin/env bash
# Records the API calls behind the baseline journey: the frontend and the real API
# run, the browser goes through proxymock's recording proxy, and only the API's
# traffic is kept. The chaos journeys replay against this one recording.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
proxymock=${PROXYMOCK:-proxymock}
out=${RECORD_TO:-proxymock/my-recording}
work=$(mktemp -d)
pids=()

stop_all() {
  if [[ ${#pids[@]} -gt 0 ]]; then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
  pids=()
}
trap 'stop_all; rm -rf "$work"' EXIT

wait_for_port() {
  for _ in $(seq 1 40); do
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null && return 0
    sleep 0.25
  done
  echo "nothing listening on port $1" >&2
  return 1
}

node app/serve-site.js >"$work/site.log" 2>&1 &
pids+=($!)
node app/api/server.js >"$work/api.log" 2>&1 &
pids+=($!)
"$proxymock" record --out "$out" >"$work/record.log" 2>&1 &
pids+=($!)
wait_for_port 3000
wait_for_port 8081
wait_for_port 4140

# Only the baseline journey: the others expect a chaos rule to answer them.
mkdir -p "$work/journeys"
cp journeys/baseline.spec.ts "$work/journeys/"
SPEEDSCALE_PLAYWRIGHT_DIR="$PWD" "$proxymock" replay --browser "$work/journeys" \
  --test-against http://localhost:3000 --browser-proxy http://localhost:4140 \
  --out "$work/replayed"

stop_all
find "$out" -mindepth 1 -maxdepth 1 -type d ! -name api.localtest.me ! -name '.*' -exec rm -rf {} +
rm -f "$out/proxymock.log"

echo
echo "recorded in $out:"
find "$out" -name '*.md' | sort
