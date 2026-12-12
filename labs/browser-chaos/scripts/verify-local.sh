#!/usr/bin/env bash
# Runs the lab's local steps with the committed recording and checks each result.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
source scripts/lib-verify.sh
proxymock=${PROXYMOCK:-proxymock}
recording=proxymock/recording
pids=()

stop_all() {
  if [[ ${#pids[@]} -gt 0 ]]; then
    kill "${pids[@]}" 2>/dev/null || true
    wait "${pids[@]}" 2>/dev/null || true
  fi
  pids=()
}
trap stop_all EXIT

wait_for_port() {
  for _ in $(seq 1 40); do
    (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null && return 0
    sleep 0.25
  done
  echo "nothing listening on port $1" >&2
  return 1
}

background() {
  "$@" >>"$log_dir/background.log" 2>&1 &
  pids+=($!)
}

replay() { # <results dir>
  "$proxymock" replay --in "$recording" --browser journeys --test-against http://localhost:3000 \
    --browser-proxy http://localhost:4140 --browser-workers 2 --out "proxymock/results/$1"
}

# The resilient frontend, with every chaos rule in play. No API is running.
background node app/serve-site.js
background "$proxymock" mock --in "$recording" --no-passthrough --test-config config/browser-chaos.json
wait_for_port 3000
wait_for_port 4140
check local-chaos 0 "7 passed, 0 failed" -- replay verify-chaos
stop_all

# The same journeys with no chaos: each one that expects a failure now fails,
# so a passing chaos run means the rules fired.
background node app/serve-site.js
background "$proxymock" mock --in "$recording" --no-passthrough
wait_for_port 3000
wait_for_port 4140
check local-no-chaos 1 "1 passed, 6 failed" -- replay verify-no-chaos
stop_all

# The fragile frontend with chaos: the journeys catch the missing failure handling.
FRAGILE=1 background node app/serve-site.js
background "$proxymock" mock --in "$recording" --no-passthrough --test-config config/browser-chaos.json
wait_for_port 3000
wait_for_port 4140
check local-fragile 1 "1 passed, 6 failed" \
  "Error: expect(locator).toBeVisible() failed" -- replay verify-fragile
stop_all

finish
