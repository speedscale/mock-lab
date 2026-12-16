#!/usr/bin/env bash
# Start the order service in the language given as $1 against the broker, send it the request sequence and
# fail unless it prints exactly expected.txt.
set -euo pipefail
root_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
lang=${1:-}
case $lang in
  go|java|node|python) ;;
  *) echo "set APP to go, java, node or python" >&2; exit 2 ;;
esac

log_dir=$root_dir/.run
mkdir -p "$log_dir"
log=$log_dir/$lang.log
port=${PORT:-8080}

"$root_dir/scripts/app.sh" "$lang" >"$log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT

# every app connects to the broker and attaches its links before it listens, so an open port means it is ready
ready=false
for _ in $(seq 1 120); do
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    ready=true
    break
  fi
  if ! kill -0 "$pid" 2>/dev/null; then
    cat "$log" >&2
    echo "the $lang app exited; is the broker up (make up)?" >&2
    exit 1
  fi
  sleep 0.25
done
if [[ $ready != true ]]; then
  echo "the $lang app is not listening on port $port; see $log" >&2
  exit 1
fi

out=$log_dir/$lang.out
"$root_dir/scripts/drive.sh" "http://localhost:$port" >"$out"
if ! diff -u "$root_dir/expected.txt" "$out"; then
  echo "the $lang app did not answer as in expected.txt; its log is $log" >&2
  exit 1
fi
echo "the $lang app answered all $(wc -l <"$out") requests as in expected.txt"
