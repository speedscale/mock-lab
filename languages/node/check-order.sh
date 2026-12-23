#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"
if ! command -v proxymock >/dev/null; then
  echo "Install proxymock first: https://docs.speedscale.com/proxymock/getting-started/installation/" >&2
  exit 1
fi
work=$(mktemp -d)
echo "Demo files and results in $work"
git archive HEAD index.js proxymock/recording proxymock/blueprints proxymock/testconfigs proxymock/applications | tar -xf - -C "$work"
cd "$work"
unset PORT DOWNSTREAM_URL
# Only the dashboard and replay may bypass the mock proxy.
export NO_PROXY=127.0.0.1,localhost,::1
export no_proxy="$NO_PROXY"
rec=proxymock/recording
for status in pending created; do
  mkdir "$status"
  sed -e 's@p === "/api/stats"@p === "/api/stats" || (m === "GET" \&\& p.startsWith("/api/stats?"))@' \
      -e 's/server.listen(PORT, /server.listen(PORT, "127.0.0.1", /' \
      -e "s/status: \"created\"/status: \"$status\"/" index.js > demo.mjs
  grep -q '^server.listen(PORT, "127\.0\.0\.1",' demo.mjs || {
    echo "Cannot restrict the demo to loopback. Check index.js." >&2
    exit 1
  }
  NODE_EXTRA_CA_CERTS="$HOME/.speedscale/certs/tls.crt" \
    proxymock mock --in "$rec" --out "$status/mock" --no-cert-install \
    --no-passthrough -- node --use-env-proxy demo.mjs > "$status/mock.log" 2>&1 &
  pid=$!
  trap 'kill "$pid" 2>/dev/null || true; wait "$pid" || true' EXIT
  for i in {1..60}; do
    [[ -f "$status/mock.log" ]] && grep -q 'node demo on :8080' "$status/mock.log" && break
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.5
  done
  if ! grep -q 'node demo on :8080' "$status/mock.log"; then
    if grep -qi 'proxymock not initialized' "$status/mock.log"; then
      echo "This proxymock build requires initialization. Run proxymock init locally, then retry." >&2
    fi
    echo "App did not start. Check $work/$status/mock.log" >&2
    exit 1
  fi
  node --no-use-env-proxy --input-type=module <<'NODE'
import assert from "node:assert/strict";
const stats = "http://127.0.0.1:8080/api/stats";
for (const url of [stats, stats + "?utm_source=dashboard"]) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).total, 24);
}
console.log("Dashboard passed");
NODE
  rc=0
  proxymock replay --in "$rec" --test-against http://127.0.0.1:8080 \
    --out "$status/replay" --fail-if 'requests.response-match-pct < 100' \
    --timeout 45s -o json > "$status/result.json" || rc=$?
  kill "$pid"
  wait "$pid" || true
  trap - EXIT
  node - "$status" "$rc" <<'NODE'
const assert = require("node:assert/strict");
const [status, exit] = process.argv.slice(2);
const v = require("./" + status + "/replay/replay-verdict.json");
console.log(status, "replay exit", exit, v.summary);
const counts = require("./" + status + "/mock/responder-counts.json");
assert.equal(counts.misses, 0);
assert.equal(counts.passthroughs, 0);
assert.equal(counts.hits, 7); // Two dashboard calls plus five calls during replay.
const changes = v.pairs.flatMap(p => p.bodyChanges || []);
for (const c of changes) console.log(c.endpoint, c.location, c.baseline, "->", c.candidate);
assert.equal(v.pairs.length, 8);
assert.equal(v.summary.pairs, 8);
assert.ok(v.pairs.every(p => p.recordedStatus === p.observedStatus));
const broken = status === "pending";
assert.equal(Number(exit), broken ? 1 : 0);
assert.equal(v.verdict, broken ? "mismatch" : "pass");
assert.equal(v.summary.mismatches, broken ? 2 : 0);
assert.equal(changes.length, broken ? 2 : 0);
if (broken) {
  assert.ok(changes.some(c => c.endpoint === "POST /api/orders"));
  assert.ok(changes.some(c => c.endpoint.startsWith("GET /api/orders/")));
  assert.ok(changes.every(c => c.location === "http.res.bodyBase64.status" &&
    c.baseline === "created" && c.candidate === "pending"));
}
NODE
done
